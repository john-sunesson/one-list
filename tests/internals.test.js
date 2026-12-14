import { expect, test } from 'vitest';
import { addDays, calendarFile, daysBetween, fromShared, tidy } from '../docs/core.js';
import { Store } from '../docs/store.js';
import { fakeStorage } from './steps.js';

test('days count right across summer time and new year', () => {
  expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
});

test('impossible dates are dropped', () => {
  expect(tidy({ title: 'x', due: '2026-02-31' }, new Date()).due).toBe('');
  expect(tidy({ title: 'x', due: '"><img>' }, new Date()).due).toBe('');
});

test('calendar lines stay within 75 bytes and unfold to the same text', () => {
  const title = 'Åäö 🎯 '.repeat(30).trim();
  const ics = calendarFile(tidy({ title }, new Date()), '2026-12-16', '09:30', new Date());
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(ics.replaceAll('\r\n ', '')).toContain('SUMMARY:' + title);
});

test('a shared page gives its title, with the address as note, without repeats', () => {
  expect(fromShared({ title: 'Artikel', text: 'https://x.se', url: 'https://x.se' })).toEqual({ title: 'Artikel', note: 'https://x.se' });
});

test('two open windows do not undo each other', () => {
  const storage = fakeStorage(), a = new Store(storage), b = new Store(storage);
  a.add({ title: 'från a' });
  b.add({ title: 'från b' });
  expect(new Store(storage).items.map(i => i.title)).toEqual(['från a', 'från b']);
});

test('damaged storage is put aside, not written over', () => {
  const storage = fakeStorage();
  storage.setItem('onelist.pending', '[{"title":');
  const s = new Store(storage);
  s.add({ title: 'ny' });
  expect(s.items).toHaveLength(1);
  expect(storage.getItem('onelist.damaged.pending')).toBe('[{"title":');
});
