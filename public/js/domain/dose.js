// محرك حساب الجرعة. دالة نقية، بلا أي قيمة علاجية افتراضية.
// المبدأ: عند أي نقص أو شك تتوقف الحاسبة ولا تعطي رقمًا.
import { MIN, HOUR, DAY, num, dayKey } from '../core/util.js';
import { glu, unitLabel } from './units.js';
import { live } from './stats.js';

// حدود تقنية تمنع الحساب فقط؛ لا تدخل في أي جرعة.
export const GUARD = { readingMaxAge: 15, hardLow: 70, hypoLock: 60, ketone: .6, ketoneHours: 6 };
const pos = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
const g = v => `${glu(v)} ${unitLabel()}`;

/** يعيد قائمة بما ينقص الخطة أو لا يصح فيها. */
export function validatePlan(p) {
  const e = []; if (!p) return ['لا توجد خطة علاج معتمدة مُدخلة لهذا الطفل.'];
  if (!p.doctor?.trim()) e.push('اسم الطبيب الذي اعتمد الخطة');
  if (!p.approved) e.push('تاريخ اعتماد الخطة');
  if (!p.review) e.push('تاريخ المراجعة القادم');
  if (p.approved && p.review && p.review <= p.approved) e.push('تاريخ مراجعة بعد تاريخ الاعتماد');
  if (!p.segs?.length) e.push('فترات اليوم ومعاملاتها');
  const seen = new Set();
  (p.segs || []).forEach((s, i) => {
    if (!/^\d\d:\d\d$/.test(s.from || '') || seen.has(s.from)) e.push(`وقت بداية صحيح وغير مكرر للفترة ${num(i + 1)}`); seen.add(s.from);
    if (!pos(s.icr)) e.push(`نسبة الكربوهيدرات للفترة ${num(i + 1)}`);
    if (!pos(s.cf)) e.push(`معامل التصحيح للفترة ${num(i + 1)}`);
    if (!pos(s.target) || s.target < 70 || s.target > 250) e.push(`هدف سكر صحيح للفترة ${num(i + 1)}`);
  });
  if (!pos(p.inc)) e.push('مقدار تدرّج الجرعة');
  if (!pos(p.max)) e.push('الحد الأعلى للجرعة الواحدة');
  if (!pos(p.hypo) || p.hypo < GUARD.hardLow) e.push(`حد إيقاف الجرعة عند الانخفاض (${g(GUARD.hardLow)} أو أعلى)`);
  if (!pos(p.gap)) e.push('أقل مدة بين جرعات التصحيح');
  if (typeof p.reduce !== 'boolean') e.push('هل تُخفَّض جرعة الوجبة عندما يكون السكر أقل من الهدف');
  if (typeof p.iob !== 'boolean') e.push('هل تعتمد الخطة احتساب الإنسولين النشط');
  if (p.iob && (!pos(p.dia) || p.dia < 2 || p.dia > 8)) e.push('مدة عمل الإنسولين بالساعات (بين 2 و8)');
  return e;
}
export function segmentAt(p, t) {
  const d = new Date(t), m = d.getHours() * 60 + d.getMinutes(), mm = s => { const [h, x] = s.from.split(':'); return h * 60 + +x; };
  const s = [...p.segs].sort((a, b) => mm(a) - mm(b)); return s.filter(x => mm(x) <= m).at(-1) || s.at(-1);
}
/** نموذج خطي مبسّط للإنسولين النشط، ولا يُستخدم إلا إذا نصّت الخطة عليه. */
export const activeInsulin = (recs, dia, now) => recs.filter(r => live(r) && r.k === 'ins' && r.role !== 'basal' && r.t <= now + MIN && now - r.t < dia * HOUR)
  .reduce((s, r) => s + r.dose * (1 - Math.max(0, now - r.t) / (dia * HOUR)), 0);
/** تقريب إلى الأسفل دائمًا إلى أقرب تدرّج */
export const roundDown = (x, inc) => Math.round(Math.floor(x / inc + 1e-9) * inc * 1000) / 1000;

