import test from 'node:test';
import assert from 'node:assert/strict';
import {freezeContext,preTouchEligible} from './research-structure.mjs';
import {atrSeries,pivotAt,fibLevels} from './engine.mjs';
import {PROFILE} from './research-profile.mjs';

test('exchange close boundary: 0/-2499 excluded, -2500/-2501 included; no local clock input',()=>{
 const p2=1800000000000;
 for(const [delta,want] of [[0,false],[-1,false],[-2499,false],[-2500,true],[-2501,true]])assert.equal(preTouchEligible(p2+delta,p2),want,`${delta}`);
 for(const n of [NaN,Infinity,-Infinity,undefined])assert.equal(preTouchEligible(n,p2),false);
 // An adapter must normalize provider last-ms close to open+TF first.
 // Neither the nominal boundary nor boundary-1 is eligible at p2.open.
 assert.equal(preTouchEligible(p2-1,p2),false);
});
function fixture(timeframe,side,{n=240,missingPair=false}={}){
 const tf=Number(timeframe)*60000;
 const bars=Array.from({length:n+4},(_,i)=>({time:i*tf,open:100,close:100,high:101,low:99}));
 if(!missingPair){bars[100].high=180;bars[130].low=50;}
 // Confirmation of both these new extrema requires the bar closing at p2.open.
 // Run them separately (same candle cannot be both non-overridden pivots).
 const isLong=side==='LONG';bars[n-11][isLong?'low':'high']=isLong?30:200;
 bars[n-1]={...bars[n-1],high:120,low:80,close:110};
 const raw={stage:3,side,structureId:`unit-${side}-${timeframe}`,pivotTime:n*tf,pivotPrice:150,anchors:[{time:100*tf,price:180,kind:isLong?-1:1},{time:130*tf,price:50,kind:isLong?1:-1},{time:n*tf,price:150,kind:isLong?-1:1}]};
 return {bars,raw,n,tf,timeframe};
}
const freeze=f=>freezeContext(f.bars,f.raw,{timeframe:f.timeframe,tick:1e-8,firstAvailableAt:(f.n+4)*f.tf});
for(const timeframe of PROFILE.timeframes)for(const side of ['LONG','SHORT']){
 test(`${timeframe} ${side}: shared eligible prefix excludes boundary ATR and unconfirmed Fib, falls back`,()=>{
  const f=fixture(timeframe,side),c=freeze(f),prefix=f.bars.slice(0,f.n-1);
  assert.equal(c.eligibleBarCount,f.n-1);assert.equal(c.atrThrough,(f.n-1)*f.tf);assert.equal(c.A,atrSeries(prefix,14).at(-1));
  assert.notEqual(c.A,atrSeries(f.bars.slice(0,f.n),14).at(-1));
  let ph=null,pl=null;for(let i=0;i<prefix.length;i++){ph=pivotAt(prefix,i,10,10,1)||ph;pl=pivotAt(prefix,i,10,10,-1)||pl;}
  assert.deepEqual(c.levels,fibLevels(ph,pl));assert.equal(c.fibAnchors.high.time,100*f.tf);assert.equal(c.fibAnchors.low.time,130*f.tf);
  for(const k of ['high','low']){assert.equal(c.fibAnchors[k+'AvailableAt'],c.fibAnchors[k+'ConfirmationCloseAt']+2500);assert.ok(c.fibAnchors[k+'AvailableAt']<=c.preTouchCutoff);}
  assert.ok(c.atrAvailableAt<=c.preTouchCutoff);assert.equal(c.safetyMs,2500);
  // Alter every unsafe bar, including boundary-closing bar, p2 and future.
  // Frozen A/levels/zone/availability must not change; p2 OHLC metadata may.
  const changed=structuredClone(f);for(let i=f.n-1;i<changed.bars.length;i++)changed.bars[i]={...changed.bars[i],high:1e8,low:.001,close:1000,open:1000};
  const d=freeze(changed);for(const k of ['A','L','ratio','D','w','levels','fibAnchors','atrThrough','atrAvailableAt','reason'])assert.deepEqual(d[k],c[k],k);
 });
 test(`${timeframe} ${side}: no older eligible Fib pair cannot borrow boundary confirmation`,()=>{
  const f=fixture(timeframe,side,{missingPair:true});assert.equal(freeze(f).reason,'NO_PRETOUCH_FIB');
 });
 test(`${timeframe} ${side}: warmup counts eligible 199/200, not closed-at-p2 bars`,()=>{
  const a=fixture(timeframe,side,{n:200});assert.equal(freeze(a).reason,'NO_DATA_WARMUP');
  const b=fixture(timeframe,side,{n:201});assert.notEqual(freeze(b).reason,'NO_DATA_WARMUP');
 });
}
