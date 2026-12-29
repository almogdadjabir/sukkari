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
  let pos = 0, off = 0, stop = () => { }, still = () => { }, S = 1, shown = false; const foot = () => d.querySelector('footer');
  const put = p => { pos = p; const m = mode(), o = Math.max(0, Math.min(1, 1 - p / S)); d.style.setProperty('--o', o.toFixed(3)); if (m === 'y') d.style.transform = p + off ? `translate3d(0,${(p + off).toFixed(1)}px,0)` : ''; else if (m === 'x') d.style.transform = p ? `translate3d(${(sign() * p).toFixed(1)}px,0,0)` : ''; else { d.style.transform = p ? `scale(${(1 - .05 * p / S).toFixed(4)})` : ''; d.style.opacity = o; } };
  const fade = (a, b, done) => { d.style.transform = ''; const n = d.animate([{ opacity: a }, { opacity: b }], { duration: 160, easing: 'ease-out' }); let ran = false; const f = () => { if (!ran) { ran = true; done?.(); } }; n.onfinish = f; setTimeout(f, 220); };
  const go = (to, v, done, o = {}) => { stop(); stop = spring({ from: pos, to, v, step: put, done, ...o }); };
  const head = d.querySelector('header'), sb = d.querySelector('.sb'); let grab = null;
  const take = (y, id, t) => { stop(); S = size(); grab = { y: y - pos, id, h: [[t, y]] }; }, follow = (y, t) => { grab.h.push([t, y]); if (grab.h.length > 6) grab.h.shift(); const p = y - grab.y; put(p < 0 ? rubber(p, 200) : p); };
  const release = (t, cancel) => { const [a, b] = [grab.h[0], grab.h.at(-1)], v = t - b[0] > 80 || b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]) * 1000; grab = null; if (!cancel && pos + project(v) > S * .45 && onDismiss(v)) return; go(0, v, null, { damping: Math.abs(v) > 200 ? .8 : 1 }); };
  head.addEventListener('pointerdown', e => { if (mode() !== 'y' || grab || e.button || e.target.closest('button')) return; take(e.clientY, e.pointerId, e.timeStamp); head.setPointerCapture(e.pointerId); });
  head.addEventListener('pointermove', e => { if (grab && e.pointerId === grab.id) follow(e.clientY, e.timeStamp); });
  const drop = e => { if (grab && e.pointerId === grab.id) release(e.timeStamp, e.type === 'pointercancel'); };
  head.addEventListener('pointerup', drop); head.addEventListener('pointercancel', drop);
  // السحب من أي مكان: المحتوى يتمرر أولًا، وعند بدايته تنزل النافذة مع الإصبع. ولا تتحرك الصفحة خلفها أبدًا
  let t0 = null; const wide = el => { for (; el && el !== d; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true; };
  d.addEventListener('touchstart', e => { t0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  d.addEventListener('touchmove', e => {
    if (mode() !== 'y' || e.touches.length > 1) return; const t = e.touches[0]; if (grab?.id === 'body') { e.preventDefault(); return follow(t.clientY, e.timeStamp); } if (grab) return e.preventDefault(); if (!t0 || t0.free) return;
    const dx = t.clientX - t0.x, dy = t.clientY - t0.y, on = document.activeElement, box = e.target.closest('textarea'); if (Math.abs(dx) > Math.abs(dy) && (wide(e.target) || e.target === on) || box && box.scrollHeight > box.clientHeight + 1) { t0.free = true; return; }
    const inside = sb.contains(e.target); if (inside && sb.scrollHeight > sb.clientHeight + 1 && (dy < 0 || sb.scrollTop > 0)) { t0.free = true; return; }
    if (e.cancelable) e.preventDefault(); if (inside && dy > 0 && dy > Math.abs(dx)) take(t.clientY, 'body', e.timeStamp);
  }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) d.addEventListener(n, e => { if (grab?.id === 'body') release(e.timeStamp, n === 'touchcancel'); t0 = null; });
  return {
    /** يغيّر ارتفاع لوحة المفاتيح ثم يحرّك الفرق بنابض من الموضع الظاهر الآن */
    lift(apply) {
      const f = foot(), a = d.getBoundingClientRect().top, b = f?.getBoundingClientRect().top; still(); off = 0; if (f) f.style.transform = ''; apply(); put(pos); if (!shown || calm() || mode() !== 'y') return;
      const A = a - d.getBoundingClientRect().top, B = f ? b - f.getBoundingClientRect().top - A : 0, D = Math.max(Math.abs(A), Math.abs(B)); if (D < 1) return;
      const step = x => { off = A * x / D; if (f) f.style.transform = x ? `translate3d(0,${(B * x / D).toFixed(1)}px,0)` : ''; put(pos); }; step(D); still = spring({ from: D, to: 0, response: .32, step });
    },
    enter() { shown = true; S = size(); if (calm()) return fade(0, 1); put(S); go(0, 0, null); },
    leave(v, done) { grab = null; still(); stop(); pos += off; off = 0; S = size(); if (calm()) return fade(1, 0, done); go(S, v || 0, done, { response: .28 }); },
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
