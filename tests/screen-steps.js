// Runs the real page, index.html with app.js, in a pretend browser and taps its buttons.
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { expect, vi } from 'vitest';
import { After, Given, Then, When } from 'quickpickle';
import { addDays, dayOf } from '../docs/core.js';
import { Store } from '../docs/store.js';
import { fakeStorage } from './steps.js';

const HTML = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');

async function openPage(w) {
  closePage(w);
  const { window } = w.page = new JSDOM(HTML, { url: 'https://example.test/one-list/', pretendToBeVisual: true });
  // jsdom has no dialogs that open and close.
  Object.assign(window.HTMLDialogElement.prototype, {
    showModal() { this.open = true; },
    close() { this.open = false; this.dispatchEvent(new window.Event('close')); },
  });
  const listen = window.addEventListener.bind(window);
  const globals = { document: window.document, location: window.location, history: window.history, navigator: window.navigator,
    addEventListener: listen, scrollTo() {}, setInterval() {}, localStorage: w.local, sessionStorage: w.session,
    fetch: async () => { throw new Error('no signal'); } };
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value);
  vi.resetModules(); // so the code starts from the beginning
  await import('../docs/app.js');
}
function closePage(w) { vi.unstubAllGlobals(); w.page?.window.close(); w.page = null; }
After(w => closePage(w));

const all = (w, selector) => [...w.page.window.document.querySelectorAll(selector)];
const words = el => el.textContent.replace(/\s+/g, ' ').trim();
const tabs = w => all(w, 'nav [data-tab]').map(el => {
  const count = el.querySelector('b')?.textContent ?? '';
  return { el, name: words(el).slice(count.length), count: count || '0' };
});
const filters = w => all(w, '#areas button').map(el => ({ el, name: words(el).replace(/ \d+$/, ''), text: words(el) }));
const named = (list, name) => { const hit = list.find(x => x.name === name); expect(hit, `"${name}" on the screen`).toBeTruthy(); return hit.el; };

Given('the app is open with these actions', async (w, table) => {
  Object.assign(w, { local: fakeStorage(), session: fakeStorage() });
  const store = new Store(w.local);
  store.write('login', { api: 'https://example.test', repo: 'x/y', token: 'x' });
  for (const a of table.hashes()) store.add({ ...a, due: a.due && addDays(dayOf(new Date()), { 'next week': 7, 'last week': -7 }[a.due]) });
  await openPage(w);
});
When('I tap the tab {string}', (w, name) => named(tabs(w), name).click());
When('I tap the filter {string}', (w, name) => named(filters(w), name).click());
When('I refresh the page', w => openPage(w));
When('I close the app and open it again', w => { w.session = fakeStorage(); return openPage(w); });
Then('the screen lists {string}', (w, titles) => { expect(all(w, '#list .name').map(words).join(', ')).toBe(titles); });
Then('the filters say {string}', (w, text) => { expect(filters(w).map(f => f.text).join(', ')).toBe(text); });
Then('the tabs count {string}', (w, text) => { expect(tabs(w).filter(t => t.name !== 'Klart').map(t => `${t.name} ${t.count}`).join(', ')).toBe(text); });
Then('the tab {string} is marked as open', (w, name) => { expect(tabs(w).filter(t => t.el.getAttribute('aria-current') === 'page').map(t => t.name)).toEqual([name]); });
Then('the filter {string} is marked as chosen', (w, name) => { expect(filters(w).filter(f => f.el.getAttribute('aria-pressed') === 'true').map(f => f.name)).toEqual([name]); });

const $ = (w, id) => w.page.window.document.getElementById(id);
/** The buttons that can be reached right now: in the open dialog, or on the page when none is open. */
const buttons = (w, name) => {
  const open = all(w, 'dialog[open]')[0];
  return all(w, 'button').filter(b => (open ? open.contains(b) : !b.closest('dialog')) && !b.closest('[hidden]') && [words(b), b.getAttribute('aria-label')].includes(name));
};
When('I tap {string}', (w, name) => { const [b] = buttons(w, name); expect(b, `the button "${name}"`).toBeTruthy(); b.click(); });
When('I tap the meeting {string}', (w, name) => { const b = all(w, '#list [data-act=meeting]').find(x => words(x) === name); expect(b, `the meeting "${name}"`).toBeTruthy(); b.click(); });
When('I start a new action', w => buttons(w, 'Ny action')[0].click());
When('I fill in {string} with the note {string}', (w, title, note) => {
  for (const [id, text] of [['c-title', title], ['c-note', note]]) {
    $(w, id).value = text;
    $(w, id).dispatchEvent(new w.page.window.Event('input', { bubbles: true }));
  }
});
Then('{string} has been saved with the note {string}', (w, title, note) => { expect(new Store(w.local).items.find(a => a.title === title)?.note).toBe(note); });
Then('the note field is empty', w => { expect($(w, 'c-note').value).toBe(''); });
Then('the note field says {string}', (w, text) => { expect($(w, 'capture').open).toBe(true); expect($(w, 'c-note').value).toBe(text); });
Then('the meeting field says {string}', (w, text) => { expect($(w, 'c-meeting').value).toBe(text); });
Then('the form is still open and says {string}', (w, text) => { expect($(w, 'capture').open).toBe(true); expect($(w, 'c-msg').textContent).toBe(text); });
Then('{string} can be tapped {int} time(s)', (w, name, n) => { expect(buttons(w, name)).toHaveLength(n); });
