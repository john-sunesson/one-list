// The rules: what an action is, where it is shown and when. No screen, no storage.
// Days are 'YYYY-MM-DD' in the phone's own time, never UTC, so midnight is midnight.

export const AREAS = ['jobb', 'privat'];
const pad = n => String(n).padStart(2, '0');
export const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const timeOf = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const dateOf = (day, hour = 0) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, hour); };
export const addDays = (day, n) => { const d = dateOf(day); d.setDate(d.getDate() + n); return dayOf(d); };
export const daysBetween = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 864e5);
const nextMonday = day => addDays(day, 7 - (dateOf(day).getDay() + 6) % 7);

export const quickDates = today => ({ today, tomorrow: addDays(today, 1), nextweek: nextMonday(today) });

const isDay = v => /^\d{4}-\d\d-\d\d$/.test(v) && dayOf(dateOf(v)) === v;
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** A complete action out of whatever was given, or null without a title. */
export function tidy(a, now) {
  const title = text(a.title, 300);
  if (!title) return null;
  return {
    id: text(a.id, 60) || crypto.randomUUID(),
    title,
    note: text(a.note, 10_000),
    area: AREAS.includes(a.area) ? a.area : 'jobb',
    meeting: text(a.meeting, 80),
    waiting: text(a.waiting, 80),
    due: isDay(a.due) ? a.due : '',
    star: a.star === true,
    created: Number.isFinite(a.created) ? a.created : now.getTime(),
    done: Number.isFinite(a.done) ? a.done : 0,
  };
}

/** Carries out one change on the list. The same rule on every device, in the order GitHub got them. */
export function applyOp(items, op) {
  const at = items.findIndex(a => a.id === op.id);
  if (op.type === 'put') { if (at < 0) items.push(op.action); else items[at] = op.action; }
  if (at < 0) return; // changed here, removed elsewhere: it stays removed
  if (op.type === 'edit') items[at] = tidy({ ...items[at], ...op.patch }, new Date(op.at)) ?? items[at];
  if (op.type === 'remove') items.splice(at, 1);
}

/** Text shared from another app: the first line is the title, the rest a note. */
export function fromShared({ title = '', text: body = '', url = '' }) {
  const lines = [title, ...body.split('\n'), url].map(l => l.trim()).filter(Boolean);
  const [first = '', ...rest] = lines.filter((l, i) => lines.indexOf(l) === i);
  const long = first.length > 300;
  return { title: first.slice(0, 300), note: [long ? first : '', ...rest].filter(Boolean).join('\n') };
}

const byUrgency = (a, b) => (b.star - a.star) || (a.due || '9').localeCompare(b.due || '9') || (a.created - b.created);
const inArea = area => a => !area || a.area === area;
const grouped = (items, names, nameOf) => names
  .map(name => ({ name, items: items.filter(a => nameOf(a) === name) }))
  .filter(g => g.items.length);

/** Everything to look at today: late, due today, and whatever never got a date. */
export function nowView(items, today, area = '') {
  const open = items.filter(a => !a.done && a.due <= today && (a.due || !a.waiting) && inArea(area)(a)).sort(byUrgency);
  return grouped(open, ['overdue', 'today', 'undated'], a => (!a.due ? 'undated' : a.due < today ? 'overdue' : 'today'));
}

export function laterView(items, today, area = '') {
  const monday = nextMonday(today), tomorrow = addDays(today, 1), after = addDays(monday, 7);
  const open = items.filter(a => !a.done && a.due > today && inArea(area)(a))
    .sort((a, b) => a.due.localeCompare(b.due) || byUrgency(a, b));
  return grouped(open, ['tomorrow', 'week', 'nextweek', 'beyond'],
    a => (a.due === tomorrow ? 'tomorrow' : a.due < monday ? 'week' : a.due < after ? 'nextweek' : 'beyond'));
}

