// كل تسميات القيم الثابتة في مكان واحد
export const KIND = { g: 'سكر', ins: 'إنسولين', meal: 'وجبة', act: 'نشاط', hypo: 'انخفاض', ev: 'حالة صحية', calc: 'حساب جرعة' };
export const CTX = { preMeal: 'قبل الوجبة', postMeal: 'بعد الوجبة', preAct: 'قبل النشاط', postAct: 'بعد النشاط', bed: 'قبل النوم', wake: 'بعد الاستيقاظ' };
export const SYM = { shaky: 'رجفة', sweat: 'تعرّق', hungry: 'جوع شديد', pale: 'شحوب', dizzy: 'دوخة', irritable: 'عصبية', tired: 'تعب', thirst: 'عطش', urine: 'تبوّل متكرر', headache: 'صداع', nausea: 'غثيان' };
export const CAT = { rapid: 'سريع المفعول', short: 'قصير المفعول', inter: 'متوسط المفعول', long: 'طويل المفعول', custom: 'نوع مخصص' };
export const ROLE = { bolus: 'مع الوجبات والتصحيح', basal: 'أساسي' };
export const REASON = { meal: 'وجبة', corr: 'تصحيح', both: 'وجبة وتصحيح', sched: 'جرعة مجدولة' };
export const SITE = { abR: 'البطن، يمين', abL: 'البطن، يسار', armR: 'الذراع اليمنى', armL: 'الذراع اليسرى', thR: 'الفخذ الأيمن', thL: 'الفخذ الأيسر', buR: 'الورك الأيمن', buL: 'الورك الأيسر' };
export const MEAL = { breakfast: 'فطور', lunch: 'غداء', dinner: 'عشاء', snack: 'وجبة خفيفة' };
export const ACT = { play: 'لعب حر', walk: 'مشي', run: 'جري', football: 'كرة قدم', swim: 'سباحة', bike: 'دراجة', pe: 'حصة رياضة', other: 'نشاط آخر' };
export const INTENS = { low: 'خفيف', mid: 'متوسط', high: 'قوي' };
export const EV = { school: 'نشاط مدرسي', sleep: 'نوم', ill: 'مرض', fever: 'حرارة', stress: 'توتر', ketone: 'فحص الكيتون', med: 'دواء', routine: 'تغيّر في الروتين', obs: 'ملاحظة عامة' };
export const TREAT = { juice: 'عصير', tabs: 'أقراص جلوكوز', honey: 'عسل', sugar: 'ماء وسكر', candy: 'حلوى', glucagon: 'جلوكاجون', other: 'أخرى' };
export const REM = { glucose: 'قياس السكر', insulin: 'جرعة الإنسولين المقررة', meal: 'وجبة', bed: 'قياس قبل النوم', sensor: 'تغيير الحساس', supply: 'مخزون الإنسولين', appt: 'موعد طبي', custom: 'تذكير مخصص' };
export const STATUS = { low: 'منخفض', in: 'ضمن النطاق', high: 'مرتفع', none: 'بلا نطاق محدد' };
