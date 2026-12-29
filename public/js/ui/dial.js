// رسوم الواجهة: قرص اليوم ورسوم الإحصائيات. الظهر أعلى القرص ومنتصف الليل أسفله.
// تعيد { svg, pts, head, rows } مثل charts.js، ولا يُرسم خط فوق فجوة في القراءات.
import { cnt, esc, num, digits, time, dateShort, dateLong, weekday, prefs, MIN, HOUR } from '../core/util.js';
import { glu, fromMg, toMg, unitLabel } from '../domain/units.js';
import { status, hourly } from '../domain/stats.js';
import { STATUS, ACT, EV, MEAL } from '../domain/labels.js';
import { glyph } from './kit.js';
const c = n => `var(--${n})`, f = x => +x.toFixed(2), G = s => c(s === 'none' ? 'ink-2' : s + '-graph');
/** نص صغير، وy مركزه العمودي */
const tx = (x, y, s, o = {}) => `<text x="${f(x)}" y="${f(y + 4)}" fill="${c(o.c || 'ink-2')}" font-size="${o.s || 13}" font-weight="500" text-anchor="${o.a || 'middle'}" direction="ltr">${/[\u0621-\u064A]/.test(s) ? `\u2067${esc(s)}\u2069` : esc(s)}</text>`;
const wrap = (w, h, body, label, box = `0 0 ${w} ${h}`) => `<svg viewBox="${box}" width="${f(w)}" height="${f(h)}" role="img" aria-label="${esc(label)}">${body}</svg>`;
const rect = (x, y, w, h, fill, r = 0) => `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(w, .01))}" height="${f(Math.max(h, .01))}" rx="${r}" fill="${c(fill)}"/>`;
const line = (d, col, w, extra = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const step50 = () => prefs.unit === 'mmol' ? toMg(3, 'mmol') : 50;

/** يقسم الخط عند حدي النطاق حتى يأخذ كل جزء لون حالته. p: [موضع، قيمة] */
export function split(p, R) {
  if (!R) return [{ s: 'none', p }]; const lo = R.lo - .01, hi = R.hi + .01, q = [p[0]], g = [];
  for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]]; for (const L of a[1] < b[1] ? [lo, hi] : [hi, lo]) if ((a[1] - L) * (b[1] - L) < 0) q.push([a[0] + (b[0] - a[0]) * (L - a[1]) / (b[1] - a[1]), L]); q.push(b); }
  for (let i = 1; i < q.length; i++) { const s = status((q[i - 1][1] + q[i][1]) / 2, R), l = g.at(-1); if (l?.s === s) l.p.push(q[i]); else g.push({ s, p: [q[i - 1], q[i]] }); }
  return g;
}
/** أجزاء متصلة من قراءات الحساس؛ فجوة تزيد على نصف ساعة تقطع الخط */
const runs = l => { const o = []; let p; for (const r of l) { if (p && r.t - p.t <= 30 * MIN) o.at(-1).push(r); else o.push([r]); p = r; } return o; };

