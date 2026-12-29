// نظام التصميم: أيقونات، حقول، نوافذ، تنبيهات
import { esc, toLocalInput, fromLocalInput, num, digits, time, dateLong, dateShort } from '../core/util.js';
import { prefs } from '../core/util.js'; import { sheetMotion } from './motion.js';
const I = {
  drop: '<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>',
  syringe: '<path d="M17 3l4 4M19 5l-3.5 3.5M10.5 6.5l7 7M16 12l-6.5 6.5H5.5v-4L12 8M5.5 18.5L3 21M9 11l2 2M12 8l2 2"/>',
  meal: '<path d="M7.5 3v7a2.5 2.5 0 0 1-5 0V3M5 12.5V21M5 3v6M17.5 13V3c3 1 4 4 4 7 0 2-1 3-4 3zM17.5 13v8"/>',
  run: '<circle cx="14.5" cy="4.5" r="2"/><path d="M5 11l3-3 5 1 2 4h4M12 9l-2 5 4 3v5M10 14l-2 3H4"/>',
  low: '<path d="M12 4v13M6 12l6 6 6-6M5 21h14"/>',
  health: '<path d="M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 6.5 4.5 4.5 0 0 1 20.5 9c0 6-8.5 11-8.5 11z"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
  home: '<path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5H15V15H9v5.5H5.5A1.5 1.5 0 0 1 4 19z"/>',
  list: '<path d="M4 6h16M4 12h16M10 18h10"/>',
  chart: '<path d="M5 20v-7M12 20V5M19 20v-10"/>',
  doc: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v5h5M9 13h6M9 17h4"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  fwd: '<path d="M14.5 6l-6 6 6 6"/>',
  back: '<path d="M9.5 6l6 6-6 6"/>',
  up: '<path d="M12 19V6M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v13M6 13l6 6 6-6"/>',
  flat: '<path d="M19 12H6M11 6l-6 6 6 6"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10 21h4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  cloud: '<path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4.2 4.2 0 0 1 17.5 18z"/>',
  warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  star: '<path d="M12 4l2.5 5.2 5.5.7-4 4 1 5.6-5-2.8-5 2.8 1-5.6-4-4 5.5-.7z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  phone: '<path d="M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  erase: '<path d="M3 12l6-6.5h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9zM12 9.5l5 5M17 9.5l-5 5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
  moon: '<path d="M19 14.5A8 8 0 1 1 9.5 5a6.5 6.5 0 0 0 9.5 9.5z"/>',
};
export const icon = (n, s = 24) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;
/** الأيقونة نفسها داخل رسم SVG، ومركزها عند x و y */
export const glyph = (n, x, y, s, c) => `<g transform="translate(${(x - s / 2).toFixed(2)} ${(y - s / 2).toFixed(2)}) scale(${s / 24})" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n] || ''}</g>`;
/** لام الجر ملتصقة بالاسم العربي: لعثمان، للطيب. والاسم اللاتيني بعد لـ */
export const forName = n => { n = n.trim(); return n.startsWith('ال') ? 'لل' + n.slice(2) : /^[\u0621-\u064A]/.test(n) ? 'ل' + n : 'لـ ' + n; };
/** طفلان يبدأ اسماهما بالحرف نفسه: حرفان بدل حرف حتى لا يختلطا */
const initials = n => { const l = [...n.trim()]; return l.slice(0, prefs.twins?.has(l[0]) ? 2 : 1).join('') || '؟'; };
export const avatar = (c, s = 44, inv) => c.photo ? `<img class="av" style="--s:${s}px" src="${esc(c.photo.startsWith('data:') ? c.photo : '/_blob/' + c.photo)}" alt="">` : `<span class="av c-${esc(c.color || 'teal')}${inv ? ' inv' : ''}" style="--s:${s}px" aria-hidden="true">${esc(initials(c.name))}</span>`;
export const pill = (s, label) => `<span class="pill ${s}">${icon({ low: 'low', high: 'up', in: 'check' }[s] || 'drop', 16)}${esc(label)}</span>`;

