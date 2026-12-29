import test from 'node:test';
import assert from 'node:assert/strict';
import { FOODS, toggleDish, dishesIn, lastSame } from '../public/js/domain/foods.js';

test('dish list holds names only, never carbohydrate numbers', () => {
  for (const [label, dishes] of Object.values(FOODS)) { assert.equal(typeof label, 'string'); for (const d of dishes) { assert.equal(typeof d, 'string'); assert.doesNotMatch(d, /[0-9\u0660-\u0669،,]/); } }
  const all = Object.values(FOODS).flatMap(f => f[1]); assert.equal(new Set(all).size, all.length);
});
test('adding and removing dishes keeps what the parent typed', () => {
  let n = toggleDish('طبق حبوبة', 'قراصة', true); assert.equal(n, 'طبق حبوبة، قراصة');
  n = toggleDish(n, 'قراصة', true); assert.equal(n, 'طبق حبوبة، قراصة');
  assert.equal(toggleDish(n, 'قراصة', false), 'طبق حبوبة');
});
test('فول is not confused with فول سوداني', () => { assert.ok(!dishesIn('فول سوداني').has('فول')); assert.equal(toggleDish('فول سوداني', 'فول', false), 'فول سوداني'); });
test('lastSame finds the newest saved meal with exactly the same dishes', () => {
  const m = (id, t, name, carbs, x = {}) => ({ id, k: 'meal', t, name, carbs, ...x });
  const recs = [m('a', 1, 'فول، عيش بلدي', 40), m('b', 2, 'عيش بلدي، فول', 47), m('c', 3, 'فول', 20), m('d', 4, 'فول، عيش بلدي', 90, { del: true })];
  assert.equal(lastSame(recs, 'فول، عيش بلدي').carbs, 47); assert.equal(lastSame(recs, 'فول، عيش بلدي', 'b').carbs, 40);
  assert.equal(lastSame(recs, 'فول، بيض'), null); assert.equal(lastSame(recs, ''), null); assert.equal(lastSame([m('z', 1, 'شية', 0)], 'شية').carbs, 0);
});
