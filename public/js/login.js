const $ = i => document.getElementById(i);
$('f').addEventListener('submit', async e => {
  e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; $('e').textContent = '';
  try { const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Sukkari': '1' }, body: JSON.stringify({ username: $('u').value.trim(), password: $('p').value }) }); if (r.ok) return location.replace('/'); $('e').textContent = r.status === 429 ? 'محاولات كثيرة. انتظر 15 دقيقة ثم أعد المحاولة.' : r.status === 401 ? 'اسم المستخدم أو كلمة المرور غير صحيحة.' : 'تعذّر الدخول. تحقق من إعداد السيرفر.'; }
  catch { $('e').textContent = 'لا يوجد اتصال بالسيرفر.'; } b.disabled = false; $('p').value = '';
});
