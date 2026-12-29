// قراءة ملفات CSV المصدَّرة من تطبيقات الحساس. لا يخمّن ترتيب اليوم والشهر عند الالتباس؛ يطلبه.
import { toMg } from './units.js';
export function parseCsv(s) { const out = []; let row = [], c = '', q = false; const d = (s.split('\n').slice(0, 4).join('').match(/;/g) || []).length > (s.split('\n').slice(0, 4).join('').match(/,/g) || []).length ? ';' : ','; for (let i = 0; i < s.length; i++) { const x = s[i]; if (q) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === d) { row.push(c); c = ''; } else if (x === '\n') { row.push(c.replace(/\r$/, '')); out.push(row); row = []; c = ''; } else c += x; } if (c || row.length) { row.push(c); out.push(row); } return out; }
export function parseStamp(s, order) {
  let m = /^(\d{4})[-/](\d\d?)[-/](\d\d?)[T ](\d\d?):(\d\d)/.exec(s), y, mo, d, h, mi, pm; if (m) [, y, mo, d, h, mi] = m; else { m = /^(\d\d?)[-/.](\d\d?)[-/.](\d{4})[ ,]+(\d\d?):(\d\d)(?::\d\d)?\s*([AaPp][Mm])?/.exec(s); if (!m) return null; [, d, mo, y, h, mi, pm] = m; if (order === 'mdy') [d, mo] = [mo, d]; h = +h; if (pm) h = h % 12 + (/p/i.test(pm) ? 12 : 0); }
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23) return null; const t = new Date(+y, mo - 1, +d, +h, +mi); return t.getDate() === +d ? +t : null;
}
export function readCgm(text, order = 'dmy', now = Date.now()) {
  const R = parseCsv(text.replace(/^\uFEFF/, '')), hi = R.findIndex(r => r.some(c => /timestamp|time|وقت/i.test(c)) && r.some(c => /glucose|سكر/i.test(c))); if (hi < 0) return { error: 'لم أجد عمودي الوقت والسكر في الملف.' };
  const H = R[hi], ti = H.findIndex(c => /timestamp|time|وقت/i.test(c)), gs = H.map((c, i) => [/historic|scan|glucose|سكر/i.test(c) && !/strip|rate|alert/i.test(c), i]).filter(x => x[0]).map(x => x[1]), unit = /mmol/i.test(H.join()) ? 'mmol' : 'mg', pts = new Map(); let bad = 0, amb = true;
  for (const r of R.slice(hi + 1)) { const raw = gs.map(i => r[i]).find(x => x && /^\d+([.,]\d+)?$/.test(x.trim())); if (!raw) continue; const s = (r[ti] || '').trim(), t = parseStamp(s, order), v = toMg(Number(raw.replace(',', '.')), unit); if (/^\d{4}/.test(s)) amb = false; if (!t || t > now + 6e5 || v < 20 || v > 600) { bad++; continue; } pts.set(Math.round(t / 6e4), { t, v }); }
  return { points: [...pts.values()].sort((a, b) => a.t - b.t), bad, unit, ambiguous: amb };
}
