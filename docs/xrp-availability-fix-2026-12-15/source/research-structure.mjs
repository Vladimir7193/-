import {observeCandles,pivotAt,fibLevels,atrSeries} from './engine.mjs';
import {PROFILE,timeframeMs,finitePositive,clone} from './research-profile.mjs';

/** Exchange epoch-ms model availability; closeAt is the bar boundary, not last trade/ms.
 * No local clock or actual receive timestamp is inferred here. */
export function preTouchEligible(closeAt,p2OpenAt){
 return Number.isFinite(closeAt)&&Number.isFinite(p2OpenAt)&&closeAt+PROFILE.safetyMs<=p2OpenAt;
}

/** Prefix-only context. Input bars are closed historical observations, NOT quotes. */
export function freezeContext(bars,raw,{timeframe,tick,firstAvailableAt}){
 const tf=timeframeMs(timeframe);
 if(!finitePositive(tick)||!Number.isFinite(firstAvailableAt))throw new TypeError('tick/firstAvailableAt required');
 const base={strategyVersion:PROFILE.strategyVersion,timeframe,tf,tick,side:raw?.side,stage:raw?.stage,structureId:raw?.structureId,pivotTime:raw?.pivotTime,firstStructureAvailableAt:firstAvailableAt};
 const reject=reason=>({...base,ok:false,reason});
 if(!raw||raw.stage!==3||!['LONG','SHORT'].includes(raw.side)||raw.anchors?.length!==3)return reject('NOT_STAGE3');
 const indices=raw.anchors.map(a=>bars.findIndex(b=>b.time===a.time));
 if(indices.some(i=>i<0)||indices.some((i,j)=>j&&i<=indices[j-1]))return reject('NO_DATA_ANCHORS');
 const [i0,i1,i2]=indices;
 if(!bars[i2+PROFILE.rightBars])return reject('NO_DATA_CONFIRMATION');
 const t0=bars[i2+PROFILE.rightBars].time+tf;
 if(t0>firstAvailableAt)return reject('UNCONFIRMED_PIVOT');
 // Same prefix for warmup, Fib confirmations and ATR seed/updates.
 // p2.time is its candle OPEN, not an intrabar touch timestamp.
 const before=bars.filter(b=>preTouchEligible(b.time+tf,bars[i2].time));
 if(before.length<PROFILE.warmupBars)return {...reject('NO_DATA_WARMUP'),t0};
 let ph=null,pl=null;
 for(let i=0;i<before.length;i++){
  ph=pivotAt(before,i,PROFILE.fibPivotLen,PROFILE.fibPivotLen,1)||ph;
  pl=pivotAt(before,i,PROFILE.fibPivotLen,PROFILE.fibPivotLen,-1)||pl;
 }
 const levels=fibLevels(ph,pl),A=atrSeries(before,PROFILE.atrLen).at(-1);
 if(!finitePositive(A))return {...reject('NO_DATA_ATR'),t0};
 if(levels.length!==6)return {...reject('NO_PRETOUCH_FIB'),t0};
 // Compare with a scale-aware floating error bound, not raw subtraction.
 // Mathematical midpoints can have unequal binary distances by a few ulps.
 const internal=levels.filter(l=>l.ratio>0&&l.ratio<1).sort((a,b)=>a.ratio-b.ratio);
 const epsilon=8*Number.EPSILON*Math.max(1,Math.abs(raw.pivotPrice),...levels.map(l=>Math.abs(l.price)));
 let near=internal[0];
 for(const candidate of internal.slice(1))if(Math.abs(candidate.price-raw.pivotPrice)<Math.abs(near.price-raw.pivotPrice)-epsilon)near=candidate;
 const distances=levels.filter(l=>l.ratio!==near.ratio).map(l=>Math.abs(l.price-near.price)).filter(d=>d>0);
 const D=Math.min(...distances),w=Math.min(PROFILE.zoneAtr*A,PROFILE.zoneSpacing*D);
 if(!finitePositive(D)||!finitePositive(w))return {...reject('DEGENERATE_FIB'),t0};
 const highConfirmationCloseAt=before[ph.idx+PROFILE.fibPivotLen].time+tf;
 const lowConfirmationCloseAt=before[pl.idx+PROFILE.fibPivotLen].time+tf;
 const frozen={...base,t0,p0:clone(bars[i0]),p1:clone(bars[i1]),p2:clone(bars[i2]),p2CloseAt:bars[i2].time+tf,anchors:clone(raw.anchors),pivotPrice:raw.pivotPrice,A,L:near.price,ratio:near.ratio,D,w,levels:clone(levels),fibAnchors:{high:clone(ph),low:clone(pl),highConfirmationCloseAt,lowConfirmationCloseAt,highAvailableAt:highConfirmationCloseAt+PROFILE.safetyMs,lowAvailableAt:lowConfirmationCloseAt+PROFILE.safetyMs},availabilityRule:'closeAt+safetyMs<=p2OpenAt',safetyMs:PROFILE.safetyMs,eligibleBarCount:before.length,atrAvailableAt:before.at(-1).time+tf+PROFILE.safetyMs,atrThrough:before.at(-1).time+tf,preTouchCutoff:bars[i2].time};
 return {...frozen,ok:Math.abs(raw.pivotPrice-near.price)<=w,reason:Math.abs(raw.pivotPrice-near.price)<=w?'ZONE_OK':'OUTSIDE_PRETOUCH_ZONE'};
}

/** Every closed-bar frame, including rejected/raw events; no networking/timers. */
export function buildResearchTimeline(bars,{timeframe,tick}){
 const tf=timeframeMs(timeframe);
 if(!finitePositive(tick))throw new TypeError('tick required');
 for(let i=0;i<bars.length;i++)if(!Number.isInteger(bars[i].time)||bars[i].time<0||bars[i].time%tf!==0||(i&&bars[i].time-bars[i-1].time!==tf))throw new TypeError('contiguous aligned UTC bars required');
 const frames=[],contexts=new Map(),firstFull=new Map();
 const legacy=observeCandles(bars,{mintick:tick},snapshot=>{
  const {barIndex:i,bar,rawEarly:raw,legacyCandidate}=snapshot,closeAt=bar.time+tf;
  if(legacyCandidate&&!firstFull.has(legacyCandidate.structureId))firstFull.set(legacyCandidate.structureId,closeAt);
  if(raw?.stage===3&&!contexts.has(raw.structureId))contexts.set(raw.structureId,freezeContext(bars.slice(0,i+1),raw,{timeframe,tick,firstAvailableAt:closeAt}));
  const context=raw?.stage===3?clone(contexts.get(raw.structureId)):null;
  if(context)context.firstFullMatchAt=firstFull.get(raw.structureId)??null;
  const p2Idx=raw?bars.findIndex(b=>b.time===raw.pivotTime):-1;
  frames.push({barIndex:i,timeframe,tf,closeAt,bar:clone(bar),rawEarly:clone(raw),armed:snapshot.armed,active:snapshot.active,legacyCandidate:clone(legacyCandidate),context,barsSinceP2:p2Idx>=0?bars.slice(p2Idx+1,i+1).map(b=>({...clone(b),closeAt:b.time+tf})):[]});
 });
 return {frames,contexts:[...contexts.values()].map(clone),legacy};
}
