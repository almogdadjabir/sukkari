// المستودع: الواجهة الوحيدة بين الشاشات والبيانات. كل دالة تطلب معرّف الطفل صراحةً.
import { uid, dayKey, addDays, startOfDay, fromKey, MIN } from '../core/util.js';
import { deepMerge } from './docstore.js';
export const COLORS = ['coral', 'teal', 'indigo', 'plum', 'sky'];
export const SCHEMA = 1, LIVE_DAYS = 200;
const listOf = m => Object.entries(m || {}).filter(([, v]) => v && !v.del).map(([id, v]) => ({ ...v, id }));
/** ترقيات الإصدارات: تُطبق عند القراءة ولا تحذف حقولًا لا تعرفها */
const upgrade = [c => c];
export class Repo {
  constructor(store, { demo = false, me = null } = {}) { this.s = store; this.demo = demo; this.me = me; this.cache = new WeakMap(); this.memo = new Map(); this.oldest = {}; this.watched = new Set(); this.from = dayKey(addDays(Date.now(), -LIVE_DAYS)); }
  start() {
    const db = this.s.db; if (!db) return;
    this.s.watch(db.collection('children').limit(100), 'children', 'children'); this.s.watch(db.collection('app').limit(10), 'app', 'app');
    const sub = () => { for (const p of this.s.paths('children/')) { const id = p.split('/')[1]; if (this.watched.has(id)) continue; this.watched.add(id); this.s.watch(db.collection(`${p}/plans`).limit(500), `${p}/plans`, id + 'p'); this.head(db, p, id); } };
    this.s.onChange(sub); sub();
  }
  /** آخر أسبوعين أولًا لتظهر الرئيسية فورًا، ثم المزامنة الحية الكاملة */
  async head(db, p, id) {
    try { const q = await db.collection(`${p}/days`).where('d', '>=', dayKey(addDays(Date.now(), -14))).limit(30).get(); for (const d of q.docs) { const k = `${p}/days/${d.id}`; if (!this.s.docs.has(k)) this.s.put(k, d.data()); } this.s.fresh.add(id + 'r'); this.s.emit(); } catch { }
    this.s.watch(db.collection(`${p}/days`).where('d', '>=', this.from).limit(1000), `${p}/days`, id);
  }
  /** هل وصلت الخطة وسجلات آخر أسبوعين؟ لا تُفتح الحاسبة قبل ذلك */
  recent(cid) { const f = this.s.fresh; return !this.s.db || ((f.has(cid) || f.has(cid + 'r')) && f.has(cid + 'p')); }
  loaded(cid) { return !this.s.db || (cid ? this.s.fresh.has(cid) : this.s.fresh.has('children')); }
  settings() { return this.s.get('app/settings') || {}; }
  saveSettings(p) { return this.s.merge('app/settings', p); }
  children(all) { return this.s.paths('children/').map(p => { let c = this.s.get(p); if (!c?.name) return null; for (let v = c.schema || 0; v < SCHEMA; v++) c = upgrade[v](c); return { ...c, id: p.split('/')[1], color: COLORS.includes(c.color) ? c.color : 'teal' }; }).filter(c => c && (all || !c.archived)).sort((a, b) => (a.order || 0) - (b.order || 0)); }
  child(cid) { return this.children(true).find(c => c.id === cid); }
  list(cid, key) { return listOf(this.child(cid)?.[key]); }
  async saveChild(cid, patch, what) { await this.s.merge(`children/${cid}`, patch); if (what) await this.audit(cid, what); }
  async addChild(data) { const id = 'c' + uid(); await this.s.merge(`children/${id}`, { schema: SCHEMA, order: Date.now(), created: Date.now(), ...data }); await this.audit(id, 'إنشاء ملف الطفل'); return id; }
  saveItem(cid, key, item, what) { const { id = uid(), ...v } = item; return this.saveChild(cid, { [key]: { [id]: { ...v, u: Date.now() } } }, what).then(() => id); }
  removeItem(cid, key, id, what) { return this.saveChild(cid, { [key]: { [id]: { del: Date.now() } } }, what); }
  range(cid) { const r = this.child(cid)?.range; return r && r.lo != null && r.hi != null ? r : null; }
  weight(cid, at = Date.now()) { return this.list(cid, 'weights').filter(w => fromKey(w.date) <= at).sort((a, b) => a.date < b.date ? -1 : 1).at(-1) || null; }

