import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mealPairs } from '../public/js/domain/stats.js';
import { insights } from '../public/js/domain/insights.js';

test('Stats gives identical results from the period window and from the full history', () => {
  const M = 6e4, DAY = 864e5, now = Date.now(), R = { lo: 70, hi: 180 }, all = [];
  for (let i = 20000; i > 0; i--) { const t = now - i * 5 * M; all.push({ id: 'c' + i, k: 'g', src: 'cgm', t, v: 135 + 70 * Math.sin(i / 31) + 20 * Math.sin(i / 7), ctx: [] }); if (i % 90 === 0) all.push({ id: 'm' + i, k: 'meal', t, carbs: 40, cat: 'lunch', name: 'فول' }, { id: 'i' + i, k: 'ins', t, dose: 3 + i % 4, role: 'bolus', cat: 'rapid' }); }
  const end = +new Date(new Date().setHours(24, 0, 0, 0));
  for (const n of [1, 2, 7, 14, 30]) { const a = end - n * DAY, b = end, near = all.filter(r => r.t >= a - Math.max(DAY, Math.min(b, now) - a) - DAY && r.t < b + DAY); assert.deepEqual(mealPairs(near, a, b), mealPairs(all, a, b)); assert.deepEqual(insights(near, a, b, R, now), insights(all, a, b, R, now)); }
});
test('every startup module is preloaded, so a new file cannot slow opening unnoticed', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'), root = new URL('../public/js/', import.meta.url), seen = new Set(), walk = u => { if (seen.has(u.href)) return; seen.add(u.href); for (const m of fs.readFileSync(u, 'utf8').matchAll(/from '(\.[^']+)'/g)) walk(new URL(m[1], u)); };
  walk(new URL('app.js', root)); for (const h of seen) { const p = '/js/' + h.slice(root.href.length); assert.ok(html.includes(`modulepreload" href="${p}"`), p); }
});
