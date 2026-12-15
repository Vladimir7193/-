import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const hash = s => crypto.createHash('sha256').update(s).digest('hex');
// One canonical WAL. Incomplete tail is quarantined, never silently discarded.
export class Store {
  constructor(dir) {
    fs.mkdirSync(dir,{recursive:true}); this.dir=dir; this.lock=path.join(dir,'writer.lock');
    try { this.lockFd=fs.openSync(this.lock,'wx',0o600); fs.writeSync(this.lockFd,String(process.pid)); fs.fsyncSync(this.lockFd); }
    catch { throw Error('DATA_LOCKED: another process or stale writer.lock; see README'); }
    try {
      this.file=path.join(dir,'history.jsonl'); this.records=[]; this.seq=0; this.prev='0'.repeat(64);
      const raw=fs.existsSync(this.file)?fs.readFileSync(this.file,'utf8'):'';
      if(raw && !raw.endsWith('\n')) throw Error('TORN_TAIL: preserve original; restore backup, see README');
      for(const line of raw.split('\n').filter(Boolean)) {
        const r=JSON.parse(line); const payload=JSON.stringify({seq:r.seq,prev:r.prev,data:r.data});
        if(r.seq!==this.seq+1 || r.prev!==this.prev || r.hash!==hash(payload)) throw Error('WAL_INTEGRITY');
        this.records.push(r.data); this.seq=r.seq; this.prev=r.hash;
      }
      this.fd=fs.openSync(this.file,'a',0o600);
    } catch(e) { this.close(); throw e; }
  }
  append(data) {
    const body={seq:this.seq+1,prev:this.prev,data}; const r={...body,hash:hash(JSON.stringify(body))};
    const bytes=Buffer.from(JSON.stringify(r)+'\n'); let at=0;
    while(at<bytes.length) at+=fs.writeSync(this.fd,bytes,at,bytes.length-at);
    fs.fsyncSync(this.fd); this.seq=r.seq; this.prev=r.hash; this.records.push(data); return r.seq;
  }
  close() { if(this.fd!==undefined){fs.closeSync(this.fd);this.fd=undefined;} if(this.lockFd!==undefined){fs.closeSync(this.lockFd);this.lockFd=undefined;fs.unlinkSync(this.lock);} }
}