  dayRecs(doc) {
    let r = this.cache.get(doc); if (r) return r; r = [];
    for (const id in doc.recs || {}) { const x = doc.recs[id]; if (x && !x.moved && x.t) r.push({ ...x, id }); }
    for (const m in doc.cgm || {}) if (doc.cgm[m] != null) r.push({ id: 'cgm' + m, k: 'g', src: 'cgm', t: +m * MIN, v: doc.cgm[m], ctx: [] });
    this.cache.set(doc, r); return r;
  }
  /** كل سجلات طفل واحد فقط، مرتبة زمنيًا */
  recs(cid, { deleted = false } = {}) {
    if (!cid) throw new Error('child id required'); const mk = cid + (deleted ? '-' : '+'), v = this.s.view.v, hit = this.memo.get(mk); if (hit?.v === v) return hit.a; const best = new Map();
    for (const p of this.s.paths(`children/${cid}/days/`)) for (const r of this.dayRecs(this.s.get(p))) { const o = best.get(r.id); if (!o || (r.u || 0) > (o.u || 0)) best.set(r.id, r); }
    const a = [...best.values()].filter(r => deleted ? r.del : !r.del).sort((a, b) => a.t - b.t); this.memo.set(mk, { v, a }); return a;
  }
  async saveRec(cid, rec) {
    if (!cid || !this.child(cid)) throw new Error('unknown child'); const now = Date.now(), id = rec.id || uid();
    const old = rec.id ? [...this.recs(cid), ...this.recs(cid, { deleted: true })].find(r => r.id === id) : null, { id: _, hist, ...body } = rec;
    const next = { ...body, u: Math.max(now, (old?.u || 0) + 1), c: old?.c || now, by: this.me, del: rec.del || null, moved: null };
    if (old) { const { hist: h, id: __, ...was } = old; for (const k in was) if (!(k in next)) next[k] = null; next.hist = [...(h || []), { at: now, by: this.me, was }]; }
    const day = dayKey(next.t), od = old && this.s.paths(`children/${cid}/days/`).find(p => { const r = this.s.get(p)?.recs?.[id]; return r && !r.moved; }), path = `children/${cid}/days/${day}`;
    await this.s.merge(path, { d: day, recs: { [id]: next } }, old ? { [id]: old.u } : {});
    if (od && od !== path) await this.s.merge(od, { recs: { [id]: { moved: true, u: next.u } } });
    return id;
  }
  async deleteRec(cid, id) { const r = this.recs(cid).find(x => x.id === id); if (!r) return; await this.saveRec(cid, { ...r, del: Date.now() }); await this.audit(cid, 'حذف سجل', { rec: id, k: r.k }); }
  async restoreRec(cid, id) { const r = this.recs(cid, { deleted: true }).find(x => x.id === id); if (!r) return; await this.saveRec(cid, { ...r, del: null }); await this.audit(cid, 'استعادة سجل', { rec: id, k: r.k }); }
  async importCgm(cid, points) { const by = {}; for (const p of points) (by[dayKey(p.t)] ||= {})[Math.round(p.t / MIN)] = Math.round(p.v * 10) / 10; for (const d in by) await this.s.merge(`children/${cid}/days/${d}`, { d, cgm: by[d] }); await this.audit(cid, 'استيراد قراءات الحساس', { n: points.length }); }

