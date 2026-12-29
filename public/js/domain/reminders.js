// التذكيرات: ما يحين اليوم، وملف تقويم بتنبيهات يعمل خارج التطبيق
import { MIN, HOUR, DAY, dayKey, fromKey, startOfDay, addDays, p2 } from '../core/util.js';
import { REM } from './labels.js';
export function occurs(r, day) {
  if (!r.on || !/^\d\d:\d\d$/.test(r.time || '')) return false;
  if (r.every) { if (!r.start) return false; const n = Math.round((startOfDay(day) - fromKey(r.start)) / DAY); return n >= 0 && n % r.every === 0; }
  return (r.days || []).map(Number).includes(new Date(day).getDay());
}
export const at = (r, day) => { const [h, m] = r.time.split(':').map(Number), d = new Date(day); d.setHours(h, m, 0, 0); return +d; };
/** تذكيرات اليوم لطفل واحد. القياس أو الجرعة المسجلة قرب الموعد تُنهي التذكير تلقائيًا. */
export function today(rems, recs, done, now = Date.now()) {
  const d = startOfDay(now);
  return rems.filter(r => occurs(r, d)).map(r => { const t = at(r, d), near = k => recs.some(x => x.k === k && x.src !== 'cgm' && Math.abs(x.t - t) <= HOUR); const ok = !!done?.[r.id] || (['glucose', 'bed'].includes(r.type) && near('g')) || (r.type === 'insulin' && near('ins')) || (r.type === 'meal' && near('meal')); return { r, t, key: `${r.id}@${dayKey(t)}`, state: ok ? 'done' : now < t ? 'next' : now - t < 3 * HOUR ? 'due' : 'late' }; }).sort((a, b) => a.t - b.t);
}
const E = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
const fold = l => { const enc = new TextEncoder(); let out = '', n = 0; for (const c of l) { const b = enc.encode(c).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += c; n += b; } return out; };
export function ics(child, rems, appts, now = Date.now()) {
  const st = t => { const d = new Date(t); return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`; }, L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//sukkari//ar', 'CALSCALE:GREGORIAN'], stamp = new Date(now).toISOString().replace(/[-:]|\.\d+/g, '');
  const ev = (uid, t, title, note, rule, alarms) => L.push('BEGIN:VEVENT', `UID:${uid}@sukkari`, `DTSTAMP:${stamp}`, `DTSTART:${st(t)}`, `DURATION:PT10M`, ...(rule ? [`RRULE:${rule}`] : []), `SUMMARY:${E(title)}`, ...(note ? [`DESCRIPTION:${E(note)}`] : []), ...alarms.flatMap(a => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${E(title)}`, `TRIGGER:${a}`, 'END:VALARM']), 'END:VEVENT');
  for (const r of rems) { let t = startOfDay(now); for (let i = 0; i < 400 && !occurs(r, t); i++) t = addDays(t, 1); if (!occurs(r, t)) continue; ev(`${child.id}-${r.id}`, at(r, t), `${child.name}: ${r.type === 'custom' ? r.note || REM.custom : REM[r.type]}`, r.type === 'custom' ? '' : r.note, r.every ? `FREQ=DAILY;INTERVAL=${r.every}` : `FREQ=WEEKLY;BYDAY=${r.days.map(d => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join()}`, ['PT0M']); }
  for (const a of appts) if (a.t > now) ev(`${child.id}-${a.id}`, a.t, `${child.name}: ${a.title}`, a.place, '', ['-P1D', '-PT2H']);
  L.push('END:VCALENDAR'); return L.map(fold).join('\r\n') + '\r\n';
}
