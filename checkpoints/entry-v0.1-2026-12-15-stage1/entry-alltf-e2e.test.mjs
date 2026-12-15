import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildResearchTimeline} from './research-structure.mjs';
import {EntryLifecycle} from './entry-lifecycle.mjs';
import {MemoryResearchStore} from './research-store.mjs';
import {makeFillValidator} from './entry-rules.mjs';
import {replayReady} from './paper-replay.mjs';
import {PROFILE} from './research-profile.mjs';

// Same deterministic seed27 prices, resampled synthetic times; no market claims.
const original=JSON.parse(fs.readFileSync(new URL('./research-fixtures/e2e-bars.json',import.meta.url)));
const epoch=Math.floor(1800000000000/86400000)*86400000;
const copy=structuredClone;
function fixture(timeframe,mirror,offset=0){
 const tf=Number(timeframe)*60000;
 const bars=original.map((b,i)=>({...b,time:epoch+i*tf,...(mirror?{open:400-b.open,close:400-b.close,high:400-b.low,low:400-b.high}:{})}));
 const frame=buildResearchTimeline(bars,{timeframe,tick:.01}).frames.at(-1),c=frame.context;
 assert.equal(c?.ok,true,'real timeline must produce frozen eligible stage3');
 assert.equal(c.side,mirror?'LONG':'SHORT');assert.equal(c.tf,tf);
 const long=c.side==='LONG',metadata={tick:.01,status:'Trading'};
 const htf=PROFILE.htf[timeframe],duration=htf==='D'?86400000:Number(htf)*60000;
 function input(f=frame){
  const exchangeNow=f.closeAt+2500,decisionAt=exchangeNow-offset,end=Math.floor(f.closeAt/duration)*duration;
  const htfBars=Array.from({length:220},(_,i)=>{const v=long?50+i*.1:200-i*.1;return{time:end-(220-i)*duration,open:v,close:v,high:v+1,low:v-1}});
  const price=Math.floor(f.bar.close*100)/100;
  return {decisionAt,exchangeNow,clockOffsetMs:offset,metadata,quote:{bid:Number((price-.01).toFixed(2)),ask:Number((price+.01).toFixed(2)),last:price,quoteAt:exchangeNow,receivedAt:decisionAt},htfBars,fundingSchedule:{coveredFrom:exchangeNow,coveredUntil:f.closeAt+8*tf,timestamps:[]}};
 }
 function life(store){const l=new EntryLifecycle(store?{store}:{});l.activate({warmedThrough:c.t0-1,positionsVerified:true});return l;}
 function enter(l=life(),i=input(),f=frame){return {life:l,record:l.process('SYNTHETIC',f,i,{mode:'scheduled'})};}
 function fill(ready){const fillAt=ready.decisionAt+2000;return {...input().quote,tradable:true,receivedAt:fillAt,quoteAt:fillAt+offset,validationContext:{frame,exchangeNow:fillAt+offset,clockOffsetMs:offset,metadata}};}
 function exit(ready,reason){const at=reason==='TIMEOUT'?ready.maxExitAt-offset+5000:ready.decisionAt+3000;const p=reason==='TP'?ready.T:reason==='SL'?Math.round((ready.S+(long?-1:1))*100)/100:input().quote.last;return{bid:p,ask:p,last:p,tradable:true,receivedAt:at,quoteAt:at+offset};}
 function replay(ready,quotes){return replayReady(ready,quotes,{validateFill:makeFillValidator({metadata}),funding:{coverageFrom:ready.exchangeDecisionAt,completeThrough:quotes.at(-1).quoteAt,events:[]}});}
 // Extend the still-current structure without confirming an opposite pivot.
 function next(n=1){const extreme=long?Math.max(...bars.slice(-3).map(b=>b.high)):Math.min(...bars.slice(-3).map(b=>b.low));const more=Array.from({length:n},(_,i)=>({...bars.at(-1),time:bars.at(-1).time+(i+1)*tf,...(long?{high:extreme+(i+1)*.01}:{low:extreme-(i+1)*.01})}));return buildResearchTimeline([...bars,...more],{timeframe,tick:.01}).frames.at(-1);}
 return {frame,c,tf,long,offset,input,life,enter,fill,exit,replay,next};
}
function noReady(l){const db=l.store.read();assert.equal(Object.values(db.events).filter(e=>e.type==='ENTRY_READY').length,0);assert.equal(Object.keys(db.outbox).length,0);}
for(const timeframe of PROFILE.timeframes)for(const mirror of [false,true]){
 const side=mirror?'LONG':'SHORT';
 for(const offset of [-3600000,0,3600000])test(`allTF real timeline TP ${timeframe} ${side} offset=${offset}`,()=>{
  const x=fixture(timeframe,mirror,offset),{life,record}=x.enter();assert.equal(record.state,'READY',record.reason);
  assert.equal(record.ready.htf.htfCloseAt,Math.floor(x.frame.closeAt/(PROFILE.htf[timeframe]==='D'?86400000:Number(PROFILE.htf[timeframe])*60000))*(PROFILE.htf[timeframe]==='D'?86400000:Number(PROFILE.htf[timeframe])*60000));
  const result=x.replay(record.ready,[x.fill(record.ready),x.exit(record.ready,'TP')]);
  assert.equal(result.state,'CLOSED');assert.equal(result.reason,'TP');assert.ok(result.accounting.netPnl>0);assert.equal(result.entry.exchangeFillAt,result.entry.fillAt+offset);
  life.applyPaper(record.key,result);assert.equal(life.store.read().records[record.key].state,'CLOSED');assert.equal(Object.keys(life.store.read().outbox).length,1);
  assert.equal(life.process('SYNTHETIC',x.frame,x.input(),{mode:'scheduled'}).state,'CLOSED');
 });
 for(const kind of ['historical-cancel','stage5','replacement','suppression','no-data-retry','late','gap','backfill','first-invalid','SL','TIMEOUT','fault-beforeCommit','fault-afterCommit'])for(const offset of (['first-invalid','TIMEOUT'].includes(kind)?[-3600000,0,3600000]:[0]))test(`allTF critical ${kind} ${timeframe} ${side} offset=${offset}`,()=>{
  const x=fixture(timeframe,mirror,offset),l=x.life(),i=x.input();
  if(kind==='historical-cancel'){
   const f=copy(x.frame),levels=x.enter().record.ready;
   const bar=f.barsSinceP2[0];if(x.long)bar.low=Math.min(bar.low,levels.S);else bar.high=Math.max(bar.high,levels.S);
   const r=l.process('SYNTHETIC',f,i,{mode:'scheduled'});assert.equal(r.state,'CANCELLED');assert.equal(r.reason,'HISTORICAL_LEVEL_TOUCHED');noReady(l);return;
  }
  if(['stage5','replacement','suppression'].includes(kind)){
   const missing={...i,quote:null};assert.equal(x.enter(l,missing).record.state,'WAITING');
   const f=copy(x.next());assert.equal(f.context?.structureId,x.c.structureId,'continuation keeps same real structure before injected fault');
   if(kind==='stage5'){f.context=null;f.rawEarly.stage=5;}
   if(kind==='replacement')f.rawEarly.structureId+='-replaced';
   if(kind==='suppression')f.armed=true;
   l.process('SYNTHETIC',f,x.input(f),{mode:'scheduled'});const r=Object.values(l.store.read().records)[0];assert.equal(r.state,'CANCELLED');noReady(l);return;
  }
  if(kind==='no-data-retry'){
   assert.equal(x.enter(l,{...i,quote:null}).record.state,'WAITING');
   const f=x.next();const r=x.enter(l,x.input(f),f).record;assert.equal(r.state,'READY',r.reason);assert.equal(r.attempts.length,2);
   assert.deepEqual(r.attempts.map(a=>a.status),['NO_DATA','READY']);assert.equal(Object.keys(l.store.read().outbox).length,1);return;
  }
  if(kind==='late'){const r=x.enter(l,{...i,decisionAt:x.c.t0+60001,exchangeNow:x.c.t0+60001}).record;assert.equal(r.state,'NO_REPLAY_ENTRY');assert.equal(r.reason,'LATE_FIRST_PROCESSING');noReady(l);return;}
  if(kind==='backfill'){const r=l.process('SYNTHETIC',x.frame,i,{mode:'backfill'});assert.equal(r.state,'NO_REPLAY_ENTRY');noReady(l);return;}
  if(kind==='gap'){
   x.enter(l,{...i,quote:null});const f=x.next(2);assert.equal(f.context?.structureId,x.c.structureId,'gap must retain original real structure');assert.equal(f.context?.ok,true);const r=x.enter(l,x.input(f),f).record;assert.equal(r.state,'NO_REPLAY_ENTRY');assert.equal(r.reason,'GAP_BACKFILL');noReady(l);return;
  }
  if(kind.startsWith('fault-')){
   const phase=kind.slice(6);const store=new MemoryResearchStore({fault:p=>{if(p===phase)throw Error('E2E_INJECTED')}}),life=x.life(store);
   assert.throws(()=>x.enter(life),/E2E_INJECTED/);assert.equal(store.healthy,false);assert.equal(life.pendingOutbox(i.decisionAt).length,0);
   assert.equal(Object.keys(store.read().outbox).length,phase==='afterCommit'?1:0);assert.throws(()=>x.enter(life),/STORE_UNHEALTHY/);
   store.fault=null;store.restore(store.read(),{verified:true});const r=x.enter(life).record;assert.equal(r.state,'READY');assert.equal(Object.keys(store.read().outbox).length,1);return;
  }
  const {record}=x.enter(l);assert.equal(record.state,'READY',record.reason);const ready=record.ready;
  const fill=x.fill(ready),exit=x.exit(ready,kind==='first-invalid'?'TP':kind);
  const quotes=kind==='first-invalid'?[{...fill,error:'injected first quote failure'},{...fill,receivedAt:fill.receivedAt+1000,quoteAt:fill.quoteAt+1000},exit]:[fill,exit];
  const result=x.replay(ready,quotes);assert.equal(result.state,kind==='first-invalid'?'MISSED':'CLOSED');
  assert.equal(result.reason,kind==='first-invalid'?'QUOTE_ERROR':kind);
  if(kind==='first-invalid')assert.equal(result.entry,null);
  if(kind==='SL'){assert.ok(result.accounting.netPnl<0);assert.equal(result.exit.X,exit[x.long?'bid':'ask']*(x.long ? .9995 : 1.0005));assert.notEqual(result.exit.X,ready.S);}
  if(kind==='TIMEOUT'){assert.equal(result.exit.exchangeExitAt,ready.maxExitAt+5000);assert.equal(result.exit.timeoutDelayMs,5000);}
  l.applyPaper(record.key,result);assert.equal(l.store.read().records[record.key].state,result.state);assert.equal(Object.keys(l.store.read().outbox).length,1);
 });
}

for(const timeframe of PROFILE.timeframes)for(const mirror of [false,true])test(`allTF future HTF excluded ${timeframe} ${mirror?'LONG':'SHORT'}`,()=>{
 const x=fixture(timeframe,mirror,3600000),i=x.input(),base=x.enter().record;
 assert.equal(base.state,'READY');
 const duration=PROFILE.htf[timeframe]==='D'?86400000:Number(PROFILE.htf[timeframe])*60000;
 const time=i.htfBars.at(-1).time+duration;
 assert.ok(time+duration>x.frame.closeAt,'injected HTF interval is not closed at decision');
 const poison=x.long?1:999;i.htfBars.push({time,open:poison,close:poison,high:poison+1,low:poison*.9});
 const result=x.enter(x.life(),i).record;assert.equal(result.state,'READY',result.reason);assert.deepEqual(result.ready.htf,base.ready.htf);
});
