// Steps talk to the real rules and the real store; only the clock and the phone's storage are stand-ins.
import { expect } from 'vitest';
import { After, Before, Given, Then, When } from 'quickpickle';
import * as core from '../docs/core.js';
import { startDev } from '../scripts/dev.js';
import { Store } from '../docs/store.js';

export function fakeStorage() {
  const data = new Map();
  return {
    data, full: false,
    getItem: k => data.get(k) ?? null,
    setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); data.set(k, v); },
  };
}

Before(w => {
  w.storage = fakeStorage();
  w.now = new Date();
  w.open = () => { w.store = new Store(w.storage, () => w.now); };
  w.open();
  w.area = '';
  w.add = values => w.store.add(values);
  w.byTitle = title => w.store.items.find(a => a.title === title);
  w.views = { Now: () => core.nowView(w.store.items, core.dayOf(w.now), w.area), Later: () => core.laterView(w.store.items, core.dayOf(w.now), w.area) };
  w.titles = (view, group) => (view.find(g => g.name === group)?.items ?? []).map(a => a.title);
});

Given('it is {string}', (w, when) => { w.now = new Date(when.replace(' ', 'T') + ':00'); });
Given('the action {string} due {string}', (w, title, due) => { w.add({ title, due }); });
Given('the important action {string} due {string}', (w, title, due) => { w.add({ title, due, star: true }); });
Given('the private action {string} due {string}', (w, title, due) => { w.add({ title, due, area: 'privat' }); });
Given('the action {string} that waits for {string}', (w, title, waiting) => { w.add({ title, waiting }); });
Given('the action {string} that waits for {string} due {string}', (w, title, waiting, due) => { w.add({ title, waiting, due }); });
Given('these actions', (w, table) => { for (const a of table.hashes()) { w.now = new Date(w.now.getTime() + 1); w.add(a); } });
When('I write down {string} with the note {string}', (w, title, note) => { w.add({ title, note }); });
When('I postpone {string} to {string}', (w, title, when) => { w.store.postpone(w.byTitle(title).id, core.quickDates(core.dayOf(w.now))[when]); });
Then('{string} is saved with the note {string}', (w, title, note) => { expect(w.byTitle(title).note).toBe(note); });
Then('the meeting {string} shows {string} under {string}', (w, name, titles, group) => { expect(w.titles(core.meetingView(w.store.items, name, core.dayOf(w.now)), group).join(', ')).toBe(titles); });
Then('the meetings are {string}', (w, text) => { expect(core.meetings(w.store.items, w.area).map(m => `${m.name} ${m.open}`).join(', ')).toBe(text); });
Given('{string} has the note {string}', (w, title, note) => { w.store.edit(w.byTitle(title).id, { note }); });
Given('the phone has no room left', w => { w.storage.full = true; });

When('I write down {string}', (w, title) => { w.add({ title }); });
When('I write down {string} from the meeting {string}', (w, title, meeting) => { w.add({ title, meeting }); });
When('I write down the private action {string}', (w, title) => { w.add({ title, area: 'privat' }); });
When('I have typed {string} without adding it', (w, title) => { w.store.remember({ draft: { title } }); });
When('the app is closed and opened again', w => w.open());
When('I share the text {string} to the app', (w, text) => { w.shared = core.fromShared({ text: text.replaceAll('\\n', '\n') }); });
When('I only look at {string}', (w, area) => { w.area = area; });
When('I finish {string}', (w, title) => { w.store.finish(w.byTitle(title).id); });
When('I remove {string}', (w, title) => { w.store.remove(w.byTitle(title).id); });
When('I undo', w => { w.store.undo(); });
When('I search for {string}', (w, words) => { w.found = core.search(w.store.items, words); });
When('I put {string} in the calendar at {string}', (w, title, time) => {
  const a = w.byTitle(title);
  w.ics = core.calendarFile(a, a.due, time, w.now);
});

