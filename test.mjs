import assert from 'node:assert/strict';
import { addDays, sleepHours, streak, okEntry, unmarkedPast, topReasons, avgSleep } from './logic.js';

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
console.log('all tests passed');
