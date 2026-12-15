#!/usr/bin/env python3
"""Offline structural audit of scanner candles.zip. No extraction, network or replay.
Usage: python3 audit_candles_zip.py /path/candles.zip > coverage.json
"""
import collections
import datetime as dt
import hashlib
import json
import math
import re
import sys
import zipfile

def utc(ms):
    return dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).isoformat()

path = sys.argv[1]
rows = []
with zipfile.ZipFile(path) as z:
    entries = z.infolist()
    for info in entries:
        if info.is_dir():
            continue
        match = re.fullmatch(r'candles/(.+)_(15|60|120|240)\.json', info.filename)
        if not match:
            raise ValueError('Unexpected archive entry: ' + info.filename)
        symbol, tf = match.groups()
        step = int(tf) * 60_000
        data = json.loads(z.read(info))
        times = [r['time'] for r in data]
        diffs = [b-a for a,b in zip(times,times[1:])]
        issues = collections.Counter()
        for r in data:
            if set(r) != {'time','open','high','low','close','volume'}:
                issues['unexpected_keys'] += 1
            if any(not isinstance(r.get(k),(int,float)) or not math.isfinite(r[k]) for k in ('time','open','high','low','close','volume')):
                issues['invalid_numeric'] += 1
                continue
            if not (0 < r['low'] <= min(r['open'],r['close']) <= max(r['open'],r['close']) <= r['high']):
                issues['invalid_ohlc'] += 1
            if r['volume'] < 0:
                issues['negative_volume'] += 1
            if r['time'] % step:
                issues['unaligned_time'] += 1
        rows.append(dict(path=info.filename,symbol=symbol,tf_minutes=int(tf),bytes=info.file_size,
                         compressed_bytes=info.compress_size,bars=len(data),first_ms=min(times),last_ms=max(times),
                         first_utc=utc(min(times)),last_open_utc=utc(max(times)),
                         duplicate_times=len(times)-len(set(times)),nonincreasing=sum(d<=0 for d in diffs),
                         nonstandard_steps=sum(d!=step for d in diffs),
                         missing_slots=sum(max(0,d//step-1) for d in diffs),issues=dict(issues)))
out = dict(archive_sha256=hashlib.file_digest(open(path,'rb'),'sha256').hexdigest(),
           archive_entries=len(entries),files=len(rows),uncompressed_bytes=sum(i.file_size for i in entries),
           symbols=sorted(set(r['symbol'] for r in rows)),
           aggregate=dict(bars=sum(r['bars'] for r in rows),
                          duplicate_times=sum(r['duplicate_times'] for r in rows),
                          nonstandard_steps=sum(r['nonstandard_steps'] for r in rows),
                          missing_slots=sum(r['missing_slots'] for r in rows)),
           files_detail=rows)
json.dump(out,sys.stdout,indent=2)
print()
