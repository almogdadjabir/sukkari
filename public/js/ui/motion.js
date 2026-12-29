// حركة فيزيائية: نوابض قابلة للمقاطعة تبدأ من الموضع الحالي وترث سرعة الإصبع
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** نابض بمعاملي التخميد والاستجابة. يعيد دالة إيقاف. */
let live = 0; /** هل توجد حركة الآن؟ يؤجَّل الرسم حتى تنتهي */ export const moving = () => live > 0;
export function spring({ from, to, v = 0, damping = 1, response = .35, step, done }) {
  let x = from - to, last = performance.now(), id, dead = false; const w = 2 * Math.PI / response, c = 2 * damping * w;
  live++; const end = () => { if (dead) return; dead = true; live--; cancelAnimationFrame(id); clearTimeout(guard); step(to); done?.(); }, guard = setTimeout(end, 1200); // لا تعلق النافذة إذا أوقف المتصفح الإطارات
  const tick = now => { if (dead) return; let dt = Math.min(.064, (now - last) / 1000); last = now; for (; dt > 0; dt -= .004) { const h = Math.min(dt, .004); v += (-w * w * x - c * v) * h; x += v * h; } if (Math.abs(x) < .4 && Math.abs(v) < 12) return end(); step(to + x); id = requestAnimationFrame(tick); };
  id = requestAnimationFrame(tick); return () => { if (!dead) live--; dead = true; cancelAnimationFrame(id); clearTimeout(guard); };
}
export const project = v => v / 1000 * .998 / (1 - .998);
export const rubber = (x, d) => x * d * .55 / (d + .55 * Math.abs(x));

/** دخول النافذة وخروجها على المسار نفسه، مع السحب للإغلاق على الهاتف */
export function sheetMotion(d, onDismiss) {
  const mode = () => matchMedia('(max-width:699px)').matches ? 'y' : matchMedia('(min-width:1024px)').matches && !d.classList.contains('ask') ? 'x' : 'pop';
  const sign = () => getComputedStyle(d).direction === 'rtl' ? -1 : 1, size = () => mode() === 'y' ? d.offsetHeight : mode() === 'x' ? d.offsetWidth : 100;
  let pos = 0, stop = () => { }, S = 1;
  const put = p => { pos = p; const m = mode(), o = Math.max(0, Math.min(1, 1 - p / S)); d.style.setProperty('--o', o.toFixed(3)); if (m === 'y') d.style.transform = p ? `translate3d(0,${p.toFixed(1)}px,0)` : ''; else if (m === 'x') d.style.transform = p ? `translate3d(${(sign() * p).toFixed(1)}px,0,0)` : ''; else { d.style.transform = p ? `scale(${(1 - .05 * p / S).toFixed(4)})` : ''; d.style.opacity = o; } };
  const fade = (a, b, done) => { d.style.transform = ''; const n = d.animate([{ opacity: a }, { opacity: b }], { duration: 160, easing: 'ease-out' }); let ran = false; const f = () => { if (!ran) { ran = true; done?.(); } }; n.onfinish = f; setTimeout(f, 220); };
  const go = (to, v, done, o = {}) => { stop(); stop = spring({ from: pos, to, v, step: put, done, ...o }); };
  const head = d.querySelector('header'); let grab = null;
  head.addEventListener('pointerdown', e => { if (mode() !== 'y' || e.button || e.target.closest('button')) return; stop(); S = size(); grab = { y: e.clientY - pos, id: e.pointerId, h: [[e.timeStamp, e.clientY]] }; head.setPointerCapture(e.pointerId); });
  head.addEventListener('pointermove', e => { if (!grab || e.pointerId !== grab.id) return; grab.h.push([e.timeStamp, e.clientY]); if (grab.h.length > 6) grab.h.shift(); const p = e.clientY - grab.y; put(p < 0 ? rubber(p, 200) : p); });
  const drop = e => { if (!grab || e.pointerId !== grab.id) return; const [a, b] = [grab.h[0], grab.h.at(-1)], v = e.timeStamp - b[0] > 80 || b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]) * 1000; grab = null; const away = e.type !== 'pointercancel' && pos + project(v) > S * .45; if (away && onDismiss(v)) return; go(0, v, null, { damping: Math.abs(v) > 200 ? .8 : 1 }); };
  head.addEventListener('pointerup', drop); head.addEventListener('pointercancel', drop);
  return {
    enter() { S = size(); if (calm()) return fade(0, 1); put(S); go(0, 0, null); },
    leave(v, done) { grab = null; stop(); S = size(); if (calm()) return fade(1, 0, done); go(S, v || 0, done, { response: .28 }); },
  };
}
/** سحب أفقي بين الأيام: المحتوى ملتصق بالإصبع، ثم يكمل بسرعته */
export function swipeable(root, sel, can, go) {
  let g = null, stop = () => { }, block = false; const at = (el, x) => { el.style.transform = x ? `translate3d(${x.toFixed(1)}px,0,0)` : ''; };
  root.addEventListener('pointerdown', e => { block = false; const el = e.pointerType !== 'mouse' && e.isPrimary && e.target.closest(sel); if (!el || e.target.closest('input,.scroll,.one')) return; stop(); g = { el, id: e.pointerId, x: e.clientX, y: e.clientY, pos: 0, h: [[e.timeStamp, e.clientX]] }; });
  root.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.on) { if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dy) > Math.abs(dx)) { g = null; return; } g.on = block = true; g.x = e.clientX; g.el.setPointerCapture(g.id); return; } g.h.push([e.timeStamp, e.clientX]); if (g.h.length > 6) g.h.shift(); g.pos = can(Math.sign(dx)) ? dx : rubber(dx, 160); at(g.el, g.pos); });
  const up = e => { if (!g || e.pointerId !== g.id) return; const { el, on, pos, h } = g, [a, b] = [h[0], h.at(-1)], v = e.timeStamp - b[0] > 80 || b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]) * 1000, w = el.offsetWidth + 32, d = Math.sign(pos); g = null; if (!on) return; const step = x => at(el, x);
    if (e.type === 'pointercancel' || !can(d) || Math.abs(pos + project(v)) < w * .4 || Math.sign(pos + project(v)) !== d) { stop = spring({ from: pos, to: 0, v, response: .3, step }); return; }
    const enter = () => { go(d); const n = root.querySelector(sel); if (n && !calm()) { at(n, -d * w); stop = spring({ from: -d * w, to: 0, v: v * .3, response: .3, step: x => at(n, x) }); } };
    if (calm()) { at(el, 0); enter(); } else stop = spring({ from: pos, to: d * w, v, response: .2, step, done: enter }); };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('click', e => { if (block) { block = false; e.stopPropagation(); e.preventDefault(); } }, true);
}
/** أثر الضغط يظهر لحظة اللمس: الصغير ينكمش أكثر والكبير أقل */
export function pressable(root = document) {
  let on = null; const off = () => { on?.classList.remove('is-pressed'); on = null; }, T = 'button:not(:disabled),a.btn,a.r,.chips label,.quick button';
  root.addEventListener('pointerdown', e => { off(); const el = e.target.closest?.(T); if (!el || el.closest('.seg')) return; const r = el.getBoundingClientRect(), m = Math.max(r.width, r.height); el.style.setProperty('--s', Math.max(.94, 1 - 12 / m).toFixed(3)); el.classList.add('is-pressed'); on = el; }, { passive: true });
  for (const t of ['pointerup', 'pointercancel', 'dragstart']) root.addEventListener(t, off, { passive: true }); addEventListener('blur', off); addEventListener('scroll', off, { passive: true, capture: true });
}
