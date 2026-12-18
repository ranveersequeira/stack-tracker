// Pure logic (no DOM) so it can be tested with `node test.mjs`.
// To change your stack, edit ITEMS — order here is the order on screen.
export const ITEMS = [
  { id: 'isabgol', name: 'Isabgol', when: 'Morning, 30 min before breakfast',
    tip: '1 tsp in a full glass of water, then drink one more glass. Keeps you full (fewer cravings = easier fat loss). Keep it ~2 h away from other supplements/medicines — fibre can reduce their absorption.' },
  { id: 'creatine', name: 'Creatine', when: 'Same time every day (any time)',
    tip: '3–5 g monohydrate daily, rest days too. Timing barely matters, consistency does. Drink plenty of water.' },
  { id: 'gym', name: 'Gym', when: 'Your workout slot',
    tip: 'Lift with progressive overload (add a rep or a bit of weight each week). This is what keeps muscle while you are in a calorie deficit. Planned rest day? Tap Skip → "Rest day" — it will not break your streak.' },
  { id: 'whey', name: 'Whey', when: 'Within 1–2 h after gym',
    tip: '1 scoop ≈ 25 g protein. Aim for ~1.6–2.2 g protein per kg body weight per day. On rest days use it to hit that target.' },
  { id: 'fishoil', name: 'Fish oil', when: 'With lunch or dinner',
    tip: 'Take with a meal that has some fat — absorbs better and avoids fishy burps.' },
  { id: 'magnesium', name: 'Magnesium', when: '30–60 min before bed',
    tip: 'Glycinate form is easiest on the stomach. Supports sleep and recovery — and sleep is where fat loss + muscle gain actually happens.' },
];

export const REASONS = ['Forgot', 'No time', 'Ran out', 'Traveling', 'Not feeling well', 'Ate out', 'Rest day'];
export const DONE = '__done';

const pad = n => String(n).padStart(2, '0');
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dateKey(new Date(y, m - 1, d + n)); };

// Hours between bedtime and wake time, crossing midnight if needed.
export function sleepHours(slept, wake) {
  if (!slept || !wake) return null;
  const min = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  let diff = min(wake) - min(slept);
  if (diff <= 0) diff += 1440;
  return Math.round(diff / 6) / 10;
}

// A planned rest day counts as "kept the habit".
export const okEntry = e => e?.s === 'done' || e?.r === 'Rest day';

// Consecutive ok days ending today; today not yet ok doesn't break the streak.
export function streak(days, today, isOk) {
  let k = isOk(days[today]) ? today : addDays(today, -1), n = 0;
  while (isOk(days[k])) { n++; k = addDays(k, -1); }
  return n;
}

// Past days (since first use, max 7 back) with items never marked.
export function unmarkedPast(days, today, start, ids, maxBack = 7) {
  const out = [];
  for (let i = maxBack; i >= 1; i--) {
    const k = addDays(today, -i);
    if (k < start) continue;
    for (const id of ids) if (!days[k]?.items?.[id]) out.push({ date: k, id });
  }
  return out;
}

export function topReasons(days, today, n = 30) {
  const c = {};
  for (let i = 0; i < n; i++) {
    for (const e of Object.values(days[addDays(today, -i)]?.items || {})) if (e.r && e.r !== 'Rest day') c[e.r] = (c[e.r] || 0) + 1;
  }
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5);
}

export function avgSleep(days, today, n = 7) {
  const hs = [];
  for (let i = 0; i < n; i++) { const d = days[addDays(today, -i)]; const h = d && sleepHours(d.slept, d.wake); if (h) hs.push(h); }
  return hs.length ? Math.round(hs.reduce((a, b) => a + b, 0) / hs.length * 10) / 10 : null;
}