// ---------- قرص اليوم ----------
const C = 179, rv = v => 90 + (Math.min(Math.max(v, 50), 300) - 50) / 250 * 46;
const pol = (r, h) => { const a = (h - 12) / 12 * Math.PI; return [C + r * Math.sin(a), C - r * Math.cos(a)]; }, P = (r, h) => pol(r, h).map(f).join(' ');
const arc = (r, a, b) => `M${P(r, a)}A${r} ${r} 0 ${b - a > 12 ? 1 : 0} 1 ${P(r, b)}`, path = p => 'M' + p.map(x => P(rv(x[1]), x[0])).join('L');
const base = R => (R ? `<circle cx="${C}" cy="${C}" r="${f((rv(R.lo) + rv(R.hi)) / 2)}" fill="none" stroke="${c('band')}" stroke-width="${f(rv(R.hi) - rv(R.lo))}"/>` : ''), rim = line(arc(154, 6.25, 17.75), c('amber'), 5) + line(arc(154, 18.25, 29.75), c('night'), 5);
const ring = (w, body, pts, label, more, busy = []) => { const k = w / 358, z = 13 / Math.min(1, k); const lab = [[12, 'الظهر'], [18, digits(6) + ' م'], [24, 'منتصف الليل'], [6, digits(6) + ' ص']].filter(([h]) => h % 12 !== 6 || !busy.some(b => Math.abs(b - h) < 1)).map(([h, s]) => { const [a, b] = pol(168, h), t = tx(a, b, s, { s: z }); return h === 12 ? `<g class="noon">${t}</g>` : t; }).join(''); return { svg: wrap(w, w, body + lab, label, '0 0 358 358'), pts: pts.map(p => ({ ...p, x: p.x * k, y: p.y * k })), ...more }; };
const evOf = r => r.k === 'ins' ? ['syringe', r.role === 'basal' ? 'basal' : 'rapid', `${num(r.dose, 2)} وحدة ${r.name}`] : r.k === 'meal' ? ['meal', 'meal', `${MEAL[r.cat] || 'وجبة'}${r.carbs != null ? `: ${num(r.carbs, 0)} جم` : ''}`] : r.k === 'act' ? ['run', 'kt', ACT[r.name] || r.name] : r.k === 'hypo' ? ['low', 'low', 'حالة انخفاض'] : r.k === 'ev' && r.type !== 'sleep' ? ['health', 'kt', EV[r.type]] : null;
/** رموز متقاربة في الوقت تتباعد بالتساوي حول وقتها حتى لا يغطي أحدها الآخر. الوقت الدقيق يظهر عند اللمس */
const apart = l => { const g = Math.min(.78, 23 / (l.length || 1)), o = []; l.sort((a, b) => a.h - b.h).forEach((x, i) => { let b = { s: x.h - i * g, n: 1 }; while (o.length && o.at(-1).s / o.at(-1).n > b.s / b.n) { const p = o.pop(); b = { s: b.s + p.s, n: b.n + p.n }; } o.push(b); }); let i = 0; for (const b of o) for (let j = 0; j < b.n; j++, i++) l[i].h = b.s / b.n + i * g; return l; };
/** يوم واحد على القرص: الخط من الحساس، والنقاط من القياس اليدوي، والأحداث على الإطار */
export function orbit(w, { recs, day, range: R, now }) {
  const H = t => (t - day) / HOUR, g = recs.filter(r => r.k === 'g'), cgm = g.filter(r => r.src === 'cgm'), man = g.filter(r => r.src !== 'cgm'), last = now && g.at(-1), pts = []; let s = base(R) + rim;
  if (!cgm.length && man.length > 1) s += line(path(man.map(r => [H(r.t), r.v])), c('ink-2'), 2.5, 'stroke-dasharray="1 6"');
  for (const run of runs(cgm)) { if (run.length < 2) continue; for (const q of split(run.map(r => [H(r.t), r.v]), R)) { if (q.s === 'high') s += `<path d="${path(q.p)}L${[...q.p].reverse().map(x => P(rv(R.hi), x[0])).join('L')}Z" fill="${c('high-veil')}"/>`; s += line(path(q.p), G(q.s), 5); } }
  for (const r of man) if (r !== last) { const [x, y] = pol(rv(r.v), H(r.t)); s += `<circle cx="${f(x)}" cy="${f(y)}" r="7" fill="${c('surface')}" stroke="${c('surface')}" stroke-width="2"/><circle cx="${f(x)}" cy="${f(y)}" r="6" fill="${G(status(r.v, R))}"/>`; }
  if (last) { const [x, y] = pol(rv(last.v), H(last.t)); s += `<circle cx="${f(x)}" cy="${f(y)}" r="13" fill="${c('surface')}"/><circle cx="${f(x)}" cy="${f(y)}" r="9" fill="${c('amber')}"/>`; }
  for (const r of g) { const [x, y] = pol(rv(r.v), H(r.t)); pts.push({ x, y, t: `${glu(r.v)} ${unitLabel()}، ${STATUS[status(r.v, R)]}`, s: `${time(r.t)}، ${r.src === 'cgm' ? 'حساس' : 'قياس يدوي'}`, id: r.src === 'cgm' ? null : r.id }); }
  const evs = apart(recs.map(r => ({ r, e: evOf(r), h: H(r.t) })).filter(x => x.e)); for (const { r, e, h } of evs) { const [x, y] = pol(154, h); s += `<circle cx="${f(x)}" cy="${f(y)}" r="16" fill="${c('chip')}" stroke="${c('field')}"/>` + glyph(e[0], x, y, 19, c(e[1])); pts.push({ x, y, t: e[2], s: time(r.t) + (r.k === 'meal' && r.name ? '، ' + r.name : ''), id: r.id }); }
  return ring(w, s, pts, `قرص السكر ليوم ${dateLong(day)}، ${cnt(g.length, 'قراءة')}`, { head: ['الوقت', 'السكر', 'الحالة'], rows: man.concat(cgm.filter((_, i) => i % 4 === 0)).sort((a, b) => a.t - b.t).map(r => [time(r.t), glu(r.v), STATUS[status(r.v, R)]]) }, evs.map(x => x.h));
}
const hourName = h => digits(h % 12 || 12) + (h % 24 < 12 ? ' ص' : ' م');
/** اليوم المعتاد: متوسط كل ساعة، والظل نصف القراءات الأوسط. القياس اليدوي نقاط منفصلة بلا خط */
export function typical(w, { all, range: R, cgm }) {
  const ok = hourly(all).filter(x => x.n >= 2), pts = []; let s = base(R), top = '';
  if (cgm) {
    const seg = []; for (const x of ok) { if (seg.length && seg.at(-1).at(-1).h === x.h - 1) seg.at(-1).push(x); else seg.push([x]); } const A = seg[0], Z = seg.at(-1); if (A && A[0].h === 0 && Z.at(-1).h === 23) { const n = A.map(x => ({ ...x, h: x.h + 24 })); if (A === Z) Z.push(n[0]); else { Z.push(...n); seg.shift(); } }
    for (const q of seg) { if (q.length < 2) continue; const at = k => q.map(x => P(rv(x[k]), x.h + .5)); s += `<path d="M${at('p75').join('L')}L${at('p25').reverse().join('L')}Z" fill="${c('line')}"/>`; for (const g of split(q.map(x => [x.h + .5, x.mean]), R)) top += line(path(g.p), G(g.s), 4.5); }
  } else for (const x of ok) { const [a, b] = pol(rv(x.mean), x.h + .5); top += line(`M${P(rv(x.p25), x.h + .5)}L${P(rv(x.p75), x.h + .5)}`, c('line'), 8) + `<circle cx="${f(a)}" cy="${f(b)}" r="6" fill="${G(status(x.mean, R))}"/>`; }
  for (const x of ok) { const [a, b] = pol(rv(x.mean), x.h + .5); pts.push({ x: a, y: b, t: `متوسط ${glu(x.mean)}`, s: `الساعة ${hourName(x.h)}: نصف القراءات بين ${glu(x.p25)} و${glu(x.p75)}، ${cnt(x.n, 'قراءة')}` }); }
  return ring(w, s + top + rim, pts, 'متوسط السكر حسب ساعة اليوم', { head: ['الساعة', 'المتوسط', 'الربيع الأدنى', 'الربيع الأعلى', 'القراءات'], rows: ok.map(x => [hourName(x.h), glu(x.mean), glu(x.p25), glu(x.p75), num(x.n)]) });
}
/** حلقة صغيرة لنسبة اليوم ضمن النطاق */
export const mini = p => { const r = 20.24, L = 2 * Math.PI * r; return `<svg viewBox="0 0 44 44" width="44" height="44" fill="none" stroke-width="3.52" aria-hidden="true"><circle cx="22" cy="22" r="${r}" stroke="${c('line')}"/>${p ? `<circle cx="22" cy="22" r="${r}" stroke="${c('in-graph')}" stroke-dasharray="${f(L * p / 100)} ${f(L)}" transform="rotate(-90 22 22)"/>` : ''}</svg>`; };

