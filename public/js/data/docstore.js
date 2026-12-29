// مخزن مستندات بالدمج: كل كتابة رقعة تُدمج، فلا يمسح جهازٌ سجلات جهاز آخر.
// db = null يعني وضعًا في الذاكرة فقط (البيانات التجريبية).
import { uid } from '../core/util.js';
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
export function deepMerge(a, b) { const o = { ...(a || {}) }; for (const k in b) o[k] = isObj(b[k]) ? deepMerge(isObj(o[k]) ? o[k] : {}, b[k]) : b[k]; return o; }
const wait = ms => new Promise(r => setTimeout(r, ms));

/** كل تغيير في أي مستند يمر من هنا، فيُعرف متى تبطل النتائج المحفوظة */
class View extends Map { v = 0; delete(k) { this.v++; return super.delete(k); } }

export class DocStore {
  constructor(db, vault, name = 'queue') { this.db = db; this.vault = vault; this.name = name; this.docs = new Map(); this.queue = []; this.view = new View(); this.subs = new Set(); this.unsub = []; this.state = db ? 'loading' : 'local'; this.durable = true; this.device = uid(); this.fresh = new Set(); }
  async init() { if (this.db && this.vault) { try { this.queue = (await this.vault.unseal(this.name)) || []; } catch { this.durable = false; } this.queue.forEach(o => this.view.delete(o.path)); this.flush(); } }
  onChange(f) { this.subs.add(f); return () => this.subs.delete(f); }
  emit() { this.subs.forEach(f => f()); }
  get(path) { if (this.view.has(path)) return this.view.get(path); let d = this.docs.get(path); for (const o of this.queue) if (o.path === path) d = deepMerge(d, o.patch); this.view.set(path, d); return d; }
  paths(prefix) { const s = new Set(); const depth = prefix.split('/').length; for (const p of [...this.docs.keys(), ...this.queue.map(o => o.path)]) if (p.startsWith(prefix) && p.split('/').length === depth) s.add(p); return [...s].sort(); }
  put(path, data) { this.docs.set(path, data); this.view.delete(path); }
  /** يعود بعد أن يصبح التعديل محفوظًا على الجهاز أو في الخادم */
  async merge(path, patch, base) {
    if (!this.db) { this.put(path, deepMerge(this.docs.get(path), patch)); this.emit(); return; }
    this.queue.push({ id: uid(), path, patch, base }); this.view.delete(path); this.emit();
    if (await this.persist()) { this.flush(); return; }
    await this.flush(); if (this.queue.length) throw new Error('unsaved');
  }
  persist() { return this.pp = (this.pp || Promise.resolve()).then(async () => { if (!this.vault) return false; try { await this.vault.seal(this.name, this.queue); return this.durable = true; } catch { return this.durable = false; } }); }
  flush() { return this.fp ||= this._flush().finally(() => { this.fp = null; this.emit(); }); }
  async _flush() {
    let tries = 0;
    while (this.queue.length) {
      const op = this.queue[0];
      try { await this.send(op); tries = 0; this.put(op.path, deepMerge(this.docs.get(op.path), op.sent || op.patch)); this.queue.shift(); this.view.delete(op.path); this.state = 'ok'; await this.persist(); this.emit(); }
      catch (e) {
        this.err = e?.code || 'unavailable'; this.state = this.err === 'quota_exceeded' ? 'full' : ['revoked', 'not_granted'].includes(this.err) ? 'denied' : 'offline'; this.emit();
        if (this.state !== 'offline') return;
        if (++tries > 4) { clearTimeout(this.rt); this.rt = setTimeout(() => this.flush(), 20000); return; }
        await wait(800 * 2 ** tries * (.7 + Math.random() * .6));
      }
    }
  }
  /** حل التعارض: الأحدث يفوز، والنسخة الأخرى تُحفظ في سجل التغييرات */
  resolve(op, server) {
    if (!op.patch.recs || !server?.recs) return op.patch;
    const recs = {}; for (const id in op.patch.recs) {
      const mine = op.patch.recs[id], theirs = server.recs[id], strip = ({ hist, ...r }) => r;
      if (!theirs || theirs.u === op.base?.[id] || theirs.u === mine.u) recs[id] = mine;
      else if (theirs.u > mine.u) recs[id] = { hist: [...(theirs.hist || []), { at: Date.now(), conflict: true, was: strip(mine) }] };
      else recs[id] = { ...mine, hist: [...(mine.hist || []), { at: Date.now(), conflict: true, was: strip(theirs) }] };
    } return { ...op.patch, recs };
  }
  async send(op) {
    const ref = this.db.doc(op.path); let server = this.docs.get(op.path);
    if (op.patch.recs && op.base && Object.keys(op.base).length) { const s = await ref.get(); if (s.exists) server = s.data(); }
    op.sent = this.resolve(op, server);
    try { await ref.update(op.sent); }
    catch (e) {
      if (e?.code !== 'invalid_argument') throw e;
      const s = await ref.get(); if (s.exists) throw { code: 'denied' };
      // إنشاء آمن عند تزامن جهازين: القفل يدمج ولا يستبدل
      const l = await ref.acquire({ holder: this.device, ttlMs: 1000, data: { _: 1 } }); if (!l.acquired) throw { code: 'unavailable' };
      try { await ref.update(op.sent); } catch (e2) { if (e2?.code !== 'invalid_argument') throw e2; if ((await ref.get()).exists) throw e2; await ref.set(op.sent); }
    }
  }
  /** اشتراك واحد لكل مجموعة */
  watch(query, base, key) {
    const seen = new Set();
    this.unsub.push(query.onSnapshot(s => {
      for (const c of s.docChanges()) { const p = `${base}/${c.doc.id}`; if (c.type === 'removed') { if (seen.has(p)) this.docs.delete(p); } else { seen.add(p); this.docs.set(p, c.doc.data()); } this.view.delete(p); }
      if (!s.metadata.fromCache) { this.fresh.add(key); if (this.state === 'loading' || (this.state === 'offline' && !this.queue.length)) this.state = 'ok'; }
      this.emit();
    }, e => { this.err = e?.code; this.state = 'denied'; this.emit(); }));
  }
}