/** Grouped by the person being waited for. */
export function waitingView(items, area = '') {
  const open = items.filter(a => !a.done && a.waiting && inArea(area)(a)).sort(byUrgency);
  const key = a => a.waiting.toLocaleLowerCase('sv');
  return grouped(open, [...new Set(open.map(key))].sort((a, b) => a.localeCompare(b, 'sv')), key)
    .map(g => ({ name: g.items[0].waiting, items: g.items }));
}

const DONE_LATELY = 30; // days
const sameName = (a, b) => a.toLocaleLowerCase('sv') === b.toLocaleLowerCase('sv');

/** One meeting or project: what is mine, what others owe, and what was finished lately. */
export function meetingView(items, name, today, area = '') {
  const here = items.filter(a => sameName(a.meeting, name) && inArea(area)(a));
  const open = here.filter(a => !a.done).sort(byUrgency);
  const done = here.filter(a => a.done && daysBetween(dayOf(new Date(a.done)), today) <= DONE_LATELY).sort((a, b) => b.done - a.done);
  return grouped([...open, ...done], ['mine', 'waiting', 'done'], a => (a.done ? 'done' : a.waiting ? 'waiting' : 'mine'));
}

/** Every meeting or project, the latest used first, with how much is still open. */
export function meetings(items, area = '') {
  const all = new Map();
  for (const a of items.filter(a => a.meeting && inArea(area)(a)).sort((a, b) => b.created - a.created)) {
    const key = a.meeting.toLocaleLowerCase('sv');
    if (!all.has(key)) all.set(key, { name: a.meeting, open: 0 });
    if (!a.done) all.get(key).open++;
  }
  return [...all.values()];
}

/** Newest first, grouped by the day it was finished. */
export function doneView(items, area = '', limit = Infinity) {
  const done = items.filter(a => a.done && inArea(area)(a)).sort((a, b) => b.done - a.done).slice(0, limit);
  const key = a => dayOf(new Date(a.done));
  return grouped(done, [...new Set(done.map(key))], key);
}

/** Every word must be somewhere in the action. Unfinished first. */
export function search(items, query, area = '') {
  const words = query.toLocaleLowerCase('sv').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items.filter(a => {
    const all = [a.title, a.note, a.meeting, a.waiting].join('\n').toLocaleLowerCase('sv');
    return inArea(area)(a) && words.every(w => all.includes(w));
  }).sort((a, b) => (!!a.done - !!b.done) || (b.done - a.done) || byUrgency(a, b));
}

// ---- Calendar --------------------------------------------------------------

/** When a reminder makes sense: nine in the morning, or the next full hour if that day is here. */
export function suggestReminder(action, now) {
  const today = dayOf(now);
  if (!action.due) return dateOf(addDays(today, 1), 9);
  if (action.due > today) return dateOf(action.due, 9);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1);
}

const escIcs = s => s.replace(/[\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
// Calendar files allow 75 bytes per line; longer ones continue after a space.
function fold(line) {
  const out = [];
  let part = '', size = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > 73) { out.push(part); part = ''; size = 0; }
    part += c;
    size += n;
  }
  return [...out, part].join('\r\n ');
}

/** A calendar file that rings at the given day and time. */
export function calendarFile(action, day, time, now) {
  const stamp = d => dayOf(d).replace(/-/g, '') + 'T' + timeOf(d).replace(':', '') + '00';
  const [h, m] = time.split(':').map(Number);
  const start = dateOf(day, h);
  start.setMinutes(m);
  const about = [action.meeting, action.waiting && `Väntar på ${action.waiting}`, action.note].filter(Boolean).join('\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//One List//SV', 'BEGIN:VEVENT',
    `UID:${action.id}-${start.getTime()}@one-list`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + 15 * 60_000))}`,
    `SUMMARY:${escIcs(action.title)}`, ...(about ? [`DESCRIPTION:${escIcs(about)}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${escIcs(action.title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}
