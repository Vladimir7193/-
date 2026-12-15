import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Stream,Engine,normalizeTrade,RULES} from './core.mjs';
import {marketAgent,getJson} from './network.mjs';
export const DEFAULT={symbols:['HYPEUSDT'],pollMs:2000};
export function validateConfig(x){if(!x||!Array.isArray(x.symbols)||x.symbols.length<1||x.symbols.length>5||x.symbols.some(s=>typeof s!=='string'||!/^([A-Z0-9]{2,25})USDT$/.test(s))||new Set(x.symbols).size!==x.symbols.length)throw Error('SYMBOLS: 1–5 unique USDT symbols');return {symbols:x.symbols,pollMs:2000};}
function cloneStream(s){const c=structuredClone(s);Object.setPrototypeOf(c,Stream.prototype);Object.setPrototypeOf(c.engine,Engine.prototype);return c;}
export class Scanner {
 constructor(store,config=DEFAULT,{transport=getJson,agent=null}={}) {
  this.store=store;this.config=validateConfig(config);this.transport=transport;this.agent=agent;
  this.streams=new Map();this.outputs=[];this.error=null;this.running=false;this.busy=false;this.pollCount=0;this.lastPoll=null;
  const root=path.dirname(fileURLToPath(import.meta.url));
  const codeHash=crypto.createHash('sha256').update(['core.mjs','s1-engine.mjs','scanner.mjs'].map(f=>fs.readFileSync(path.join(root,f))).reduce((a,b)=>Buffer.concat([a,b]),Buffer.alloc(0))).digest('hex');
  const header=store.records.find(r=>r.kind==='rules');
  if(header&&header.codeHash!==codeHash)throw Error('RULE_VERSION_MISMATCH: do not silently reuse history with changed code');
  if(!header)store.append({kind:'rules',codeHash,rules:RULES});
  for(const r of store.records)this.restore(r);
 }
 stream(symbol){if(!this.streams.has(symbol))this.streams.set(symbol,new Stream(symbol));return this.streams.get(symbol);}
 restore(r){
  if(r.kind==='seed'){this.stream(r.symbol).engine.seed(r.bars,r.at);}
  if(r.kind==='batch'){
   const s=this.stream(r.symbol);s.batch(r.trades,r.at,r.mode);const out=s.engine.drain();
   if(r.digest&&crypto.createHash('sha256').update(JSON.stringify(out)).digest('hex')!==r.digest)throw Error('REPLAY_MISMATCH');
   this.outputs.push(...out.map(x=>({...x,symbol:r.symbol,mode:r.mode})));this.outputs=this.outputs.slice(-3000);
  }
 }
 commit(symbol,trades,at,mode='live'){
  const original=this.stream(symbol),next=cloneStream(original);next.batch(trades,at,mode);const out=next.engine.drain();
  const digest=crypto.createHash('sha256').update(JSON.stringify(out)).digest('hex');
  this.store.append({kind:'batch',symbol,trades,at,mode,digest});this.streams.set(symbol,next);
  this.outputs.push(...out.map(x=>({...x,symbol,mode})));this.outputs=this.outputs.slice(-3000);return out;
 }
 async seed(symbol){
  const s=this.stream(symbol);if(s.engine.parent.length||s.engine.bars.length||s.engine.lastClosed!==null)return;
  const j=await this.transport('/v5/market/kline',{category:'linear',symbol,interval:'15',limit:'300'},this.agent),at=Number(j.time);
  if(!Number.isSafeInteger(at))throw Error('BYBIT_TIME');
  const bars=(j.result?.list||[]).map(r=>({time:+r[0],open:+r[1],high:+r[2],low:+r[3],close:+r[4],volume:+r[5]})).filter(b=>b.time+900000<=at-2500).sort((a,b)=>a.time-b.time);
  if(!bars.length||bars.some((b,i)=>!Number.isSafeInteger(b.time)||b.time%900000||![b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)||b.low<=0||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)||(i&&b.time!==bars[i-1].time+900000)))throw Error('SEED_DATA');
  this.store.append({kind:'seed',symbol,bars,at});s.engine.seed(bars,at);
 }
 async poll(){
  if(this.busy)return;this.busy=true;
  try{
   for(const symbol of this.config.symbols){
    await this.seed(symbol);
    const j=await this.transport('/v5/market/recent-trade',{category:'linear',symbol,limit:'1000'},this.agent);
    if(!Array.isArray(j.result?.list)||!Number.isSafeInteger(Number(j.time)))throw Error('BYBIT_SCHEMA');
    const trades=j.result.list.slice().reverse().map(x=>normalizeTrade(x,symbol));
    if(trades.some(x=>x.t>Number(j.time)+5000))throw Error('BYBIT_FUTURE_TRADE');
    const at=Math.max(Number(j.time),this.stream(symbol).engine.s.clock);
    // Same snapshot need not be persisted twice.
    if(trades.length&&trades.at(-1).id!==this.stream(symbol).lastId)this.commit(symbol,trades,at);
   }
   this.lastPoll=Date.now();this.pollCount++;this.error=null;
  }catch(e){this.error=/^(BYBIT_|TRADE_|LATE_|INVALID_|SEED_)/.test(e.message)?e.message:'LOCAL_STORAGE_OR_FEED_ERROR';if(this.error==='LOCAL_STORAGE_OR_FEED_ERROR')this.pause();}
  finally{this.busy=false;}
 }
 status(){return {version:'1.0.0-rc.1',rules:RULES,running:this.running,busy:this.busy,error:this.error,pollCount:this.pollCount,lastPoll:this.lastPoll,records:this.store.seq,symbols:this.config.symbols,streams:[...this.streams].filter(([s])=>this.config.symbols.includes(s)).map(([symbol,s])=>({symbol,lastTrade:s.lastTrade,last15s:s.engine.lastClosed,bars15s:s.engine.bars.length,closed7m:s.engine.cci.length,closedParent:s.engine.parent.length,candidate:s.engine.candidate,segment:s.engine.s.segment,mode:'real-trades; preliminary != Pine parity'}))};}
 start(){if(this.running)return;this.running=true;this.poll();this.timer=setInterval(()=>{if(this.running)this.poll();},this.config.pollMs);}
 pause(){this.running=false;clearInterval(this.timer);}
 async stop(){this.pause();while(this.busy)await new Promise(r=>setTimeout(r,20));this.agent?.destroy?.();}
}
