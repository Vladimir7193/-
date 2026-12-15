"""Read-only descriptive audit of scanner state; stdlib only, no external calls.
Usage: python inspect_state.py INPUT_JSON OUTPUT_REPORT_JSON
Does not export raw message text or credentials.
"""
import collections
import datetime as dt
import json
import re
import statistics
import sys


def utc(value):
    return dt.datetime.fromtimestamp(value / 1000, dt.timezone.utc).isoformat()


def distribution(values):
    return dict(collections.Counter(map(str, values)))


def numeric(values):
    values = sorted(values)
    if not values:
        return {}
    return {"n": len(values), "min": values[0], "median": statistics.median(values), "max": values[-1]}


def timerange(values):
    return {"min": utc(min(values)), "max": utc(max(values))} if values else {}


def main(source, destination):
    with open(source) as f:
        data = json.load(f)
    results, outbox, seen = data['results'], data['outbox'], data['seen']
    rmap = {r['key']: r for r in results}
    rk, ok, sk = set(rmap), {o['key'] for o in outbox}, set(seen)
    report = {
        'source': source,
        'version': data['version'],
        'root': {k: {'type': type(v).__name__, 'length': len(v) if isinstance(v, (list, dict, str)) else None} for k, v in data.items()},
        'schema': {name: {k: {'present': sum(k in r for r in rows), 'types': distribution(type(r[k]).__name__ for r in rows if k in r)} for k in sorted(set().union(*(r.keys() for r in rows)))} for name, rows in [('results', results), ('outbox', outbox)]},
        'key_counts': {'results_unique': len(rk), 'outbox_unique': len(ok), 'seen_unique': len(sk), 'results_and_outbox': len(rk & ok), 'results_and_seen': len(rk & sk), 'outbox_and_seen': len(ok & sk), 'outbox_not_results': len(ok-rk), 'results_not_outbox': len(rk-ok), 'outbox_not_seen': len(ok-sk), 'seen_not_results': len(sk-rk)},
        'results': {k: distribution(r[k] for r in results) for k in ['side', 'stage', 'timeframe', 'active', 'fibRatio']},
        'outbox': {k: distribution(o.get(k) for o in outbox) for k in ['state', 'attempts']},
        'time_ranges': {},
    }
    report['results']['symbols_count'] = len({r['symbol'] for r in results})
    report['results']['symbols_top15'] = dict(collections.Counter(r['symbol'] for r in results).most_common(15))
    report['results']['timeframe_side_stage'] = distribution(f"{r['timeframe']}|{r['side']}|{r['stage']}" for r in results)
    report['results']['active_by_stage'] = distribution(f"{r['stage']}|{r['active']}" for r in results)
    report['results']['anchor_lengths'] = distribution(len(r['anchors']) for r in results)
    report['results']['fib_level_lengths'] = distribution(len(r['fibLevels']) for r in results)
    report['results']['structure_ids_unique'] = len({r['structureId'] for r in results})
    report['results']['symbol_timeframe_structure_unique'] = len({(r['symbol'], r['timeframe'], r['structureId']) for r in results})
    report['results']['symbol_timeframe_side_pivot_unique'] = len({(r['symbol'], r['timeframe'], r['side'], r['pivotTime']) for r in results})
    report['results']['distancePct'] = numeric([r['distancePct'] for r in results])
    for name, rows, fields in [('results', results, ['pivotTime', 'detectedAt', 'observedAt', 'lastSeenAt', 'candleCloseAt']), ('outbox', outbox, ['createdAt', 'nextTry', 'sentAt'])]:
        for k in fields:
            report['time_ranges'][name+'.'+k] = timerange([r[k] for r in rows if k in r])
    report['time_deltas_seconds'] = {
        'results_observed_minus_detected': numeric([(r['observedAt']-r['detectedAt'])/1000 for r in results]),
        'results_observed_minus_pivot': numeric([(r['observedAt']-r['pivotTime'])/1000 for r in results]),
        'outbox_sent_minus_created': numeric([(o['sentAt']-o['createdAt'])/1000 for o in outbox if 'sentAt' in o]),
        'matched_created_minus_observed': numeric([(o['createdAt']-rmap[o['key']]['observedAt'])/1000 for o in outbox if o['key'] in rmap]),
        'matched_created_minus_detected': numeric([(o['createdAt']-rmap[o['key']]['detectedAt'])/1000 for o in outbox if o['key'] in rmap]),
    }
    report['outbox']['text_unique'] = len({o['text'] for o in outbox})
    report['outbox']['text_line_counts'] = distribution(len(o['text'].splitlines()) for o in outbox)
    report['outbox']['text_stage_descriptions'] = distribution(o['text'].splitlines()[1] for o in outbox if len(o['text'].splitlines()) > 1)
    report['outbox']['text_headers_timeframes'] = distribution(o['text'].splitlines()[0].split(' · ')[2] for o in outbox)
    report['outbox']['sent_with_sentAt'] = sum(o['state']=='sent' and 'sentAt' in o for o in outbox)
    report['outbox']['uncertain_without_sentAt'] = sum(o['state']=='uncertain' and 'sentAt' not in o for o in outbox)
    report['outbox']['all_nextTry_equal_createdAt'] = all(o['nextTry']==o['createdAt'] for o in outbox)
    report['outbox']['matched_stage'] = distribution(rmap[o['key']]['stage'] for o in outbox if o['key'] in rmap)
    report['checks'] = {
        'keys_valid_json_arrays': all(isinstance(json.loads(k), list) for k in rk | ok | sk),
        'result_key_matches_fields': all(json.loads(r['key']) == [r['symbol'],r['timeframe'],r['side'],r['stage'],r['structureId'],r['pivotTime']] for r in results),
        'detected_before_observed_count': sum(r['detectedAt']<r['observedAt'] for r in results),
        'detected_on_timeframe_grid_count': sum(r['detectedAt']%(int(r['timeframe'])*60000)==0 for r in results),
        'lastSeen_before_observed_count': sum(r['lastSeenAt']<r['observedAt'] for r in results),
        'pivot_after_observed_count': sum(r['pivotTime']>r['observedAt'] for r in results),
        'sent_before_created_count': sum(o.get('sentAt',o['createdAt'])<o['createdAt'] for o in outbox),
    }
    parsed_text_times = []
    for o in outbox:
        match = re.search(r'Обнаружено: ([^\n]+)', o['text'])
        if match:
            stamp = round(dt.datetime.fromisoformat(match.group(1).replace('Z', '+00:00')).timestamp()*1000)
            parsed_text_times.append((o, stamp))
    report['checks']['text_detected_timestamp_parsed'] = len(parsed_text_times)
    report['checks']['text_detected_equals_createdAt'] = sum(t==o['createdAt'] for o,t in parsed_text_times)
    report['checks']['text_detected_equals_result_detectedAt'] = sum(t==rmap[o['key']]['detectedAt'] for o,t in parsed_text_times if o['key'] in rmap)
    report['results']['without_outbox_observed_range'] = timerange([r['observedAt'] for r in results if r['key'] not in ok])
    report['results']['without_outbox_before_first_created'] = sum(r['key'] not in ok and r['observedAt']<min(o['createdAt'] for o in outbox) for r in results)
    pivot_groups = collections.defaultdict(list)
    for r in results:
        pivot_groups[(r['symbol'],r['timeframe'],r['side'],r['pivotTime'])].append(r)
    report['results']['repeated_pivot_groups'] = sum(len(v)>1 for v in pivot_groups.values())
    report['results']['repeated_pivot_group_sizes'] = distribution(len(v) for v in pivot_groups.values() if len(v)>1)
    report['results']['repeated_pivot_stage_combinations'] = distribution(','.join(map(str,sorted(r['stage'] for r in v))) for v in pivot_groups.values() if len(v)>1)
    with open(destination, 'w') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main(*sys.argv[1:])
