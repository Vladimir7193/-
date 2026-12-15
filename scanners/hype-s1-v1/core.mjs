import {applyEvent,initialState,validateConfig} from './s1-engine.mjs';
export const TF=15000, PARENT=900000, CCI_TF=420000;
export const RULES='auto-preliminary-v1: HTF15m strict pivots4/3; running p2; LTF1/1; line2-4 close; CCI20 typical regular divergence2/2';
const bucket=(t,tf)=>Math.floor(t/tf)*tf;
export function normalizeTrade(x,symbol) {
 const t=Number(x.T??x.time??Number(x.timestamp)*1000), price=Number(x.p??x.price), size=Number(x.v??x.size),id=String(x.i??x.execId??x.trdMatchID??'');
 if(!Number.isFinite(t)||!Number.isSafeInteger(Math.round(t))||t<0||!Number.isFinite(price)||price<=0||!Number.isFinite(size)||size<0||!id||id.length>160||(x.symbol&&x.symbol!==symbol)||(x.s&&x.s!==symbol)) throw Error('INVALID_TRADE');
 return {id,t:Math.round(t),price,size};
}
export function validateTrades(rows) {
 const ids=new Map();
 for(const r of rows){ const old=ids.get(r.id);if(old&&JSON.stringify(old)!==JSON.stringify(r))throw Error('TRADE_CONFLICT');ids.set(r.id,r); }
 return [...ids.values()].sort((a,b)=>a.t-b.t);
}
export function aggregate(bars,tf) {
 if(!bars.length)return null;
 const start=bucket(bars.at(-1).time,tf), w=bars.filter(b=>b.time>=start);
 if(w.length!==tf/TF||w[0].time!==start||w.some((b,i)=>b.time!==start+i*TF))return null;
 return {time:start,open:w[0].open,high:Math.max(...w.map(b=>b.high)),low:Math.min(...w.map(b=>b.low)),close:w.at(-1).close,volume:w.reduce((a,b)=>a+(b.volume||0),0)};
}
export function cciValues(bars,period=20) {
 const tp=bars.map(b=>(b.high+b.low+b.close)/3);
 return tp.map((x,i)=>{if(i<period-1)return null;const w=tp.slice(i-period+1,i+1),mean=w.reduce((a,b)=>a+b)/period,mad=w.reduce((a,b)=>a+Math.abs(b-mean),0)/period;return mad? (x-mean)/(.015*mad):0;});
}
export function divergence(bars,side) {
 const vals=cciValues(bars), low=side==='LONG', p=[];
 for(let i=2;i<bars.length-2;i++)if(vals[i]!==null&&[-2,-1,1,2].every(d=>low?bars[i].low<bars[i+d].low:bars[i].high>bars[i+d].high))p.push(i);
 if(p.length<2)return 'unknown';const [a,b]=p.slice(-2);
 return (low?bars[b].low<bars[a].low&&vals[b]>vals[a]:bars[b].high>bars[a].high&&vals[b]<vals[a])?'present':'absent';
}
export class Engine {
 constructor(symbol='HYPEUSDT') {
  this.symbol=symbol; this.cfg=validateConfig({instrument:symbol,venue:'Bybit-linear',priceType:'last',assumptionsLabel:RULES,leftBars:1,rightBars:1,maxPatternBars:240,minSwingPrice:0,breakoutBufferPrice:0,strictOverlap:true,allowTruncation:false});
  this.s=initialState();this.bars=[];this.parent=[];this.cci=[];this.hp=[];this.events=[];this.signals=[];this.candidate=null;this.serial=0;this.lastClosed=null;this.seeded=false;this.runningP2=null;
 }
 seed(bars,at) {if(this.parent.length||this.bars.length)return;this.parent=bars.slice(-300);this.seeded=true;this.rebuildPivots(at);}
 rebuildPivots(at) {
  this.hp=[];
  for(let i=4;i<this.parent.length-3;i++) {
   const b=this.parent[i],w=this.parent.slice(i-4,i+4),hi=w.every(x=>x===b||x.high<b.high),lo=w.every(x=>x===b||x.low>b.low);
   if(hi===lo)continue;const p={time:b.time,price:hi?b.high:b.low,kind:hi?1:-1,knownAt:at};const prev=this.hp.at(-1);
   if(!prev||prev.kind!==p.kind)this.hp.push(p);else if(p.kind*(p.price-prev.price)>0)this.hp[this.hp.length-1]=p;
  }
  this.hp=this.hp.slice(-4);
 }
 emit(e) {this.events.push(e); if(e.type==='S1_EXPERIMENTAL_CONFIRMATION')this.signals.push({...e,symbol:this.symbol,rules:RULES});}
 feed(type,data,at) {
  const event={id:`${this.symbol}:${++this.serial}`,type,instrument:this.symbol,venue:'Bybit-linear',priceType:'last',availableAt:Math.max(at,this.s.clock),...data};
  const r=applyEvent(this.s,this.cfg,event);this.s=r.state;r.outputs.forEach(e=>this.emit(e));
  // Dedup is at durable raw-input boundary; retain bounded derived state, not raw history.
  if(Object.keys(this.s.seen).length>1000)this.s.seen={};
  for(const [id,c] of Object.entries(this.s.candidates))if(id!==this.candidate?.id&&c.status!=='watching')delete this.s.candidates[id];
 }
 gap(from,to,at,reason) {
  if(this.candidate&&this.s.candidates[this.candidate.id]?.status==='watching')this.feed('cancel',{candidateId:this.candidate.id,reason:'DATA_GAP'},at);
  this.candidate=null;this.parent=[];this.hp=[];this.bars=[];this.cci=[];this.seeded=false;this.runningP2=null;this.lastClosed=null;
  this.s.bars=[];this.s.pivots=[];this.s.lastBarTime=null;this.s.segment++;
  this.emit({type:'DATA_GAP',symbol:this.symbol,from,to,knownAt:at,reason});
 }
 bar(b,at,mode='live') {
  if(this.lastClosed!==null&&b.time<=this.lastClosed)throw Error('OLD_BAR');
  if(this.lastClosed!==null&&b.time!==this.lastClosed+TF)this.gap(this.lastClosed+TF,b.time,at,'MISSING_15S');
  this.lastClosed=b.time;this.bars.push(b);this.bars=this.bars.slice(-Math.max(PARENT/TF*2,500));
  const cb=aggregate(this.bars,CCI_TF);
  if(cb&&this.cci.at(-1)?.time!==cb.time){this.cci.push(cb);this.cci=this.cci.slice(-120);}
  const pb=aggregate(this.bars,PARENT);
  if(pb&&this.parent.at(-1)?.time!==pb.time){this.parent.push(pb);this.parent=this.parent.slice(-300);this.rebuildPivots(at);}
  // Frozen p0/p1 from confirmed parent pivots; p2 is running extreme AFTER p1.
  const [p0,p1]=this.hp.slice(-2);
  if(p0&&p1&&b.time>=p1.time+PARENT) {
   const side=p1.kind===1?'LONG':'SHORT',d=side==='LONG'?1:-1;
   const anchor=`${p0.time}/${p1.time}`;
   if(this.runningP2?.anchor!==anchor){
    const hist=this.parent.filter(x=>x.time>=p1.time+PARENT);
    const oldPrice=hist.length?(d===1?Math.min(...hist.map(x=>x.low)):Math.max(...hist.map(x=>x.high))):null;
    this.runningP2={anchor,price:oldPrice,bar:null};
   }
   const observed=d===1?b.low:b.high;
   if(this.runningP2.price===null||d*(observed-this.runningP2.price)<0){this.runningP2.price=observed;this.runningP2.bar=b;}
   const after=this.runningP2.bar?[this.runningP2.bar]:[];
   if(after.length){ const extreme=after.reduce((a,x)=>d*( (d===1?x.low:x.high)-(d===1?a.low:a.high))<0?x:a),price=d===1?extreme.low:extreme.high;
    const valid=d*(price-p0.price)>0&&d*(p1.price-price)>0;
    const signature=`${p0.time}/${p1.time}/${extreme.time}/${price}`;
    if(valid&&this.candidate?.signature!==signature) {
     if(this.candidate&&this.s.candidates[this.candidate.id]?.status==='watching')this.feed('cancel',{candidateId:this.candidate.id,reason:'PRELIMINARY_UPDATED'},at);
     const id=`auto:${p0.time}:${p1.time}:${extreme.time}:${++this.serial}`;
     this.candidate={id,signature};
     this.feed('candidate',{candidateId:id,side,p2Price:price,windowStart:extreme.time,windowEnd:extreme.time+TF,searchStart:Math.max(0,b.time-240*TF),matchTolerancePrice:0,invalidationPrice:p0.price,expiresAt:at+80*PARENT,provenance:{kind:'auto_preliminary',availabilityModel:mode==='live'?'actual_capture':'modelled',sourceRef:`parent:${p0.time}/${p1.time}`,indicatorVersion:RULES,settingsRef:'fixed-rules-v1'}},at);
    } else if(!valid&&this.candidate&&this.s.candidates[this.candidate.id]?.status==='watching') {this.feed('cancel',{candidateId:this.candidate.id,reason:'PARENT_INVALIDATED'},at);this.candidate=null;}
   }
  }
  if(this.candidate&&this.s.candidates[this.candidate.id]?.status==='watching')this.feed('cci',{candidateId:this.candidate.id,timeframeMs:CCI_TF,status:divergence(this.cci,this.s.candidates[this.candidate.id].input.side),throughCloseAt:this.cci.at(-1)?this.cci.at(-1).time+CCI_TF:0,methodRef:'CCI20 typical; strict price pivots2/2; regular last-two; optional'},at);
  const before=this.signals.length;
  this.feed('bar',b,at);
  for(const x of this.signals.slice(before))x.mode=mode;
 }
 drain(){const x=this.events;this.events=[];return x;}
}
export class Stream {
 constructor(symbol,engine=new Engine(symbol)){this.symbol=symbol;this.engine=engine;this.lastId=null;this.lastTrade=null;this.current=null;this.startAt=null;this.seen=new Map();this.lastAt=0;}
 batch(rows,at,mode='live') {
  const trades=validateTrades(rows);if(!trades.length)return;
  let fresh;
  if(this.lastId===null){this.startAt=bucket(trades[0].t,TF)+TF;fresh=trades;}
  else {
   const overlap=trades.findIndex(x=>x.id===this.lastId);
   if(overlap<0){this.engine.gap(this.lastTrade,trades[0].t,at,'REST_WINDOW_NO_OVERLAP');this.current=null;this.startAt=bucket(trades[0].t,TF)+TF;fresh=trades;}
   else fresh=trades.slice(overlap+1);
  }
  for(const tr of trades){const old=this.seen.get(tr.id);if(old&&JSON.stringify(old)!==JSON.stringify(tr))throw Error('TRADE_CONFLICT');}
  for(const tr of fresh) {
   if(tr.t<this.startAt)continue;
   const time=bucket(tr.t,TF);
   if(this.current&&time<this.current.time)throw Error('LATE_TRADE');
   if(this.current&&time>this.current.time){this.engine.bar(this.current,mode==='live'?at:this.current.time+TF,mode);this.current=null;}
   if(!this.current)this.current={time,open:tr.price,high:tr.price,low:tr.price,close:tr.price,volume:tr.size};
   else {this.current.high=Math.max(this.current.high,tr.price);this.current.low=Math.min(this.current.low,tr.price);this.current.close=tr.price;this.current.volume+=tr.size;}
  }
  for(const tr of trades)this.seen.set(tr.id,tr);while(this.seen.size>4000)this.seen.delete(this.seen.keys().next().value);
  this.lastId=trades.at(-1).id;this.lastTrade=trades.at(-1).t;this.lastAt=at;
 }
}
