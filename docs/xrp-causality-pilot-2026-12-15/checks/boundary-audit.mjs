// Read-only characterization of PR2. No patched production logic.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]);
const {freezeContext}=await import(pathToFileURL(root+'/research-structure.mjs'));
const {pivotAt,atrSeries}=await import(pathToFileURL(root+'/engine.mjs'));
const tf=7200000,i2=240;
const bars=Array.from({length:244},(_,i)=>({time:i*tf,open:100,close:100,high:101,low:99}));
bars[180].high=180;bars[210].low=50;bars[229].high=200;bars[240].high=150;
const raw={stage:3,side:'SHORT',structureId:'supplied-boundary-unit-fixture-not-XRP',pivotTime:i2*tf,pivotPrice:150,anchors:[{time:180*tf,price:180,kind:1},{time:210*tf,price:50,kind:-1},{time:i2*tf,price:150,kind:1}]};
const c=freezeContext(bars,raw,{timeframe:'120',tick:1e-8,firstAvailableAt:244*tf});
assert.equal(c.fibAnchors.high.time,229*tf);
assert.equal(c.fibAnchors.highAvailableAt,c.preTouchCutoff);
assert.equal(c.atrThrough,c.preTouchCutoff);
assert.equal(c.A,atrSeries(bars.slice(0,i2),14).at(-1));
assert.ok(c.fibAnchors.highAvailableAt+2500>c.preTouchCutoff);
const safeBefore=bars.filter(b=>b.time+tf+2500<=i2*tf);
let high=null,low=null;
for(let i=0;i<safeBefore.length;i++){high=pivotAt(safeBefore,i,10,10,1)||high;low=pivotAt(safeBefore,i,10,10,-1)||low;}
assert.equal(high.time,180*tf);assert.equal(low.time,210*tf);
const changed=structuredClone(bars);for(let i=i2+1;i<changed.length;i++)changed[i].high=1e9;
assert.deepEqual(freezeContext(changed,raw,{timeframe:'120',tick:1e-8,firstAvailableAt:244*tf}),c);
console.log(JSON.stringify({kind:'synthetic-characterization-NOT-XRP-replay',current:{highTime:c.fibAnchors.high.time,highCloseAt:c.fibAnchors.highAvailableAt,atrThrough:c.atrThrough,preTouchCutoff:c.preTouchCutoff,A:c.A,reason:c.reason},referenceEligibilityOnly:{barCount:safeBefore.length,lastCloseAt:safeBefore.at(-1).time+tf,highTime:high.time,lowTime:low.time,A:atrSeries(safeBefore,14).at(-1)},assertions:'PASS',logicModified:false},null,2));
