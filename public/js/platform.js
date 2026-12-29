// يوفّر للتطبيق واجهة التخزين والملفات نفسها، لكن من سيرفرك بدل منصة Claude.
(() => {
  const toLogin = () => { location.replace('/login.html'); };
  const call = async (url, opt = {}) => {
    let r; try { r = await fetch(url, { credentials: 'same-origin', ...opt, headers: { 'X-Sukkari': '1', ...opt.headers } }); } catch { throw { code: 'unavailable' }; }
    if (r.status === 401) { toLogin(); throw { code: 'unavailable' }; } if (r.ok) return r.json();
    let e = {}; try { e = await r.json(); } catch { } throw { code: e.code || 'unavailable', message: e.message };
  };
  const post = (op, path, x = {}) => call('/api/db', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, path, ...x }) });
  const snap = (id, d) => ({ id, exists: !!d, data: () => d || undefined, metadata: { fromCache: false, hasPendingWrites: false } });
  const listeners = new Set(); let es, wasOpen = false;
  const connect = () => { if (es) return; es = new EventSource('/api/events'); es.onopen = () => { if (wasOpen) listeners.forEach(l => l.load()); wasOpen = true; }; es.onmessage = m => { const { path, data } = JSON.parse(m.data), i = path.lastIndexOf('/'); listeners.forEach(l => { if (l.coll === path.slice(0, i)) l.apply(path.slice(i + 1), data); }); }; es.onerror = () => { if (es.readyState === 2) { es = null; call('/api/me').catch(() => { }); setTimeout(connect, 5000); } }; };
  // iOS يوقف الاتصال في الخلفية، فتُعاد القراءة عند العودة
  document.addEventListener('visibilitychange', () => { if (!document.hidden) listeners.forEach(l => l.load()); }); addEventListener('online', () => listeners.forEach(l => l.load()));
  const ok = (d, w) => w.every(([f, o, v]) => { const x = d[f]; return x !== undefined && ({ '==': x === v, '!=': x !== v, '<': x < v, '<=': x <= v, '>': x > v, '>=': x >= v })[o]; });
  const doc = path => ({ path, id: path.split('/').at(-1), get: async () => snap(path.split('/').at(-1), (await post('get', path)).data), set: data => post('set', path, { data }), update: data => post('update', path, { data }), acquire: o => post('acquire', path, o) });
  const coll = (path, w = [], n = 1000) => {
    const list = since => post('list', path, { where: w, limit: n, since }), read = async () => (await list()).docs;
    return {
      path, doc: id => doc(`${path}/${id}`), where: (f, o, v) => coll(path, [...w, [f, o, v]], n), limit: k => coll(path, w, k), get: async () => ({ docs: (await read()).map(d => snap(d.id, d.data)) }),
      onSnapshot(cb) {
        const cur = new Map(); let first = true, dead = false, busy = false, again = false, t, seq = 0, mark; const touched = new Map();
        const emit = ch => { if (dead || (!ch.length && !first)) return; first = false; const docs = [...cur].map(([id, d]) => snap(id, d)); cb({ docs, size: docs.length, empty: !docs.length, docChanges: () => ch, metadata: { fromCache: false, hasPendingWrites: false } }); };
        const l = { coll: path, apply(id, d) { touched.set(id, ++seq); if (first) return; if (d && !ok(d, w)) d = null; const had = cur.has(id); if (!d && !had) return; const type = !d ? 'removed' : had ? 'modified' : 'added', s = snap(id, d || cur.get(id)); d ? cur.set(id, d) : cur.delete(id); emit([{ type, doc: s }]); },
          async load() { if (dead) return; if (busy) { again = true; return; } busy = true; clearTimeout(t); const s0 = seq; try { const { docs: L, now, full } = await list(mark), seen = new Set(), ch = []; for (const { id, data } of L) { seen.add(id); if (!first && (touched.get(id) || 0) > s0) continue; if (JSON.stringify(cur.get(id)) !== JSON.stringify(data)) { ch.push({ type: cur.has(id) ? 'modified' : 'added', doc: snap(id, data) }); cur.set(id, data); } } if (full !== false) for (const id of [...cur.keys()]) if (!seen.has(id) && !((touched.get(id) || 0) > s0)) { ch.push({ type: 'removed', doc: snap(id, cur.get(id)) }); cur.delete(id); } const f = first; mark = now; emit(ch); if (f && seq > s0) again = true; } catch { t = setTimeout(l.load, 4000); } finally { busy = false; if (again) { again = false; l.load(); } } } };
        listeners.add(l); connect(); l.load(); return () => { dead = true; listeners.delete(l); };
      },
    };
  };
  const downloads = { async save({ filename, data }) {
    const ext = filename.split('.').pop().toLowerCase(), type = { pdf: 'application/pdf', csv: 'text/csv', json: 'application/json', ics: 'text/calendar', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }[ext] || 'application/octet-stream', blob = new Blob([data], { type });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare) { const f = new File([blob], filename, { type }); if (navigator.canShare({ files: [f] })) try { await navigator.share({ files: [f] }); return { status: 'saved' }; } catch (e) { if (e.name === 'AbortError') throw { code: 'declined' }; } }
    const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return { status: 'saved' };
  } };
  const assets = { upload: b => call('/api/assets', { method: 'POST', headers: { 'Content-Type': b.type || 'application/octet-stream' }, body: b }) };
  const N = { db: { doc, collection: p => coll(p) }, downloads, assets, user: { id: async () => (await call('/api/me')).id } };
  window.claude = { use: async n => N[n] || null, logout: async () => { try { await call('/api/logout', { method: 'POST' }); } finally { toLogin(); } } };
})();