export const field = (label, html, hint = '') => `<label class="f"><span>${label}</span>${html}${hint ? `<small>${hint}</small>` : ''}</label>`;
const DT = { date: v => digits(v.replaceAll('-', '/')), time: v => time(+new Date(`2026-01-01T${v}`)), 'datetime-local': v => { const t = fromLocalInput(v); return t ? `${dateShort(t)}، ${time(t)}` : ''; } };
const dtText = (type, v) => (v && DT[type](v)) || '';
export const input = (id, o = {}) => { const h = `<input id="${id}" name="${o.name || id}" type="${o.type || 'text'}" value="${esc(o.value ?? '')}" ${o.num ? `inputmode="${o.pad ? 'none' : 'decimal'}" dir="ltr" autocomplete="off"` : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.max ? `maxlength="${o.max}"` : ''} ${o.attr || ''}>`; return DT[o.type] ? `<span class="dw" data-v="${esc(dtText(o.type, o.value))}">${h}</span>` : h; };
export const numf = (id, label, value, unit = '', hint = '') => field(label, `<span class="nu">${input(id, { num: 1, value: value ?? '' })}<em>${unit}</em></span>`, hint);
/** الرقم المطلوب أولًا وبحجم كبير: نفس الشكل في السكر والوجبة والجرعة. pad: لوحة أرقام التطبيق بدل لوحة الهاتف */
export const bign = (id, label, value, unit, { pad, extra = '', attr = '' } = {}) => `<div class="bigin"><label>${label ? `<span class="bl">${label}</span>` : ''}<span class="bn${/[\u0621-\u064A]/.test(unit) ? ' ar' : ''}"><span class="sz" data-v="${esc(value ?? '')}">${input(id, { num: 1, pad, value: value ?? '', ph: '—', attr })}</span><i class="car" aria-hidden="true"></i><em>${unit}</em></span></label>${extra}</div>`;
export const area = (id, value = '', ph = '', cls = '') => `<textarea id="${id}" name="${id}" rows="1" maxlength="4000" class="${cls}" placeholder="${esc(ph)}">${esc(value)}</textarea>`;
export const chips = (name, map, val, multi) => { const v = [].concat(val ?? []); return `<div class="chips" role="group">${Object.entries(map).map(([k, l]) => `<label><input type="${multi ? 'checkbox' : 'radio'}" id="${name}-${k}" name="${name}" value="${esc(k)}" ${v.includes(k) ? 'checked' : ''}><span>${icon('check', 17)}${esc(l)}</span></label>`).join('')}</div>`; };
/** صف واحد يُسحب أفقيًا */
export const strip = html => `<div class="one">${html}</div>`;
export const grp = (label, html, cls = '') => `<div class="grp ${cls}"><p class="ft">${label}</p>${html}</div>`;
export const seg = (name, map, val) => `<div class="seg" role="group">${Object.entries(map).map(([k, l]) => `<label><input type="radio" id="${name}-${k}" name="${name}" value="${esc(k)}" ${k === val ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
export const toggle = (id, label, on, hint = '') => `<label class="tg"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" role="switch" id="${id}" name="${id}" ${on ? 'checked' : ''}></label>`;
export const check = (id, label, on) => `<label class="ck"><input type="checkbox" id="${id}" name="${id}" ${on ? 'checked' : ''}><i aria-hidden="true">${icon('check', 18)}</i><span>${label}</span></label>`;
/** لوحة أرقام داخل النافذة: يبقى زر الحفظ ظاهرًا */
export const keypad = () => `<div class="pad" role="group" aria-label="لوحة الأرقام">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '.', 0].map(n => `<button type="button" data-key="${n}" ${n === '.' ? 'aria-label="فاصلة عشرية"' : ''}>${n === '.' ? '.' : digits(n)}</button>`).join('')}<button type="button" data-key="x" aria-label="حذف رقم">${icon('erase', 24)}</button></div>`;
const press = (i, k) => { const v = i.value; if (k === 'x') i.value = v.slice(0, -1); else if (k === '.' ? v && !/[.٫]/.test(v) : v.replace(/[^\d٠-٩]/g, '').length < 4) i.value = v + (k === '.' ? '.' : digits(k)); else return; i.dispatchEvent(new Event('input', { bubbles: true })); };
/** يغيّر قيمة حقل من البرنامج ويحدّث عرضه */
export const setv = (i, v) => { i.value = v; paint(i); };
const paint = i => { const p = i.parentElement; if (p?.classList.contains('sz')) p.dataset.v = i.value; else if (p?.classList.contains('dw')) p.dataset.v = dtText(i.type, i.value); };
export const repaint = el => el.querySelectorAll('.sz>input,.dw>input').forEach(paint);
for (const t of ['input', 'change']) document.addEventListener(t, e => { if (e.target.matches?.('.sz>input,.dw>input')) paint(e.target); }, true);
// العلامة المرسومة صحيحة فقط والمؤشر في آخر الرقم، وإلا يظهر مؤشر المتصفح
document.addEventListener('selectionchange', () => { const i = document.activeElement; if (i?.matches?.('.sz>input')) i.closest('.bigin').classList.toggle('inner', i.selectionStart !== i.value.length || i.selectionEnd !== i.value.length); });
/** الوقت: "الآن" يُسجَّل لحظة الحفظ ما لم يغيّره المستخدم */
export const when = (t, { bare, hint = '' } = {}) => `<div class="when grp" data-t="${t || ''}">${bare ? '' : '<p class="ft">الوقت</p>'}${strip(`<div class="chips">${t ? '' : [0, 15, 30, 60].map(m => `<button type="button" data-ago="${m}" aria-pressed="${!m}">${icon('check', 17)}${m ? 'قبل ' + (m === 60 ? 'ساعة' : num(m) + ' د') : 'الآن'}</button>`).join('')}<button type="button" data-w aria-pressed="${!!t}">${icon('check', 17)}<span>${t ? `${esc(dateLong(t))}، ${esc(time(t))}` : 'وقت آخر'}</span></button></div>`)}<input type="datetime-local" id="when" name="when" aria-label="التاريخ والوقت" value="${t ? toLocalInput(t) : ''}" ${t ? '' : 'hidden'}>${hint ? `<small>${hint}</small>` : ''}</div>`;
export const readWhen = el => { const i = el.querySelector('#when'), t = +i.closest('.when').dataset.t; if (t && i.value === toLocalInput(t)) return t; return i.value ? fromLocalInput(i.value) : Date.now(); };
export const val = (el, n) => { const x = el.querySelectorAll(`[name="${n}"]`); if (!x.length) return null; if (x[0].type === 'radio') return [...x].find(i => i.checked)?.value ?? null; if (x[0].type === 'checkbox') return x.length === 1 && x[0].value === 'on' ? x[0].checked : [...x].filter(i => i.checked).map(i => i.value); return x[0].value.trim(); };

const DONE = /^(حُ|أُ|فُ|وُ|نُ|استُ|تم|عاد|اكتمل|الملف جاهز)/, OOPS = /^(تعذّر|حدث خطأ|امتلأت|لا يمكن)/;
export function toast(msg, act) {
  const h = document.getElementById('toasts'), t = document.createElement('div'), k = DONE.test(msg) ? 'ok' : OOPS.test(msg) ? 'bad' : ''; t.className = 'toast';
  t.innerHTML = `<div class="tl">${k ? `<i class="${k}">${icon(k === 'ok' ? 'check' : 'warn', 17)}</i>` : ''}<span>${esc(msg)}</span></div>`; const acts = [].concat(act || []);
  if (acts.length) { const row = document.createElement('div'); row.className = 'ta'; for (const x of acts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = x.label; if (x.main) b.className = 'go'; b.onclick = () => { t.remove(); x.run(); }; row.append(b); } t.append(row); }
  h.append(t); while (h.children.length > 2) h.firstChild.remove(); setTimeout(() => t.remove(), acts.length ? 7000 : 3200);
}
export const stack = [];
// لوحة مفاتيح الهاتف تغطي أسفل الشاشة ولا تصغّرها. النافذة تبقى ملتصقة بالأسفل ويمتد سطحها خلف اللوحة،
// ومحتواها وحده يرتفع. وسفاري يزيح الصفحة كلها ليُظهر الحقل، فنمنع ذلك ونُظهر الحقل مع عنوانه بأنفسنا
const vv = window.visualViewport, root = document.documentElement, IOS = /iP(hone|od|ad)/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1;
const typing = e => e?.matches?.('textarea,input:not([type=radio],[type=checkbox],[type=file],[type=date],[type=time],[type=datetime-local],[inputmode=none])');
const slot = () => 'kb' + (innerWidth > innerHeight ? 'w' : 'h'), past = n => { try { if (n) localStorage.setItem(slot(), n); return +localStorage.getItem(slot()) || Math.round(root.clientHeight * .4); } catch { return 0; } };
// في التطبيق المثبّت يعطي iOS ارتفاعًا أقصر من الشاشة بمقدار شريط الحالة، فنقيس الحافة السفلية الحقيقية بعنصر ثابت عليها
const edge = document.createElement('i'); edge.style.cssText = 'position:fixed;bottom:0;left:0;width:0;height:0;visibility:hidden'; document.body.append(edge);
const deep = () => edge.getBoundingClientRect().bottom + (vv?.offsetTop || 0), hidden = H => H - vv.height, isUp = H => hidden(H) - Math.max(0, H - root.clientHeight) > 80;
let pageY = 0, guess = 0, gt;
function reveal(d) { const e = document.activeElement, sb = d.querySelector('.sb'); if (!typing(e) || !sb.contains(e)) return; const b = e.closest('.bigin,.f') || e, r = b.getBoundingClientRect(), s = sb.getBoundingClientRect(), over = r.bottom + 12 - s.bottom, up = r.top - 8 - s.top; if (up < 0 || over > 0) sb.scrollTop += up < 0 ? up : Math.min(over, up); }
function fit() {
  const s = stack.at(-1); if (!vv || !s || s.closing) return; if (vv.scale > 1.05) return; const H = deep(), real = hidden(H), up = isUp(H); s.el.style.setProperty('--H', H + 'px'); if (up && IOS && Math.abs(past() - real) > 1) past(Math.round(real)); if (up) guess = 0;
  const vt = Math.max(0, Math.round(vv.offsetTop)), kb = up ? Math.max(0, Math.round(real - vt)) : guess, is = kb + '/' + vt; if (s.kb !== is && (s.kb || kb || vt)) { s.kb = is; s.motion.lift(() => { s.el.style.setProperty('--kb', kb + 'px'); s.el.style.setProperty('--vt', vt + 'px'); s.el.classList.toggle('typing', kb > 0); reveal(s.el); }); }
  if (IOS && (vt || scrollY !== pageY)) scrollTo(0, pageY);
}
if (vv) for (const t of ['resize', 'scroll']) vv.addEventListener(t, fit);
/** iOS يخبرنا بارتفاع اللوحة بعد اكتمال ظهورها، فنبدأ معها بآخر ارتفاع معروف ثم نصحّحه */
const expect = n => { clearTimeout(gt); guess = n; fit(); if (n) gt = setTimeout(() => { guess = 0; fit(); }, 900); };
/** نافذة سفلية. kid يثبّت الطفل طوال عمر النافذة ويظهر اسمه أعلاها. */
export function sheet({ title, kid, sub, body, save, foot = '', onSave, mount, key, cls = '', tone = '' }) {
  const d = document.createElement('dialog'); const ask0 = /\bask\b/.test(cls), who = sub || (kid ? forName(kid.name) : ''); d.className = `sheet ${cls} ${tone} c-${kid?.color || document.querySelector('#app>[class^=c-]')?.className.slice(2) || 'teal'}`; d.setAttribute('aria-label', title + (who ? ' ' + who : ''));
  d.innerHTML = `<form method="dialog" novalidate><header>${ask0 ? '' : '<i class="grab" aria-hidden="true"></i>'}${kid ? avatar(kid, ask0 ? 40 : 46, !ask0) : ''}<div class="tt"><h2 tabindex="-1">${esc(title)}</h2>${who ? `<p class="who">${esc(who)}</p>` : ''}</div>${ask0 ? '' : `<button type="button" class="ib" data-x aria-label="إغلاق">${icon('x', 22)}</button>`}</header><div class="sb">${body}</div><p class="err" role="alert" hidden></p>${save || foot ? `<footer>${save ? `<button type="button" class="btn main" data-save>${esc(save)}</button>` : ''}${foot}</footer>` : '<i class="safe"></i>'}</form>`;
  const api = { el: d, kid, key, dirty: false, closing: false, close(v) { if (api.closing) return; api.closing = true; const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1); d.classList.add('out'); clearTimeout(gt); guess = 0; if (d.contains(document.activeElement)) document.activeElement.blur(); motion.leave(v, () => { d.close(); setTimeout(fit); }); }, error(m) { const e = d.querySelector('.err'); e.textContent = m || ''; e.hidden = !m; if (m) e.scrollIntoView({ block: 'nearest' }); } };
  d.addEventListener('input', () => { api.dirty = true; api.error(''); }); const ask = v => { if (api.closing) return true; if (!api.dirty || !save) { api.close(v); return true; } api.dirty = false; api.error('لم تُحفظ بياناتك بعد. اضغط إغلاق مرة أخرى لتجاهلها.'); return false; }, motion = sheetMotion(d, ask); api.motion = motion;
  const X = d.querySelector('[data-x]'); if (X) X.onclick = () => ask(); d.addEventListener('cancel', e => { e.preventDefault(); ask(); }); d.addEventListener('pointerdown', e => { if (e.target === d) ask(); });
  d.addEventListener('close', () => { const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1); d.remove(); });
  const w = d.querySelector('.when'); if (w) {
    const i = w.querySelector('input'), b = w.querySelector('[data-w]'), all = [...w.querySelectorAll('[data-ago]')], mark = x => [...all, b].forEach(y => y.setAttribute('aria-pressed', y === x)); let ago = null;
    b.onclick = () => { if (!i.value) i.value = toLocalInput(Date.now()); i.hidden = false; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); };
    i.addEventListener('input', () => { const t = fromLocalInput(i.value); if (!t && !ago) ago = all[0]; b.lastElementChild.textContent = t && !ago ? `${dateLong(t)}، ${time(t)}` : 'وقت آخر'; mark(ago || b); if (ago) i.hidden = true; ago = null; });
    all.forEach(x => { x.onclick = () => { ago = x; i.value = +x.dataset.ago ? toLocalInput(Date.now() - x.dataset.ago * 60000) : ''; i.dispatchEvent(new Event('input', { bubbles: true })); }; });
  }
  const pad = d.querySelector('.pad'); if (pad) { const i = d.querySelector('.sz>input'); pad.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); }); pad.addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) press(i, b.dataset.key); }); }
  const btn = d.querySelector('[data-save]'); const run = async () => { if (!onSave || btn?.disabled || api.closing) return; if (btn) btn.disabled = true; try { if (await onSave(api) !== false) api.close(); } catch (x) { console.error(x); api.error(x?.message === 'unsaved' ? 'تعذّر الحفظ على هذا الجهاز وفي السحابة. لا تغلق الصفحة، وتحقق من الاتصال ثم أعد المحاولة.' : x?.message || 'تعذّر الحفظ. أعد المحاولة.'); } finally { if (btn) btn.disabled = false; } };
  // إطار العرض يمنع إرسال النماذج، لذلك يُعالج الزر ومفتاح الإدخال مباشرة
  if (btn) btn.onclick = run; d.querySelector('form').addEventListener('submit', e => e.preventDefault()); d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=file])') && !e.isComposing) { e.preventDefault(); run(); } });
  if (IOS) { // المس الحقل: نركّز عليه دون أن يزيح سفاري الصفحة
    d.addEventListener('touchend', e => { const el = e.target.closest('label')?.control || e.target; if (d.dataset.moved || !typing(el) || el === document.activeElement || !e.cancelable || e.target.closest('.seg')) return; e.preventDefault(); el.focus({ preventScroll: true }); });
    d.addEventListener('touchstart', () => { delete d.dataset.moved; }, { passive: true }); d.addEventListener('touchmove', () => { d.dataset.moved = 1; }, { passive: true });
    d.addEventListener('focusin', e => { if (typing(e.target) && !api.closing && !isUp(deep())) expect(past()); else reveal(d); }); d.addEventListener('focusout', () => setTimeout(() => { if (!api.closing && !typing(document.activeElement) && guess) expect(0); }, 60));
  }
  if (!stack.length) pageY = scrollY; document.body.append(d); d.showModal(); d.style.setProperty('--H', deep() + 'px'); stack.push(api); mount?.(api); (d.querySelector('[data-focus] input,[autofocus]') || d.querySelector('h2')).focus?.({ preventScroll: true }); motion.enter(); return api;
}
export const confirmBox = ({ title, text, yes, kid, danger, html = '' }) => new Promise(ok => { let r = false; const s = sheet({ title, kid, cls: 'ask', body: `<p>${esc(text)}</p>${html}<button type="button" class="btn ${danger ? 'danger' : 'main'}" data-y>${esc(yes)}</button><button type="button" class="btn" data-n>رجوع</button>` }); s.el.querySelector('[data-y]').onclick = () => { r = true; s.close(); }; s.el.querySelector('[data-n]').onclick = () => s.close(); s.el.addEventListener('close', () => ok(r)); });
