// Optional exact-data replay only. Called by reproduce.py after SHA256 validation.
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [base,patched,data]=process.argv.slice(2);
const bars=JSON.parse(readFileSync(data,'utf8')),tf=7200000;
assert.equal(bars.length,2500);assert.equal(bars[0].time,Date.parse('2026-05-20T06:00:00Z'));assert.equal(bars.at(-1).time,Date.parse('2026-12-14T12:00:00Z'));
const id='3:-1:1797134400000:1797177600000:1797213600000';
// UTC 14 Dec 10/12/14.
const expectedCloses=['2026-12-14T10:00:00Z','2026-12-14T12:00:00Z','2026-12-14T14:00:00Z'].map(Date.parse);
const output={kind:'exact-XRP-before-after-no-entry-or-PnL',structureId:id,versions:{}};
for(const [name,dir] of [['baseline',base],['patched',patched]]){
 const {buildResearchTimeline}=await import(pathToFileURL(dir+'/research-structure.mjs'));
 const full=buildResearchTimeline(bars,{timeframe:'120',tick:1e-8});
 const traces=[];
 for(const closeAt of expectedCloses){
  const prefix=bars.filter(b=>b.time+tf<=closeAt),timeline=buildResearchTimeline(prefix,{timeframe:'120',tick:1e-8});
  const frame=timeline.frames.at(-1);assert.equal(frame.closeAt,closeAt);assert.equal(frame.rawEarly?.structureId,id);assert.deepEqual(frame,full.frames[prefix.length-1]);
  traces.push({closeAt,raw:frame.rawEarly,context:frame.context,prefixInvariant:true});
 }
 output.versions[name]=traces;
}
console.log(JSON.stringify(output,null,2));
