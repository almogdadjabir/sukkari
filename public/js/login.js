const $ = i => document.getElementById(i);
// يصغر الرأس عند أول لمسة لحقل ويبقى كذلك، فلا يتحرك زر الدخول تحت الإصبع
$('f').addEventListener('focusin', e => { if (e.target.matches('input')) document.querySelector('.login').classList.add('compact'); });
// بعد ظهور لوحة المفاتيح: الحقل وعنوانه ظاهران معًا دائمًا
const vv = window.visualViewport, show = () => { const l = document.activeElement?.closest?.('label'); if (!l) return; const r = l.getBoundingClientRect(), up = r.top - 12, over = r.bottom + 12 - vv.height; if (up < 0) scrollBy(0, up); else if (over > 0) scrollBy(0, Math.min(over, up)); };
vv?.addEventListener('resize', () => { show(); setTimeout(show, 120); });
const say = (m, bad) => { const e = $('e'); e.hidden = !m; e.lastElementChild.textContent = m; document.querySelector('.login').classList.toggle('err1', !!m); $('p').closest('.f').classList.toggle('bad', !!bad); };
$('f').addEventListener('submit', async e => {
  e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; say('');
  try { const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Sukkari': '1' }, body: JSON.stringify({ username: $('u').value.trim(), password: $('p').value }) }); if (r.ok) return location.replace('/'); say(r.status === 429 ? 'محاولات كثيرة. انتظر 15 دقيقة ثم أعد المحاولة.' : r.status === 401 ? 'اسم المستخدم أو كلمة المرور غير صحيحة.' : 'تعذّر الدخول. تحقق من إعداد السيرفر.', r.status === 401); }
  catch { say('لا يوجد اتصال بالسيرفر.'); } b.disabled = false; $('p').value = '';
});
