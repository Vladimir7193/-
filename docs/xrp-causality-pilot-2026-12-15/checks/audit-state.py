"""Read private state locally; output only allowlisted audit evidence. Never copy raw state.
Usage: python3 audit-state.py /private/path/state.json > state-result.json
No network, dependencies or state modification. Outbox contents are not inspected/exported.
"""
import hashlib,json,sys,collections,datetime
from pathlib import Path
p=Path(sys.argv[1]); raw=p.read_bytes(); d=json.loads(raw)
assert isinstance(d,dict) and set(d)=={'version','seen','outbox','results'}
r=d['results']; assert all(isinstance(x,dict) for x in r)
fid='3:-1:1797134400000:1797177600000:1797213600000'
stage3=sorted((x for x in r if x['stage']==3),key=lambda x:x['observedAt'])
f=[x for x in r if x['symbol']=='XRPUSDT' and str(x['timeframe'])=='120' and x['side']=='SHORT' and x['stage']==3]
assert len(f)==1 and f[0]['structureId']==fid
x=f[0]; assert stage3[0]['key']==x['key']
assert x['observedAt']==1797270402536 and x['detectedAt']==1797235200000
assert x['anchors']==[{'time':1797134400000,'price':0.7951,'kind':1},{'time':1797177600000,'price':0.7783,'kind':-1},{'time':1797213600000,'price':0.7933,'kind':1}]
keys=[x['key'] for x in r]
assert len(set(keys))==len(keys) and all(k in d['seen'] for k in keys)
def utc(t): return datetime.datetime.fromtimestamp(t/1000,datetime.timezone.utc).isoformat()
summary={'sourceSha256':hashlib.sha256(raw).hexdigest(),'sourceBytes':len(raw),'schemaVersion':d['version'],'rootFields':sorted(d),'counts':{'seen':len(d['seen']),'outbox':len(d['outbox']),'results':len(r),'stage3':len(stage3)},'resultTimeframes':dict(sorted(collections.Counter(str(x['timeframe']) for x in r).items())),'resultObservationRangeUTC':[utc(min(x['observedAt'] for x in r)),utc(max(x['observedAt'] for x in r))],'resultKeysUnique':True,'allResultKeysPresentInSeen':True,'fixed':{k:x[k] for k in ['symbol','timeframe','side','stage','structureId','anchors','detectedAt','observedAt','lastSeenAt','candleCloseAt','active','fibRatio','fibPrice','distancePct','fibAnchors']},'fixedStage3Rank':1,'tiedEarliestStage3Count':sum(a['observedAt']==stage3[0]['observedAt'] for a in stage3),'absentProvenance':['config','installed source identity','Node version','tick size','clock offset/RTT','OHLC arrays/coverage','original pilot trace'],'scope':'Snapshot results-only identity verification; not market replay, not source authenticity or settings proof; no outbox text exported.'}
print(json.dumps(summary,ensure_ascii=False,indent=2))
