// أدوات مشتركة للاختبارات
import { MIN, HOUR } from '../public/js/core/util.js';
export const at = (h, m = 0, d = 15) => +new Date(2026, 5, d, h, m);
export const PLAN = { doctor: 'د. اختبار', approved: '2026-01-01', review: '2026-12-31', verified: { at: 1 }, segs: [{ from: '06:00', icr: 10, cf: 50, target: 100 }, { from: '20:00', icr: 15, cf: 80, target: 120 }], inc: .5, max: 10, hypo: 70, gap: 3, reduce: true, iob: false, dia: null, ketone: 250 };
export const ins = (t, dose, x = {}) => ({ id: 'i' + t + dose, k: 'ins', role: 'bolus', cat: 'rapid', name: 'R', t, dose, ...x });
export const g = (t, v, x = {}) => ({ id: 'g' + t + v, k: 'g', src: 'meter', ctx: [], t, v, ...x });
export const cgm = (t, v) => g(t, v, { src: 'cgm' });
export const near = (a, b, e = 1e-6) => { if (!(Math.abs(a - b) <= e)) throw new Error(`expected ${b}, got ${a}`); };
export { MIN, HOUR };
