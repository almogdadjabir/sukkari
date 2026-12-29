// رسوم SVG. كل دالة تعيد { svg, pts, head, rows } وتُستخدم في الشاشة وفي تقرير PDF بلوحة ألوان مختلفة.
// لا استيفاء: لا يُرسم خط متصل فوق فجوة، والخانات الفارغة تبقى فارغة.
import { cnt, esc, num, digits, time, dateShort, dateLong, weekday, MIN, HOUR, DAY, startOfDay, addDays, dayKey, p2 } from '../core/util.js';
import { glu, fromMg, toMg, unitLabel } from '../domain/units.js';
import { status, hourly, quantile } from '../domain/stats.js';
import { STATUS, CAT, KIND, ACT, EV, MEAL } from '../domain/labels.js';
import { prefs } from '../core/util.js';
const v = n => `var(--${n})`;
export const SCREEN = { ink: v('ink'), sub: v('ink-2'), grid: v('line'), bg: v('surface'), in: v('in'), low: v('low'), high: v('high'), none: v('ink-2'), band: v('in-soft'), s1: v('rapid'), s2: v('meal'), s3: v('kt'), s4: v('basal'), s5: v('high-graph'), line: v('field') };
export const PRINT = { ink: '#191919', sub: '#5c5c62', grid: '#e4e4e8', bg: '#ffffff', in: '#0a8f1f', low: '#cf2f30', high: '#d97a00', none: '#5c5c62', band: '#e3f4e6', s1: '#257de0', s2: '#f47230', s3: '#00b894', s4: '#f2a600', s5: '#ee7fac', line: '#8a8a92' };
export const HERO = { ink: '#fff', sub: 'rgba(255,255,255,.85)', grid: 'rgba(255,255,255,.2)', bg: 'transparent', in: '#fff', low: '#fff', high: '#fff', none: '#fff', band: 'rgba(255,255,255,.16)', line: 'rgba(255,255,255,.75)', s1: '#fff', s2: '#fff', s3: '#fff' };
export const CATC = { rapid: 's1', short: 's2', inter: 's3', long: 's4', custom: 's5' };
const tx = (x, y, s, P, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${o.c || P.sub}" font-size="${o.s || 12}" text-anchor="${o.a || 'middle'}" ${o.b ? 'font-weight="600"' : ''} direction="${o.rtl ? 'rtl' : 'ltr'}">${esc(s)}</text>`;
const wrap = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg" font-family="-apple-system,'IBM Plex Sans Arabic',Tahoma,sans-serif">${body}</svg>`;
/** شكل العلامة يحمل المعنى مع اللون: دائرة ضمن النطاق، مثلث لأسفل منخفض، لأعلى مرتفع */
export function mark(x, y, s, P, r = 4.5) {
  const c = P[s]; x = +x.toFixed(1); y = +y.toFixed(1); const st = `fill="${c}" stroke="${P.bg}" stroke-width="1.5"`;
  if (s === 'low') return `<path d="M${x - r - 1} ${y - r}h${2 * r + 2}l${-r - 1} ${2 * r + 1}z" ${st}/>`;
  if (s === 'high') return `<path d="M${x - r - 1} ${y + r}h${2 * r + 2}l${-r - 1} ${-2 * r - 1}z" ${st}/>`;
  return `<circle cx="${x}" cy="${y}" r="${r}" ${st}/>`;
}
function yScale(vals, range, h, top, bot) {
  let hi = Math.max(range?.hi ? range.hi * 1.15 : 200, ...vals), lo = Math.min(range?.lo ? range.lo * .8 : 60, ...vals);
  const mm = prefs.unit === 'mmol', st = mm ? (fromMg(hi - lo) > 14 ? 5 : 3) : (hi - lo > 260 ? 100 : 50); hi = Math.ceil(fromMg(hi) / st) * st; lo = Math.max(0, Math.floor(fromMg(lo) / st) * st);
  const y = mg => top + (hi - fromMg(mg)) / (hi - lo) * (h - top - bot), t = []; for (let k = lo; k <= hi; k += st) t.push(k); return { y, ticks: t, ty: k => top + (hi - k) / (hi - lo) * (h - top - bot) };
}
const L = 34;
function frame(w, h, Y, range, P, bot, top) {
  let s = ''; if (range) s += `<rect x="${L}" y="${Y.y(range.hi).toFixed(1)}" width="${w - L - 6}" height="${(Y.y(range.lo) - Y.y(range.hi)).toFixed(1)}" fill="${P.band}"/>`;
  for (const t of Y.ticks) s += `<line x1="${L}" x2="${w - 6}" y1="${Y.ty(t).toFixed(1)}" y2="${Y.ty(t).toFixed(1)}" stroke="${P.grid}"/>` + tx(L - 6, Y.ty(t) + 4, digits(t), P, { a: 'end' }); return s;
}
const hourName = h => digits(h % 12 || 12) + (h % 24 < 12 ? 'ص' : 'م');
const gTip = r => `${glu(r.v)} ${unitLabel()}`;

/** يوم واحد: سكر، ثم جرعات ووجبات أسفله في لوحة مستقلة على المحور الزمني نفسه */
export function dayChart(w, { recs, day, range, now = Date.now(), full = true, h = 230 }, P = SCREEN) {
  const end = addDays(day, 1), g = recs.filter(r => r.k === 'g'), ins = recs.filter(r => r.k === 'ins'), meals = recs.filter(r => r.k === 'meal'), evs = recs.filter(r => ['act', 'hypo', 'ev'].includes(r.k) && r.type !== 'sleep');
  const lane = full ? 104 : 0, H = h + lane, bot = 22, Y = yScale(g.map(r => r.v), range, h, 12, bot), X = t => L + (t - day) / (end - day) * (w - L - 10), pts = []; let s = frame(w, h, Y, range, P, bot, 12);
  for (let k = 0; k <= 24; k += w < 420 ? 6 : 3) s += tx(Math.min(w - 14, X(day + k * HOUR)), h - 5, hourName(k), P);
  const cgm = g.filter(r => r.src === 'cgm'), man = g.filter(r => r.src !== 'cgm'); let d = '', prev;
  for (const r of cgm) { d += `${prev && r.t - prev.t <= 30 * MIN ? 'L' : 'M'}${X(r.t).toFixed(1)} ${Y.y(r.v).toFixed(1)}`; prev = r; }
  if (d) s += `<path d="${d}" fill="none" stroke="${P === HERO ? '#fff' : P.line}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (P !== HERO) for (const r of cgm) { const q = status(r.v, range); if (q === 'low' || q === 'high') s += `<circle cx="${X(r.t).toFixed(1)}" cy="${Y.y(r.v).toFixed(1)}" r="2.4" fill="${P[q]}"/>`; }
  if (!cgm.length) for (let i = 1; i < man.length; i++) if (man[i].t - man[i - 1].t <= 6 * HOUR) s += `<line x1="${X(man[i - 1].t).toFixed(1)}" y1="${Y.y(man[i - 1].v).toFixed(1)}" x2="${X(man[i].t).toFixed(1)}" y2="${Y.y(man[i].v).toFixed(1)}" stroke="${P.line}" stroke-width="1.3" stroke-dasharray="2 5" stroke-linecap="round"/>`;
  for (const r of man) s += mark(X(r.t), Y.y(r.v), status(r.v, range), P, 5);
  if (P === HERO && cgm.length && now - cgm.at(-1).t < HOUR) s += `<circle cx="${X(cgm.at(-1).t)}" cy="${Y.y(cgm.at(-1).v)}" r="5.5" fill="#fff"/>`;
  for (const r of g) pts.push({ x: X(r.t), y: Y.y(r.v), t: `${gTip(r)}، ${STATUS[status(r.v, range)]}`, s: `${time(r.t)}، ${r.src === 'cgm' ? 'حساس' : 'قياس يدوي'}`, id: r.src === 'cgm' ? null : r.id });
  if (full) {
    const y0 = h + 6, dm = Math.max(1, ...ins.map(r => r.dose)); s += tx(w - 6, y0 + 8, 'الإنسولين (وحدة)', P, { a: 'start', rtl: 1 }) + `<line x1="${L}" x2="${w - 6}" y1="${y0 + 56}" y2="${y0 + 56}" stroke="${P.grid}"/>`;
    for (const r of ins) { const bh = 6 + r.dose / dm * 24, x = X(r.t), y = y0 + 56 - bh; s += `<rect x="${(x - 4).toFixed(1)}" y="${y.toFixed(1)}" width="8" height="${bh.toFixed(1)}" rx="3" fill="${P[CATC[r.cat]] || P.s5}"/>` + tx(x, y - 4, num(r.dose, 2), P, { c: P.ink, s: 11 }); pts.push({ x, y, t: `${num(r.dose, 2)} وحدة ${r.name}`, s: time(r.t), id: r.id }); }
    for (const r of meals) { const x = X(r.t); s += `<rect x="${(x - 5).toFixed(1)}" y="${y0 + 64}" width="10" height="10" rx="3" fill="${P.s2}"/>` + (r.carbs ? tx(x, y0 + 88, num(r.carbs, 0), P, { s: 11 }) : ''); pts.push({ x, y: y0 + 69, t: `${MEAL[r.cat] || 'وجبة'}: ${num(r.carbs, 0)} جم`, s: `${time(r.t)}${r.name ? '، ' + r.name : ''}`, id: r.id }); }
    for (const r of evs) { const x = X(r.t); s += `<path d="M${x.toFixed(1)} ${y0 + 63}l6 6l-6 6l-6 -6z" fill="${r.k === 'hypo' ? P.low : P.s3}"/>`; pts.push({ x, y: y0 + 69, t: r.k === 'act' ? ACT[r.name] || r.name : r.k === 'hypo' ? 'حالة انخفاض' : EV[r.type], s: time(r.t), id: r.id }); }
  }
  return { svg: wrap(w, H, s, `منحنى السكر ليوم ${dateLong(day)}، ${g.length} قراءة`), pts, head: ['الوقت', 'السكر', 'الحالة'], rows: man.concat(cgm.filter((_, i) => i % 4 === 0)).sort((a, b) => a.t - b.t).map(r => [time(r.t), glu(r.v), STATUS[status(r.v, range)]]) };
}
/** متوسط كل يوم مع عمود أدنى-أعلى */
export function trendChart(w, { days, range, prev }, P = SCREEN) {
  const h = 230, D = days.filter(d => d.n), all = [...D.flatMap(d => [d.min, d.max]), ...(prev || []).filter(d => d.n).map(d => d.mean)], Y = yScale(prev ? [...D, ...prev].filter(d => d.n).map(d => d.mean) : all, range, h, 12, 22), n = Math.max(days.length, prev?.length || 0), X = i => L + 8 + (i + .5) / n * (w - L - 20), bw = Math.min(14, Math.max(2, (w - L) / n * .5)), pts = []; let s = frame(w, h, Y, range, P, 22, 12);
  if (!prev) for (const [i, d] of days.entries()) if (d.n) s += `<rect x="${(X(i) - bw / 2).toFixed(1)}" y="${Y.y(d.max).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2, Y.y(d.min) - Y.y(d.max)).toFixed(1)}" rx="${Math.min(4, bw / 2)}" fill="${P.line}" opacity=".32"/>`;
  const ln = (A, c, dash) => { let q = '', on = false; A.forEach((d, i) => { if (!d.n) { on = false; return; } q += `${on ? 'L' : 'M'}${X(i).toFixed(1)} ${Y.y(d.mean).toFixed(1)}`; on = true; }); return `<path d="${q}" fill="none" stroke="${c}" stroke-width="2" ${dash ? 'stroke-dasharray="6 4"' : ''} stroke-linejoin="round"/>`; };
  if (prev) s += ln(prev, P.line, 1); s += ln(days, prev ? P.s1 : P.ink);
  days.forEach((d, i) => { if (!d.n) return; if (n <= 31) s += prev ? `<circle cx="${X(i).toFixed(1)}" cy="${Y.y(d.mean).toFixed(1)}" r="4" fill="${P.s1}" stroke="${P.bg}" stroke-width="2"/>` : mark(X(i), Y.y(d.mean), status(d.mean, range), P, 4); pts.push({ x: X(i), y: Y.y(d.mean), t: `متوسط ${glu(d.mean)}`, s: `${dateShort(d.t)}: من ${glu(d.min)} إلى ${glu(d.max)}، ${cnt(d.n, 'قراءة')}`, day: d.t }); });
  const st = Math.ceil(n / (w < 420 ? 4 : 7)); days.forEach((d, i) => { if (i % st === 0 && i < n - st / 2 + 1) s += tx(X(i), h - 5, n <= 7 ? weekday(d.t) : dateShort(d.t), P, { rtl: 1 }); });
  return { svg: wrap(w, h, s, 'متوسط السكر اليومي'), pts, head: ['اليوم', 'المتوسط', 'الأدنى', 'الأعلى', 'القراءات'], rows: D.map(d => [dateShort(d.t), glu(d.mean), glu(d.min), glu(d.max), num(d.n)]) };
}
function bars(w, items, P, { h = 200, fmt = x => num(x), label = '', ref } = {}) {
  const top = 20, bot = 22, n = items.length, mx = Math.max(...items.map(i => i.parts.reduce((a, p) => a + p[0], 0)), ref?.v || 0, .001), st = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(x => mx / x <= 5) || mx, hi = Math.ceil(mx / st) * st, Y = v => top + (hi - v) / hi * (h - top - bot), X = i => L + 6 + (i + .5) / n * (w - L - 16), bw = Math.min(24, Math.max(2, (w - L) / n * .62)), pts = []; let s = '';
  for (let t = 0; t <= hi; t += st) s += `<line x1="${L}" x2="${w - 6}" y1="${Y(t)}" y2="${Y(t)}" stroke="${P.grid}"/>` + tx(L - 6, Y(t) + 4, digits(t), P, { a: 'end' });
  items.forEach((it, i) => { let acc = 0; it.parts.forEach(([val, c], j) => { if (!val) return; const y1 = Y(acc), y2 = Y(acc + val), last = it.parts.slice(j + 1).every(p => !p[0]), r = last ? Math.min(4, bw / 2, y1 - y2) : 0, x = X(i) - bw / 2, gap = acc ? 2 : 0; s += `<path d="M${x.toFixed(1)} ${(y1 - gap).toFixed(1)}V${(y2 + r).toFixed(1)}q0 ${-r} ${r} ${-r}h${(bw - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${(y1 - gap).toFixed(1)}z" fill="${P[c]}"/>`; acc += val; }); if (acc) pts.push({ x: X(i), y: Y(acc), t: it.tip || fmt(acc), s: it.sub || it.label, day: it.day }); if (n <= 7 && acc) s += tx(X(i), Y(acc) - 5, fmt(acc), P, { c: P.ink }); });
  if (ref) s += `<line x1="${L}" x2="${w - 6}" y1="${Y(ref.v)}" y2="${Y(ref.v)}" stroke="${P.sub}" stroke-width="1.5" stroke-dasharray="6 4"/>` + tx(w - 6, Y(ref.v) - 5, ref.label, P, { a: 'start', rtl: 1 });
  const k = Math.ceil(n / (w < 420 ? 5 : 8)); items.forEach((it, i) => { if (i % k === 0) s += tx(X(i), h - 5, it.label, P, { rtl: 1 }); });
  return { svg: wrap(w, h, s, label), pts };
}
export const insulinChart = (w, { days }, P = SCREEN) => ({ ...bars(w, days.map(d => ({ label: days.length <= 7 ? weekday(d.t) : dateShort(d.t), parts: [[d.basal, 's4'], [d.bolus, 's1']], tip: `${num(d.tdd, 1)} وحدة`, sub: `${dateShort(d.t)}: أساسي ${num(d.basal)}، مع الوجبات والتصحيح ${num(d.bolus)}`, day: d.t })), P, { label: 'استهلاك الإنسولين اليومي' }), head: ['اليوم', 'أساسي', 'وجبات وتصحيح', 'الإجمالي'], rows: days.filter(d => d.tdd).map(d => [dateShort(d.t), num(d.basal), num(d.bolus), num(d.tdd)]) });
export const carbChart = (w, { days }, P = SCREEN) => ({ ...bars(w, days.map(d => ({ label: days.length <= 7 ? weekday(d.t) : dateShort(d.t), parts: [[d.carbs, 's2']], tip: `${num(d.carbs, 0)} جم`, sub: dateShort(d.t), day: d.t })), P, { label: 'الكربوهيدرات اليومية', fmt: x => num(x, 0) }), head: ['اليوم', 'الكربوهيدرات (جم)'], rows: days.filter(d => d.carbs).map(d => [dateShort(d.t), num(d.carbs, 0)]) });
export const cvChart = (w, { days }, P = SCREEN) => ({ ...bars(w, days.map(d => ({ label: days.length <= 7 ? weekday(d.t) : dateShort(d.t), parts: [[d.cv || 0, 's3']], tip: `${num(d.cv)}%`, sub: `${dateShort(d.t)}، انحراف معياري ${glu(d.sd)}`, day: d.t })), P, { label: 'تذبذب السكر اليومي', fmt: x => num(x, 0), ref: { v: 36, label: 'مرجع عام 36%' } }), head: ['اليوم', 'معامل التباين %', 'الانحراف المعياري'], rows: days.filter(d => d.cv != null).map(d => [dateShort(d.t), num(d.cv), glu(d.sd)]) });
export function histChart(w, { all, range }, P = SCREEN) {
  const step = prefs.unit === 'mmol' ? 2 : 30, B = {}; for (const r of all) { const k = Math.floor(fromMg(r.v) / step) * step, q = status(r.v, range); (B[k] ||= { n: 0, low: 0, in: 0, high: 0, none: 0 })[q]++; B[k].n++; } const ks = Object.keys(B).map(Number), lo = Math.min(...ks), hi = Math.max(...ks), it = [];
  for (let k = lo; k <= hi; k += step) { const b = B[k] || { n: 0 }, n = b.n, f = 100 / all.length, p = n * f; it.push({ label: digits(k), parts: [[(b.low || 0) * f, 'low'], [(b.in || 0) * f, 'in'], [(b.high || 0) * f, 'high'], [(b.none || 0) * f, 's1']], tip: `${num(p)}% من القراءات`, sub: `من ${digits(k)} إلى ${digits(k + step)}: ${cnt(n, 'قراءة')}`, row: [`${digits(k)} إلى ${digits(k + step)}`, num(n), num(p) + '%'] }); }
  return { ...bars(w, it, P, { label: 'توزيع القراءات', fmt: x => num(x, 0) + '%' }), head: ['المدى', 'القراءات', 'النسبة'], rows: it.map(i => i.row) };
}
export function donut(w, { items, unit = 'وحدة', total }, P = SCREEN) {
  const S = Math.min(w, 190), c = S / 2, R = c - 13, C = 2 * Math.PI * R, sum = items.reduce((a, i) => a + i.v, 0), pts = []; let a = 0, s = '';
  for (const i of items) { const f = i.v / sum, len = Math.max(1, f * C - (items.length > 1 ? 3 : 0)); s += `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="${P[i.c]}" stroke-width="22" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-a * C}" transform="rotate(-90 ${c} ${c})"/>`; const m = (a + f / 2) * 2 * Math.PI - Math.PI / 2; pts.push({ x: c + R * Math.cos(m), y: c + R * Math.sin(m), t: i.label, s: `${num(i.v)} ${unit}، ${num(f * 100, 0)}%` }); a += f; }
  s += tx(c, c + 3, total, P, { c: P.ink, s: 26, b: 1 }) + tx(c, c + 22, unit, P, { rtl: 1 }); return { svg: wrap(S, S, s, items.map(i => `${i.label} ${num(i.v / sum * 100, 0)}%`).join('، ')), pts };
}
/** ملف اليوم من الحساس: الوسيط والنطاق الربيعي لكل ساعة */
export function hourChart(w, { all, range }, P = SCREEN) {
  const H = hourly(all), h = 220, ok = H.filter(x => x.n >= 2), Y = yScale(ok.flatMap(x => [x.p25, x.p75]), range, h, 12, 22), X = i => L + 8 + (i + .5) / 24 * (w - L - 20), pts = []; let s = frame(w, h, Y, range, P, 22, 12);
  for (const x of ok) { s += `<rect x="${(X(x.h) - 4).toFixed(1)}" y="${Y.y(x.p75).toFixed(1)}" width="8" height="${Math.max(2, Y.y(x.p25) - Y.y(x.p75)).toFixed(1)}" rx="4" fill="${P.line}" opacity=".35"/>` + mark(X(x.h), Y.y(x.mean), status(x.mean, range), P, 4); pts.push({ x: X(x.h), y: Y.y(x.mean), t: `متوسط ${glu(x.mean)}`, s: `الساعة ${hourName(x.h)}: نصف القراءات بين ${glu(x.p25)} و${glu(x.p75)}، ${cnt(x.n, 'قراءة')}` }); }
  for (let k = 0; k < 24; k += 4) s += tx(X(k), h - 5, hourName(k), P); return { svg: wrap(w, h, s, 'متوسط السكر حسب ساعة اليوم'), pts, head: ['الساعة', 'المتوسط', 'الربيع الأدنى', 'الربيع الأعلى', 'القراءات'], rows: ok.map(x => [hourName(x.h), glu(x.mean), glu(x.p25), glu(x.p75), num(x.n)]) };
}
export function heat(w, { all, range }, P = SCREEN) {
  const G = {}; for (const r of all) { const d = new Date(r.t); (G[d.getDay() + '-' + Math.floor(d.getHours() / 2)] ||= []).push(r.v); } const LL = 52, cw = (w - LL - 2) / 12, ch = 26, pts = [], rows = []; let s = ''; const wd = d => weekday(+new Date(2026, 1, 1 + d)), S = [95, 130, 165, 200, 240];
  for (let d = 0; d < 7; d++) { s += tx(LL - 6, d * (ch + 2) + 18, wd(d), P, { a: 'start', rtl: 1 }); for (let k = 0; k < 12; k++) { const v = G[d + '-' + k], x = LL + k * cw, y = d * (ch + 2); if (!v) { s += `<rect x="${x.toFixed(1)}" y="${y}" width="${(cw - 2).toFixed(1)}" height="${ch}" rx="5" fill="none" stroke="${P.grid}"/>`; continue; } const m = v.reduce((a, b) => a + b, 0) / v.length, o = [.14, .3, .48, .68, .86, 1][S.filter(q => m >= q).length], low = range && v.some(q => q < range.lo); s += `<rect x="${x.toFixed(1)}" y="${y}" width="${(cw - 2).toFixed(1)}" height="${ch}" rx="5" fill="${P.s1}" fill-opacity="${o}"/>`; if (low) s += mark(x + cw / 2 - 1, y + ch / 2, 'low', P, 3.4); pts.push({ x: x + cw / 2, y: y + ch / 2, t: `متوسط ${glu(m)}`, s: `${wd(d)} ${hourName(k * 2)}: ${cnt(v.length, 'قراءة')}${low ? '، فيها انخفاض' : ''}` }); rows.push([wd(d), hourName(k * 2), glu(m), num(v.length)]); } }
  for (let k = 0; k < 12; k += 3) s += tx(LL + k * cw + cw / 2, 7 * (ch + 2) + 14, hourName(k * 2), P); return { svg: wrap(w, 7 * (ch + 2) + 20, s, 'خريطة متوسط السكر حسب اليوم والساعة'), pts, head: ['اليوم', 'الساعة', 'المتوسط', 'القراءات'], rows };
}

