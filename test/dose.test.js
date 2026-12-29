// كل ناتج متوقع هنا محسوب باليد من نص الخطة، وليس منقولًا من ناتج البرنامج.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { computeDose, validatePlan, segmentAt, roundDown, activeInsulin, verificationCases } from '../public/js/domain/dose.js';
import { toMg } from '../public/js/domain/units.js';
import { at, PLAN, ins, g, near, MIN, HOUR } from './helpers.js';
const now = at(13), run = (o = {}) => computeDose({ plan: { ...PLAN, ...o.plan }, mode: o.mode || 'meal', glucose: 'glucose' in o ? o.glucose : { v: o.v ?? 100, t: o.now ?? now }, carbs: 'carbs' in o ? o.carbs : o.mode === 'corr' ? null : 45, recs: o.recs || [], confirmed: o.confirmed ?? true, real: o.real ?? true, now: o.now ?? now });
const dose = (o, total, raw) => { const r = run(o); assert.equal(r.ok, true, JSON.stringify(r.blocks)); near(r.total, total); if (raw != null) near(r.raw, raw, 1e-4); return r; };
const blocked = (o, code) => { const r = run(o); assert.equal(r.ok, false); assert.ok(r.blocks.some(b => b.code === code), `${code} not in ${r.blocks.map(b => b.code)}`); assert.equal(r.total, undefined, 'a blocked result must never carry a number'); };

test('meal at target: 45 ÷ 10 = 4.5', () => dose({}, 4.5, 4.5));
test('meal + correction: 45/10 + (200-100)/50 = 6.5', () => dose({ v: 200 }, 6.5, 6.5));
test('correction only: (250-100)/50 = 3', () => dose({ mode: 'corr', v: 250 }, 3, 3));
test('below target, plan reduces: 4.5 + (80-100)/50 = 4.1 → 4', () => dose({ v: 80 }, 4, 4.1));
test('below target, plan does not reduce: stays 4.5', () => dose({ v: 80, plan: { reduce: false } }, 4.5, 4.5));
test('reduction never goes negative: 2/10 - 0.4 → 0', () => dose({ v: 80, carbs: 2 }, 0, 0));
test('always rounds DOWN: 49/10 = 4.9 → 4.5', () => dose({ carbs: 49 }, 4.5, 4.9));
test('0.1 pen/pump step keeps exact multiples: 3/10 → 0.3', () => dose({ carbs: 3, plan: { inc: .1 } }, .3));
test('roundDown float traps', () => { near(roundDown(.3, .1), .3); near(roundDown(.7, .1), .7); near(roundDown(1.1499999, .05), 1.1); near(roundDown(2.99, 1), 2); });
test('evening segment: 45/15 + (200-120)/80 = 4', () => dose({ now: at(21), v: 200 }, 4, 4));
test('segment boundaries and midnight wrap', () => { const f = (h, m) => segmentAt(PLAN, at(h, m)).from; assert.equal(f(6, 0), '06:00'); assert.equal(f(5, 59), '20:00'); assert.equal(f(0, 0), '20:00'); assert.equal(f(19, 59), '06:00'); assert.equal(f(20, 0), '20:00'); });
test('mmol/L entry gives the same dose as mg/dL', () => { near(run({ v: toMg(11.1, 'mmol') }).raw, run({ v: 11.1 * 18.0182 }).raw); near(run({ v: toMg(11.1, 'mmol') }).raw, 4.5 + (200.00202 - 100) / 50, 1e-4); });

test('active insulin is linear: 2u, 1h into 4h = 1.5', () => near(activeInsulin([ins(now - HOUR, 2)], 4, now), 1.5));
test('active insulin ignores basal, deleted and expired doses', () => near(activeInsulin([ins(now - HOUR, 9, { role: 'basal' }), ins(now - HOUR, 9, { del: 1 }), ins(now - 4 * HOUR, 9)], 4, now), 0));
// 4 وحدات قبل 3.5 ساعة من 4 = 0.5 متبقية، والتصحيح 2 ← 1.5
test('IOB is subtracted from correction only', () => dose({ mode: 'corr', v: 200, plan: { iob: true, dia: 4 }, recs: [ins(now - 3.5 * HOUR, 4)] }, 1.5, 1.5));
test('IOB can cancel a correction but never eats the meal dose', () => dose({ v: 200, plan: { iob: true, dia: 8, gap: 1 }, recs: [ins(now - 2 * HOUR, 8)] }, 4.5, 4.5));
test('recent dose: meal keeps carbs, drops correction', () => dose({ v: 250, recs: [ins(now - HOUR, 3)] }, 4.5, 4.5));
test('recent dose: correction is refused', () => blocked({ mode: 'corr', v: 250, recs: [ins(now - 2.9 * HOUR, 3)] }, 'stack'));
test('gap elapsed exactly: correction allowed', () => dose({ mode: 'corr', v: 250, recs: [ins(now - 3 * HOUR, 3)] }, 3));
test('a basal dose does not count as stacking', () => dose({ mode: 'corr', v: 250, recs: [ins(now - HOUR, 10, { role: 'basal' })] }, 3));

