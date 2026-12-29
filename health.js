import { METRICS, buckets, summary, priorities, labRows, LAB_TIPS, PLAN, planNotes } from './health-logic.js';

const KEY = 'stack-health-v1', RANGES = { '3 mo': 91, '6 mo': 182, '1 yr': 365, All: 0 };
const $ = s => document.querySelector(s);
let data, range = '6 mo';
try { data = JSON.parse(localStorage.getItem(KEY)); } catch {}

// Everything goes in as text nodes, so nothing in an imported file can become markup.
function el(tag, props = {}, ...kids) {
  const svg = ['svg', 'g', 'path', 'line', 'circle', 'text', 'rect'].includes(tag);
  const e = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v);
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}

function ticks(lo, hi) {
  const raw = (hi - lo) / 3 || 1, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find(s => s * p >= raw) * p;
  const out = [];
  for (let t = Math.floor(lo / step) * step; t < hi + step; t += step) out.push(+t.toFixed(6));
  return out;
}

function chart(m, rows) {
  const W = 360, H = 180, L = 42, R = 36, T = 10, B = 22, COLORS = ['var(--s1)', 'var(--s2)'];
  const vals = rows.flatMap(r => r.v).filter(v => v != null);
  const all = m.target ? [...vals, m.target] : vals, bar = m.type === 'bar';
  const tk = ticks(bar ? 0 : Math.min(...all), Math.max(...all)), lo = tk[0], hi = tk.at(-1);
  const x = i => L + (W - L - R) * (i + .5) / rows.length, y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const s = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0, 'aria-label': `${m.title} chart. Use arrow keys to read values; full table below.` });
  for (const t of tk) s.append(el('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), stroke: 'var(--line)' }), el('text', { x: L - 6, y: y(t) + 4, 'text-anchor': 'end' }, m.axis ? m.axis(t) : m.fmt(t)));
  const every = Math.ceil(rows.length / 5);
  rows.forEach((r, i) => i % every === 0 && s.append(el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, r.label)));
  if (bar) {
    const w = Math.min(24, (W - L - R) / rows.length - 2);
    rows.forEach((r, i) => {
      if (!r.v[0]) return;
      const a = x(i) - w / 2, top = y(r.v[0]), h = y(lo) - top, q = Math.min(4, h, w / 2);
      s.append(el('path', { d: `M${a},${top + h}V${top + q}Q${a},${top} ${a + q},${top}H${a + w - q}Q${a + w},${top} ${a + w},${top + q}V${top + h}Z`, fill: COLORS[0] }));
    });
  }
  if (m.target) s.append(el('line', { x1: L, x2: W - R, y1: y(m.target), y2: y(m.target), stroke: 'var(--muted)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }));
  if (!bar) m.series.forEach((_, n) => {
    let d = '', pen = false, last;
    rows.forEach((r, i) => {
      if (r.v[n] == null) { pen = pen && m.sparse; return; } // sparse series (weigh-ins) bridge gaps; daily ones show them
      const alone = !m.sparse && rows[i - 1]?.v[n] == null && rows[i + 1]?.v[n] == null;
      d += `${pen ? 'L' : 'M'}${x(i)},${y(r.v[n])}`; pen = true; last = i;
      if (m.sparse || alone) s.append(el('circle', { cx: x(i), cy: y(r.v[n]), r: 3, fill: COLORS[n] }));
    });
    s.append(el('path', { d, fill: 'none', stroke: COLORS[n], 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    if (last != null) s.append(el('circle', { cx: x(last), cy: y(rows[last].v[n]), r: 5, fill: COLORS[n], stroke: 'var(--card)', 'stroke-width': 2 }),
      last === rows.length - 1 && m.series.length === 1 ? el('text', { x: x(last) + 9, y: y(rows[last].v[n]) + 4, class: 'end' }, m.fmt(rows[last].v[n])) : '');
  });
  const hair = el('line', { y1: T, y2: H - B, stroke: 'var(--muted)', visibility: 'hidden' }), tip = el('div', { class: 'tip', hidden: '', 'aria-live': 'polite' });
  s.append(hair);
  let at = rows.length - 1;
  const show = i => {
    at = Math.max(0, Math.min(rows.length - 1, i));
    const px = x(at), r = rows[at];
    hair.setAttribute('x1', px); hair.setAttribute('x2', px); hair.setAttribute('visibility', 'visible');
    tip.hidden = false;
    tip.replaceChildren(el('div', { class: 'muted' }, r.full), ...m.series.map((q, n) => el('div', {}, el('span', { class: 'key', style: `background:${COLORS[n]}` }),
      el('b', {}, r.v[n] == null ? 'no data' : `${m.fmt(r.v[n])} ${m.unit}`), m.series.length > 1 ? ` ${q.name}` : '')), m.target ? el('div', { class: 'muted' }, m.targetLabel) : '');
    tip.style.left = `${Math.max(0, Math.min(px / W * s.clientWidth - tip.offsetWidth / 2, s.clientWidth - tip.offsetWidth))}px`;
  };
  const hide = () => { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); };
  const move = e => { const b = s.getBoundingClientRect(); show(Math.floor(((e.clientX - b.left) / b.width * W - L) / (W - L - R) * rows.length)); };
  s.addEventListener('pointermove', move); s.addEventListener('pointerdown', move); s.addEventListener('pointerleave', hide);
  s.addEventListener('focus', () => show(at)); s.addEventListener('blur', hide);
  s.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); show(at + k); } });
  return [(m.series.length > 1 || m.target) && el('div', { class: 'legend' }, m.series.length > 1 && m.series.map((q, n) => el('span', {}, el('span', { class: 'key', style: `background:${COLORS[n]}` }), q.name)),
    m.target && el('span', {}, el('span', { class: 'dash' }), m.targetLabel)),
    el('div', { class: 'chart' }, s, tip)];
}

const table = (head, rows) => el('div', { class: 'scroll' }, el('table', {}, el('tr', {}, head.map(h => el('th', {}, h))), rows.map(r => el('tr', {}, r.map(c => el('td', {}, c))))));
const more = (title, ...kids) => el('details', {}, el('summary', {}, title), ...kids);
const sources = list => el('p', { class: 'muted' }, 'Sources: ', list.flatMap(([name, url], i) => [i ? ' · ' : '', el('a', { href: url, target: '_blank', rel: 'noopener' }, name)]));
const TAG = { good: '✓ On track', warn: '! Improve', bad: '!! Act on this', info: 'For context' };

function metricCard(m, by, from) {
  const rows = buckets(data.days, m, from, by), sum = summary(data.days, m, data);
  const has = rows.some(r => r.v.some(v => v != null));
  return el('section', { class: 'card' },
    el('div', { class: 'top' }, el('h3', {}, m.title), sum && el('span', { class: `tag ${sum.level}` }, TAG[sum.level])),
    sum && el('div', { class: 'num' }, `${m.fmt(sum.now)} `, el('small', {}, `${m.unit} · ${sum.when}`)),
    sum && el('p', { class: 'say' }, sum.text),
    has ? chart(m, rows) : el('p', { class: 'muted' }, 'No data in this period. Try a longer range.'),
    m.note && el('p', { class: 'muted' }, m.note),
    more('What it means and how to improve it', el('p', {}, m.what), el('p', {}, el('b', {}, 'Why it matters: '), m.why), el('b', {}, 'How to improve it'), el('ul', {}, m.how.map(h => el('li', {}, h))), sources(m.src)),
    has && more('Show the numbers', table([by === 'week' ? '7 days ending' : 'Month', ...m.series.map(q => q.name)], rows.filter(r => r.v.some(v => v != null)).reverse().map(r => [r.full, ...r.v.map(v => v == null ? '–' : m.fmt(v))]))));
}

function render() {
  $('#clear').hidden = !data;
  const keys = data ? Object.keys(data.days) : [];
  const nice = k => new Date(k + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  $('#span').textContent = data ? `${nice(keys[0])} to ${nice(keys.at(-1))} · Samsung Health + Fitbit` : 'Load your file to see your trends.';
  if (!data) return $('#app').replaceChildren();
  const n = RANGES[range], from = n ? keys.at(-1) && new Date(Date.parse(keys.at(-1)) - (n - 1) * 864e5).toISOString().slice(0, 10) : keys[0];
  const by = n && n <= 182 ? 'week' : 'month', labs = labRows(data.labs);
  $('#app').replaceChildren(
    el('h2', {}, 'Do these first'),
    ...priorities(data).map((p, i) => el('section', { class: `card prio ${p.level}` }, el('h3', {}, `${i + 1}. ${p.title}`), el('p', { class: 'say' }, p.because),
      el('ul', {}, p.how.map(h => el('li', {}, h))), p.src && sources(p.src))),
    el('h2', {}, 'Your weekly plan'),
    el('section', { class: 'card' }, ...planNotes(data).map(t => el('p', { class: 'say' }, t)), table(['Day', 'What to do'], PLAN.rows),
      el('p', { class: 'muted' }, 'A practical plan built from the guidelines, not a tested programme. Swap days to suit you, but keep a day between the two lifts.'), sources(PLAN.src)),
    el('h2', {}, 'Your trends'),
    el('div', { class: 'range', role: 'group', 'aria-label': 'Time range' }, Object.keys(RANGES).map(r => el('button', { class: 'b', 'aria-pressed': r === range, onclick: () => { range = r; const y = scrollY; render(); scrollTo(0, y); } }, r))),
    ...METRICS.map(m => metricCard(m, by, from)),
    labs.length ? el('section', { class: 'card' }, el('h3', {}, 'Blood tests'), el('p', { class: 'say' }, 'Read by Samsung from your lab PDFs, so check them against the originals. "Near limit" means in the top or bottom 10% of the lab\'s range.'),
      el('p', { class: 'say' }, `${labs.filter(r => r[4][0] === '!').length} outside the lab's range, ${labs.filter(r => r[4][0] === '~').length} near a limit.`),
      more(`Show all ${labs.length} results`, table(['Test', 'Latest', 'Before', 'Lab range', ''], labs)), more('Tests worth adding next time', el('ul', {}, LAB_TIPS.how.map(h => el('li', {}, h))), sources(LAB_TIPS.src))) : '');
}

$('#file').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d?.v !== 1 || !d.days || !Object.keys(d.days).length || !Array.isArray(d.labs)) throw new Error('this is not a health-data.json file');
    localStorage.setItem(KEY, JSON.stringify(d));
    data = d; render(); scrollTo(0, 0);
  } catch (err) { alert('Could not load it: ' + err.message); }
  e.target.value = '';
});
$('#clear').addEventListener('click', () => { if (confirm('Remove your health history from this browser?')) { localStorage.removeItem(KEY); data = null; render(); } });
render();