Then('{string} is shown under {string} in {word}', (w, title, group, view) => { expect(w.titles(w.views[view](), group)).toContain(title); });
Then('{string} is not in Now', (w, title) => { expect(w.views.Now().flatMap(g => g.items.map(a => a.title))).not.toContain(title); });
Then('nothing is on the list', w => { expect(w.store.items).toEqual([]); });
Then('the meeting is already filled in as {string}', (w, meeting) => { expect(w.store.suggestion().meeting).toBe(meeting); });
Then('the next action is suggested as {string}', (w, area) => { expect(w.store.suggestion().area).toBe(area); });
Then('the capture field says {string}', (w, title) => { expect(w.store.memo.draft.title).toBe(title); });
Then('the capture is prefilled with the title {string} and the note {string}', (w, title, note) => { expect(w.shared).toEqual({ title, note }); });
Then('the order under {string} is {string}', (w, group, order) => { expect(w.titles(w.views.Now(), group).join(', ')).toBe(order); });
Then('the quick date {string} is {string}', (w, name, day) => { expect(core.quickDates(core.dayOf(w.now))[name]).toBe(day); });
Then('{string} is listed as waiting for {string}', (w, title, who) => { expect(w.titles(core.waitingView(w.store.items), who)).toContain(title); });
Then('{string} is in Done on {string}', (w, title, day) => { expect(w.titles(core.doneView(w.store.items), day)).toContain(title); });
Then('the search finds {string}', (w, title) => { expect(w.found.map(a => a.title).join(', ')).toBe(title); });
Then('I am told that saving failed', w => { expect(w.store.failed).toBe(true); expect(w.store.items).toEqual([]); });
Then('the calendar entry starts {string} in the phone\'s own time', (w, start) => { expect(w.ics).toContain(`\r\nDTSTART:${start}\r\n`); });
Then('it rings at the start', w => { expect(w.ics).toContain('\r\nTRIGGER:PT0M\r\n'); });
Then('its title is {string}', (w, title) => { expect(w.ics).toContain(`\r\nSUMMARY:${title}\r\n`); });
Then('the suggested reminder for {string} is {string}', (w, title, when) => {
  const d = core.suggestReminder(w.byTitle(title), w.now);
  expect(`${core.dayOf(d)} ${core.timeOf(d)}`).toBe(when);
});

// ---- Two devices and one GitHub ----

Given('a phone and a computer that share the list', async w => {
  w.dev = await startDev();
  w.devices = {};
  w.start = name => { w.devices[name].store = new Store(w.devices[name].storage, () => w.now, { ...w.dev.login }); };
  for (const name of ['phone', 'computer']) { w.devices[name] = { storage: fakeStorage() }; w.start(name); }
});
After(w => { w.dev?.server.closeAllConnections(); w.dev?.server.close(); });
const on = (w, name) => w.devices[name].store;
const idOf = (store, title) => store.items.find(a => a.title === title).id;

Given('the {word} has no signal', (w, d) => { on(w, d).login.api = 'http://localhost:1'; });
When('the {word} has signal again', (w, d) => { on(w, d).login.api = w.dev.login.api; });
When('the {word} writes down {string}', (w, d, title) => { on(w, d).add({ title }); });
When('the {word} changes the title {string} to {string}', (w, d, title, to) => { on(w, d).edit(idOf(on(w, d), title), { title: to }); });
When('the {word} stars {string}', (w, d, title) => { on(w, d).edit(idOf(on(w, d), title), { star: true }); });
Then('{string} is starred on the {word}', (w, title, d) => { expect(on(w, d).items).toMatchObject([{ title, star: true }]); });
When('the {word} removes {string}', (w, d, title) => { on(w, d).remove(idOf(on(w, d), title)); });
When('the {word} undoes', (w, d) => { on(w, d).undo(); });
When('the {word} is restarted', (w, d) => w.start(d));
When('the {word} syncs', (w, d) => on(w, d).sync());
When('both sync at once', w => Promise.all([on(w, 'phone').sync(), on(w, 'computer').sync()]));
When('the key stops working', w => { on(w, 'phone').login.token = 'expired'; });
When('the list is gone from GitHub', w => { w.dev.files.clear(); });
Then('the {word} shows {string}', (w, d, titles) => { expect(on(w, d).items.map(a => a.title).sort().join(', ')).toBe(titles); });
Then('the {word} says it has something unsent', (w, d) => { expect(on(w, d).status).toBe('offline'); expect(on(w, d).unsent).toBe(true); });
Then('the {word} says everything is sent', (w, d) => { expect(on(w, d).status).toBe('ok'); expect(on(w, d).unsent).toBe(false); });
Then('the {word} asks for a new key', (w, d) => { expect(on(w, d).status).toBe('login'); });
