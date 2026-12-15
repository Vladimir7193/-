import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {normalizeTrade,Engine,Stream} from './core.mjs';
import {Store} from './store.mjs';
import {dataDir} from './server.mjs';
// Archive replay is a SEPARATE modelled history. It never rewrites captured live events.
export async function replay(file,symbol,dir=dataDir()){
 if(!/^[A-Z0-9]{2,25}USDT$/.test(symbol))throw Error('SYMBOL');
 fs.mkdirSync(dir,{recursive:true});const session=path.join(dir,'replays',new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomBytes(3).toString('hex'));
 const store=new Store(session),engine=new Engine(symbol),stream=new Stream(symbol,engine);let count=0,header=null,batch=[],last=null,lastT=-1;
 let input=fs.createReadStream(file);if(file.toLowerCase().endsWith('.gz'))input=input.pipe(zlib.createGunzip());
 const lines=readline.createInterface({input,crlfDelay:Infinity});
 const commit=()=>{if(!batch.length)return;const at=batch.at(-1).t+15000;stream.batch(last?[last,...batch]:batch,at,'reconstructed');store.append({kind:'archive-trades',symbol,trades:batch});last=batch.at(-1);batch=[];engine.drain();};
 try{
  for await(const line of lines){
   if(!line.trim())continue;
   if(!header){header=line.replace(/^\uFEFF/,'').split(',');if(!['timestamp','price','size','trdMatchID','symbol'].every(k=>header.includes(k)))throw Error('BYBIT_CSV_HEADER');continue;}
   const cols=line.split(',');if(cols.length!==header.length)throw Error('CSV_COLUMNS');const obj=Object.fromEntries(header.map((k,i)=>[k,cols[i]]));const tr=normalizeTrade(obj,symbol);
   if(tr.t<lastT)throw Error('CSV_NOT_TIME_ORDERED');lastT=tr.t;batch.push(tr);count++;if(batch.length>=500)commit();
  }commit();
  const report={version:'1.0.0-rc.1',symbol,mode:'reconstructed',notLiveSignals:true,trades:count,session:path.basename(session),lastUnclosedBucket:stream.current?.time??null,signals:engine.signals,coverage:'Nonempty 15s trade buckets only; gaps explicit. Final bucket unclosed, never synthesized.',rules:engine.cfg.assumptionsLabel};
  fs.writeFileSync(path.join(session,'report.json'),JSON.stringify(report,null,2));
  const tmp=path.join(dir,'latest-replay.json.tmp');fs.writeFileSync(tmp,JSON.stringify(report));fs.renameSync(tmp,path.join(dir,'latest-replay.json'));return report;
 }finally{store.close();lines.close();input.destroy();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))replay(process.argv[2]||'',process.argv[3]||'HYPEUSDT').then(r=>console.log(JSON.stringify({mode:r.mode,trades:r.trades,signals:r.signals.length,session:r.session}))).catch(()=>{console.error('REPLAY_FAILED: проверьте CSV/gzip/порядок времени/символ и папку данных.');process.exitCode=1;});
