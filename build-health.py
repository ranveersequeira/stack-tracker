#!/usr/bin/env python3
"""Turn the Samsung Health + Fitbit exports into one small health-data.json (private: git-ignored).
Run: python3 build-health.py   then import the file on health.html."""
import csv, glob, json, sys
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

csv.field_size_limit(10**9)
ROOT = Path(__file__).parent
SAM = ROOT / 'samsung'
FIT = ROOT / 'Fitbit' / 'Google Health'
HFD = FIT / 'Health Fitness Data_GoogleData'
PA = FIT / 'Physical Activity_GoogleData'
IST = timedelta(hours=5, minutes=30)  # shortcut: one fixed timezone, read the offset columns if you log data abroad


def sam(name):
    """Samsung CSVs have a junk first line; drop the long column prefixes."""
    with open(next(SAM.glob(f'com.samsung.{name}.2*.csv')), encoding='utf-8-sig', newline='') as f:
        f.readline()
        return [{(k or '').rsplit('.', 1)[-1]: v for k, v in r.items()} for r in csv.DictReader(f)]


def fit(*paths):
    for p in sorted(paths):
        with open(p, encoding='utf-8-sig', newline='') as f:
            yield from csv.DictReader(f)


def local(ts):
    return datetime.fromisoformat(ts.replace('Z', '')[:19]) + IST


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def union(iv):
    """Total minutes covered by possibly overlapping (start, end) intervals."""
    total, end = 0, None
    for a, b in sorted(iv):
        if end is None or a > end:
            total, end = total + (b - a).total_seconds(), b
        elif b > end:
            total, end = total + (b - end).total_seconds(), b
    return round(total / 60)


def main_sleep(sessions, gap=timedelta(minutes=90)):
    """Drop overlapping duplicates (first wins), join pieces split by a short wake-up,
    and return {wake_date: longest block}. Each session: start, end, asleep, deep, rem."""
    kept = []
    for s in sessions:
        if all(s['end'] <= k['start'] or s['start'] >= k['end'] for k in kept):
            kept.append(dict(s))
    blocks = []
    for s in sorted(kept, key=lambda s: s['start']):
        if blocks and s['start'] - blocks[-1]['end'] <= gap:
            b = blocks[-1]
            b['end'] = s['end']
            b['asleep'] += s['asleep']
            for k in ('deep', 'rem'):
                b[k] = None if b[k] is None or s[k] is None else b[k] + s[k]
        else:
            blocks.append(s)
    nights = {}
    for b in blocks:
        d = b['end'].date().isoformat()
        if 120 <= b['asleep'] <= 840 and (d not in nights or b['asleep'] > nights[d]['asleep']):
            nights[d] = b  # outside 2-14 h is a nap or a forgotten timer
    return nights


def sleeps():
    stages = defaultdict(lambda: defaultdict(float))
    for r in sam('health.sleep_stage'):
        stages[r['sleep_id']][r['stage']] += (local(r['end_time']) - local(r['start_time'])).total_seconds() / 60
    own, copied = [], []
    for r in sam('shealth.sleep'):
        a, b, st = local(r['start_time']), local(r['end_time']), stages.get(r['datauuid'])
        if st:  # 40001 awake, 40002 light, 40003 deep, 40004 REM
            s = dict(asleep=st['40002'] + st['40003'] + st['40004'], deep=st['40003'], rem=st['40004'])
        else:
            s = dict(asleep=(b - a).total_seconds() / 60 * (num(r['efficiency']) or 100) / 100, deep=None, rem=None)
        (copied if 'fitbit' in r['pkg_name'] else own).append(dict(start=a, end=b, **s))
    for r in fit(*HFD.glob('UserSleeps_*.csv')):
        copied.append(dict(start=local(r['sleep_start']), end=local(r['sleep_end']),
                           asleep=num(r['minutes_asleep']) or 0, deep=None, rem=None))
    return main_sleep(own + copied)


