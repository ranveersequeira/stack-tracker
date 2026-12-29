import assert from 'node:assert/strict';
import { addDays, sleepHours, streak, okEntry, unmarkedPast, topReasons, avgSleep } from './logic.js';
import { METRICS, clock, buckets, summary, priorities, labRows, planNotes } from './health-logic.js';

assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(addDays('2026-03-01', -1), '2026-02-28');
assert.equal(sleepHours('23:30', '06:30'), 7);
assert.equal(sleepHours('01:00', '07:15'), 6.3);
assert.equal(sleepHours(null, '07:00'), null);

const days = {
  '2026-12-15': { items: { gym: { s: 'done' } } },
  '2026-12-16': { items: { gym: { s: 'skipped', r: 'Rest day' } } },
  '2026-12-17': { items: { gym: { s: 'done' }, whey: { s: 'delayed', r: 'No time' } }, slept: '23:00', wake: '07:00' },
};
const gymOk = d => okEntry(d?.items?.gym);
assert.equal(streak(days, '2026-12-18', gymOk), 3, 'pending today keeps streak, rest day counts');
assert.equal(streak({ ...days, '2026-12-18': { items: { gym: { s: 'done' } } } }, '2026-12-18', gymOk), 4);
assert.equal(streak(days, '2026-12-19', gymOk), 0, 'a fully missed day breaks it');

const past = unmarkedPast(days, '2026-12-18', '2026-12-16', [{ id: 'gym' }, { id: 'whey' }, { id: 'walk', added: '2026-12-17' }]);
assert.deepEqual(past, [{ date: '2026-12-16', id: 'whey' }, { date: '2026-12-17', id: 'walk' }], 'new item not flagged before it was added');

assert.deepEqual(topReasons(days, '2026-12-18'), [['No time', 1]]);
assert.equal(avgSleep(days, '2026-12-18'), 8);
// Health history page
const hd = {};
for (let i = 0; i < 120; i++) hd[addDays('2026-01-01', i)] = { steps: i % 2 ? 1000 : 9000, sleep: 6, bed: i % 2 ? 5 : 7, rhr: i < 113 ? 60 : 68, hrv: i < 113 ? 50 : 35, ...(i % 7 < 2 && { ex: { Strength: 45 } }) };
const metric = id => METRICS.find(m => m.id === id), end = Object.keys(hd).at(-1);
assert.equal(clock(5.5), '23:30');
assert.equal(clock(6.25), '00:15');
const wk = buckets(hd, metric('steps'), addDays(end, -20), 'week');
assert.equal(wk.length, 3);
assert.equal(buckets(hd, metric('steps'), '2026-01-01', 'month').length, 4);
assert.equal(buckets(hd, metric('kg'), addDays(end, -20), 'week')[0].v[0], null, 'no data is a gap, not zero');
assert.ok(Math.abs(summary(hd, metric('lifts')).now - 2) < .01, 'two lifting days a week reads as 2');
assert.equal(summary(hd, metric('rhr')).level, 'bad', 'heart rate is judged against own baseline');
assert.equal(summary(hd, metric('kg')), null);
const hot = { days: hd, labs: [], bp: [{ level: 'HIGH' }], height: 170 };
assert.equal(planNotes(hot).length, 4, 'plan waits for the easy week and the cuff check');
assert.equal(planNotes({ ...hot, bp: [] }).length, 3);
assert.equal(summary(hd, metric('cardio')).now, 0);
assert.equal(priorities(hot)[2].title, 'Add regular cardio', 'zero sessions still counts as a gap');
const pr = priorities({ days: hd, labs: [], bp: [{ month: '2026-04', level: 'HIGH' }], height: 170 }).map(p => p.title);
assert.match(pr[0], /cuff/);
assert.match(pr[1], /easy week/);
assert.ok(pr.length <= 7 && !pr.some(t => /Lift twice/.test(t)), 'habits already on target are not listed');
assert.deepEqual(labRows([{ name: 'A', value: 5, unit: '', lo: 1, hi: 10, date: '2026-01-01' }, { name: 'A', value: 11, unit: '', lo: 1, hi: 10, date: '2026-02-01' }]), [['A', '11 ', '5', '1–10', '! Outside range']]);
console.log('all tests passed');
