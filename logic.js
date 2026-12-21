// Pure logic (no DOM) so it can be tested with `node test.mjs`.
// Default plan. Once edited in the app, the user's list (data.items) is used instead.
export const ITEMS = [
  { id: 'preworkout', name: 'Pre-workout', when: '20–30 min before gym',
    tip: 'Take it with water on an empty or light stomach. If it has caffeine, skip extra coffee before training. Rest day? Skip → "Rest day".' },
  { id: 'gym', name: 'Gym', when: 'Morning workout',
    tip: 'Lift with progressive overload (add a rep or a bit of weight each week). This is what keeps muscle while you are in a calorie deficit. Planned rest day? Tap Skip → "Rest day" — it will not break your streak.' },
  { id: 'isabgol', name: 'Isabgol', when: 'After gym, ~30 min before breakfast',
    tip: '1 tsp in a full glass of water, then drink one more glass. Keeps you full (fewer cravings = easier fat loss). Keep it ~2 h away from other supplements/medicines — fibre can reduce their absorption.' },
  // id stays 'whey' so earlier history is kept
  { id: 'whey', name: 'Breakfast (whey)', when: 'After isabgol',
    tip: 'Whey shake as breakfast: 1 scoop ≈ 25 g protein. Hungry? Add real food (eggs, oats, fruit). Skipping solid food is fine; skipping protein is not. Aim for ~1.6–2.2 g protein per kg body weight per day.' },
  { id: 'creatine', name: 'Creatine', when: 'With breakfast (mix into the shake)',
    tip: '3–5 g monohydrate daily, rest days too. Timing barely matters, consistency does — mixing it into your shake makes it automatic. Drink plenty of water.' },
  { id: 'fishoil', name: 'Fish oil', when: 'With dinner',
    tip: 'Take with a meal that has some fat — absorbs better and avoids fishy burps.' },
  { id: 'walk', name: 'Evening walk', when: 'After dinner, 15–30 min',
    tip: 'A walk after dinner lowers the blood-sugar spike, helps digestion and adds easy fat-burning steps without hurting recovery.' },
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
  let k = isOk(days[today], today) ? today : addDays(today, -1), n = 0;
  while (isOk(days[k], k)) { n++; k = addDays(k, -1); }
  return n;
}

// Past days (since first use / since the item was added, max 7 back) with items never marked.
export function unmarkedPast(days, today, start, items, maxBack = 7) {
  const out = [];
  for (let i = maxBack; i >= 1; i--) {
    const k = addDays(today, -i);
    if (k < start) continue;
    for (const { id, added } of items) if (!(added > k) && !days[k]?.items?.[id]) out.push({ date: k, id });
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
