// Pure logic and wording for health.html (no DOM), tested by `node test.mjs`.
// This file is public: it holds general guidance only. Every personal number comes from the imported file.
import { addDays } from './logic.js';

const int = v => Math.round(v).toLocaleString('en-IN'), one = v => (Math.round(v * 10) / 10).toFixed(1);
// Bedtime is stored as hours after 18:00 so that averages work across midnight.
export const clock = v => { const m = Math.round((v + 18) * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };

const S = {
  steps: ['Paluch 2022', 'https://pubmed.ncbi.nlm.nih.gov/35247352/'], ding: ['Ding 2025', 'https://pubmed.ncbi.nlm.nih.gov/40713949/'],
  meal: ['Engeroff 2023', 'https://pubmed.ncbi.nlm.nih.gov/36715875/'], acsm: ['ACSM 2026', 'https://doi.org/10.1249/mss.0000000000003897'],
  keep: ['Spiering 2021', 'https://pubmed.ncbi.nlm.nih.gov/33629972/'], who: ['WHO 2020', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/'],
  sleep: ['AASM/SRS', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/'], reg: ['Windred, UK Biobank', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10782501'],
  caf: ['Gardiner 2023', 'https://eprints.leedsbeckett.ac.uk/id/eprint/9625'], diet: ['Wang 2018', 'https://pubmed.ncbi.nlm.nih.gov/29438540/'],
  stages: ['Schyvens 2025', 'https://academic.oup.com/sleepadvances/article/6/2/zpaf021/8090472'],
  rhr: ['Quer 2020', 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0227709'], endur: ['Reimers 2018', 'https://www.mdpi.com/2077-0383/7/12/503/htm'],
  hrvAlc: ['WHOOP study', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12970902/'], vo2: ['FRIEND 2015', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4919021'],
  vo2err: ['INTERLIVE 2022', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9213394/'], hiit: ['Wen 2019', 'https://pubmed.ncbi.nlm.nih.gov/30733142/'],
  bmi: ['Misra 2025', 'https://pubmed.ncbi.nlm.nih.gov/39814628/'], waist: ['Kalra 2026', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12865255'],
  rate: ['Helms 2014', 'https://pubmed.ncbi.nlm.nih.gov/24864135/'], deficit: ['Murphy & Koehler', 'https://pubmed.ncbi.nlm.nih.gov/34623696/'],
  prot: ['Morton 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'], bia: ['Galaxy Watch5 vs DXA', 'https://www.frontiersin.org/articles/10.3389/fspor.2025.1644082/full'],
  bp: ['Google: BP trends', 'https://support.google.com/googlehealth/answer/18512269?hl=en'], cuff: ['Home BP review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9904446'],
  spo2: ['Google: SpO2', 'https://support.google.com/googlehealth/answer/14226120?hl=en'], stop: ['STOP-Bang', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9247989/table/tab2'],
  acwr: ['Impellizzeri 2020', 'https://opus.lib.uts.edu.au/handle/10453/141898'], spike: ['Frandsen 2025', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110'],
  gut: ['NHS: bleeding', 'https://www.nhs.uk/symptoms/bleeding-from-the-bottom-rectal-bleeding/'],
  lipid: ['Lipid Assoc. of India', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11019331'], ada: ['ADA 2026', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12690183'],
};

const CUFF = 'Check your blood pressure with a real cuff', EASY = 'Take an easy week';
const key = k => d => d[k];
// 7 on a day with a real session, 0 on any other tracked day: the average is then "sessions per week".
const perWeek = kinds => d => (kinds.some(k => d.ex?.[k] >= 20) ? 7 : d.steps == null ? undefined : 0);
const lifts = perWeek(['Strength']), cardio = perWeek(['Run', 'Racket sports', 'Hike', 'Cycling', 'Bike', 'HIIT', 'Skiing']);
const CARDIO_HOW = ['Weeks 1–2: one or two easy 30–40 minute sessions where you can still talk.', 'Weeks 3–4: swap one for 4 × 2 minutes hard, with easy recovery between.',
  'Weeks 5–12: build to 4 × 4 minutes hard, 3 minutes easy between.', 'Your racket sports count too. Expect a gain of about 2–4 VO₂ max points in 8–12 weeks.'];
const level = (ok, near) => (ok ? 'good' : near ? 'warn' : 'bad');
const trend = (s, small, up, down) => s.prev == null || Math.abs(s.now - s.prev) < small ? 'About the same as the four weeks before.' : s.now > s.prev ? up : down;

// judge(s) gets { now, prev, vals } for the last 28 days and the 28 before; it returns [level, sentence].
export const METRICS = [
  { id: 'steps', title: 'Daily steps', unit: 'steps a day', type: 'bar', fmt: int, series: [{ name: 'steps', get: key('steps') }], target: 8000, targetLabel: 'goal 8,000',
    judge: s => { const low = s.vals.filter(v => v < 3000).length;
      return [level(s.now >= 8000, s.now >= 5000), `${low} of the last ${s.vals.length} days were under 3,000 steps. ${low > 4 ? 'Lifting those quiet days is the easiest win; your best days are already fine.' : trend(s, 500, 'You are walking more than the month before.', 'You are walking less than the month before.')}`]; },
    what: 'How much you move outside workouts.', why: 'In adults under 60, death risk keeps falling up to about 8,000–10,000 steps a day, then levels off. Most of the gain comes early, from getting out of the very low range. These are group averages, not a promise for one person.',
    how: ['Set a floor first: at least 4,000–5,000 even on your laziest day.', 'Add three 10-minute walks. Together they add very roughly 3,000 steps.', 'Put one right after your largest meal. It also softens the blood-sugar rise.', 'Raise your average by about 1,000 every week or two, until you reach 8,000.'], src: [S.steps, S.ding, S.meal] },
  { id: 'lifts', title: 'Strength training', unit: 'sessions a week', type: 'bar', fmt: one, series: [{ name: 'sessions a week', get: lifts }], target: 2, targetLabel: 'goal 2 a week',
    judge: s => [level(s.now >= 1.9, s.now >= 1), trend(s, .4, 'Up on the four weeks before. Keep this rhythm.', 'Down on the four weeks before.')],
    note: 'Counts sessions of 20 minutes or more that your watch recorded.', what: 'How many days a week you really lifted.', why: 'Lifting tells your body to keep muscle while you lose fat. Two sessions a week is the guideline minimum. One hard session can hold your gains through a busy week.',
    how: ['Fix two full-body days in your calendar (for example Monday and Thursday). A third is a bonus.', 'Aim for about 10 hard sets per muscle a week.', 'Busy week? Do one heavy session instead of none.', 'After a break, restart lighter. Lost strength comes back faster than it took to build.'], src: [S.acsm, S.keep] },
  { id: 'cardio', title: 'Cardio', unit: 'sessions a week', type: 'bar', fmt: one, series: [{ name: 'sessions a week', get: cardio }], target: 2, targetLabel: 'goal 2 a week',
    judge: s => [level(s.now >= 1.9, true), trend(s, .4, 'Up on the four weeks before. Keep this rhythm.', 'Down on the four weeks before.')],
    note: 'Counts runs, rides, hikes, skiing, HIIT and racket sports of 20 minutes or more. Walks are left out because most are too gentle; a brisk one still does you good.',
    what: 'Exercise that keeps your heart rate up for a while.', why: 'It builds your engine. Regular cardio lowers resting heart rate by about 3–6 beats over roughly 12 weeks at three sessions a week, and lifting alone did not do that in men.',
    how: CARDIO_HOW, src: [S.endur, S.hiit, S.who] },
  { id: 'sleep', title: 'Sleep length', unit: 'hours a night', type: 'bar', fmt: one, series: [{ name: 'hours asleep', get: key('sleep') }], target: 7, targetLabel: 'at least 7 h',
    judge: s => { const low = s.vals.filter(v => v < 7).length; return [level(s.now >= 7, s.now >= 6), `${low} of the last ${s.vals.length} nights were under 7 hours. ${trend(s, .25, 'You are sleeping longer than the month before.', 'You are sleeping less than the month before.')}`]; },
    note: 'Watches tend to over-count sleep a little. Deep and REM minutes are left out because they are the least reliable figure and jump when you change device.',
    what: 'Time actually asleep in your main sleep, not time in bed.', why: 'Adults need 7 hours or more. In a small trial, people dieting on shorter sleep lost the same weight, but less of it was fat.',
    how: ['Count back 8 hours from your wake time. That is lights-out.', 'Move bedtime 15–20 minutes earlier every few days instead of all at once.', 'With a midnight bedtime, have your last coffee by about 3 pm.', 'A caffeinated pre-workout lasts longer: take it before about 11 am, or use a caffeine-free one.'], src: [S.sleep, S.caf, S.diet, S.stages] },
  { id: 'bed', title: 'Bedtime', unit: 'bedtime', type: 'line', fmt: clock, series: [{ name: 'fell asleep', get: key('bed') }],
    judge: s => { const v = sd(s.vals); return [level(v <= .75, v <= 1.5), `It moves by about ${Math.round(v * 60)} minutes from night to night. ${v > .75 ? 'Aim to get that under 45 minutes.' : 'That is nicely steady.'}`]; },
    what: 'When you fall asleep, and how much that changes.', why: 'In a study of 61,000 older adults, the most regular sleepers had about 30% lower death risk than the least regular, and regularity predicted it better than sleep length. That is a link, not proof of cause.',
    how: ['Fix your wake-up time first, within 30 minutes, weekends too. Bedtime follows.', 'Get outdoor light soon after waking.', 'Dim lights and screens for the last hour or two.'], src: [S.reg] },
  { id: 'kg', title: 'Weight', unit: 'kg', type: 'line', sparse: true, last: true, fmt: one, series: [{ name: 'kg', get: key('kg') }],
    judge: (s, d) => { const h = d.height / 100, bmi = s.now / h / h; const goal = 25 * h * h;
      return [bmi < 23 ? 'good' : bmi < 30 ? 'warn' : 'bad', `BMI ${one(bmi)}. ${bmi >= 25 ? `A good first goal is about ${Math.round(goal)} kg (BMI 25), then judge by your waist.` : bmi >= 23 ? 'For Indian adults, risk starts to rise above 23, so check your waist.' : 'Inside the range advised for Indian adults.'}`]; },
    note: 'A 1 kg jump overnight is water, food or salt, not fat. Starting creatine can add about a kilo of water too.', what: 'Body weight, and BMI (weight for height).', why: 'Indian adults tend to carry more fat and less muscle at the same BMI, so Indian cut-offs are lower: 23 instead of 25. A waist of 90 cm or more in men is the clearer warning sign.',
    how: ['Lose slowly: 0.5–1% of body weight a week. Faster costs muscle.', 'Eat no more than about 500 kcal a day below what you burn.', 'Eat about 1.6 g of protein per kg of body weight a day.', 'Weigh yourself in the morning a few times a week and compare weekly averages.', 'Measure your waist every two weeks. It is the most useful number missing here.'], src: [S.bmi, S.waist, S.rate, S.deficit, S.prot] },
  { id: 'fat', title: 'Body fat (watch estimate)', unit: '%', type: 'line', sparse: true, last: true, fmt: one, series: [{ name: '% body fat', get: key('fat') }],
    judge: s => ['info', s.prev == null ? 'Only recent readings, so no trend yet.' : Math.abs(s.now - s.prev) < 2 ? 'No clear change. Anything under 2 points is within the watch\'s own wobble.' : s.now > s.prev ? 'Higher than before, by more than the usual wobble.' : 'Lower than before, by more than the usual wobble.'],
    what: 'A small current through your fingers guesses body fat from how much water you hold.', why: 'Useful only as a slow trend. Against a proper scan, a Samsung watch was up to 9 points low or 6 points high for individual men.',
    how: ['Measure in the morning, after the toilet, before food, water or training.', 'Trust waist, weekly weight and gym strength more than this number.'], src: [S.bia] },
  { id: 'rhr', title: 'Resting heart rate', unit: 'beats a minute', type: 'line', fmt: v => String(Math.round(v)), series: [{ name: 'Fitbit, resting', get: key('rhr') }, { name: 'Samsung, asleep', get: key('shr') }], days: 7,
    judge: s => { const up = s.base == null ? 0 : s.now - s.base; return [up >= 5 ? 'bad' : up >= 3 ? 'warn' : 'good', s.base == null ? 'Not enough earlier data to compare yet.' : `${up >= 0 ? one(up) + ' above' : one(-up) + ' below'} your own usual ${Math.round(s.base)}. ${up >= 3 ? 'Common reasons: hard training, short sleep, alcohol, stress, altitude or an illness coming on.' : 'That is normal week-to-week movement.'}`]; },
    note: 'The two brands measure this differently, so compare each line only with itself.', what: 'How fast your heart beats when you are doing nothing.', why: '95% of men sit between 50 and 80, so the exact number matters little. A rise above your own usual is the useful signal.',
    how: ['About three cardio sessions a week lowers it by 3–6 beats over roughly 12 weeks.', 'Alcohol, short sleep and illness push it up for days.', 'Up 5 or more with HRV down for 2–3 days? Train easy, sleep early. (Rule of thumb.)', 'Still high after about two weeks, or with chest pain, fainting or palpitations: see a doctor.'], src: [S.rhr, S.endur, S.hrvAlc] },
  { id: 'hrv', title: 'Heart rate variability (HRV)', unit: 'ms', type: 'line', fmt: v => String(Math.round(v)), series: [{ name: 'Fitbit', get: key('hrv') }, { name: 'Samsung', get: key('shrv') }], days: 7,
    judge: s => { const dn = s.base == null ? 0 : (s.base - s.now) / s.base; return [dn >= .2 ? 'bad' : dn >= .1 ? 'warn' : 'good', s.base == null ? 'Not enough earlier data to compare yet.' : `Your usual is ${Math.round(s.base)}. ${dn >= .1 ? 'It is clearly lower now, often a sign of not being fully recovered.' : 'You are close to it, so recovery looks normal.'}`]; },
    note: 'One low night means nothing. Look at the week. The two brands are not comparable with each other.', what: 'Tiny differences in the time between heartbeats. More variation usually means a rested body.', why: 'It drops with hard training, poor sleep, alcohol, altitude and illness, so it helps you choose between a hard and an easy day.',
    how: ['Regular cardio raises it over weeks.', 'Sleep enough, at steady times.', 'Keep alcohol low. Its effect on HRV is larger in people in their 20s.'], src: [S.hrvAlc, S.endur] },
  { id: 'vo2', title: 'Cardio fitness (VO₂ max)', unit: 'ml/kg/min', type: 'line', last: true, fmt: one, series: [{ name: 'VO₂ max estimate', get: key('vo2') }],
    judge: s => { const stale = s.vals.length > 13 && s.vals.every(v => v === s.vals[0]); return ['warn', stale ? 'This has not moved at all for a month, so your watch is repeating an old estimate. Do an outdoor run with GPS to refresh it.' : trend(s, .5, 'Rising. Keep going.', 'Slipping a little. More cardio will turn it around.')]; },
    note: 'A watch can be off by up to about 10 points for one person. Follow the direction, not the number.', what: 'The most oxygen your body can use in hard exercise: your engine size.', why: 'A bigger engine makes hills, sport and long days easier. The US lab median for men in their 20s was 48 in 2015, and newer figures are a few points lower.',
    how: CARDIO_HOW, src: [S.vo2, S.vo2err, S.hiit] },
  { id: 'spo2', title: 'Oxygen while asleep', unit: '%', type: 'line', fmt: one, series: [{ name: 'Fitbit', get: key('spo2f') }, { name: 'Samsung', get: key('spo2s') }],
    judge: s => [s.now >= 95 ? 'good' : s.now >= 92 ? 'warn' : 'bad', s.now >= 95 ? 'The latest device shows an ordinary level.' : 'A bit low. Wear the band snugly for two weeks and see whether it repeats.'],
    note: 'If one brand reads low and the other normal over the same weeks, the device or fit is the likelier reason, but it is not proof.', what: 'How much oxygen your blood carries overnight.', why: 'Usually above 90% asleep. Repeated drops can be a sign of sleep apnoea, which also raises blood pressure and makes you tired.',
    how: ['Wear the band snug, a finger-width above the wrist bone.', 'Ask someone if you snore loudly, stop breathing or gasp.', 'If so, or if you are sleepy in the day, ask a doctor about a home sleep test.'], src: [S.spo2, S.stop] },
  { id: 'acwr', title: 'Training load vs usual', unit: '× your usual', type: 'line', last: true, fmt: one, series: [{ name: 'recent load ÷ usual load', get: key('acwr') }], target: 1, targetLabel: 'your usual',
    judge: s => [s.now > 1.5 ? 'warn' : 'info', s.now > 1.5 ? 'Much more than you are used to. Take 5–7 easy days, then build back up.' : s.now < .8 ? 'Lighter than usual. Fine for a rest week.' : 'In line with what you are used to.'],
    what: 'Your last week of effort compared with your last month.', why: 'A sudden jump means your body has not caught up. Scientists disagree on whether this ratio predicts injury, so treat it as "ease off", not "danger".',
    how: ['Train steadily, so a trip or a match is not a shock.', 'When running, keep each run within about 10% of your longest in the past month.', 'After a spike, walk and lift light. Do not stop completely.'], src: [S.acwr, S.spike] },
];

// Bars/points for a chart. Weeks are counted back from the last day of data, so every week is a full one.
export function buckets(days, m, from, by) {
  const last = Object.keys(days).at(-1), out = [], fmt = (k, o) => new Date(k + 'T12:00').toLocaleDateString('en-GB', o);
  const cut = (a, b, label, full) => {
    const ds = Object.keys(days).filter(k => k >= a && k <= b).map(k => days[k]);
    out.unshift({ label, full, v: m.series.map(q => mean(ds.map(q.get).filter(v => v != null))) });
  };
  if (by === 'week') for (let b = last; b >= from; b = addDays(b, -7)) cut(addDays(b, -6), b, fmt(b, { day: 'numeric', month: 'short' }), fmt(b, { day: 'numeric', month: 'short', year: 'numeric' }));
  else for (let [y, n] = last.split('-').map(Number); ;) {
    const k = `${y}-${String(n).padStart(2, '0')}`;
    if (k < from.slice(0, 7)) break;
    cut(k + '-01', k + '-31', fmt(k + '-01', { month: 'short', year: '2-digit' }), fmt(k + '-01', { month: 'long', year: 'numeric' }));
    if (!--n) { n = 12; y--; }
  }
  return out;
}

// The headline for one metric: recent average (or latest reading) against the period before it.
export function summary(days, m, extra) {
  const last = Object.keys(days).at(-1), n = m.days || 28;
  // the first series that has recent values is the device in use now
  const get = (m.series.find(q => Object.keys(days).some(k => k > addDays(last, -n) && q.get(days[k]) != null)) || m.series[0]).get;
  const pick = (a, b) => Object.keys(days).filter(k => k > a && k <= b).map(k => get(days[k])).filter(v => v != null);
  const all = pick('', last), vals = pick(addDays(last, -n), last), before = pick(addDays(last, -2 * n), addDays(last, -n));
  if (!all.length || (!vals.length && !m.last)) return null;
  const old = pick(addDays(last, -90), addDays(last, -14)); // "your usual": the 11 weeks before the last two
  const s = { now: m.last ? all.at(-1) : mean(vals), vals, prev: m.sparse ? mean(pick(addDays(last, -180), addDays(last, -60))) : mean(before), base: old.length >= 14 ? mean(old) : null };
  const [lvl, text] = m.judge(s, extra || {});
  return { ...s, level: lvl, text, when: m.last ? 'latest' : `average, last ${n} days` };
}

// "Do these first": medical checks, then recovery, then the habits furthest from their goal. Seven at most.
export function priorities(data) {
  const out = [], by = Object.fromEntries(METRICS.map(m => [m.id, summary(data.days, m, data)])), M = Object.fromEntries(METRICS.map(m => [m.id, m]));
  if (data.bp?.at(-1)?.level === 'HIGH') out.push({ level: 'bad', title: CUFF, src: [S.bp, S.cuff],
    because: 'Your Fitbit\'s latest monthly blood pressure trend says "High". It never measures pressure and can be wrong either way, so this is a reason to check, not a diagnosis.',
    how: ['Borrow or buy a validated upper-arm cuff. Take two readings each morning and evening for 7 days.', 'Ignore day 1 and average the rest. 135/85 or more: see a doctor. 130/80 or more: mention it at your next visit.',
      '180/120 or more: rest 5 minutes and repeat. Still that high? Contact a doctor straight away.', 'Chest pain, trouble breathing, weakness on one side, trouble speaking or seeing, or a sudden severe headache: get emergency help, whatever the reading.'] });
  const newest = name => data.labs.filter(l => l.name === name).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const blood = newest('Blood');
  if (/^present/i.test(blood?.value)) out.push({ level: 'warn', title: 'Ask a doctor about one lab result', src: [S.gut],
    because: `Your ${blood.date} stool report lists blood as present. Other results from that day may be reassuring, but they do not explain it. If you have already discussed it, ignore this.`,
    how: ['One non-urgent conversation is enough if it happened once. Take the report with you.', 'Go soon if it lasts three weeks, or comes with tummy pain, weight loss or a change in habit.', 'Black or dark red stool: get urgent advice. Heavy or non-stop bleeding: emergency.'] });
  if (by.rhr && by.hrv && by.rhr.level !== 'good' && by.hrv.level !== 'good' || by.acwr?.now > 1.5) out.push({ level: 'warn', title: EASY, src: M.acwr.src,
    because: [by.rhr?.base != null && `Resting heart rate is ${Math.round(by.rhr.now)} this week against your usual ${Math.round(by.rhr.base)}.`, by.hrv?.base != null && `HRV is ${Math.round(by.hrv.now)} against ${Math.round(by.hrv.base)}.`, by.acwr?.now > 1.5 && `Recent training load is ${one(by.acwr.now)} times your usual.`].filter(Boolean).join(' '),
    how: ['Walk and lift light for 5–7 days, and sleep before midnight.', 'Go back to hard sessions when your resting heart rate is back near its usual level.', 'Fever, or still raised after two weeks? See a doctor.'] });
  const habits = [
    ['steps', 'Raise your low-step days', by.steps && by.steps.now / 8000], ['lifts', 'Lift twice a week, every week', by.lifts && by.lifts.now / 2], ['cardio', 'Add regular cardio', by.cardio && by.cardio.now / 2],
    ['sleep', 'Sleep at least 7 hours', by.sleep && by.sleep.now / 7], ['bed', 'Go to bed at a steadier time', by.bed && .75 / sd(by.bed.vals)],
    ['kg', 'Lose a little fat, slowly, and keep the muscle', by.kg && data.height && 23 / (by.kg.now / (data.height / 100) ** 2)],
  ].filter(([id, , r]) => r != null && r < .97 && by[id].level !== 'good').sort((a, b) => (b[0] === 'cardio') - (a[0] === 'cardio') || a[2] - b[2]); // cardio leads: it helps heart rate, blood pressure and fitness together
  for (const [id, title] of habits) out.push({ level: 'warn', title, because: `Now: ${M[id].fmt(by[id].now)} ${M[id].unit}. ${by[id].text}`, how: M[id].how.slice(0, 3), src: M[id].src });
  return out.slice(0, 7);
}

// A practical week built from the guidelines above, not a tested programme.
export const PLAN = { rows: [['Mon', 'Full-body strength, 45–60 min'], ['Tue', 'Easy cardio, 30–40 min, able to talk'], ['Wed', 'Walks only'], ['Thu', 'Full-body strength, 45–60 min'], ['Fri', 'Walks only'],
  ['Sat', 'Weeks 1–2: easy cardio. Weeks 3–4: 4 × 2 min hard. Week 5 on: 4 × 4 min hard, 3 min easy between'], ['Sun', 'Easy walk or hike'], ['Daily', 'At least 5,000 steps, and the same wake-up time']], src: [S.acsm, S.who, S.hiit] };
export function planNotes(data) {
  const titles = priorities(data).map(p => p.title), out = [];
  if (titles.includes(EASY)) out.push('Start this after your easy week. Until then, walk and lift light.');
  if (titles.includes(CUFF)) out.push('Leave out the hard Saturday sets until your cuff average is known. If it is raised, ask a doctor before doing them.');
  return [...out, 'Too busy? Keep the minimum: 5,000 steps, two lifts, one cardio session and a fixed wake-up time.', 'Stop and get medical help for chest pain, fainting or unusual breathlessness.'];
}

export const LAB_TIPS = { how: ['HbA1c: your average sugar over 2–3 months. Worth asking about if you are over BMI 23 with any other risk.', 'Full lipid profile: total cholesterol alone cannot show whether LDL, HDL or triglycerides are off.',
  'Lp(a): an inherited heart risk. Once in a lifetime is enough.', 'B12 and vitamin D: ask your doctor whether they make sense for you. Do not start high-dose vitamin D without a test.', 'Tell the lab or doctor if you take creatine. It can nudge creatinine up without kidney harm.'], src: [S.ada, S.lipid] };

// Rows for the lab table: test, latest, previous, lab range, flag.
export function labRows(labs) {
  const g = {};
  for (const l of labs) (g[l.name] ??= []).push(l);
  return Object.values(g).map(list => {
    const [a, b] = [...list].sort((x, y) => (x.date < y.date ? 1 : -1)), { value: v, lo, hi } = a, tenth = (hi - (lo ?? 0)) / 10;
    const flag = typeof v === 'string' || (lo == null && hi == null) ? '' : v < (lo ?? -Infinity) || v > (hi ?? Infinity) ? '! Outside range' : hi != null && v > hi - tenth || lo > 0 && hi != null && v < lo + tenth ? '~ Near limit' : '✓ In range';
    return [a.name.replace(/\.$/, ' (count)'), `${v} ${a.unit.replace(/^;E$|^a\/ /, '')}`, b ? String(b.value) : '–', hi == null ? '–' : `${lo ?? 0}–${hi}`, flag];
  }).sort((a, b) => '!~✓'.indexOf(a[4][0] ?? '✓') - '!~✓'.indexOf(b[4][0] ?? '✓'));
}
