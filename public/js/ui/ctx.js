// الحالة المشتركة للواجهة
import { startOfDay, addDays, dayKey, fromKey } from '../core/util.js';
export const A = { repo: null, demo: false, cid: null, tab: 'home', caps: {}, period: '14', custom: null, stat: 'g', cmp: 'day', logDay: null, logMode: 'day', logKind: 'all', q: '', logN: 14, rep: '7', repCustom: null, note: '', sumText: null, render() { }, needPin: f => f() };
export const kid = () => A.repo?.child(A.cid);
export const PERIOD = { today: 'اليوم', yday: 'الأمس', 7: 'آخر ٧ أيام', 14: 'آخر ١٤ يومًا', 30: 'آخر ٣٠ يومًا', 90: 'آخر ٩٠ يومًا', custom: 'فترة مخصصة' };
export function range(p, custom, now = Date.now()) { const d = startOfDay(now), e = addDays(d, 1); if (p === 'today') return [d, e]; if (p === 'yday') return [addDays(d, -1), d]; if (p === 'custom') { const c = custom || [dayKey(addDays(d, -6)), dayKey(d)]; return [fromKey(c[0]), addDays(fromKey(c[1]), 1)]; } return [addDays(d, 1 - Number(p)), e]; }
export const keep = (k, v) => { try { v === undefined ? 0 : localStorage.setItem('sk_' + k, v); return localStorage.getItem('sk_' + k); } catch { return null; } };
