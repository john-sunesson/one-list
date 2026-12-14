// Keeps the list on this device and in a private GitHub repo (list.json).
// Changes show at once and wait in a queue until GitHub has them, the same way
// as in the shopping list. That list lives on the same web address and shares the storage,
// so all names here start with "onelist.".
import { applyOp, tidy } from './core.js';
import { fromB64, toB64 } from './login.js';

const newDoc = () => ({ rev: 0, seen: [], items: [] });
const MEETING_LASTS = 2 * 60 * 60_000;

export class Store {
  /** storage: localStorage-like. now(): the time. login: {api, repo, token}. onChange(): something to redraw. */
  constructor(storage, now = () => new Date(), login = null, onChange = () => {}) {
    Object.assign(this, { storage, now, login, onChange, failed: false, undoable: null, status: 'ok', etag: null, sha: undefined });
    this.reload();
  }

  read(key, fallback) {
    let raw = null;
    try { raw = this.storage.getItem('onelist.' + key); return raw === null ? fallback : JSON.parse(raw); } catch {
      // Damaged: start over, but put the old text aside instead of writing over it.
      if (raw) try { this.storage.setItem(`onelist.damaged.${key}`, raw); } catch { /* full */ }
      return fallback;
    }
  }

  write(key, value) {
    try { this.storage.setItem('onelist.' + key, JSON.stringify(value)); this.failed = false; } catch { this.failed = true; }
    return !this.failed;
  }

  /** Read again before every change, so two open windows do not undo each other. */
  reload() {
    this.doc = this.read('doc', newDoc());
    this.pending = this.read('pending', []);
    this.memo = this.read('memo', {});
    this.refresh();
  }

  /** What the screen shows: the shared list plus this device's unsent changes. */
  refresh() {
    this.items = structuredClone(this.doc.items);
    for (const op of this.pending) applyOp(this.items, op);
  }

  get(id) { return this.items.find(a => a.id === id); }
  get unsent() { return this.pending.length > 0; }

  remember(values) {
    this.memo = { ...this.read('memo', {}), ...values };
    return this.write('memo', this.memo);
  }

  change(op) {
    const pending = [...this.pending, { ...op, op: crypto.randomUUID(), at: this.now().getTime() }];
    if (!this.write('pending', pending)) return false;
    this.pending = pending;
    this.refresh();
    this.onChange();
    return true;
  }

  /** The new action, or null when there was no title or no room (see failed). */
  add(values) {
    const action = tidy({ ...values, id: '', created: NaN }, this.now());
    if (!action) return null;
    this.reload();
    if (!this.change({ type: 'put', id: action.id, action })) return null;
    this.undoable = null;
    this.remember({ area: action.area, meeting: action.meeting, meetingAt: this.now().getTime() });
    return action;
  }

  edit(id, patch) {
    this.reload();
    const before = this.get(id);
    if (!before) return false;
    if (patch.title?.trim() === '') patch = { ...patch, title: before.title };
    return this.change({ type: 'edit', id, patch });
  }

  finish(id, done = true) {
    const before = this.get(id);
    if (!this.edit(id, { done: done ? this.now().getTime() : 0 })) return false;
    this.undoable = before;
    return true;
  }

  postpone(id, due) {
    const before = this.get(id);
    if (!this.edit(id, { due })) return false;
    this.undoable = before;
    return true;
  }

  remove(id) {
    this.reload();
    const before = this.get(id);
    if (!before || !this.change({ type: 'remove', id })) return false;
    this.undoable = before;
    return true;
  }

  /** Puts the last finished, postponed or removed action back as it was. */
  undo() {
    const before = this.undoable;
    if (!before) return false;
    this.reload();
    if (!this.change({ type: 'put', id: before.id, action: before })) return false;
    this.undoable = null;
    return true;
  }

  // ---- What the next action starts with ------------------------------------

  suggestion() {
    const fresh = this.now().getTime() - (this.memo.meetingAt ?? 0) < MEETING_LASTS;
    return { area: this.memo.area ?? 'jobb', meeting: fresh ? this.memo.meeting ?? '' : '' };
  }