SAM_EX = {'1001': 'Walk', '1002': 'Run', '15002': 'Strength', '15005': 'Walk', '13001': 'Hike',
          '11007': 'Cycling', '6003': 'Racket sports', '16002': 'Skiing'}
RACKET = ('racket sports', 'badminton', 'pickleball', 'tennis')


def exercises():
    out = [(local(r['start_time']), local(r['end_time']), SAM_EX.get(r['exercise_type'], 'Other')) for r in sam('shealth.exercise')]
    for r in fit(*HFD.glob('UserExercises_*.csv')):
        n = r['activity_name'].lower()
        if 'scooter' in n:  # transport, not training
            continue
        # Fitbit re-labels Samsung's weight-machine sessions as plain "Workout"
        kind = ('Strength' if 'strength' in n or 'workout' in n else 'Walk' if 'walk' in n else 'Run' if 'run' in n else
                'Racket sports' if n in RACKET else 'Other' if n == 'activity' else r['activity_name'])
        out.append((local(r['exercise_start']), local(r['exercise_end']), kind))
    out = [e for e in out if e[1] > e[0]]
    named = [e for e in out if e[2] != 'Other']
    # an "Other" that overlaps a named session is the same workout synced through the second app
    return named + [e for e in out if e[2] == 'Other' and all(e[1] <= n[0] or e[0] >= n[1] for n in named)]


def labs():
    out = []
    for r in sam('shealth.phr.health_record'):
        i = r['json_record']
        j = json.loads((SAM / 'jsons/com.samsung.shealth.phr.health_record' / i[0] / i).read_text())
        for e in (json.loads(j) if isinstance(j, str) else j)['entry']:
            x = e['resource']
            q, rng = x.get('valueQuantity') or {}, (x.get('referenceRange') or [{}])[0]
            # numbers in valueQuantity; words ("Present$$") sit in the unit, "-$$" means the scan found nothing
            words = q.get('unit', '').split('$$')[0].strip(' -')
            if q.get('value') is None and not words:
                continue
            number = q.get('value') is not None
            out.append(dict(name=x['code']['coding'][0]['display'], value=q['value'] if number else words, unit=q.get('unit', '') if number else '',
                            lo=(rng.get('low') or {}).get('value'), hi=(rng.get('high') or {}).get('value'),
                            date=datetime.strptime(x['meta']['lastUpdated'], '%b %d, %Y').date().isoformat()))
    return out


