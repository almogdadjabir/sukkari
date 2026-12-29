// محرك الإحصاء: دوال نقية بلا واجهة ولا تخزين. كل القيم mg/dL.
import { MIN, HOUR, DAY, dayKey, startOfDay, addDays } from '../core/util.js';
export const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
export function quantile(a, q) { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i), h = Math.ceil(i); return s[l] + (s[h] - s[l]) * (i - l); }
export const median = a => quantile(a, .5);
export function sd(a) { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); }
export const status = (v, range) => !range || range.lo == null || range.hi == null ? 'none' : v < range.lo ? 'low' : v > range.hi ? 'high' : 'in';
export const live = r => !r.del && !r.moved;
export const inRange = (recs, a, b) => recs.filter(r => live(r) && r.t >= a && r.t < b);

/** تغطية الحساس: نسبة فترات ربع الساعة التي فيها قراءة فعلية واحدة على الأقل. */
export function cgmCoverage(cgm, a, b) {
  const total = Math.floor((b - a) / (15 * MIN)); if (total <= 0) return 0;
  return Math.min(1, new Set(cgm.map(r => Math.floor((r.t - a) / (15 * MIN)))).size / total);
}
export const COVER_MIN = .7, GMI_DAYS = 14;

/** حالات متصلة خارج النطاق من بيانات الحساس: 15 دقيقة فأكثر، وتنقطع عند فجوة تزيد على 30 دقيقة. */
export function cgmEvents(cgm, range, side) {
  if (!range) return []; const out = []; let cur = null;
  for (const r of cgm) {
    const hit = status(r.v, range) === side;
    if (cur && r.t - cur.last > 30 * MIN) { out.push(cur); cur = null; }
    if (hit) { cur ? (cur.last = r.t, cur.ext = side === 'low' ? Math.min(cur.ext, r.v) : Math.max(cur.ext, r.v)) : cur = { t: r.t, last: r.t, ext: r.v }; }
    else if (cur) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out.filter(e => e.last - e.t >= 15 * MIN).map(e => ({ t: e.t, min: (e.last - e.t) / MIN, ext: e.ext }));
}
/** حالات من القياس اليدوي: قراءات خارج النطاق تفصلها أقل من ساعة تُعد حالة واحدة. لا مدة لها. */
export function manualEvents(items) {
  let n = 0, last = -Infinity; for (const t of items.sort((a, b) => a - b)) { if (t - last > HOUR) n++; last = t; } return n;
}
const pct = (a, f) => a.length ? a.filter(f).length / a.length * 100 : null;

export function glucoseStats(recs, a, b, range, now = Date.now()) {
  const end = Math.min(b, now), all = inRange(recs, a, b).filter(r => r.k === 'g').sort((x, y) => x.t - y.t);
  const man = all.filter(r => r.src !== 'cgm'), cgm = all.filter(r => r.src === 'cgm');
  const hasR = !!range && range.lo != null && range.hi != null;
  const block = list => {
    const v = list.map(r => r.v), m = mean(v), s = sd(v);
    const by = f => { const x = list.filter(f).map(r => r.v); return { v: mean(x), n: x.length }; }, h = r => new Date(r.t).getHours();
    return {
      n: v.length, mean: m, median: median(v), max: v.length ? Math.max(...v) : null, min: v.length ? Math.min(...v) : null, sd: s, cv: s != null && m ? s / m * 100 : null,
      inP: hasR ? pct(v, x => status(x, range) === 'in') : null, lowP: hasR ? pct(v, x => status(x, range) === 'low') : null, highP: hasR ? pct(v, x => status(x, range) === 'high') : null,
      nLow: hasR ? v.filter(x => status(x, range) === 'low').length : null, nHigh: hasR ? v.filter(x => status(x, range) === 'high').length : null,
      morning: by(r => h(r) >= 5 && h(r) < 10), evening: by(r => h(r) >= 17 && h(r) < 22), night: by(r => h(r) < 5),
    };
  };
  const has = (r, c) => (r.ctx || []).includes(c), av = f => { const x = man.filter(f).map(r => r.v); return { v: mean(x), n: x.length }; };
  const days = Math.max(1, Math.round((startOfDay(end - 1) - startOfDay(a)) / DAY) + 1);
  const daysWith = new Set(all.map(r => dayKey(r.t))).size;
  const cov = cgmCoverage(cgm, a, end), span = end - a;
  const okCgm = cgm.length > 0 && cov >= COVER_MIN && span >= DAY - HOUR;
  const M = block(man), C = block(cgm);
  const lowEv = cgmEvents(cgm, hasR ? range : null, 'low'), highEv = cgmEvents(cgm, hasR ? range : null, 'high');
  const hypo = inRange(recs, a, b).filter(r => r.k === 'hypo');
  const lowTimes = [...man.filter(r => hasR && r.v < range.lo).map(r => r.t), ...hypo.map(r => r.t)];
  return {
    range: hasR ? range : null, days, daysWith, manual: M, cgm: C, all, coverage: cov, primary: cgm.length && cov >= .5 ? 'cgm' : 'manual',
    perDay: man.length / days, wake: av(r => has(r, 'wake')), pre: av(r => has(r, 'preMeal')), post: av(r => has(r, 'postMeal')),
    // الوقت ضمن النطاق لا يُحسب إلا من حساس بتغطية كافية
    tir: okCgm && hasR ? { in: C.inP, low: C.lowP, high: C.highP } : null,
    gmi: okCgm && days >= GMI_DAYS ? 3.31 + .02392 * C.mean : null,
    lowEv, highEv, manualLows: hasR || hypo.length ? manualEvents(lowTimes) : null, manualHighs: hasR ? manualEvents(man.filter(r => r.v > range.hi).map(r => r.t)) : null, hypoLogged: hypo.length,
  };
}
export const pick = s => s.primary === 'cgm' ? s.cgm : s.manual;

export function hourly(all) {
  const h = Array.from({ length: 24 }, () => []); for (const r of all) h[new Date(r.t).getHours()].push(r.v);
  return h.map((v, i) => ({ h: i, n: v.length, mean: mean(v), p25: quantile(v, .25), p75: quantile(v, .75), med: median(v) }));
}
export const PARTS = [['الفجر', 0, 6], ['الصباح', 6, 11], ['الظهر', 11, 16], ['المساء', 16, 21], ['الليل', 21, 24]];
/** أفضل وأصعب أوقات اليوم وصفيًا؛ يتطلب 5 قراءات على الأقل في الفترة الواحدة. */
export function dayParts(all, range) {
  if (!range) return null;
  const p = PARTS.map(([name, a, b]) => { const v = all.filter(r => { const h = new Date(r.t).getHours(); return h >= a && h < b; }).map(r => r.v); return { name, n: v.length, inP: v.length >= 5 ? pct(v, x => status(x, range) === 'in') : null }; }).filter(x => x.inP != null);
  if (p.length < 2) return null; p.sort((x, y) => y.inP - x.inP); return p[0].inP === p.at(-1).inP ? null : { best: p[0], hard: p.at(-1) };
}
export function daily(recs, a, b, range) {
  const m = new Map(); for (let t = startOfDay(a); t < b; t = addDays(t, 1)) m.set(dayKey(t), { t, key: dayKey(t), g: [], basal: 0, bolus: 0, carbs: 0, low: 0, high: 0, nIns: 0 });
  for (const r of inRange(recs, a, b)) {
    const d = m.get(dayKey(r.t)); if (!d) continue;
    if (r.k === 'g') { d.g.push(r.v); const s = status(r.v, range); if (s === 'low') d.low++; if (s === 'high') d.high++; }
    if (r.k === 'ins') { d[r.role === 'basal' ? 'basal' : 'bolus'] += r.dose; d.nIns++; }
    if (r.k === 'meal') d.carbs += r.carbs || 0;
  }
  return [...m.values()].map(d => ({ ...d, n: d.g.length, mean: mean(d.g), min: d.g.length ? Math.min(...d.g) : null, max: d.g.length ? Math.max(...d.g) : null, sd: sd(d.g), cv: d.g.length >= 3 ? sd(d.g) / mean(d.g) * 100 : null, tdd: d.basal + d.bolus, inP: range && d.n !== 0 ? pct(d.g, x => status(x, range) === 'in') : null, g: undefined }));
}
export function insulinStats(recs, a, b, weight, now = Date.now()) {
  const x = inRange(recs, a, b).filter(r => r.k === 'ins'), sum = l => Math.round(l.reduce((s, r) => s + r.dose, 0) * 100) / 100;
  const group = f => { const m = {}; for (const r of x) { const k = f(r); (m[k] ||= []).push(r); } return Object.entries(m).map(([k, l]) => ({ k, dose: sum(l), n: l.length, cat: l[0].cat, role: l[0].role })).sort((p, q) => q.dose - p.dose); };
  const days = new Set(x.map(r => dayKey(r.t))), corr = x.filter(r => r.reason === 'corr' || r.reason === 'both'), pure = x.filter(r => r.reason === 'corr');
  const total = sum(x), basal = sum(x.filter(r => r.role === 'basal'));
  // المتوسط اليومي من الأيام المكتملة التي سُجلت فيها جرعات فقط
  const today = dayKey(now), full = x.filter(r => dayKey(r.t) !== today), fd = new Set(full.map(r => dayKey(r.t))).size, avg = fd ? sum(full) / fd : null;
  return { n: x.length, total, basal, bolus: Math.round((total - basal) * 100) / 100, days: days.size, avg, avgDays: fd, perKg: weight && avg != null ? avg / weight : null, byCat: group(r => r.cat), byName: group(r => r.name || ''), nCorr: corr.length, avgCorr: pure.length ? sum(pure) / pure.length : null, nPure: pure.length };
}
/** أزواج قبل/بعد الوجبة: قبلها حتى 45 دقيقة، وبعدها بين 90 و180 دقيقة. قراءات مسجلة فقط. */
export function mealPairs(recs, a, b) {
  const x = recs.filter(live), g = x.filter(r => r.k === 'g').sort((p, q) => p.t - q.t), ins = x.filter(r => r.k === 'ins' && r.role !== 'basal');
  return x.filter(r => r.k === 'meal' && r.t >= a && r.t < b).map(m => {
    const pre = g.filter(r => r.t <= m.t + 5 * MIN && r.t >= m.t - 45 * MIN).at(-1);
    const c = g.filter(r => r.t >= m.t + 90 * MIN && r.t <= m.t + 180 * MIN), post = c.sort((p, q) => Math.abs(p.t - m.t - 2 * HOUR) - Math.abs(q.t - m.t - 2 * HOUR))[0];
    return { m, pre, post, dose: ins.filter(r => Math.abs(r.t - m.t) <= 45 * MIN).reduce((s, r) => s + r.dose, 0), rise: pre && post ? post.v - pre.v : null };
  });
}
/** أيام متتالية بلا انخفاض مسجل؛ يوم بلا قراءات يوقف العد بدل افتراض سلامته. */
export function daysWithoutLow(recs, range, now = Date.now()) {
  if (!range) return null; const low = new Set(), has = new Set();
  for (const r of recs) { if (!live(r)) continue; const k = dayKey(r.t); if (r.k === 'g') { has.add(k); if (r.v < range.lo) low.add(k); } if (r.k === 'hypo') low.add(k); }
  if (low.has(dayKey(now))) return 0; let n = has.has(dayKey(now)) ? 1 : 0;
  for (let t = addDays(startOfDay(now), -1); n < 400; t = addDays(t, -1)) { const k = dayKey(t); if (!has.has(k) || low.has(k)) break; n++; }
  return n;
}
/** الاتجاه: من الحساس بميل آخر 20 دقيقة؛ ومن اليدوي فرق آخر قراءتين خلال 4 ساعات فقط. */
export function trend(gs, now = Date.now()) {
  const g = gs.filter(r => r.t <= now).slice(-12), last = g.at(-1); if (!last || now - last.t > 4 * HOUR) return null;
  if (last.src === 'cgm') {
    if (now - last.t > 30 * MIN) return null;
    const w = g.filter(r => r.src === 'cgm' && last.t - r.t <= 20 * MIN); if (w.length < 2 || last.t - w[0].t < 10 * MIN) return null;
    const s = (last.v - w[0].v) / ((last.t - w[0].t) / MIN);
    return { src: 'cgm', slope: s, dir: s > 2 ? 'up2' : s > 1 ? 'up' : s < -2 ? 'down2' : s < -1 ? 'down' : 'flat' };
  }
  const prev = g.filter(r => r.t < last.t).at(-1); if (!prev || last.t - prev.t > 4 * HOUR) return null;
  return { src: 'manual', diff: last.v - prev.v, dir: last.v - prev.v > 15 ? 'up' : last.v - prev.v < -15 ? 'down' : 'flat', min: (last.t - prev.t) / MIN };
}
export function duplicate(recs, r) {
  const o = recs.filter(x => live(x) && x.k === r.k && x.id !== r.id && x.src !== 'cgm');
  if (r.k === 'g') return o.find(x => Math.abs(x.t - r.t) <= 2 * MIN || (Math.abs(x.t - r.t) <= 10 * MIN && Math.abs(x.v - r.v) < .6));
  if (r.k === 'ins') return o.find(x => Math.abs(x.t - r.t) <= 20 * MIN && x.role === r.role);
  if (r.k === 'meal') return o.find(x => Math.abs(x.t - r.t) <= 10 * MIN && x.carbs === r.carbs);
  return o.find(x => Math.abs(x.t - r.t) <= 2 * MIN && (x.type === r.type));
}