// ---------- رسوم مستقيمة ----------
const X0 = 32;
function scale(vals, lo0, hi0, y0, y1) { const st = step50(), u = prefs.unit === 'mmol', lo = Math.min(u ? st : lo0, Math.floor(Math.min(...vals, 1e9) / st) * st), hi = Math.max(u ? Math.ceil(hi0 / st) * st : hi0, Math.ceil((Math.max(...vals, 0) - 10) / st) * st), t = []; for (let v = lo; v <= hi + .01; v += st) t.push(v); return { y: v => y0 - (v - lo) / (hi - lo) * (y0 - y1), t, name: v => digits(Math.round(fromMg(v))) }; }
/** منحنى اليوم، وتحته الجرعات والوجبات على المحور الزمني نفسه */
export function dayLine(w, { recs, day, range: R }) {
  const g = recs.filter(r => r.k === 'g'), cgm = g.filter(r => r.src === 'cgm'), man = g.filter(r => r.src !== 'cgm'), ins = recs.filter(r => r.k === 'ins'), meals = recs.filter(r => r.k === 'meal'), W = w - 36, H = t => (t - day) / HOUR, x = h => X0 + h / 24 * W, Y = scale(g.map(r => r.v), 50, 250, 170, 10), pts = []; let s = R ? rect(X0, Y.y(R.hi), W, Y.y(R.lo) - Y.y(R.hi), 'band', 6) : '';
  for (const v of Y.t) s += tx(0, Y.y(v), Y.name(v), { a: 'start' }) + rect(X0, Y.y(v), W, 1, 'line');
  if (!cgm.length && man.length > 1) s += line('M' + man.map(r => `${f(x(H(r.t)))} ${f(Y.y(r.v))}`).join('L'), c('ink-2'), 1.5, 'stroke-dasharray="1 5"');
  for (const run of runs(cgm)) if (run.length > 1) for (const q of split(run.map(r => [H(r.t), r.v]), R)) s += line('M' + q.p.map(p => `${f(x(p[0]))} ${f(Y.y(p[1]))}`).join('L'), G(q.s), 3.5);
  for (const r of man) s += `<circle cx="${f(x(H(r.t)))}" cy="${f(Y.y(r.v))}" r="6" fill="${G(status(r.v, R))}" stroke="${c('surface')}" stroke-width="2"/>`;
  for (const r of g) pts.push({ x: x(H(r.t)), y: Y.y(r.v), t: `${glu(r.v)} ${unitLabel()}، ${STATUS[status(r.v, R)]}`, s: `${time(r.t)}، ${r.src === 'cgm' ? 'حساس' : 'قياس يدوي'}`, id: r.src === 'cgm' ? null : r.id });
  for (const h of [0, 6, 12, 18, 24]) s += tx(h === 0 ? 35.4 : h === 24 ? w - 15.4 : x(h), 184, hourName(h));
  const lane = (y, name, l) => { s += rect(X0, y + 34, W, 1, 'line') + tx(0, y + 46, name, { a: 'start' }); for (const [r, v, k, col, t] of l) { const b = Math.max(8, Math.min(26, (v || 0) * k)), a = x(H(r.t)); s += `<path d="M${f(a - 6)} ${y + 34}V${f(y + 38 - b)}q0 -4 4 -4h4q4 0 4 4V${y + 34}z" fill="${c(col)}"/>` + (v == null ? '' : tx(a, y + 26 - b, num(v, 2), { c: 'ink' })); pts.push({ x: a, y: y + 34 - b, t, s: `${time(r.t)}${r.k === 'meal' && r.name ? '، ' + r.name : ''}`, id: r.id }); } };
  lane(200, 'الإنسولين (وحدة)', ins.map(r => [r, r.dose, 2.8, r.role === 'basal' ? 'basal' : 'rapid', `${num(r.dose, 2)} وحدة ${r.name}`])); lane(254, 'الوجبات (جم)', meals.map(r => [r, r.carbs, .38, 'meal', `${MEAL[r.cat] || 'وجبة'}: ${num(r.carbs, 0)} جم`]));
  return { svg: wrap(w, 310, s, `منحنى السكر ليوم ${dateLong(day)}`), pts };
}
/** الأيام من اليمين إلى اليسار كشريط الأسبوع، والأرقام على اليمين. الساعات باتجاه القرص */
const cols = (w, n) => { const st = (w - X0 + 1.2) / n, bw = Math.min(20, st * .58); return { bw, x: i => w - X0 - i * st - (st + bw) / 2 + (st - bw) * .0455 }; };
const dayNames = (days, K, y) => { const k = Math.ceil(days.length / 7); return days.map((d, i) => i % k ? '' : tx(K.x(i) + K.bw / 2, y, days.length > 31 ? dateShort(d.t) : days.length <= 7 ? weekday(d.t).replace(/^ال/, '') : digits(new Date(d.t).getDate()), { s: days.length <= 7 ? 12 : 13 })).join(''); };
/** متوسط كل يوم مع عمود من أدنى إلى أعلى قراءة */
export function dailyChart(w, { days, range: R }) {
  const D = days.filter(d => d.n), Y = scale(D.flatMap(d => [d.min, d.max]), 50, 300, 160, 10), K = cols(w, days.length), pts = [], r = Math.min(5, K.bw / 2 + 1); let s = R ? rect(0, Y.y(R.hi), w - X0, Y.y(R.lo) - Y.y(R.hi), 'band', 6) : '';
  for (const v of Y.t) s += tx(w, Y.y(v), Y.name(v), { a: 'end' });
  days.forEach((d, i) => { if (!d.n) return; const a = K.x(i) + K.bw / 2, y = Y.y(d.mean); s += rect(K.x(i), Y.y(d.max), K.bw, Math.max(K.bw, Y.y(d.min) - Y.y(d.max)), 'night', f(K.bw / 2)) + `<circle cx="${f(a)}" cy="${f(y)}" r="${f(r + 2)}" fill="${c('surface')}"/><circle cx="${f(a)}" cy="${f(y)}" r="${f(r)}" fill="${G(status(d.mean, R))}"/>`; pts.push({ x: a, y, t: `متوسط ${glu(d.mean)}`, s: `${dateShort(d.t)}: من ${glu(d.min)} إلى ${glu(d.max)}، ${cnt(d.n, 'قراءة')}`, day: d.t }); });
  return { svg: wrap(w, 190, s + dayNames(days, K, 180), 'متوسط السكر اليومي'), pts, head: ['اليوم', 'المتوسط', 'الأدنى', 'الأعلى', 'القراءات'], rows: D.map(d => [dateShort(d.t), glu(d.mean), glu(d.min), glu(d.max), num(d.n)]) };
}
function bars(w, days, parts, tip, label, ref) {
  const mx = Math.max(...days.map(d => parts(d).reduce((a, p) => a + (p[0] || 0), 0)), ref || 0, .001), st = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(x => mx / x <= 2.6) || mx, q = mx / st, top = q % 1 && q % 1 < .5 ? Math.ceil(mx * 1.02 / (st / 10) - 1e-9) * st / 10 : Math.ceil(q) * st, Y = v => 160 - v / top * 150, K = cols(w, days.length), pts = []; let s = '';
  for (let v = 0; v <= top + .001; v += st) s += tx(w, Y(v), digits(v), { a: 'end' }) + rect(0, Y(v), w - X0, 1, 'line');
  days.forEach((d, i) => { let b = 0; for (const [v, col] of parts(d)) { if (!v) continue; s += rect(K.x(i), Y(b + v), K.bw, Y(b) - Y(b + v) - 1.5, col, Math.min(3, K.bw / 2)); b += v; } if (b) pts.push({ x: K.x(i) + K.bw / 2, y: Y(b), ...tip(d), day: d.t }); });
  if (ref) s += line(`M0 ${f(Y(ref))}H${w - X0}`, c('ink-2'), 1.2, 'stroke-dasharray="1 5"');
  return { svg: wrap(w, 190, s + dayNames(days, K, 180), label), pts };
}
export const insulinDays = (w, { days }) => ({ ...bars(w, days, d => [[d.basal, 'basal'], [d.bolus, 'rapid']], d => ({ t: `${num(d.tdd, 1)} وحدة`, s: `${dateShort(d.t)}: أساسي ${num(d.basal)}، مع الوجبات والتصحيح ${num(d.bolus)}` }), 'استهلاك الإنسولين اليومي'), head: ['اليوم', 'أساسي', 'وجبات وتصحيح', 'الإجمالي'], rows: days.filter(d => d.tdd).map(d => [dateShort(d.t), num(d.basal), num(d.bolus), num(d.tdd)]) });
export const carbDays = (w, { days }) => ({ ...bars(w, days, d => [[d.carbs, 'meal']], d => ({ t: `${num(d.carbs, 0)} جم`, s: dateShort(d.t) }), 'الكربوهيدرات اليومية'), head: ['اليوم', 'الكربوهيدرات (جم)'], rows: days.filter(d => d.carbs).map(d => [dateShort(d.t), num(d.carbs, 0)]) });
export const cvDays = (w, { days }) => ({ ...bars(w, days, d => [[d.cv, 'basal']], d => ({ t: `${num(d.cv)}%`, s: `${dateShort(d.t)}، انحراف معياري ${glu(d.sd)}` }), 'تذبذب السكر اليومي'), head: ['اليوم', 'معامل التباين %', 'الانحراف المعياري'], rows: days.filter(d => d.cv != null).map(d => [dateShort(d.t), num(d.cv), glu(d.sd)]) });
export const binStep = () => prefs.unit === 'mmol' ? 1 : 20;
/** نسبة القراءات في كل مدى */
export function spread(w, { all, range: R }) {
  const st = binStep(), B = {}; for (const r of all) { const k = Math.floor(fromMg(r.v) / st) * st; B[k] = (B[k] || 0) + 1; } const ks = Object.keys(B).map(Number), lo = Math.min(...ks), n = Math.round((Math.max(...ks) - lo) / st) + 1, q = (w - 2) / n, bw = Math.max(2, Math.min(40, q - 3.6)), mx = Math.max(...Object.values(B)) / all.length * 100, every = Math.ceil(n / 7), pts = [], rows = []; let s = '';
  for (let i = 0; i < n; i++) { const v = lo + i * st, k = B[v] || 0, p = k / all.length * 100, h = k ? Math.max(2, p * 125.8 / mx) : 0, x = 2 + i * q + (q - 3.6 - bw) / 2, a = x + bw / 2 - .5, r = Math.min(6, h / 2), b = Math.min(2, h / 2); if (k) { s += `<path d="M${f(x)} ${f(150 - b)}V${f(150 - h + r)}q0 ${f(-r)} ${f(r)} ${f(-r)}h${f(bw - 2 * r)}q${f(r)} 0 ${f(r)} ${f(r)}V${f(150 - b)}q0 ${f(b)} ${f(-b)} ${f(b)}h${f(2 * b - bw)}q${f(-b)} 0 ${f(-b)} ${f(-b)}z" fill="${G(status(toMg(v + st / 2, prefs.unit), R))}"/>`; pts.push({ x: a, y: 150 - h, t: `${num(p)}% من القراءات`, s: `من ${digits(v)} إلى ${digits(v + st)}: ${cnt(k, 'قراءة')}` }); rows.push([`${digits(v)} إلى ${digits(v + st)}`, num(k), num(p) + '%']); } if (p >= 3) s += tx(a, 140 - h, num(p, 0) + '%', { c: 'ink' }); if (i % every === 0) s += tx(a, 162, digits(v)); }
  return { svg: wrap(w, 172, s, 'توزيع القراءات'), pts, head: ['المدى', 'القراءات', 'النسبة'], rows };
}
/** متوسط كل 3 ساعات في أيام الأسبوع */
export function weekMap(w, { all, range: R }) {
  const M = {}; for (const r of all) { const d = new Date(r.t); (M[d.getDay() + '-' + Math.floor(d.getHours() / 3)] ||= []).push(r.v); } const q = (w - 58) / 8, bw = q - 3, pts = [], rows = [], wd = d => new Intl.DateTimeFormat('ar', { weekday: 'long' }).format(new Date(2026, 1, 1 + d)); let s = '';
  for (let d = 0; d < 7; d++) { s += tx(w, d * 36 + 18, wd(d), { a: 'end' }); for (let j = 0; j < 8; j++) { const v = M[d + '-' + j], x = j * q, y = d * 36, a = x + bw / 2; if (!v) { s += `<rect x="${f(x + .5)}" y="${y + .5}" width="${f(bw - 1)}" height="31" rx="8" fill="none" stroke="${c('line')}"/>`; continue; } const m = v.reduce((p, z) => p + z, 0) / v.length, st = status(m, R), low = R && v.some(z => z < R.lo), n = glu(m); s += rect(x, y, bw, 32, st === 'none' ? 'raised' : st + '-soft', 8) + tx(a, y + (low ? 10 : 16), n, { c: st === 'high' || st === 'low' ? st : 'ink' }) + (low ? glyph('low', x + 15 * bw / 30, y + 23.5, 11, c('low')) : ''); pts.push({ x: a, y: y + 16, t: `متوسط ${n}`, s: `${wd(d)} من ${hourName(j * 3)}: ${cnt(v.length, 'قراءة')}${low ? '، فيها انخفاض' : ''}` }); rows.push([wd(d), hourName(j * 3), n, num(v.length)]); } }
  for (let j = 0; j < 8; j++) s += tx(j * q + bw / 2, 262, j % 4 ? digits(j % 4 * 3) : hourName(j * 3)); return { svg: wrap(w, 272, s, 'خريطة متوسط السكر حسب اليوم والساعة'), pts, head: ['اليوم', 'من الساعة', 'المتوسط', 'القراءات'], rows };
}
/** جدول البيانات نفسها، لمن يفضّل الأرقام أو يستخدم قارئ الشاشة */
export const table = (title, r) => r.rows?.length ? `<p class="ft">${title}</p><div class="scroll"><table><thead><tr>${r.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${r.rows.slice(0, 120).map(x => `<tr>${x.map(y => `<td>${esc(y)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