  plans(cid) { return this.s.paths(`children/${cid}/plans/`).map(p => ({ ...this.s.get(p), id: p.split('/').at(-1) })).filter(p => p.at).sort((a, b) => a.at - b.at).map((p, i) => ({ ...p, ver: i + 1 })); }
  plan(cid) { return this.plans(cid).at(-1) || null; }
  /** كل تعديل ينشئ نسخة جديدة غير موثقة؛ النسخ السابقة لا تُعدَّل */
  async savePlan(cid, p) { const { id, ver, verified, at, by, ...v } = p; await this.s.merge(`children/${cid}/plans/p${uid()}`, { ...v, verified: null, at: Date.now(), by: this.me }); await this.audit(cid, 'نسخة جديدة من خطة العلاج'); }
  async verifyPlan(cid, id, doctor) { await this.s.merge(`children/${cid}/plans/${id}`, { verified: { at: Date.now(), by: this.me, doctor } }); await this.audit(cid, 'توثيق مراجعة الطبيب للحاسبة', { plan: id }); }
  audit(cid, what, x = {}) { const m = dayKey(Date.now()).slice(0, 7); return this.s.merge(`children/${cid}/audit/${m}`, { log: { [uid()]: { at: Date.now(), by: this.me, what, ...x } } }); }
  async auditLog(cid) { if (this.s.db) { try { const q = await this.s.db.collection(`children/${cid}/audit`).get(); q.docs.forEach(d => this.s.put(`children/${cid}/audit/${d.id}`, d.data())); } catch { } } return this.s.paths(`children/${cid}/audit/`).flatMap(p => Object.values(this.s.get(p).log || {})).sort((a, b) => b.at - a.at); }
  /** تحميل الفترات الأقدم من نافذة المزامنة الحية عند طلبها */
  async ensure(cid, from) {
    const db = this.s.db, k = dayKey(from), cur = this.oldest[cid] || this.from; if (!db || k >= cur) return;
    const q = await db.collection(`children/${cid}/days`).where('d', '>=', k).where('d', '<', cur).limit(1000).get(); q.docs.forEach(d => this.s.put(`children/${cid}/days/${d.id}`, d.data())); this.oldest[cid] = k; this.s.emit();
  }
  async backup() {
    const o = {}; for (const c of this.children(true)) { await this.ensure(c.id, 0); await this.auditLog(c.id); }
    for (const p of this.s.paths('children/')) { o[p] = this.s.get(p); for (const sub of ['days', 'plans', 'audit']) for (const q of this.s.paths(`${p}/${sub}/`)) o[q] = this.s.get(q); }
    return { app: 'sukkari', schema: SCHEMA, demo: this.demo, at: new Date().toISOString(), docs: o };
  }
  /** الاستعادة تدمج ولا تمسح: السجل الأحدث هو الذي يبقى */
  async restore(b) {
    if (b?.app !== 'sukkari' || typeof b.docs !== 'object') throw new Error('ملف النسخة الاحتياطية غير صالح.'); if (b.schema > SCHEMA) throw new Error('النسخة من إصدار أحدث من التطبيق.');
    if (!!b.demo !== this.demo) throw new Error(b.demo ? 'هذه نسخة بيانات تجريبية ولا يمكن خلطها بالسجلات الحقيقية.' : 'هذه نسخة سجلات حقيقية. اخرج من الوضع التجريبي أولًا.');
    const ok = /^children\/[\w-]+(\/(days|plans|audit)\/[\w-]+)?$/, E = Object.entries(b.docs); if (E.some(([p, v]) => !ok.test(p) || !v || typeof v !== 'object')) throw new Error('ملف النسخة الاحتياطية تالف.');
    for (const c of this.children(true)) await this.ensure(c.id, 0); let n = 0;
    for (const [p, v] of E) {
      const cur = this.s.get(p); let patch = v;
      if (v.recs) { const recs = {}; for (const id in v.recs) { const m = cur?.recs?.[id]; if (v.recs[id] && (!m || (v.recs[id].u || 0) > (m.u || 0))) { recs[id] = v.recs[id]; n++; } } patch = { ...v, recs, ...(cur?.cgm ? { cgm: { ...v.cgm, ...cur.cgm } } : {}) }; if (cur && !Object.keys(recs).length && !v.cgm) continue; }
      else if (cur && !p.includes('/audit/')) patch = p.includes('/plans/') ? null : deepMerge(v, cur);
      if (patch) await this.s.merge(p, patch);
    } return n;
  }
}
