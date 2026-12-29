// تحويل نتائج المحرك إلى صفوف معروضة، تُستخدم في الشاشة والتقارير معًا
import { cnt, num, duration, MIN } from '../core/util.js'; import { glu, unitLabel } from '../domain/units.js';
import { pick, daysWithoutLow, dayParts, mean } from '../domain/stats.js'; import { CAT } from '../domain/labels.js';
const U = () => unitLabel(), P = (v, d = 0) => v == null ? '—' : num(v, d) + '%', nn = x => x.n ? `${glu(x.v)} (${cnt(x.n, 'قراءة')})` : '—';
export function gluRows(s, recs, now) {
  const p = pick(s), R = [['المتوسط', `${glu(p.mean)} ${U()}`], ['الوسيط', glu(p.median)], ['أعلى قراءة', glu(p.max)], ['أقل قراءة', glu(p.min)], ['عدد القراءات', num(p.n)]];
  if (s.manual.n) R.push(['القياسات اليدوية في اليوم', num(s.perDay)]);
  R.push(['الانحراف المعياري', glu(p.sd)], ['معامل التباين (CV)', P(p.cv, 1)], ['متوسط بعد الاستيقاظ', nn(s.wake)], ['متوسط الصباح (5 إلى 10)', nn(p.morning)], ['متوسط الليل (12 إلى 5)', nn(p.night)], ['متوسط قبل الوجبات', nn(s.pre)], ['متوسط بعد الوجبات', nn(s.post)]);
  const dl = daysWithoutLow(recs, s.range, now); R.push(['أيام متتالية بلا انخفاض مسجّل', dl == null ? 'حدّد النطاق أولًا' : num(dl)], ['أيام فيها قراءات', `${num(s.daysWith)} من ${num(s.days)}`]);
  const dp = dayParts(s.all, s.range); if (dp) R.push(['أكثر الأوقات ضمن النطاق', `${dp.best.name} (${P(dp.best.inP)})`], ['أكثر الأوقات تحديًا', `${dp.hard.name} (${P(dp.hard.inP)})`]);
  return R;
}
export function cgmRows(s) {
  if (!s.cgm.n) return []; const d = l => l.length ? duration(mean(l.map(e => e.min))) : '—', no = 'يتطلب تغطية 70% على الأقل';
  return [['تغطية الحساس', P(s.coverage * 100)], ['الوقت ضمن النطاق (TIR)', s.tir ? P(s.tir.in) : no], ['الوقت فوق النطاق (TAR)', s.tir ? P(s.tir.high) : no], ['الوقت تحت النطاق (TBR)', s.tir ? P(s.tir.low, 1) : no], ['مؤشر إدارة الجلوكوز (GMI)', s.gmi != null ? P(s.gmi, 1) : 'يتطلب 14 يومًا بتغطية 70%'], ['حالات انخفاض', `${num(s.lowEv.length)}، متوسط المدة ${d(s.lowEv)}`], ['حالات ارتفاع', `${num(s.highEv.length)}، متوسط المدة ${d(s.highEv)}`]];
}
export const insRows = i => [['إجمالي الفترة', `${num(i.total, 2)} وحدة`], ['المتوسط اليومي (TDD)', i.avg == null ? 'يظهر بعد اكتمال يوم' : `${num(i.avg, 1)} وحدة`], ['لكل كيلوجرام يوميًا', i.perKg == null ? 'يتطلب وزنًا مسجّلًا' : `${num(i.perKg, 2)} وحدة/كجم`], ['أساسي', `${num(i.basal, 2)} وحدة (${P(i.total ? i.basal / i.total * 100 : null)})`], ['وجبات وتصحيح', `${num(i.bolus, 2)} وحدة (${P(i.total ? i.bolus / i.total * 100 : null)})`], ['جرعات فيها تصحيح', num(i.nCorr)], ['متوسط جرعة التصحيح المنفردة', i.avgCorr == null ? '—' : `${num(i.avgCorr, 2)} وحدة`], ['عدد الجرعات', num(i.n)]];
