// No network, exchange, order, timer or child-process imports. UNTESTED.
import {readFileSync, writeSync, openSync, closeSync, fsyncSync, unlinkSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {VERSION, validateConfig, initialState, applyEvent} from './s1-engine.mjs';

const hash = x => createHash('sha256').update(x).digest('hex');
const append = (fd, record) => {
  const bytes = Buffer.from(JSON.stringify(record) + '\n');
  let offset = 0;
  while (offset < bytes.length) {
    const n = writeSync(fd, bytes, offset, bytes.length - offset);
    if (!n) throw new Error('Short journal write');
    offset += n;
  }
  fsyncSync(fd);
};
const lines = (raw, label) => {
  if (raw && !raw.endsWith('\n')) throw new Error(label + ': missing final newline/torn tail; STOP, preserve file');
  return raw.split('\n').filter(x => x.trim()).map((x, i) => {
    try { return JSON.parse(x); } catch { throw new Error(label + ': invalid JSON line ' + (i + 1)); }
  });
};

function main() {
  const [command, configPath, inputPath, journalPath, ...extra] = process.argv.slice(2);
  if (command !== 'ingest' || !configPath || !inputPath || !journalPath || extra.length)
    throw new Error('Usage: node s1-offline.mjs ingest CONFIG.json EVENTS.jsonl JOURNAL.jsonl');
  const paths = [configPath, inputPath, journalPath].map(p => resolve(p));
  if (new Set(paths).size !== paths.length) throw new Error('Paths must differ');
  const enginePath = fileURLToPath(new URL('./s1-engine.mjs', import.meta.url));
  const cliPath = fileURLToPath(import.meta.url);
  if (paths.includes(resolve(enginePath)) || paths.includes(resolve(cliPath)))
    throw new Error('Input/output paths cannot be source files');
  const rawConfig = readFileSync(configPath, 'utf8');
  const config = validateConfig(JSON.parse(rawConfig));
  const header = {kind: 'S1_JOURNAL_HEADER', version: VERSION, config,
    configSha256: hash(rawConfig), sourceSha256: hash(readFileSync(enginePath)),
    cliSha256: hash(readFileSync(cliPath)), untested: true};
  const events = lines(readFileSync(inputPath, 'utf8'), 'input');
  // Same-file locking only. Never run two journals for one output path via aliases.
  const lockPath = journalPath + '.lock';
  const lock = openSync(lockPath, 'wx');
  let fd;
  try {
    writeSync(lock, String(process.pid) + '\n'); fsyncSync(lock);
    let state = initialState(), seq = 0, prevHash = hash(JSON.stringify(header));
    if (existsSync(journalPath)) {
      const saved = lines(readFileSync(journalPath, 'utf8'), 'journal');
      if (!saved.length || JSON.stringify(saved[0]) !== JSON.stringify(header))
        throw new Error('Journal header/source/config differs; do not overwrite; choose NEW journal');
      for (const record of saved.slice(1)) {
        const {recordHash, ...body} = record;
        if (body.seq !== seq + 1 || body.prevHash !== prevHash ||
            recordHash !== hash(JSON.stringify(body))) throw new Error('Journal integrity failure');
        const result = applyEvent(state, config, body.input);
        if (result.duplicate || JSON.stringify(result.outputs) !== JSON.stringify(body.outputs))
          throw new Error('Journal replay differs; STOP, no new writes');
        state = result.state; seq = body.seq; prevHash = recordHash;
      }
      fd = openSync(journalPath, 'a');
    } else {
      fd = openSync(journalPath, 'wx');
      append(fd, header);
    }
    // Each committed row contains raw input AND derived events. Canonical results live
    // in the journal, not stdout, so a crash between commit and print loses no history.
    for (const event of events) {
      const result = applyEvent(state, config, event);
      if (result.duplicate) continue;
      const body = {seq: seq + 1, prevHash, input: event, outputs: result.outputs};
      const record = {...body, recordHash: hash(JSON.stringify(body))};
      append(fd, record);
      state = result.state; seq = record.seq; prevHash = record.recordHash;
      for (const output of result.outputs) console.log(JSON.stringify(output));
    }
    console.error(JSON.stringify({status: 'OFFLINE_INGEST_COMPLETE_NOT_VALIDATION',
      committedRecords: seq, journal: journalPath, version: VERSION}));
  } finally {
    if (fd !== undefined) closeSync(fd);
    closeSync(lock);
    unlinkSync(lockPath);
  }
}

try { main(); } catch (error) {
  console.error('STOP: ' + error.message);
  process.exitCode = 1;
}