/** ربط الرسوم بالشاشة: قياس العرض، والمس أو الأسهم لاختيار نقطة */
const reg = new Map(); let rn = 0;
export function chart(fn, data, { table = true, cls = '' } = {}) { const id = 'ch' + ++rn; reg.set(id, { fn, data, table }); return `<div class="chart ${cls}" id="${id}" dir="ltr"></div>`; }
const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(es => es.forEach(e => { const c = reg.get(e.target.id); if (c && Math.abs((c.w || 0) - e.contentRect.width) > 1) draw(e.target); }));
function draw(el) {
  const c = reg.get(el.id), w = Math.floor(el.clientWidth); if (!c || w < 60) return; c.w = w; const r = c.fn(w, c.data, c.data.P); c.pts = r.pts;
  el.innerHTML = `<div class="plot" tabindex="0" role="group" aria-label="رسم تفاعلي، استخدم السهمين لاختيار نقطة">${r.svg}<i class="dot" hidden></i><div class="tip" dir="rtl" hidden></div></div>` + (c.table && r.rows?.length ? `<details dir="rtl"><summary>عرض كجدول</summary><div class="scroll"><table><thead><tr>${r.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${r.rows.slice(0, 120).map(x => `<tr>${x.map(y => `<td>${esc(y)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : '');
  const plot = el.firstChild, tip = plot.querySelector('.tip'), dot = plot.querySelector('.dot'), svg = plot.querySelector('svg'); let cur = -1;
  const show = (i, pin) => { const p = c.pts[i]; if (!p) { tip.hidden = dot.hidden = true; cur = -1; return; } cur = i; tip.innerHTML = `<b>${esc(p.t)}</b><span>${esc(p.s)}</span>` + (pin && (p.id || p.day) ? `<button type="button" data-act="${p.id ? 'rec' : 'day'}" data-id="${esc(p.id || p.day)}">${p.id ? 'التفاصيل' : 'عرض اليوم'}</button>` : ''); tip.hidden = dot.hidden = false; const off = svg.getBoundingClientRect().left - plot.getBoundingClientRect().left; dot.style.cssText = `left:${p.x + off}px;top:${p.y}px`; const tw = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(plot.clientWidth - tw, p.x + off - tw / 2)) + 'px'; tip.style.top = (p.y - tip.offsetHeight - 14 < -30 ? p.y + 14 : p.y - tip.offsetHeight - 14) + 'px'; };
  const near = e => { const b = svg.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let m = 1e9, k = -1; c.pts.forEach((p, i) => { const d = Math.hypot((p.x - x) * 1.6, (p.y - y) * .7); if (d < m) { m = d; k = i; } }); return m < 60 ? k : -1; };
  plot.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.target.closest('.tip')) show(near(e)); }); plot.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') show(-1); });
  plot.addEventListener('click', e => { if (!e.target.closest('.tip')) show(near(e), true); });
  plot.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const o = c.pts.map((p, i) => [p.x, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]), q = o.indexOf(cur); show(o[Math.max(0, Math.min(o.length - 1, q + (e.key === 'ArrowRight' ? 1 : -1)))], true); } if (e.key === 'Escape') show(-1); });
}
export function mountCharts(root) { ro?.disconnect(); for (const id of reg.keys()) if (!document.getElementById(id)) reg.delete(id); root.querySelectorAll('.chart').forEach(el => { draw(el); ro?.observe(el); }); }