test('low glucose blocks, at both plan and hard limits', () => { blocked({ v: 69 }, 'low'); blocked({ v: 85, plan: { hypo: 90 } }, 'low'); dose({ v: 70 }, 3.5, 3.9); });
test('stale, future and missing readings block', () => { blocked({ glucose: { v: 120, t: now - 15 * MIN - 1 } }, 'stale'); blocked({ glucose: { v: 120, t: now + 3 * MIN } }, 'time'); blocked({ glucose: null }, 'glucose'); blocked({ glucose: { v: NaN, t: now } }, 'glucose'); assert.equal(run({ glucose: { v: 100, t: now - 15 * MIN } }).ok, true); });
test('carbs must be present and plausible', () => { for (const c of [null, 0, -5, NaN]) blocked({ carbs: c }, 'carbs'); blocked({ carbs: 301 }, 'carbs'); });
test('unconfirmed history blocks', () => blocked({ confirmed: false }, 'recent'));
test('dose recorded in the future blocks', () => blocked({ recs: [ins(now + 5 * MIN, 1)] }, 'futureDose'));
test('hypo in the last hour blocks, then releases', () => { blocked({ recs: [{ k: 'hypo', t: now - 59 * MIN }] }, 'hypo'); assert.equal(run({ recs: [{ k: 'hypo', t: now - 60 * MIN }] }).ok, true); });
test('ketones: latest result within 6h decides', () => { const k = (h, val) => ({ k: 'ev', type: 'ketone', val, t: now - h * HOUR }); blocked({ recs: [k(1, .6)] }, 'ketone'); assert.equal(run({ recs: [k(2, 1.5), k(1, .2)] }).ok, true); assert.equal(run({ recs: [k(6, 1.5)] }).ok, true); });
test('single max: 10 passes, above it shows no number', () => { dose({ carbs: 100 }, 10); blocked({ carbs: 101 }, 'max'); });
test('24h max', () => { blocked({ plan: { maxDay: 12 }, recs: [ins(now - 20 * HOUR, 8)] }, 'maxDay'); dose({ plan: { maxDay: 12 }, recs: [ins(now - 25 * HOUR, 8)] }, 4.5); });
test('expired, future and unverified plans block', () => { blocked({ plan: { review: '2026-06-14' } }, 'expired'); assert.equal(run({ plan: { review: '2026-06-15' } }).ok, true); blocked({ plan: { approved: '2026-06-16' } }, 'future'); blocked({ plan: { verified: null } }, 'verify'); });
test('correction at or below target is refused', () => { blocked({ mode: 'corr', v: 100 }, 'noNeed'); blocked({ mode: 'corr', v: 90 }, 'noNeed'); });
test('ketone threshold and recent activity warn without changing the dose', () => { const r = dose({ v: 250, recs: [{ k: 'act', t: now - HOUR }] }, 7.5); assert.equal(r.warns.length, 2); });

test('every missing or zero plan field locks the calculator', () => { assert.ok(validatePlan(null).length); for (const k of ['doctor', 'approved', 'review', 'segs', 'inc', 'max', 'hypo', 'gap', 'reduce', 'iob']) assert.ok(validatePlan({ ...PLAN, [k]: null }).length, k); for (const k of ['icr', 'cf', 'target']) for (const v of [0, -1, null, NaN, '10']) assert.ok(validatePlan({ ...PLAN, segs: [{ ...PLAN.segs[0], [k]: v }] }).length, `${k}=${v}`); assert.ok(validatePlan({ ...PLAN, iob: true, dia: null }).length); assert.ok(validatePlan({ ...PLAN, hypo: 69 }).length); assert.ok(validatePlan({ ...PLAN, segs: [PLAN.segs[0], PLAN.segs[0]] }).length); assert.deepEqual(validatePlan(PLAN), []); });
// 30/10=3 ، 100/50=2 ، 4.5+1=5.5 ثم 30/15=2 ، 160/80=2 ، 3+1=4
test('doctor examples match hand calculation', () => assert.deepEqual(verificationCases(PLAN, now).map(c => c.r.total), [3, 2, 5.5, 2, 2, 4]));
test('fuzz: never above max, never above the exact sum, always a whole step', () => { let s = 9; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 20000; i++) { const icr = 3 + R() * 40, cf = 20 + R() * 200, target = 80 + R() * 80, inc = [.05, .1, .5, 1][i % 4], v = 70 + R() * 400, carbs = 1 + R() * 150, r = run({ plan: { segs: [{ from: '00:00', icr, cf, target }], inc, reduce: i % 2 === 0 }, v, carbs }); if (!r.ok) continue; const sum = carbs / icr + (v > target || i % 2 === 0 ? (v - target) / cf : 0); near(r.raw, Math.max(0, sum), 1e-6); assert.ok(r.total <= 10 && r.total <= r.raw + 1e-3 && r.raw - r.total < inc + 1e-3); near(r.total / inc, Math.round(r.total / inc), 1e-6); } });
