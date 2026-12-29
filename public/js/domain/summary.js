// نص ملخص الواتساب
import { cnt, DAY, dateFull, dateShort, num, startOfDay, addDays, time, count } from '../core/util.js';
import { glu, unitLabel } from './units.js';
import { glucoseStats, insulinStats, inRange, pick } from './stats.js';
export function whatsapp({ child, recs, a, b, range, note = '', now = Date.now(), demo }) {
  const days = Math.round((startOfDay(b - 1) - startOfDay(a)) / DAY) + 1, s = glucoseStats(recs, a, b, range, now), p = pick(s), i = insulinStats(recs, a, b, null, now), x = inRange(recs, a, b);
  const last = s.all.at(-1), name = days === 1 ? 'التقرير اليومي' : days === 7 ? 'التقرير الأسبوعي' : days >= 28 && days <= 31 ? 'التقرير الشهري' : `تقرير ${cnt(days, 'يومًا')}`, U = unitLabel(), cat = c => i.byCat.find(k => k.k === c)?.dose || 0;
  const carbs = x.filter(r => r.k === 'meal').reduce((q, r) => q + (r.carbs || 0), 0), meals = x.filter(r => r.k === 'meal').length;
  const L = [demo ? '🔸 بيانات تجريبية، ليست سجلًا طبيًا حقيقيًا\n' : null, `📋 *${name} — ${child.name}*`, '', `📅 ${days === 1 ? 'التاريخ: ' + dateFull(a) : `الفترة: ${dateShort(a)} إلى ${dateFull(addDays(b, -1))}`}`, '', '🩸 *مستويات السكر*',
    last ? `- آخر قراءة: ${glu(last.v)} ${U} (${days > 1 ? dateShort(last.t) + '، ' : ''}${time(last.t)})` : '- لا توجد قراءات مسجلة'];
  if (last) L.push(`- ${days === 1 ? 'متوسط اليوم' : 'المتوسط'}: ${glu(p.mean)} ${U}`, `- أعلى قراءة: ${glu(p.max)}`, `- أقل قراءة: ${glu(p.min)}`, `- عدد القراءات: ${num(p.n)} (${s.primary === 'cgm' ? 'من الحساس' : 'قياس يدوي'})`, `- نسبة القراءات ضمن النطاق: ${p.inP == null ? 'النطاق غير محدد' : num(p.inP, 0) + '%'}`);
  L.push('', '💉 *الإنسولين*', `- الإنسولين السريع: ${num(cat('rapid') + cat('short'), 2)} وحدة`, `- الإنسولين طويل المفعول: ${num(cat('long') + cat('inter'), 2)} وحدة`);
  if (cat('custom')) L.push(`- أنواع أخرى: ${num(cat('custom'), 2)} وحدة`);
  L.push(`- إجمالي الجرعات: ${num(i.total, 2)} وحدة${days > 1 && i.avg != null ? ` (متوسط ${num(i.avg)} يوميًا)` : ''}`, `- عدد جرعات التصحيح: ${num(i.nCorr)}`, '', '🍽️ *التغذية*', `- إجمالي الكربوهيدرات: ${num(carbs, 0)} جم (${count(meals, 'وجبة واحدة', 'وجبتان', 'وجبات', 'وجبة')})`, '', '⚠️ *الملاحظات*');
  const cg = s.primary === 'cgm'; L.push(`- حالات الانخفاض: ${num(cg ? Math.max(s.lowEv.length, s.hypoLogged) : s.manualLows)}`, `- حالات الارتفاع: ${num(cg ? s.highEv.length : s.manualHighs)}`, `- ملاحظات إضافية: ${note.trim() || 'لا يوجد'}`);
  return L.filter(l => l != null).join('\n');
}