def build():
    days = defaultdict(dict)

    def put(d, k, v, nd=1):
        if v is not None:
            days[d][k] = round(v, nd) if nd else round(v)

    for r in sam('shealth.step_daily_trend'):
        if r['source_type'] == '-2':  # -2 = Samsung's own de-duplicated total of all devices
            put(r['day_time'][:10], 'steps', num(r['count']), 0)
    for d, s in sleeps().items():
        put(d, 'sleep', s['asleep'] / 60, 2)
        # hours after 18:00, so a 23:30 bedtime (5.5) and 00:30 (6.5) average correctly
        put(d, 'bed', ((s['start'] - timedelta(hours=18)).hour * 60 + s['start'].minute) / 60, 2)
        put(d, 'wake', s['end'].hour + s['end'].minute / 60, 2)
        if s['deep']:
            put(d, 'deep', s['deep'], 0)
        if s['rem']:
            put(d, 'rem', s['rem'], 0)
    for r in sam('shealth.vitality_score'):
        d = r['day_time'][:10]
        for k, c in (('shr', 'shr_value'), ('shrv', 'shrv_value')):
            if (num(r[c]) or -1) > 0:
                put(d, k, num(r[c]))
    for folder, col, key in (('Daily Resting Heart Rate', 'beats per minute', 'rhr'),
                             ('Daily Heart Rate Variability', 'average heart rate variability milliseconds', 'hrv'),
                             ('Daily Vo2 Max', 'daily vo2 max value', 'vo2'),
                             ('Daily Respiratory Rate', 'breaths per minute', 'resp')):
        for r in fit(*(PA / folder).glob('*.csv')):
            if r['data source'] == 'Google Health App':  # Fitbit's own figures, not copies from other apps
                put(r['timestamp'][:10], key, num(r[col]))
    for r in fit(*(PA / 'Daily Oxygen Saturation').glob('*.csv')):
        if r['data source'].startswith('Fitbit'):
            put(r['timestamp'][:10], 'spo2f', num(r['average percentage']))
    for r in sam('shealth.tracker.oxygen_saturation'):
        # overnight readings only; below 80 average is a loose watch, not a person
        if r['tag_id'] == '31301' and (num(r['spo2']) or 0) >= 80:
            put(local(r['end_time']).date().isoformat(), 'spo2s', num(r['spo2']))
    for r in fit(*(PA / 'Cardio Acute Chronic Workload Ratio').glob('*.csv')):
        put(r['timestamp'][:10], 'acwr', num(r['ratio']), 2)
    for r in fit(*(PA / 'Active Zone Minutes').glob('*.csv')):
        d = local(r['timestamp']).date().isoformat()
        days[d]['azm'] = days[d].get('azm', 0) + round(num(r['total minutes']) or 0)
    weights = defaultdict(list)
    for r in sam('health.weight'):
        weights[local(r['start_time']).date().isoformat()].append((num(r['weight']), num(r['body_fat']), num(r['skeletal_muscle_mass'])))
    for d, w in weights.items():
        mid = lambda i: (lambda v: v[len(v) // 2] if v else None)(sorted(x[i] for x in w if x[i]))
        for i, k in enumerate(('kg', 'fat', 'muscle')):
            put(d, k, mid(i))
    ex = defaultdict(lambda: defaultdict(list))
    for a, b, kind in exercises():
        ex[a.date().isoformat()][kind].append((a, b))
    for d, kinds in ex.items():
        days[d]['ex'] = {k: union(v) for k, v in kinds.items()}
    protein = defaultdict(float)
    for r in sam('health.nutrition'):
        protein[local(r['start_time']).date().isoformat()] += num(r['protein']) or 0
    for d, p in protein.items():
        if p:
            put(d, 'protein', p, 0)
    bp = [dict(month=r['date'][:7], level=r['classification']) for r in fit(*(PA / 'general_BloodPressureAssessment').glob('*.csv'))]
    prof = {r['key']: r for r in sam('health.user_profile')}
    first = '2024-03-31'
    return dict(v=1, days={d: days[d] for d in sorted(days) if d >= first and days[d]}, labs=labs(), bp=bp,
                height=num(prof['height']['float_value']), born=int(prof['birth_date']['text_value'][:4]))


def test():
    t = lambda s: datetime.fromisoformat(s)
    s = lambda a, b, m, deep=10: dict(start=t(a), end=t(b), asleep=m, deep=deep, rem=20)
    n = main_sleep([s('2026-01-01T23:00', '2026-01-02T03:00', 230), s('2026-01-02T03:40', '2026-01-02T06:00', 130),
                    s('2026-01-01T23:05', '2026-01-02T05:55', 400), s('2026-01-02T14:00', '2026-01-02T16:30', 140)])
    assert list(n) == ['2026-01-02'] and n['2026-01-02']['asleep'] == 360 and n['2026-01-02']['deep'] == 20
    assert union([(t('2026-01-01T10:00'), t('2026-01-01T11:00')), (t('2026-01-01T10:30'), t('2026-01-01T11:30'))]) == 90


if __name__ == '__main__':
    test()
    if 'test' not in sys.argv:
        out = ROOT / 'health-data.json'
        out.write_text(json.dumps(build(), separators=(',', ':')))
        print(f'wrote {out} ({out.stat().st_size // 1024} KB)')