  /** Meetings and people used before, latest first. */
  used(field) {
    return [...new Set([...this.items].sort((a, b) => b.created - a.created).map(a => a[field]).filter(Boolean))].slice(0, 30);
  }

  // ---- GitHub ----------------------------------------------------------------

  setStatus(status) {
    if (this.status === status) return;
    this.status = status;
    this.onChange();
  }

  request(options = {}) {
    return fetch(`${this.login.api}/repos/${this.login.repo}/contents/list.json`, {
      cache: 'no-store', signal: AbortSignal.timeout(20_000), ...options,
      headers: { authorization: `Bearer ${this.login.token}`, accept: 'application/vnd.github+json', ...options.headers },
    });
  }

  /** Fetch news and send what is waiting. Safe to call at any time. */
  async sync() {
    if (this.running) { this.again = true; return this.running; }
    this.running = this.syncOnce().catch(() => this.setStatus('offline'));
    await this.running;
    this.running = null;
    if (this.again) { this.again = false; return this.sync(); }
  }

  async syncOnce() {
    for (let attempt = 0; attempt < 6; attempt++) {
      if (!(await this.pull())) return;
      this.pending = this.read('pending', []); // another window may have sent or added some
      if (!this.pending.length) { this.refresh(); return this.setStatus('ok'); }
      const sent = this.pending.slice(0, 500);
      const doc = structuredClone(this.doc);
      const seen = new Set(doc.seen);
      // A save whose answer got lost is sent again; each change counts once.
      for (const op of sent) if (!seen.has(op.op)) { seen.add(op.op); applyOp(doc.items, op); }
      doc.seen = [...seen].slice(-600);
      doc.rev++;
      const body = { message: 'Update list', sha: this.sha, content: toB64(new TextEncoder().encode(JSON.stringify(doc))) };
      const res = await this.request({ method: 'PUT', body: JSON.stringify(body) });
      if (res.ok) {
        this.sha = (await res.json()).content.sha;
        this.etag = null;
        // The list first, then the queue: closed in between, the changes are only sent twice.
        if (!this.accept(doc)) return;
        this.pending = this.read('pending', []).filter(op => !seen.has(op.op));
        this.write('pending', this.pending);
        this.refresh();
        this.onChange();
        if (!this.pending.length) return this.setStatus('ok');
        continue;
      }
      if (res.status !== 409 && res.status !== 422) return this.refused(res);
      // Another device saved first: fetch its version and put our changes on top.
      this.etag = null;
      await new Promise(r => setTimeout(r, 150 + Math.random() * 400));
    }
    this.setStatus('offline'); // still busy; the next round tries again
  }

  refused(res) { this.setStatus([401, 404].includes(res.status) ? 'login' : 'offline'); }

  /** Fetches GitHub's copy of the list. False when it could not be had. */
  async pull() {
    const res = await this.request({ headers: this.etag ? { 'if-none-match': this.etag } : {} });
    if (res.status === 304) return true;
    // No list yet is fine the first time only. After that, something is wrong.
    if (res.status === 404 && this.doc.rev === 0) { this.sha = undefined; return true; }
    if (!res.ok) { this.refused(res); return false; }
    const file = await res.json();
    let text;
    if (file.content) text = new TextDecoder().decode(fromB64(file.content));
    else { // over 1 MB GitHub leaves the content out
      const raw = await this.request({ headers: { accept: 'application/vnd.github.raw+json' } });
      if (!raw.ok) { this.refused(raw); return false; }
      text = await raw.text();
    }
    const doc = JSON.parse(text);
    if (doc.rev < this.doc.rev) return !this.pending.length; // GitHub served an old copy; wait for the next round
    if (doc.rev !== this.doc.rev && !this.accept(doc)) return false;
    this.sha = file.sha;
    this.etag = res.headers.get('etag');
    return true;
  }

  accept(doc) {
    doc.items = doc.items.map(a => tidy(a, this.now())).filter(Boolean);
    if (!this.write('doc', doc)) { this.onChange(); return false; }
    this.doc = doc;
    this.refresh();
    this.onChange();
    return true;
  }
}
