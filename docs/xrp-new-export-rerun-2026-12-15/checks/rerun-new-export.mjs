// Explicit NEW-EXPORT paired XRP replay. Does not weaken original exact-data runner.
// Usage: node rerun-new-export.mjs BASELINE_DIR FIXED_DIR BASE_BARS OUTPUT
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [baseline,fixed,data,out]=process.argv.slice(2),bytes=readFileSync(data),hash=createHash('sha256').update(bytes).digest('hex');
assert.equal(hash,'fb47e7a360e27896c97c3e60184a4cf81a490407e70ad6ba274632c6c1984bbf','new-export SHA required');
const bars=JSON.parse(bytes),tf=7200000,id='3:-1:1797134400000:1797177600000:1797213600000';
assert.equal(bars.length,2500);assert.equal(bars[0].time,Date.parse('2026-05-20T06:00:00Z'));assert.equal(bars.at(-1).time,Date.parse('2026-12-14T12:00:00Z'));
const closes=['2026-12-14T10:00:00Z','2026-12-14T12:00:00Z','2026-12-14T14:00:00Z'].map(Date.parse);
const output={kind:'NEW_EXPORT_PAIRED_RERUN_NOT_ORIGINAL',baseSha256:hash,originalBaseSha256:'a40acc13eeda0290aed199196e309dbdec50699d01bf6e99928d799db38340d8',structureId:id,scenario:{tick:1e-8,source:'shipped defaults, not installed-runtime proof',window:'fixed 2500 bars, prefixes 2498/2499/2500, not rolling',entryReadyFillPnl:'NOT_CALCULATED'},versions:{}};
for(const [name,dir] of [['baseline',baseline],['fixed',fixed]]){
 const {buildResearchTimeline}=await import(pathToFileURL(dir+'/research-structure.mjs'));
 const {atrSeries,fibLevels,pivotAt}=await import(pathToFileURL(dir+'/engine.mjs'));
 const full=buildResearchTimeline(bars,{timeframe:'120',tick:1e-8}),traces=[];
 for(const closeAt of closes){
  const prefix=bars.filter(b=>b.time+tf<=closeAt),timeline=buildResearchTimeline(prefix,{timeframe:'120',tick:1e-8}),frame=timeline.frames.at(-1);
  assert.equal(frame.closeAt,closeAt);assert.equal(frame.rawEarly?.structureId,id);assert.deepEqual(frame,full.frames[prefix.length-1]);
  const c=frame.context,cut=c.preTouchCutoff,safety=name==='fixed'?2500:0,eligible=prefix.filter(b=>b.time+tf+safety<=cut);
  assert.equal(c.A,atrSeries(eligible,14).at(-1));assert.equal(c.atrThrough,eligible.at(-1).time+tf);
  let high=null,low=null;for(let i=0;i<eligible.length;i++){high=pivotAt(eligible,i,10,10,1)||high;low=pivotAt(eligible,i,10,10,-1)||low;}
  assert.deepEqual(c.levels,fibLevels(high,low));assert.deepEqual(c.fibAnchors.high,high);assert.deepEqual(c.fibAnchors.low,low);
  const confirmations={high:eligible[high.idx+10].time+tf,low:eligible[low.idx+10].time+tf};
  if(name==='fixed'){
   assert.equal(c.eligibleBarCount,eligible.length);assert.equal(c.atrAvailableAt,c.atrThrough+2500);assert.ok(c.atrAvailableAt<=cut);
   for(const side of ['high','low']){assert.equal(c.fibAnchors[side+'ConfirmationCloseAt'],confirmations[side]);assert.equal(c.fibAnchors[side+'AvailableAt'],confirmations[side]+2500);assert.ok(c.fibAnchors[side+'AvailableAt']<=cut);}
  }
  traces.push({closeAt,prefixBarCount:prefix.length,raw:frame.rawEarly,armed:frame.armed,active:frame.active,context:c,prefixInvariant:true,oracle:{eligibleBarCount:eligible.length,lastEligibleOpen:eligible.at(-1).time,confirmationCloses:confirmations,atrAndFibPrefixMatch:true}});
 }
 output.versions[name]=traces;
}
for(let i=0;i<3;i++)assert.deepEqual(output.versions.baseline[i].raw,output.versions.fixed[i].raw);
writeFileSync(out,JSON.stringify(output,null,2)+'\n');
for(const [name,traces] of Object.entries(output.versions)){let c=traces[0].context;console.log(JSON.stringify({version:name,closes:traces.map(x=>new Date(x.closeAt).toISOString()),reason:c.reason,A:c.A,L:c.L,ratio:c.ratio,w:c.w,distance:Math.abs(c.pivotPrice-c.L),distanceInWidths:Math.abs(c.pivotPrice-c.L)/c.w,atrThrough:new Date(c.atrThrough).toISOString(),fibAnchors:c.fibAnchors,eligibleBarCount:traces[0].oracle.eligibleBarCount},null,2));}
