import { AREAS, calendarFile, dateOf, dayOf, daysBetween, doneView, fromShared, laterView, meetings, meetingView, nowView, quickDates, search, suggestReminder, timeOf, waitingView } from './core.js';
import { unseal } from './login.js';
import { Store } from './store.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const icon = (path, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const STAR = icon('M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9L6.7 20l1.1-6-4.4-4.2 6-.8z', 'starry');
const AREA = { jobb: 'Jobb', privat: 'Privat' };
const DONE_SHOWN = 100;

const store = new Store(localStorage, undefined, null, () => render());
store.login = store.read('login', null);
const today = () => dayOf(new Date());
// A refresh stays where you were, but opening the app starts with everything that needs
// attention, so nothing hides behind a forgotten filter.
const place = { get: k => { try { return sessionStorage.getItem('onelist.' + k) ?? ''; } catch { return ''; } }, set: (k, v) => { try { sessionStorage.setItem('onelist.' + k, v); } catch { /* blocked: starts at Nu */ } } };
let tab = ['later', 'waiting', 'done'].find(t => t === place.get('tab')) ?? 'now', area = AREAS.find(a => a === place.get('area')) ?? '', query = null, meeting = place.get('meeting');

// ---- Words for days ----------------------------------------------------------

const long = day => dateOf(day).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' });
function dayName(day) {
  const n = daysBetween(today(), day);
  if (n === 0) return 'i dag';
  if (n === 1) return 'i morgon';
  if (n === -1) return 'i går';
  if (n < 0 && n > -15) return `för ${-n} dagar sedan`;
  if (n > 0 && n < 7) return dateOf(day).toLocaleDateString('sv-SE', { weekday: 'long' });
  const sameYear = day.slice(0, 4) === today().slice(0, 4);
  return dateOf(day).toLocaleDateString('sv-SE', { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}
const upper = s => s[0].toUpperCase() + s.slice(1);

// ---- The list ------------------------------------------------------------------

// Untouched parts are left alone, so nothing flickers or loses focus on a sync.
const drawn = new Map();
function draw(id, html) {
  if (drawn.get(id) === html) return;
  drawn.set(id, html);
  $(id).innerHTML = html;
}

const GROUPS = { overdue: 'Försenat', today: 'I dag', undated: 'Utan datum', tomorrow: 'I morgon', week: 'Senare i veckan', nextweek: 'Nästa vecka', beyond: 'Längre fram', mine: 'Att göra', waiting: 'Väntar på andra', done: 'Klart senaste månaden' };
const EMPTY = {
  now: ['Inget att göra just nu', 'Tryck på plus så fort någon ber dig om något.'],
  later: ['Inget inplanerat', 'Det som har ett senare datum hamnar här.'],
  waiting: ['Du väntar inte på någon', 'Skriv ett namn under ”Väntar på någon?” när någon annan ska göra något.'],
  done: ['Inget klart än', 'Det du bockar av sparas här.'],
  meeting: ['Inget härifrån just nu', 'Tryck på plus för att lägga till något från mötet.'],
  search: ['Ingen träff', 'Sökningen letar i text, anteckningar, möten och namn.'],
};

function row(a, view, group) {
  const added = dayOf(new Date(a.created));
  const when = a.done ? (['search', 'meeting'].includes(view) ? `klart ${dayName(dayOf(new Date(a.done)))}` : '')
    : !a.due ? (added < today() ? `tillagd ${dayName(added)}` : '')
    : a.due < today() ? `<span class="late">${-daysBetween(today(), a.due) === 1 ? '1 dag' : `${-daysBetween(today(), a.due)} dagar`} sen</span>`
    : ['today', 'tomorrow'].includes(group) ? '' : dayName(a.due);
  const meta = [when, a.waiting && view !== 'waiting' && `väntar på ${esc(a.waiting)}`, !area && a.area === 'privat' && AREA.privat, a.note && 'anteckning'].filter(Boolean);
  const quick = quickDates(today());
  const later = group !== 'overdue' ? [] : [[quick.tomorrow, 'I morgon'], [quick.nextweek, 'På måndag']].filter(([v], i) => !i || v !== quick.tomorrow);
  const extra = [
    meta.length && `<span class="meta" data-act="open" data-id="${esc(a.id)}">${meta.join(' · ')}</span>`,
    a.meeting && view !== 'meeting' && `<button class="meeting" data-act="meeting" data-name="${esc(a.meeting)}">${esc(a.meeting)}</button>`,
    later.length && `<span class="later">${later.map(([v, name]) => `<button data-act="postpone" data-id="${esc(a.id)}" data-day="${v}">${name}</button>`).join('')}</span>`,
  ].filter(Boolean);
  return `<li class="${a.done ? 'finished' : ''}">
    <button class="box" data-act="finish" data-id="${esc(a.id)}" aria-pressed="${!!a.done}" aria-label="Klart: ${esc(a.title)}"><span>${icon('M5 13l5 5 9-11')}</span></button>
    <div class="body"><button class="open" data-act="open" data-id="${esc(a.id)}"><span class="name">${esc(a.title)}</span></button>${extra.length ? `<div class="extra">${extra.join('')}</div>` : ''}</div>
    ${a.done ? '' : `<button class="star" data-act="star" data-id="${esc(a.id)}" aria-pressed="${a.star}" aria-label="Viktig: ${esc(a.title)}">${STAR}</button>`}</li>`;
}

function trouble() {
  if (store.failed) return 'Enhetens lagring är full. Det senaste kunde inte sparas.';
  if (store.status === 'login') return 'GitHub släpper inte in appen. Nyckeln kan ha gått ut. Allt finns kvar här.';
  if (store.status === 'offline') return store.unsent ? 'Ingen kontakt. Sparat här, skickas när du har nät.' : 'Ingen kontakt. Du ser den senast hämtade listan.';
  return '';
}

function render() {
  if (!store.login) return;
  const items = store.items, day = today();
  const sum = groups => groups.reduce((n, g) => n + g.items.length, 0);
  const now = nowView(items, day, area), count = name => sum(now.filter(g => g.name === name));
  const late = count('overdue'), due = count('today'), undated = count('undated');
  draw('heading', esc(upper(dateOf(day).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', ''))));
  draw('summary', [late && `<b>${late} ${late === 1 ? 'försenad' : 'försenade'}</b>`, due && `${due} i dag`, undated && `${undated} utan datum`].filter(Boolean).join(' · ') || 'Inget att göra just nu');
  const views = { now: a => nowView(items, day, a), later: a => laterView(items, day, a), waiting: a => waitingView(items, a), done: a => doneView(items, a) };
  const open = groups => sum(groups.filter(g => g.name !== 'done'));
  const counted = meeting ? a => open(meetingView(items, meeting, day, a)) : query === null ? a => sum(views[tab](a)) : a => (query.trim() ? search(items, query, a).length : meetings(items, a).reduce((n, m) => n + m.open, 0));
  draw('areas', ['', ...AREAS].map(v => `<button data-act="area" data-area="${v}" aria-pressed="${area === v}">${AREA[v] ?? 'Jobb + privat'} ${counted(v)}</button>`).join(''));
  for (const t of ['now', 'later', 'waiting']) $('n-' + t).textContent = sum(views[t](area)) || '';
  $('search-row').hidden = query === null || !!meeting;
  for (const b of document.querySelectorAll('nav [data-tab]')) b.setAttribute('aria-current', !meeting && query === null && b.dataset.tab === tab ? 'page' : 'false');
  $('status').textContent = trouble();
  $('a-sync').textContent = trouble() || (store.unsent ? 'Skickar …' : 'Allt är skickat.');

  const view = meeting ? 'meeting' : query === null ? tab : 'search';
  const hits = view === 'search' ? search(items, query, area) : [];
  const groups = view === 'now' ? now
    : view === 'meeting' ? meetingView(items, meeting, day, area)
    : view === 'later' ? laterView(items, day, area)
    : view === 'waiting' ? waitingView(items, area)
    : view === 'done' ? doneView(items, area, DONE_SHOWN)
    : hits.length ? [{ name: 'Träffar', items: hits }] : [];
  const title = name => (view === 'done' ? upper(dayName(name)) : GROUPS[name] ?? name);
  const heading = view === 'waiting' || view === 'search' ? name => name : title;
  const [head, hint] = view === 'search' && !query.trim() ? ['', 'Skriv ett ord, ett namn eller ett möte.'] : EMPTY[view];
  const known = view === 'search' && !query.trim() ? meetings(items, area).slice(0, 30) : [];
  draw('list', (view === 'meeting' ? `<div class="place"><button data-act="meeting-close">${icon('M15 5l-7 7 7 7')}Tillbaka</button><h2>${esc(meeting)}</h2></div>` : '')
    + (known.length ? `<section><h2>Möten och projekt</h2><ul>${known.map(m => `<li><button class="pick" data-act="meeting" data-name="${esc(m.name)}"><span class="name">${esc(m.name)}</span> <small>${m.open}</small></button></li>`).join('')}</ul></section>` : '')
    + groups.map(g => `<section class="${view === 'now' ? g.name : ''}"><h2><span>${esc(heading(g.name))}</span> <small>${g.items.length}</small></h2><ul>${g.items.map(a => row(a, view, g.name)).join('')}</ul></section>`).join('')
    + (groups.length || known.length ? '' : `<p class="empty">${head ? `<b>${head}</b>` : ''}${hint}</p>`)
    + (view === 'done' && sum(groups) === DONE_SHOWN ? `<p class="soft">De ${DONE_SHOWN} senaste visas. Sök för att hitta äldre.</p>` : ''));

  const options = field => store.used(field).map(v => `<option value="${esc(v)}">`).join('');
  draw('meetings', options('meeting'));
  draw('people', options('waiting'));
  navigator.setAppBadge?.(sum(nowView(items, day).filter(g => g.name !== 'undated'))).catch(() => {});
}

function toast(text) {
  $('toast-text').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { $('toast').hidden = true; }, 8000);
}

// ---- Choosing day and area, the same in both forms --------------------------------

function drawDue(id, due) {
  const quick = quickDates(today());
  const chips = [['', 'Inget datum'], [quick.today, 'I dag'], [quick.tomorrow, 'I morgon']];
  if (quick.nextweek !== quick.tomorrow) chips.push([quick.nextweek, 'På måndag']);
  draw(id, `<span class="label"></span><div class="chips">
    ${chips.map(([v, name]) => `<button type="button" data-due="${v}">${name}</button>`).join('')}
    <input type="date" aria-label="Annat datum"></div>`);
  // Changed in place: the phone's date wheel closes if its field is replaced.
  const box = $(id), field = box.querySelector('input');
  box.querySelector('.label').textContent = due ? `När? ${upper(long(due))}` : 'När?';
  for (const b of box.querySelectorAll('[data-due]')) b.setAttribute('aria-pressed', b.dataset.due === due);
  if (field.value !== due) field.value = due;
}
function drawArea(id, value) {
  draw(id, `<div class="chips" role="group" aria-label="Jobb eller privat">${AREAS.map(v => `<button type="button" data-pick="${v}">${AREA[v]}</button>`).join('')}</div>`);
  for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.pick === value);
}

// ---- Writing down ------------------------------------------------------------------

let draft = null, added = [];
const emptyDraft = () => ({ title: '', note: '', due: '', waiting: '', ...store.suggestion(), ...(area ? { area } : {}), ...(meeting ? { meeting } : {}) });

function showDraft() {
  $('c-title').value = draft.title;
  $('c-meeting').value = draft.meeting;
  $('c-waiting').value = draft.waiting;
  $('c-note').value = draft.note;
  drawDue('c-due', draft.due);
  drawArea('c-area', draft.area);
}

function openCapture() {
  if ($('capture').open) return;
  draft = { ...emptyDraft(), ...store.memo.draft };
  added = [];
  drawAdded();
  $('c-msg').textContent = '';
  showDraft();
  $('capture').showModal();
  $('c-title').focus();
}

// Kept on every keystroke: a call or a dead battery must not cost a thought.
function keepDraft() {
  Object.assign(draft, { title: $('c-title').value, note: $('c-note').value, meeting: $('c-meeting').value, waiting: $('c-waiting').value });
  store.remember({ draft: draft.title.trim() || draft.note.trim() ? draft : null });
}

function addDraft() {
  const action = store.add(draft);
  if (!action) {
    $('c-msg').textContent = store.failed ? trouble() : draft.note.trim() ? 'Skriv också vad som ska göras.' : '';
    return false;
  }
  navigator.storage?.persist?.().catch(() => {});
  store.remember({ draft: null });
  added.push(action);
  drawAdded();
  draft = { ...emptyDraft(), area: action.area };
  $('c-msg').textContent = '';
  showDraft();
  send();
  return true;
}

const asLine = a => `${a.title}${a.waiting ? ` (${a.waiting})` : ''}${a.due ? `, ${dateOf(a.due).toLocaleDateString('sv-SE', { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}`;
function drawAdded() {
  draw('c-added', !added.length ? '' : `<span class="label">Tillagt nu</span><ul>${added.map(a => `<li>${esc(asLine(a))}</li>`).join('')}</ul>
    <button type="button" data-act="share-added">Dela som text</button>`);
}

$('capture-form').addEventListener('submit', e => { e.preventDefault(); addDraft(); $('c-title').focus(); });
$('capture-form').addEventListener('input', e => { if (e.target.type !== 'date') keepDraft(); });
for (const id of ['c-title', 'e-title']) {
  $(id).addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    if (id === 'c-title') $('capture-form').requestSubmit(); else $(id).blur();
  });
}

// ---- One action ----------------------------------------------------------------------

const FIELDS = { 'e-title': 'title', 'e-note': 'note', 'e-meeting': 'meeting', 'e-waiting': 'waiting' };
let editing = null, typed = new Set();

function openEdit(id) {
  const a = store.get(id);
  if (!a) return;
  editing = id;
  typed = new Set();
  for (const [el, k] of Object.entries(FIELDS)) $(el).value = a[k];
  showReminder();
  $('e-info').textContent = `Tillagd ${long(dayOf(new Date(a.created)))}${a.done ? `, klar ${long(dayOf(new Date(a.done)))}` : ''}`;
  drawEdit();
  $('edit').showModal();
  document.activeElement?.blur(); // no keyboard popping up before anyone asked for it
  $('edit').scrollTop = 0;
}
function showReminder() {
  const at = suggestReminder(store.get(editing), new Date());
  $('r-day').value = dayOf(at);
  $('r-time').value = timeOf(at);
}
function drawEdit() {
  const a = store.get(editing);
  if (!a) return;
  drawDue('e-due', a.due);
  drawArea('e-area', a.area);
  draw('e-star', `${STAR} Viktig`);
  $('e-star').setAttribute('aria-pressed', a.star);
  $('e-finish').textContent = a.done ? 'Inte klar' : 'Markera som klar';
}
/** Saves as you go; only what differs, so a change from another device is not undone. */
function change(patch) {
  const a = store.get(editing);
  if (!a || Object.entries(patch).every(([k, v]) => a[k] === v)) return;
  store.edit(editing, patch);
  drawEdit();
  send();
}
function saveTyped() {
  const patch = Object.fromEntries([...typed].map(el => [FIELDS[el], $(el).value.trim()]));
  typed = new Set();
  if (patch.title === '') { delete patch.title; $('e-title').value = store.get(editing)?.title ?? ''; }
  change(patch);
}
$('edit-form').addEventListener('input', e => { if (FIELDS[e.target.id]) typed.add(e.target.id); });
$('edit-form').addEventListener('change', saveTyped);
$('edit-form').addEventListener('submit', e => { e.preventDefault(); $('edit').close(); });
$('edit').addEventListener('close', saveTyped);

// ---- Taps ------------------------------------------------------------------------------

function finish(id) {
  const a = store.get(id);
  if (!a || !store.finish(id, !a.done)) return render();
  toast(`${a.done ? 'Inte klar' : 'Klart'}: ${a.title}`);
  send();
}

/** A meeting's page, or '' for none. */
function goTo(name) { meeting = name; place.set('meeting', name); }

const actions = {
  tab(el) { tab = el.dataset.tab; place.set('tab', tab); query = null; goTo(''); render(); scrollTo(0, 0); },
  area(el) { area = el.dataset.area; place.set('area', area); render(); },
  meeting(el) { goTo(el.dataset.name); render(); scrollTo(0, 0); },
  'meeting-close'() { goTo(''); render(); scrollTo(0, 0); },
  postpone(el) {
    const a = store.get(el.dataset.id);
    if (a && store.postpone(a.id, el.dataset.day)) { toast(`Flyttad till ${dayName(el.dataset.day)}: ${a.title}`); send(); }
  },
  search() { goTo(''); query = ''; $('query').value = ''; render(); $('query').focus(); scrollTo(0, 0); },
  'search-close'() { query = null; render(); },
  new() { openCapture(); },
  // What has been typed is saved, never thrown away.
  'capture-done'() { if (!(draft.title.trim() || draft.note.trim()) || addDraft()) $('capture').close(); },
  async 'share-added'() {
    const meeting = added[0].meeting;
    const text = (meeting && added.every(a => a.meeting === meeting) ? `${meeting}\n` : '') + added.map(a => `- ${asLine(a)}`).join('\n');
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); $('c-msg').textContent = 'Kopierat.'; }
    } catch (e) { if (e.name !== 'AbortError') $('c-msg').textContent = 'Det gick inte att dela.'; }
  },
  finish(el) { finish(el.dataset.id); },
  star(el) { const a = store.get(el.dataset.id); if (a) { store.edit(a.id, { star: !a.star }); send(); } },
  open(el) { openEdit(el.dataset.id); },
  'edit-star'() { change({ star: !store.get(editing)?.star }); },
  'edit-finish'() { saveTyped(); $('edit').close(); finish(editing); },
  remove() {
    saveTyped();
    $('edit').close();
    const a = store.get(editing);
    if (a && store.remove(editing)) { toast(`Borttagen: ${a.title}`); send(); }
  },
  undo() { $('toast').hidden = true; store.undo(); send(); },
  calendar() {
    saveTyped();
    const day = $('r-day').value, time = $('r-time').value, a = store.get(editing);
    if (!a || !day || !time) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([calendarFile(a, day, time, new Date())], { type: 'text/calendar' }));
    link.download = 'paminnelse.ics';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  },
  close(el) { el.closest('dialog').close(); },
  about() { showAbout(); $('about').showModal(); },
  async install() {
    if (!installer) { $('install-how').hidden = false; return; }
    installer.prompt();
    await installer.userChoice;
    installer = null; // the browser allows each offer once
    showAbout();
  },
  async badge() { await Notification.requestPermission(); showAbout(); render(); },
};

function setDue(el, due) {
  if (el.closest('#capture')) { draft.due = due; drawDue('c-due', due); return keepDraft(); }
  change({ due });
  showReminder();
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'), due = e.target.closest('[data-due]'), pick = e.target.closest('[data-pick]');
  if (el) actions[el.dataset.act]?.(el);
  else if (due) setDue(due, due.dataset.due);
  else if (pick?.closest('#capture')) { draft.area = pick.dataset.pick; drawArea('c-area', draft.area); keepDraft(); }
  else if (pick) change({ area: pick.dataset.pick });
});
document.addEventListener('change', e => { if (e.target.matches('.chips input[type=date]')) setDue(e.target, e.target.value); });
$('query').addEventListener('input', e => { query = e.target.value; render(); });

// ---- Installing --------------------------------------------------------------------------

let installer = null;
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function showAbout() {
  $('install').hidden = installed();
  $('install-how').textContent = 'standalone' in navigator
    ? 'Öppna sidan i Safari, tryck på Dela och välj Lägg till på hemskärmen. Öppna sedan appen från ikonen och skriv lösenordet en gång.'
    : 'Öppna sidan i Chrome, tryck på de tre prickarna och välj Installera app eller Lägg till på startskärmen.';
  $('badge').hidden = !(installed() && 'setAppBadge' in navigator && globalThis.Notification?.permission === 'default');
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; });
addEventListener('appinstalled', () => { $('install').hidden = true; });

// ---- Logging in and staying in sync --------------------------------------------------------

/** '' when it worked, otherwise what to say. */
async function logIn(word) {
  let file;
  try {
    const res = await fetch('login.json', { cache: 'no-store' });
    if (res.status === 404) return 'Listan är inte uppsatt än. Följ stegen i README.';
    file = await res.json();
  } catch { return 'Ingen kontakt. Försök igen när du har nät.'; }
  const token = await unseal(file, word);
  if (!token) return 'Fel lösenord.';
  store.login = { api: file.api ?? 'https://api.github.com', repo: file.repo, token };
  store.write('word', word);
  store.write('login', store.login);
  return '';
}

$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('login-msg').textContent = 'Öppnar …';
  const problem = await logIn($('word').value);
  $('login-msg').textContent = problem;
  if (!problem) open();
});

// Several quick taps become one save.
let sending;
function send() { clearTimeout(sending); sending = setTimeout(sync, 800); }
let renewed = false;
async function sync() {
  await store.sync();
  // The key was replaced: the same password unlocks the new one.
  if (store.status === 'login' && !renewed) {
    renewed = true;
    if (!await logIn(store.read('word', ''))) await store.sync();
  }
}

function open() {
  $('login').hidden = true;
  $('app').hidden = false;
  render();
  const tick = () => { if (!document.hidden) { render(); sync(); } };
  tick();
  setInterval(tick, 5000);
  addEventListener('online', tick);
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); else tick(); });
  if (asked.has('new') || store.memo.draft) openCapture();
}

// Text shared from another app becomes the draft at once, so it survives logging in.
// Something half-written from before is saved as an action, not pushed out.
const asked = new URLSearchParams(location.search);
const shared = fromShared(Object.fromEntries(asked));
if (shared.title) {
  const old = store.memo.draft;
  if (old && !store.add(old)) shared.note = [old.note, shared.note].filter(Boolean).join('\n');
  store.remember({ draft: { ...emptyDraft(), ...shared } });
}
if (shared.title || asked.has('new')) history.replaceState(null, '', location.pathname);

// On localhost saved copies would hide code changes; open /?sw to test offline use.
if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || asked.has('sw'))) navigator.serviceWorker.register('sw.js');
if (store.login) open(); else $('login').hidden = false;
