// وحدات السكر. التخزين الداخلي دائمًا mg/dL مع الاحتفاظ بالقيمة والوحدة كما أُدخلت.
import { prefs, num } from '../core/util.js';
export const K = 18.0182;
export const toMg = (v, unit) => unit === 'mmol' ? v * K : v;
export const fromMg = (v, unit = prefs.unit) => unit === 'mmol' ? v / K : v;
export const unitLabel = (u = prefs.unit) => u === 'mmol' ? 'mmol/L' : 'mg/dL';
export const glu = (mg, u = prefs.unit) => mg == null ? '—' : num(fromMg(mg, u), u === 'mmol' ? 1 : 0);
/** حدود تقنية لقبول الإدخال (مدى أجهزة القياس)، وليست أهدافًا علاجية. */
export function checkGlucose(v, unit) {
  if (v == null) return { error: 'أدخل قراءة صحيحة بالأرقام.' };
  const mg = toMg(v, unit);
  if (unit === 'mg' && v > 0 && v < 20) return { error: `القيمة ${num(v)} تبدو بوحدة mmol/L. بدّل الوحدة ثم أعد المحاولة.` };
  if (unit === 'mmol' && v > 33.3) return { error: `القيمة ${num(v)} تبدو بوحدة mg/dL. بدّل الوحدة ثم أعد المحاولة.` };
  if (mg < 20 || mg > 600) return { error: 'القيمة خارج مدى أجهزة القياس. إذا أظهر الجهاز LO أو HI فاتبع خطة الطوارئ وسجّلها كحالة صحية مع ملاحظة.' };
  return { mg: Math.round(mg * 100) / 100 };
}
