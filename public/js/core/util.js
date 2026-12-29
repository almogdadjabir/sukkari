// أدوات عامة: أرقام، تواريخ، هروب النصوص
export const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
export const prefs = { unit: 'mg', digits: 'latn' };

const AR = '٠١٢٣٤٥٦٧٨٩';
export const digits = s => prefs.digits === 'arab' ? String(s).replace(/\d/g, d => AR[d]) : String(s);
export const toLatin = s => String(s ?? '').replace(/[٠-٩]/g, d => AR.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٫,،]/g, '.').trim();
/** يقرأ رقمًا عربيًا أو لاتينيًا؛ يعيد null إذا كان النص غير صالح بدل التخمين. */
export function parseNum(s) { const x = toLatin(s); return /^-?\d+(\.\d+)?$/.test(x) ? Number(x) : null; }
export function num(v, d = 1) {
  if (v == null || !Number.isFinite(v)) return '—';
  const f = Math.pow(10, d); let r = Math.round((v + Number.EPSILON) * f) / f; if (Object.is(r, -0)) r = 0;
  return digits(r.toLocaleString('en-US', { maximumFractionDigits: d }));
}

export const p2 = n => String(n).padStart(2, '0');
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };
export const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return +d; };
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return +new Date(y, m - 1, d); };
export const toLocalInput = t => `${dayKey(t)}T${p2(new Date(t).getHours())}:${p2(new Date(t).getMinutes())}`;
export const fromLocalInput = s => { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s || ''); return m ? +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null; };
const F = o => new Intl.DateTimeFormat('ar-AE-u-nu-latn-ca-gregory', o);
const fT = F({ hour: 'numeric', minute: '2-digit', hour12: true }), fD = F({ weekday: 'long', day: 'numeric', month: 'long' }),
  fS = F({ day: 'numeric', month: 'short' }), fL = F({ day: 'numeric', month: 'long', year: 'numeric' }), fW = F({ weekday: 'short' });
export const time = t => digits(fT.format(t)), dateLong = t => digits(fD.format(t)), dateShort = t => digits(fS.format(t)), dateFull = t => digits(fL.format(t)), weekday = t => fW.format(t);

/** عدد عربي مع تمييزه: 1 دقيقة، دقيقتان، 3 دقائق، 11 دقيقة */
export function count(n, one, two, few, many) {
  if (n === 1) return one; if (n === 2) return two;
  const r = n % 100; return `${num(n, 0)} ${r >= 3 && r <= 10 ? few : many}`;
}
const NOUN = { 'قراءة': ['قراءة واحدة', 'قراءتان', 'قراءات'], 'وجبة': ['وجبة واحدة', 'وجبتان', 'وجبات'], 'مرة': ['مرة واحدة', 'مرتان', 'مرات'], 'جرعة': ['جرعة واحدة', 'جرعتان', 'جرعات'], 'سجل': ['سجل واحد', 'سجلان', 'سجلات'], 'يومًا': ['يوم واحد', 'يومان', 'أيام'], 'سطر': ['سطر واحد', 'سطران', 'أسطر'] };
export const cnt = (n, w) => n === 0 ? `0 ${w}`.replace(/^0/, digits('0')) : count(n, ...NOUN[w], w);
export function ago(t, now = Date.now()) {
  const m = Math.floor((now - t) / MIN);
  if (m < 1) return 'الآن';
  if (m < 60) return 'قبل ' + count(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة');
  const h = Math.floor(m / 60); if (h < 24) return 'قبل ' + count(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
  return 'قبل ' + count(Math.floor(h / 24), 'يوم', 'يومين', 'أيام', 'يومًا');
}
export const duration = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${num(h, 0)} س${r ? ` ${num(r, 0)} د` : ''}` : `${num(r, 0)} د`; };
export function age(dob, now = Date.now()) {
  if (!dob) return ''; const b = new Date(fromKey(dob)), n = new Date(now);
  let y = n.getFullYear() - b.getFullYear(); if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) y--;
  return y < 1 ? 'أقل من سنة' : count(y, 'سنة', 'سنتان', 'سنوات', 'سنة');
}
