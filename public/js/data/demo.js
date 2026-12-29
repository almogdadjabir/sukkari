// بيانات تجريبية مولّدة في الذاكرة فقط، ولا تُكتب أبدًا في قاعدة البيانات الحقيقية.
import { DAY, HOUR, MIN, dayKey, startOfDay, addDays } from '../core/util.js';
export function fillDemo(store, now = Date.now(), DAYS = 125) {
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = () => (R() + R() + R() - 1.5) * 1.15, pick = a => a[Math.floor(R() * a.length)], bell = (x, m, w) => Math.exp(-((x - m) ** 2) / (2 * w * w));
  const review = dayKey(addDays(now, 70)), approved = dayKey(addDays(now, -20));
  const kids = [
    { id: 'demo1', name: 'تسنيم', color: 'coral', born: 4, w: 16.4, dx: 420, lo: 80, hi: 180, cgm: false, basal: ['ليفيمير', 'inter', 3], rapid: 'نوفورابيد', icr: 28, cf: 180, base: 135 },
    { id: 'demo2', name: 'عثمان', color: 'teal', born: 9, w: 29.2, dx: 1150, lo: 70, hi: 180, cgm: true, basal: ['لانتوس', 'long', 9], rapid: 'هيومالوج', icr: 14, cf: 85, base: 128 }];
  const food = { breakfast: ['فول، جبنة، عيش بلدي', 'فول، طعمية، عيش بلدي', 'عدس، عيش بلدي', 'بيض، شاي بلبن، عيش بلدي'], lunch: ['قراصة، دمعة', 'كسرة، ملاح تقلية', 'عصيدة، ملاح روب', 'رز، ملاح بامية'], dinner: ['فتة، عدس', 'فول، عيش بلدي', 'زبادي، عيش بلدي', 'قراصة، ملوخية'], snack: ['جوافة', 'مانجو', 'بلح، لبن', 'لقيمات، شاي بلبن'] };
  kids.forEach((K, ki) => {
    const y = new Date(now); y.setFullYear(y.getFullYear() - K.born); y.setMonth(y.getMonth() - 4); const wt = {}, a1 = {};
    [90, 60, 30, 5].forEach((d, i) => wt['w' + i] = { date: dayKey(addDays(now, -d)), kg: Math.round((K.w - (3 - i) * .35) * 10) / 10 }); [[190, 8.1], [100, 7.7], [12, 7.4]].forEach(([d, v], i) => a1['a' + i] = { date: dayKey(addDays(now, -d)), v: v + ki * .1 });
    store.put('children/' + K.id, { schema: 1, demo: true, order: ki, name: K.name, color: K.color, dob: dayKey(+y), dx: dayKey(addDays(now, -K.dx)), range: { lo: K.lo, hi: K.hi }, weights: wt, a1c: a1, allergies: ki ? 'لا توجد حساسية معروفة' : 'حساسية من البنسلين',
      doctor: { name: 'د. ليلى (اسم تجريبي)', clinic: 'عيادة سكري الأطفال', phone: '555 0100' }, contacts: { a: { name: 'أم تسنيم', rel: 'الأم', phone: '555 0101' }, b: { name: 'حبوبة آمنة', rel: 'الجدة', phone: '555 0102' }, c: { name: 'خالو الطيب', rel: 'الخال', phone: '555 0103' } },
      emergency: 'نص تجريبي. هنا تُكتب خطة الطوارئ كما كتبها الفريق الطبي حرفيًا.', insulins: { r: { name: K.rapid, cat: 'rapid', role: 'bolus' }, b: { name: K.basal[0], cat: K.basal[1], role: 'basal' } },
      favs: { f1: { name: food.breakfast[ki], carbs: 30 + ki * 15, cat: 'breakfast' }, f2: { name: 'جوافة', carbs: 15, cat: 'snack' } }, appts: { p: { title: 'مراجعة عيادة السكري', t: +startOfDay(addDays(now, 9)) + 10.5 * HOUR, place: 'عيادة سكري الأطفال' } },
      rems: { r1: { type: 'bed', time: '20:30', days: [0, 1, 2, 3, 4, 5, 6], on: true }, r2: { type: 'insulin', time: ki ? '21:00' : '19:30', days: [0, 1, 2, 3, 4, 5, 6], on: true, note: K.basal[0] } } });
    store.put(`children/${K.id}/plans/p1`, { at: +addDays(now, -20), doctor: 'د. ليلى (اسم تجريبي)', approved, review, note: 'قيم تجريبية لشرح التطبيق فقط. لا تُستخدم لأي طفل.', segs: [{ from: '06:00', icr: K.icr, cf: K.cf, target: 120 }, { from: '20:00', icr: K.icr * 1.25, cf: K.cf * 1.2, target: 140 }], inc: .5, max: ki ? 8 : 4, hypo: 80, gap: 3, reduce: true, iob: !!ki, dia: ki ? 4 : null, ketone: 250, verified: { at: now, doctor: 'تجريبي' } });
    const sites = ['abR', 'thL', 'armR', 'abL', 'thR', 'buR', 'armL', 'buL']; let si = 0, dose = K.icr;
    for (let d = DAYS; d >= 0; d--) {
      const d0 = startOfDay(addDays(now, -d)), day = dayKey(d0), recs = {}, cgm = {}; let n = 0; const add = r => { if (r.t > now - 2 * MIN) return null; const id = `d${ki}${d}x${n++}`; recs[id] = { u: r.t, c: r.t, ...r }; return id; };
      const drift = 10 * Math.sin(d / 9 + ki) + d * .09, rough = d % 9 === 4 ? 1.5 : 1, night = d % 6 === 2 ? (K.cgm ? -92 : -80) : 0;
      const ms = [['breakfast', 7.2], ['lunch', 13.4], ['snack', 16.7], ['dinner', 19.4]].map(([c, h]) => ({ c, h: h + N() * .35, carbs: Math.round((c === 'snack' ? 14 : c === 'lunch' ? 42 : 34) * (ki ? 1.45 : .8) * (1 + N() * .18)), f: 1 + N() * .55 })), act = d % 3 !== 1 ? 17.6 + N() * .4 : null;
      const curve = h => { let v = K.base + drift + 14 * Math.cos((h - 5) / 24 * 6.28) + night * bell(h, 3.2, 1.2); for (const m of ms) v += rough * m.f * (m.c === 'snack' ? 38 : 78) * bell(h, m.h + 1.25, .8) - 14 * bell(h, m.h + 3.2, .9); if (act) v -= 42 * bell(h, act + .9, .7); return Math.max(46, Math.min(385, v)); };
      if (K.cgm) { let z = 0; const lost = d % 11 === 5 ? [10, 14] : null; for (let m = 0; m < 1440; m += 15) { const t = d0 + m * MIN, h = m / 60; z = z * .8 + N() * 5; if (t > now || (lost && h >= lost[0] && h < lost[1])) continue; cgm[Math.round(t / MIN)] = Math.round(curve(h) + z); } }
      const gl = (h, ctx, sym) => { const v = Math.round(curve(h) + N() * 12); return { id: add({ k: 'g', t: +d0 + Math.round(h * 60) * MIN, v, raw: v, unit: 'mg', src: 'meter', ctx, ...(sym ? { sym } : {}) }), v }; };
      if (!K.cgm || d % 2) { gl(6.6, ['wake']); if (!K.cgm) { if (d % 8 !== 3) gl(ms[1].h - .15, ['preMeal']); if (d % 2) gl(ms[1].h + 2.1, ['postMeal']); if (d % 5) gl(ms[3].h - .15, ['preMeal']); gl(20.8, ['bed']); if (d % 4 === 0) gl(2.6, []); } }
      if (d % 6 === 2) { const h = 3.4; add({ k: 'hypo', t: +d0 + h * HOUR, v: Math.round(curve(h)), raw: Math.round(curve(h)), unit: 'mg', treat: 'juice', carbs: 12, sym: ['pale'], note: 'استيقظ متعرقًا' }); }
      for (const m of ms) {
        const t = +d0 + Math.round(m.h * 60) * MIN; add({ k: 'meal', t, cat: m.c, carbs: m.carbs, name: pick(food[m.c]) });
        if (m.c !== 'snack' || ki) { const v = curve(m.h), co = v > 180 ? (v - 120) / K.cf : 0; add({ k: 'ins', t: t - 6 * MIN, cat: 'rapid', role: 'bolus', name: K.rapid, dose: Math.max(.5, Math.round((m.carbs / dose + co) * 2) / 2), reason: co ? 'both' : 'meal', site: sites[si++ % 8] }); }
      }
      add({ k: 'ins', t: +d0 + (ki ? 21 : 19.5) * HOUR, cat: K.basal[1], role: 'basal', name: K.basal[0], dose: K.basal[2], reason: 'sched', site: ki ? 'thL' : 'buR' });
      if (d % 7 === 1) add({ k: 'ins', t: +d0 + 10.9 * HOUR, cat: 'rapid', role: 'bolus', name: K.rapid, dose: ki ? 1 : .5, reason: 'corr', site: sites[si++ % 8] });
      if (act) add({ k: 'act', t: +d0 + Math.round(act * 60) * MIN, name: ki ? pick(['football', 'bike', 'swim']) : 'play', dur: 30 + Math.floor(R() * 4) * 10, int: 'mid' });
      add({ k: 'ev', type: 'sleep', t: +d0 + 6.5 * HOUR, dur: 540 + Math.round(N() * 40) }); if (d % 29 === 13) { add({ k: 'ev', type: 'ill', t: +d0 + 9 * HOUR, note: 'نزلة خفيفة' }); add({ k: 'ev', type: 'ketone', t: +d0 + 9.2 * HOUR, val: .2 }); }
      store.put(`children/${K.id}/days/${day}`, { d: day, recs, cgm });
    }
  });
  store.put('app/settings', {});
}
