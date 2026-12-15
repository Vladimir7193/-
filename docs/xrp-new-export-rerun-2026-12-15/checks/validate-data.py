#!/usr/bin/env python3
"""Validate new PR4 export, not recovered original; no network access."""
from pathlib import Path
import json,hashlib,math,datetime,argparse
root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--retrieval',type=Path,default=root/'source/repo/docs/xrp-availability-fix-2026-12-15/retrieval');p.add_argument('--output',type=Path,default=root/'results/data-validation.json');args=p.parse_args();src=args.retrieval;status=json.loads((src/'retrieval-status.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
iso=lambda t:datetime.datetime.fromtimestamp(t/1000,datetime.timezone.utc).isoformat()
report={'kind':'NEW_EXPORT_VALIDATION_NOT_ORIGINAL','checks':{},'raw':{}}
for req in status['requests']:
 p=src/(req['name']+'-response.json');raw=json.loads(p.read_text());h=sha(p)
 assert h==req['sha256'];assert raw['retCode']==0
 assert raw['result']['symbol']=='XRPUSDT';assert str(raw['result']['category'])=='linear'
 rows=raw['result']['list'];assert len(rows)==req['barCount'];assert all(len(r)>=6 for r in rows)
 assert all(int(rows[i][0])>int(rows[i+1][0]) for i in range(len(rows)-1))
 report['raw'][req['name']]={'sha256':h,'count':len(rows),'retCode':raw['retCode'],'symbol':raw['result']['symbol'],'category':raw['result']['category']}
for name,ms,n,raw_names in [('base',7200000,2500,['base-1','base-2','base-3']),('daily',86400000,200,['daily'])]:
 p=src/(name+'-bars.json');bars=json.loads(p.read_text());assert len(bars)==n;assert sha(p)==status[name]['sha256']
 rawrows=sum([json.loads((src/(r+'-response.json')).read_text())['result']['list'] for r in raw_names],[])
 normalized=sorted([dict(zip(['time','open','high','low','close','volume'],[int(r[0]),*map(float,r[1:6])])) for r in rawrows],key=lambda b:b['time'])
 assert normalized==bars,'normalization mismatch'
 for i,b in enumerate(bars):
  assert set(b)=={'time','open','high','low','close','volume'}
  assert isinstance(b['time'],int) and b['time']>=0 and b['time']%ms==0
  assert all(isinstance(b[k],(float,int)) and not isinstance(b[k],bool) and math.isfinite(b[k]) for k in ['open','high','low','close','volume'])
  assert min(b[k] for k in ['open','high','low','close'])>0 and b['volume']>=0
  assert b['low']<=min(b['open'],b['close'])<=max(b['open'],b['close'])<=b['high']
  if i:assert b['time']-bars[i-1]['time']==ms
 assert bars[0]['time']==status[name]['firstOpen'] and bars[-1]['time']==status[name]['lastOpen']
 report['checks'][name]={'sha256':sha(p),'count':n,'firstOpen':iso(bars[0]['time']),'lastOpen':iso(bars[-1]['time']),'lastNominalClose':iso(bars[-1]['time']+ms),'alignedContiguous':True,'ohlcvValid':True,'rawNormalizationMatches':True}
report['originalBaseSha256']=status['expectedBaseSha256'];report['matchesOriginal']=report['checks']['base']['sha256']==status['expectedBaseSha256'];assert not report['matchesOriginal']
report['suitability']={'narrowPairedFibAtrZoneRerun':True,'fullHistoricalFeedOrQuoteReplay':False,'daily':'200 contiguous D1 bars; last close 2026-12-14 00:00 UTC, before p2; not needed by freezeContext','missing':'Original byte-identical export/normalizer; actual receipt times; installed config; historical executable quotes/tick/clock evidence'}
args.output.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
