import { ITEMS, REASONS, DONE, dateKey, addDays, sleepHours, okEntry, streak, unmarkedPast, topReasons, avgSleep } from './logic.js';

const KEY = 'stack-v1';
let data;
try { data = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (!data?.days) data = { start: dateKey(), days: {} };
const save = () => localStorage.setItem(KEY, JSON.stringify(data));
navigator.storage?.persist?.(); // ask the browser not to evict our data
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const day = k => (data.days[k] ??= { items: {} });
const nowHM = () => new Date().toTimeString().slice(0, 5);
const plan = () => data.items || ITEMS; // user's edited list, else the defaults
const nameOf = id => plan().find(i => i.id === id)?.name || id;
let editOpen = false;
const LABEL = { delayed: 'Delayed', skipped: 'Skipped', missed: 'Missed' };

// Reason picker. Resolves to the reason text, DONE, or null if cancelled.
function askReason(title, allowDone = false) {
  const dlg = $('#reasonDlg');
  $('#rTitle').textContent = title;
  $('#rText').value = '';
  $('#rChips').innerHTML = (allowDone ? `<button type="button" class="chip ok" data-r="${DONE}">✓ Actually took it</button>` : '')
    + REASONS.map(r => `<button type="button" class="chip" data-r="${r}">${r}</button>`).join('');
  return new Promise(res => {
    dlg.onclose = () => res(dlg.returnValue === 'ok' && $('#rText').value.trim() || null);
    dlg.returnValue = '';
    dlg.showModal();
  });
}
$('#rChips').addEventListener('click', e => {
  const r = e.target.closest('[data-r]')?.dataset.r;
  if (r) { $('#rText').value = r; $('#reasonDlg').close('ok'); }
});
$('#rCancel').addEventListener('click', () => $('#reasonDlg').close('cancel'));

function morningCard(t, today) {
  if (t.wake) {
    const h = sleepHours(t.slept, t.wake);
    return `<section class="card">
      <div class="row"><div class="grow">😴 ${t.slept} → ☀️ ${t.wake} · <b class="${h < 6 ? 'bad' : h >= 7 ? 'good' : ''}">${h} h sleep</b></div>
      <button class="b" data-act="editWake">Edit</button></div>
      ${h < 6 ? '<div class="warn">Short sleep — still train, but keep intensity moderate. Bed earlier tonight.</div>' : ''}
    </section>`;
  }
  const lastSlept = t.slept || data.days[addDays(today, -1)]?.slept || '23:00';
  return `<section class="card hi">
    <b>☀️ Good morning — log your sleep first</b>
    <div class="row">
      <label>Slept last night<input type="time" id="slept" value="${lastSlept}"></label>
      <label>Woke up<input type="time" id="wake" value="${nowHM()}"></label>
    </div>
    <button class="b on wide" data-act="wake">Save</button>
  </section>`;
}

function itemCard(i, e, today) {
  const s = e?.s || 'pending';
  const st = streak(data.days, today, d => okEntry(d?.items?.[i.id]));
  const missedYesterday = today > data.start && !(i.added >= today) && s !== 'done' && !okEntry(data.days[addDays(today, -1)]?.items?.[i.id]);
  const dots = Array.from({ length: 14 }, (_, n) => {
    const k = addDays(today, n - 13), x = data.days[k]?.items?.[i.id];
    const c = k < data.start || i.added > k ? 'none' : okEntry(x) ? 'done' : x?.s || (k === today ? 'pending' : 'missed');
    return `<i class="d ${c}" title="${k}"></i>`;
  }).join('');
  const b = (act, label) => `<button class="b ${s === act ? 'on' : ''}" data-act="${act}" data-id="${i.id}" aria-pressed="${s === act}">${label}</button>`;
  return `<section class="card item ${s}">
    <div class="row"><div class="grow"><b>${esc(i.name)}</b> ${st ? `<span class="fire">🔥 ${st}</span>` : ''}
      <div class="muted">${esc(i.when)}${s === 'done' && e.t ? ` · done at ${e.t}` : ''}</div></div></div>
    <div class="btns">${b('done', '✓ Done')}${b('delayed', '⏳ Later')}${b('skipped', '✕ Skip')}</div>
    ${missedYesterday ? '<div class="warn">Missed yesterday — never miss twice. Get this one today.</div>' : ''}
    ${e?.r && s !== 'done' ? `<div class="muted">${LABEL[s]}: ${esc(e.r)}</div>` : ''}
    ${i.tip ? `<details><summary>Why &amp; how</summary><p>${esc(i.tip)}</p></details>` : ''}
    <div class="dots" aria-label="last 14 days">${dots}</div>
  </section>`;
}

function render() {
  const today = dateKey(), t = data.days[today] || { items: {} }, items = plan();
  const done = items.filter(i => t.items[i.id]?.s === 'done').length;
  const perfect = streak(data.days, today, (d, k) => items.every(i => i.added > k || okEntry(d?.items?.[i.id])));
  const past = unmarkedPast(data.days, today, data.start, items);
  const avg = avgSleep(data.days, today), reasons = topReasons(data.days, today);
  $('#app').innerHTML = `
    <header>
      <a class="b wide" href="health.html">📈 Health history &amp; trends</a>
      <div class="muted">${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</div>
      <h1>${done}/${items.length} done today</h1>
      <div class="bar"><i style="width:${items.length ? done / items.length * 100 : 0}%"></i></div>
      <div class="muted">${perfect ? `🏆 ${perfect}-day perfect streak` : 'Complete everything today to start a perfect streak'}</div>
    </header>
    ${past.length ? `<button class="banner" data-act="past">⚠️ ${past.length} item${past.length > 1 ? 's' : ''} from previous days not marked — tap to add reasons</button>` : ''}
    ${morningCard(t, today)}
    ${items.map(i => itemCard(i, t.items[i.id], today)).join('')}
    <section class="card">
      <b>Insights</b>
      <div class="muted">Avg sleep (7 days): ${avg ? `<b class="${avg < 7 ? 'bad' : 'good'}">${avg} h</b>` : '—'}</div>
      <div class="muted">Top reasons you miss (30 days): ${reasons.length ? reasons.map(([r, n]) => `${esc(r)} ×${n}`).join(', ') : 'none yet 👌'}</div>
      <div class="legend"><i class="d done"></i>done <i class="d delayed"></i>later <i class="d skipped"></i>skipped <i class="d missed"></i>missed</div>
    </section>
    <details class="card" id="editPlan" ${editOpen ? 'open' : ''}>
      <summary><b>Edit plan</b></summary>
      ${items.map((i, n) => `<div class="row plan-row"><div class="grow">${esc(i.name)}</div>
        <button class="b sm" data-act="up" data-id="${i.id}" aria-label="Move ${esc(i.name)} up" ${n ? '' : 'disabled'}>↑</button>
        <button class="b sm" data-act="down" data-id="${i.id}" aria-label="Move ${esc(i.name)} down" ${n < items.length - 1 ? '' : 'disabled'}>↓</button>
        <button class="b sm" data-act="remove" data-id="${i.id}" aria-label="Remove ${esc(i.name)}">✕</button></div>`).join('')}
      <label>New task<input id="newName" maxlength="40" placeholder="e.g. Vitamin D, 10k steps"></label>
      <label>When<input id="newWhen" maxlength="60" placeholder="e.g. With lunch"></label>
      <label>Tip (optional)<input id="newTip" maxlength="200" placeholder="How / why"></label>
      <button class="b on wide" data-act="add">Add task</button>
      <div class="muted">Removing a task hides it; its past history stays in your backup.</div>
    </details>
    <section class="card">
      <b>Backup</b>
      <div class="muted">Data lives only on this phone. Export now and then.</div>
      <div class="btns"><button class="b" data-act="export">Export</button><label class="b">Import<input type="file" id="importFile" accept="application/json" hidden></label></div>
    </section>`;
}

document.addEventListener('click', async ev => {
  const btn = ev.target.closest('[data-act]');
  if (!btn) return;
  const { act, id } = btn.dataset, today = dateKey();
  if (act === 'done' || act === 'delayed' || act === 'skipped') {
    const items = day(today).items, cur = items[id];
    if (cur?.s === act) delete items[id]; // tap again to undo
    else if (act === 'done') items[id] = { s: 'done', t: nowHM(), ...(cur?.r && { r: cur.r }) };
    else {
      const r = await askReason(`${nameOf(id)} — why ${act === 'delayed' ? 'later' : 'skip'} today?`);
      if (!r) return;
      items[id] = { s: act, r };
    }
  } else if (act === 'past') {
    for (const p of unmarkedPast(data.days, today, data.start, plan())) {
      const r = await askReason(`${p.date} · ${nameOf(p.id)} was never marked. What happened?`, true);
      if (!r) break;
      day(p.date).items[p.id] = r === DONE ? { s: 'done' } : { s: 'missed', r };
      save();
    }
  } else if (act === 'wake') {
    const slept = $('#slept').value, wake = $('#wake').value;
    if (!slept || !wake) return alert('Enter both times');
    Object.assign(day(today), { slept, wake });
  } else if (act === 'editWake') {
    delete day(today).wake;
  } else if (act === 'add') {
    const name = $('#newName').value.trim();
    if (!name) return alert('Enter a task name');
    data.items = [...plan(), { id: 'c' + Date.now(), name, when: $('#newWhen').value.trim(), tip: $('#newTip').value.trim(), added: today }];
  } else if (act === 'remove') {
    if (!confirm(`Remove "${nameOf(id)}" from your plan?`)) return;
    data.items = plan().filter(i => i.id !== id);
  } else if (act === 'up' || act === 'down') {
    const items = [...plan()], n = items.findIndex(i => i.id === id), m = n + (act === 'up' ? -1 : 1);
    if (n < 0 || m < 0 || m >= items.length) return;
    [items[n], items[m]] = [items[m], items[n]];
    data.items = items;
  } else if (act === 'export') {
    const file = new File([JSON.stringify(data)], `stack-backup-${today}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {});
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); }
    return;
  } else return;
  save();
  render();
});

document.addEventListener('change', async e => {
  if (e.target.id !== 'importFile' || !e.target.files[0]) return;
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!d?.days || typeof d.days !== 'object' || !d.start) throw new Error('not a backup file');
    if (!confirm('Replace all current data with this backup?')) return;
    data = d; save(); render();
  } catch (err) { alert('Import failed: ' + err.message); }
});

// Keep "Edit plan" open across re-renders (toggle doesn't bubble, so capture).
document.addEventListener('toggle', e => { if (e.target.id === 'editPlan') editOpen = e.target.open; }, true);

// Re-render when reopened so a new day shows up after midnight.
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render());
render();