/**
 * @param {{plan, mode:'corr'|'meal', glucose:{v,t}|null, carbs:number|null, recs:Array, confirmed:boolean, real:boolean, now:number}} q
 */
export function computeDose({ plan, mode, glucose, carbs, recs, confirmed, real, now }) {
  const blocks = [], warns = [], steps = [], stop = (code, msg) => blocks.push({ code, msg });
  const miss = validatePlan(plan);
  if (miss.length) { stop('plan', !plan ? miss[0] : 'الخطة ناقصة: ' + miss.join('، ') + '.'); return { ok: false, blocks, warns, steps }; }
  if (dayKey(now) > plan.review) stop('expired', 'انقضى تاريخ مراجعة الخطة. حدّثها مع الفريق الطبي قبل استخدام الحاسبة.');
  if (dayKey(now) < plan.approved) stop('future', 'تاريخ اعتماد الخطة لم يحن بعد.');
  if (real && !plan.verified) stop('verify', 'لم تُسجَّل مراجعة الطبيب لأمثلة الحاسبة لهذه النسخة من الخطة.');
  if (!glucose || !pos(glucose.v)) stop('glucose', 'أدخل قراءة سكر حديثة.');
  else {
    if (glucose.t > now + 2 * MIN) stop('time', 'وقت القراءة في المستقبل.');
    else if (now - glucose.t > GUARD.readingMaxAge * MIN) stop('stale', `القراءة أقدم من ${num(GUARD.readingMaxAge)} دقيقة. قِس السكر من جديد.`);
    if (glucose.v < Math.max(plan.hypo, GUARD.hardLow)) stop('low', 'السكر منخفض. لا تُحسب جرعة الآن. عالج الانخفاض حسب الخطة الموصوفة أولًا.');
    if (plan.ketone && glucose.v >= plan.ketone) warns.push(`القراءة بلغت الحد الذي حددته الخطة لفحص الكيتون (${g(plan.ketone)}).`);
  }
  if (mode === 'meal' && !pos(carbs)) stop('carbs', 'أدخل كمية الكربوهيدرات بالجرام.');
  if (mode === 'meal' && carbs > 300) stop('carbs', 'كمية الكربوهيدرات غير منطقية. راجع الرقم.');
  if (!confirmed) stop('recent', 'أكّد أن كل جرعات الإنسولين السابقة مسجّلة.');
  const L = recs.filter(live);
  if (L.some(r => r.k === 'ins' && r.t > now + 2 * MIN)) stop('futureDose', 'توجد جرعة مسجّلة بوقت في المستقبل. صحّح وقتها أولًا.');
  if (L.some(r => r.k === 'hypo' && now - r.t >= 0 && now - r.t < GUARD.hypoLock * MIN)) stop('hypo', 'سُجّلت حالة انخفاض خلال آخر ساعة. راجع خطة الطفل أو تواصل مع الفريق الطبي.');
  const ket = L.filter(r => r.k === 'ev' && r.type === 'ketone' && r.val != null && now - r.t >= 0 && now - r.t < GUARD.ketoneHours * HOUR).sort((a, b) => b.t - a.t)[0];
  if (ket && ket.val >= GUARD.ketone) stop('ketone', 'آخر فحص للكيتون مرتفع. تُتبع خطة أيام المرض الموصوفة، وليس الحاسبة. تواصل مع الفريق الطبي.');
  if (blocks.length) return { ok: false, blocks, warns, steps };

  const s = segmentAt(plan, now), bolus = L.filter(r => r.k === 'ins' && r.role !== 'basal' && r.t <= now + 2 * MIN);
  const last = bolus.sort((a, b) => b.t - a.t)[0], near = last && now - last.t < plan.gap * HOUR;
  if (mode === 'corr' && near) { stop('stack', `أُعطيت جرعة ${num(last.dose, 2)} وحدة قبل أقل من ${num(plan.gap)} ساعة. لا تُحسب جرعة تصحيح لتجنب تراكم الإنسولين.`); return { ok: false, blocks, warns, steps }; }
  const food = mode === 'meal' ? carbs / s.icr : 0;
  if (mode === 'meal') steps.push({ label: 'للكربوهيدرات', calc: `${num(carbs)} ÷ ${num(s.icr, 2)}`, v: food });
  let corr = (glucose.v - s.target) / s.cf; const calc = `(${glu(glucose.v)} − ${glu(s.target)}) ÷ ${glu(s.cf)}`;
  const iob = plan.iob ? activeInsulin(L, plan.dia, now) : null;
  if (corr > 0 && near) { corr = 0; steps.push({ label: 'للتصحيح', calc: 'لم يُحتسب لوجود جرعة حديثة', v: 0 }); }
  else if (corr > 0) {
    steps.push({ label: 'للتصحيح', calc, v: corr });
    if (iob != null) { const cut = Math.min(corr, iob); steps.push({ label: `إنسولين نشط يُطرح من التصحيح (المتبقي ${num(iob, 2)})`, calc: `− ${num(cut, 2)}`, v: -cut }); corr -= cut; }
  } else if (corr < 0) {
    if (mode === 'corr') { stop('noNeed', 'القراءة عند الهدف أو أقل منه. لا حاجة إلى جرعة تصحيح.'); return { ok: false, blocks, warns, steps }; }
    if (plan.reduce) steps.push({ label: 'خفض لأن السكر أقل من الهدف', calc, v: corr }); else corr = 0;
    if (iob > .05) warns.push(`السكر أقل من الهدف مع إنسولين نشط متبقٍ (${num(iob, 2)} وحدة). انتبه لاحتمال الانخفاض.`);
  } else if (mode === 'corr') { stop('noNeed', 'القراءة عند الهدف. لا حاجة إلى جرعة تصحيح.'); return { ok: false, blocks, warns, steps }; }
  const raw = Math.max(0, food + corr), total = roundDown(raw, plan.inc);
  if (raw > plan.max) { stop('max', 'الناتج أعلى من الحد الأقصى للجرعة الواحدة في الخطة. لا تُعرض جرعة. تحقّق من المدخلات وتواصل مع الفريق الطبي.'); return { ok: false, blocks, warns, steps }; }
  if (pos(plan.maxDay)) { const d = bolus.filter(r => now - r.t < DAY).reduce((a, r) => a + r.dose, 0); if (d + total > plan.maxDay) { stop('maxDay', 'الناتج يتجاوز الحد الأقصى خلال 24 ساعة في الخطة. تواصل مع الفريق الطبي.'); return { ok: false, blocks, warns, steps }; } }
  if (L.some(r => r.k === 'act' && now - r.t >= 0 && now - r.t < 4 * HOUR)) warns.push('سُجّل نشاط بدني خلال آخر 4 ساعات، وقد يستمر أثره. راجع تعليمات النشاط في الخطة.');
  return { ok: true, blocks, warns, steps, raw, total, seg: s, iob };
}
/** أمثلة يحسبها الطبيب يدويًا ويقارنها بناتج الحاسبة قبل اعتمادها. */
export function verificationCases(plan, now = Date.now()) {
  if (validatePlan(plan).length) return [];
  return [...plan.segs].flatMap(s => {
    const [h, m] = s.from.split(':').map(Number), d = new Date(now); d.setHours(h, m, 0, 0); const at = +d, p = { ...plan, verified: 1, approved: '0000-01-01', review: '9999-12-31' };
    return [['meal', 30, s.target], ['corr', null, s.target + 2 * s.cf], ['meal', 45, s.target + s.cf]].map(([mode, carbs, v]) => ({ from: s.from, mode, carbs, v, r: computeDose({ plan: p, mode, glucose: { v, t: at }, carbs, recs: [], confirmed: true, real: false, now: at }) }));
  });
}
