import test from 'node:test';
import assert from 'node:assert/strict';
import {freezeContext,buildResearchTimeline} from './research-structure.mjs';
import {pivotAt,fibLevels,atrSeries} from './engine.mjs';
const tf=900000;
function suppliedRawFixture(i2=240) {
 const bars=Array.from({length:i2+4},(_,i)=>{const c=100+10*Math.sin(i*Math.PI/30)+i*.01;return{time:i*tf,open:c,close:c,high:c+1,low:c-1}});
 let ph,pl;for(let i=0;i<i2;i++){ph=pivotAt(bars,i,10,10,1)||ph;pl=pivotAt(bars,i,10,10,-1)||pl;}
 const levels=fibLevels(ph,pl),L=levels.find(l=>l.ratio===.5).price;
 bars[i2]={time:i2*tf,open:L+1,close:L+1,high:L+2,low:L};
 bars[i2-20].high=L+10;bars[i2-40].low=L-10;
 const raw={side:'LONG',stage:3,structureId:'supplied-unit-raw',pivotTime:i2*tf,pivotPrice:L,anchors:[{time:(i2-40)*tf,price:L-10,kind:-1},{time:(i2-20)*tf,price:L+10,kind:1},{time:i2*tf,price:L,kind:-1}]};
 return {bars,raw,i2};
}
const freeze=f=>freezeContext(f.bars,f.raw,{timeframe:'15',tick:.01,firstAvailableAt:(f.i2+4)*tf});
test('frozen Fib/ATR uses safety-eligible pre-p2 prefix and known 10th-right availability',()=>{
 const f=suppliedRawFixture(),c=freeze(f);assert.ok(c.ok,JSON.stringify(c));
 assert.equal(c.atrThrough,(f.i2-1)*tf);assert.equal(c.A,atrSeries(f.bars.slice(0,f.i2-1),14).at(-1));
 assert.ok(c.fibAnchors.highAvailableAt<=c.preTouchCutoff);assert.ok(c.fibAnchors.lowAvailableAt<=c.preTouchCutoff);
 assert.ok(c.ratio>0&&c.ratio<1);assert.equal(c.w,Math.min(.2*c.A,.25*c.D));
 assert.equal(c.t0,(f.i2+4)*tf);
 const changed=structuredClone(f);for(let i=f.i2+1;i<changed.bars.length;i++)changed.bars[i]={...changed.bars[i],high:1e8,close:1000,open:1000,low:.001};
 changed.bars.push(...Array.from({length:30},(_,j)=>({time:(f.i2+4+j)*tf,open:1000,close:1000,high:1e9,low:.001})));
 assert.deepEqual(freeze(changed),c);
 // Current p2 OHLC cannot change A or the pre-touch Fib grid.
 changed.bars[f.i2].high+=1e6;const other=freeze(changed);assert.equal(other.A,c.A);assert.deepEqual(other.levels,c.levels);
 f.bars[0].close=999;f.raw.anchors[0].price=999;assert.notEqual(c.anchors[0].price,999);
});
test('warmup exact 199 rejects, 200 accepted for context construction',()=>{
 const a=freeze(suppliedRawFixture(200));assert.equal(a.reason,'NO_DATA_WARMUP');
 const b=freeze(suppliedRawFixture(201));assert.notEqual(b.reason,'NO_DATA_WARMUP');
});
test('unconfirmed stage3 and stage5 never produce eligible context',()=>{
 const f=suppliedRawFixture();assert.equal(freezeContext(f.bars,f.raw,{timeframe:'15',tick:.01,firstAvailableAt:(f.i2+3)*tf}).reason,'UNCONFIRMED_PIVOT');
 f.raw.stage=5;assert.equal(freeze(f).reason,'NOT_STAGE3');
});
test('missing pre-touch Fib cannot be revived by future extremum',()=>{
 const bars=Array.from({length:245},(_,i)=>({time:i*tf,open:100+i,close:100+i,high:101+i,low:99+i}));
 const raw={stage:3,side:'LONG',structureId:'no-fib',pivotTime:240*tf,pivotPrice:339,anchors:[{time:200*tf,price:299,kind:-1},{time:220*tf,price:321,kind:1},{time:240*tf,price:339,kind:-1}]};
 const opts={timeframe:'15',tick:.01,firstAvailableAt:244*tf};assert.equal(freezeContext(bars,raw,opts).reason,'NO_PRETOUCH_FIB');
 bars.push(...Array.from({length:50},(_,j)=>({time:(245+j)*tf,open:400,close:400,high:1000+j,low:1})));
 assert.equal(freezeContext(bars,raw,opts).reason,'NO_PRETOUCH_FIB');
});
test('endpoints excluded from nearest zone even when p2 equals endpoint',()=>{
 const f=suppliedRawFixture(),c=freeze(f);f.raw.pivotPrice=c.levels[0].price;const out=freeze(f);assert.ok(out.ratio>0&&out.ratio<1);assert.equal(out.reason,'OUTSIDE_PRETOUCH_ZONE');
});
test('timeline rejects gaps and non-UTC alignment before calculation',()=>{
 const {bars}=suppliedRawFixture();assert.throws(()=>buildResearchTimeline(bars.slice(1).map((b,i)=>i===3?{...b,time:b.time+1}:b),{timeframe:'15',tick:.01}));
 assert.throws(()=>buildResearchTimeline(bars.filter((_,i)=>i!==40),{timeframe:'15',tick:.01}));
});

test('Fib mathematical midpoint ties choose smaller ratio, real displacement does not tie',()=>{
 const f=suppliedRawFixture(),c=freeze(f),a=c.levels.find(l=>l.ratio===.5),b=c.levels.find(l=>l.ratio===.618);
 f.raw.pivotPrice=(a.price+b.price)/2;
 assert.equal(freeze(f).ratio,.5);
 const direction=Math.sign(b.price-a.price);f.raw.pivotPrice+=direction*1e-8;
 assert.equal(freeze(f).ratio,.618);
});
