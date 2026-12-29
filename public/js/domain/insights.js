// ملاحظات وصفية فقط. لا توصيات علاجية. لكل ملاحظة عدد البيانات التي بُنيت عليها.
import { cnt, DAY, HOUR, dayKey, num, count, startOfDay, addDays } from '../core/util.js';
import { glu, unitLabel } from './units.js';
import { glucoseStats, pick, insulinStats, mealPairs, inRange, mean, PARTS } from './stats.js';
const nd = n => count(n, 'يوم واحد', 'يومين', 'أيام', 'يومًا');
export function insights(recs, a, b, range, now = Date.now()) {
  const out = [], add = (tone, title, text, basis) => out.push({ tone, title, text, basis }), end = Math.min(b, now);
  const s = glucoseStats(recs, a, b, range, now), G = s.all; if (!G.length) return out;
  if (range) {
    for (const [name, h1, h2] of [['ليلًا (12 إلى 6 صباحًا)', 0, 6], ...PARTS.slice(1).map(([n, x, y]) => [`في ${n} (${x > 12 ? x - 12 : x} إلى ${y > 12 ? y - 12 : y})`, x, y])]) for (const side of ['low', 'high']) {
      const w = G.filter(r => { const h = new Date(r.t).getHours(); return h >= h1 && h < h2; }), days = new Set(w.map(r => dayKey(r.t))).size, hit = new Set(w.filter(r => side === 'low' ? r.v < range.lo : r.v > range.hi).map(r => dayKey(r.t))).size;
      if (days >= 4 && hit >= 3 && hit / days >= (side === 'low' ? .3 : .5)) add(side, side === 'low' ? `انخفاض متكرر ${name}` : `ارتفاع متكرر ${name}`, `ظهر في ${nd(hit)} من أصل ${nd(days)} فيها قراءات بهذا الوقت.`, `${cnt(w.length, 'قراءة')}`);
    }
  }
  const mp = mealPairs(recs, a, b).filter(p => p.rise != null); if (mp.length >= 4) { const m = mean(mp.map(p => p.rise)); add('info', 'التغيّر بعد الوجبات', `متوسط الفرق بين ما قبل الوجبة وما بعدها بنحو ساعتين: ${m >= 0 ? '+' : '−'}${glu(Math.abs(m))} ${unitLabel()}.`, `${cnt(mp.length, 'وجبة')} لها قراءتان`); }
  const len = Math.max(DAY, end - a);
  if (len >= 3 * DAY) {
    const pr = glucoseStats(recs, a - len, a, range, now), x = pick(s), y = pick(pr);
    if (s.primary === pr.primary && x.n >= 10 && y.n >= 10) { const d = (x.mean - y.mean) / y.mean * 100; if (Math.abs(d) >= 5) add('info', 'تغيّر متوسط السكر', `المتوسط ${d > 0 ? 'أعلى' : 'أقل'} بنسبة ${num(Math.abs(d), 0)}% من الفترة السابقة المماثلة.`, `${cnt(x.n, 'قراءة')} مقابل ${num(y.n)}`); }
    const i = insulinStats(recs, a, b, null, now), j = insulinStats(recs, a - len, a, null, now);
    if (i.avgDays >= 3 && j.avgDays >= 3 && j.avg) { const d = (i.avg - j.avg) / j.avg * 100; if (Math.abs(d) >= 10) add('info', 'تغيّر استهلاك الإنسولين', `المتوسط اليومي ${d > 0 ? 'أعلى' : 'أقل'} بنسبة ${num(Math.abs(d), 0)}% من الفترة السابقة. قد يرتبط بالوجبات أو النشاط أو المرض أو اكتمال التسجيل.`, `${nd(i.avgDays)} مقابل ${nd(j.avgDays)}`); }
  }
  const per = {}; for (let t = startOfDay(a); t < startOfDay(end); t = addDays(t, 1)) per[dayKey(t)] = 0; for (const r of G) if (dayKey(r.t) in per) per[dayKey(r.t)]++;
  const few = Object.values(per).filter(n => n < 3).length; if (few >= 2) add('gap', 'أيام بقراءات قليلة', `${nd(few)} فيها أقل من 3 قراءات، لذلك قد لا تمثل المتوسطات الواقع بدقة.`, 'اكتمال البيانات');
  return out.slice(0, 6);
}
