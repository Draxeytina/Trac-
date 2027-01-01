/* Sign-in, records, receipts and notifications, all kept in Supabase.
   The app in app.js only talks to window.cloud, so it never needs to know where things are stored. */
{
const conf = window.FAMILY, $ = i => document.getElementById(i);
const WATCHED = ['settings', 'people', 'tx', 'history', 'budgets', 'plans', 'gifts', 'talk', 'locks', 'asks', 'days', 'notices', 'chat', 'pockets', 'wants'];
const PAGE = 500, TALK = 200, ME = 'family-me', HOME = 'family-home', AS = 'family-as';
const sb = window.supabase.createClient(conf.url, conf.key, { auth: { storageKey: 'family-auth', detectSessionInUrl: false } });
const cloud = window.cloud = { late: false, onlate: null };
const wait = ms => new Promise(f => setTimeout(f, ms));
const coll = p => p.slice(0, p.lastIndexOf('/')), last = p => p.slice(p.lastIndexOf('/') + 1);

/* Turns a database error into the few kinds the app knows how to explain. */
function trouble(e) {
  const c = String(e?.code || ''), m = String(e?.message || '');
  const code = c === '42501' || c === '23514' ? 'invalid_argument' : c === '25006' || c.startsWith('53') ? 'quota_exceeded' : e?.status === 429 ? 'resource_exhausted' : 'unavailable';
  /* `net` means that the connection or the server failed, not the record itself, so the same thing can be sent again later. */
  return Object.assign(new Error(m || 'No connection'), { code, net: !e?.status || e.status >= 500 || e.status === 401 || e.status === 408 || e.status === 429 });
}
async function ask(q) { const r = await q; if (r.error) throw trouble({ ...r.error, message: r.error.message, status: r.status }); return r.data }

/* ---------- the last known records, so the app opens at once and without a connection ---------- */
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('family-app', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
async function kv(mode, fn) { const d = await idb(); try { return await new Promise((ok, no) => { const t = d.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error) }) } finally { d.close() } }
const local = { get: () => kv('readonly', s => s.get('docs')).catch(() => null), set: v => kv('readwrite', s => s.put(v, 'docs')).catch(() => {}), clear: waiting => kv('readwrite', s => waiting ? s.clear() : s.delete('docs')).catch(() => {}) };

const store = new Map(), touched = new Map(), watchers = new Set();
let uid = null, home = null, fresh = false, tick = 0, keepT = 0, seen = false, channel = null, chatN = TALK, loading = null, again = false, out = false;

const docSnap = (path, row) => ({ id: last(path), exists: !!row, data: () => row?.data, metadata: { fromCache: !fresh } });
const collSnap = c => ({ metadata: { fromCache: !fresh }, docs: [...store].filter(([p]) => coll(p) === c).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([p, r]) => docSnap(p, r)) });
const tell = w => w.fn(w.doc ? docSnap(w.doc, store.get(w.doc)) : collSnap(w.coll));
function changed(paths) {
  const cs = paths && new Set(paths.map(coll));
  for (const w of watchers) if (!paths || (w.doc ? paths.includes(w.doc) : cs.has(w.coll))) tell(w);
  if (fresh) { clearTimeout(keepT); keepT = setTimeout(() => { if (uid) local.set({ uid, docs: [...store] }) }, 400) }
}
/* A record is only replaced by a newer one, whichever way it arrives. One that waits to be sent stays as it is on this phone. */
function take(path, row) { if (!WATCHED.includes(coll(path)) || held.has('d:' + path)) return; const had = store.get(path); if (row && had && had.rev >= row.rev) return; touched.set(path, ++tick); if (row) store.set(path, row); else if (!store.delete(path)) return; changed([path]) }

async function pages(cs) {
  const rows = []; let after = '';
  for (;;) {
    const part = await ask(sb.from('docs').select('path,data,rev').in('coll', cs).gt('path', after).order('path').limit(PAGE));
    rows.push(...part); if (part.length < PAGE) return rows; after = part.at(-1).path;
  }
}
/* The chat grows for years, so only the latest messages are read. Their ids start with the time, so they sort by it. */
async function chats(n) {
  const rows = [];
  while (rows.length < n) {
    const size = Math.min(PAGE, n - rows.length); let q = sb.from('docs').select('path,data,rev').eq('coll', 'chat');
    if (rows.length) q = q.lt('path', rows.at(-1).path);
    const part = await ask(q.order('path', { ascending: false }).limit(size));
    rows.push(...part); if (part.length < size) break;
  }
  return rows;
}
/* Reads everything again and works out what changed. Anything saved while it was reading is left alone. */
async function load() {
  const from = tick, n = chatN, [most, chat] = await Promise.all([pages(WATCHED.filter(c => c !== 'chat')), chats(n)]), rows = [...most, ...chat], have = new Set(), diff = new Set();
  const free = p => !(touched.get(p) > from) && !held.has('d:' + p);
  for (const r of rows) { have.add(r.path); const had = store.get(r.path); if (free(r.path) && had?.rev !== r.rev) { store.set(r.path, { data: r.data, rev: r.rev }); diff.add(coll(r.path)) } }
  for (const p of [...store.keys()]) if (!have.has(p) && free(p)) { store.delete(p); diff.add(coll(p)) }
  cloud.older = chat.length >= n;
  const first = !fresh; fresh = true; seen = true;
  if (first) changed(); else if (diff.size) changed([...diff].map(c => c + '/'));
}
/* Brings in earlier chat messages. */
cloud.earlier = async () => { chatN += TALK; await refresh(); if (cloud.late) { chatN -= TALK; throw trouble() } };
const setLate = v => { if (cloud.late === v) return; cloud.late = v; cloud.onlate?.(v) };
function refresh() {
  if (!uid || out) return;
  if (loading) { again = true; return loading }
  return loading = (async () => {
    for (let i = 0; uid && !out; i++) try { do { again = false; await load() } while (again); setLate(false); flush(); break }
    catch { setLate(true); if (i > 7 || document.hidden) break; await wait(Math.min(30000, 1500 * 2 ** i)) }
  })().finally(() => { loading = null });
}
function listen() {
  if (channel) sb.removeChannel(channel);
  let up = 0;
  channel = sb.channel('records').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, e => {
    if (e.eventType === 'DELETE') return e.old?.home === home && take(e.old.path, null);
    const n = e.new; if (!n?.path || !WATCHED.includes(coll(n.path))) return;
    /* A very large record arrives without its contents, so it is read again. */
    if (e.errors?.length || !n.data || typeof n.data !== 'object') return refresh();
    take(n.path, { data: n.data, rev: Number(n.rev) });
  }).subscribe(s => { if (s === 'SUBSCRIBED') { if (up++ || seen) refresh() } });
}

/* ---------- what is saved without a connection ----------
   These records, receipt photos and notifications wait on this phone and go by themselves once it is online. Everything
   else, such as settings and answers to requests, needs what the others have at that moment, so it is refused instead.
   A record waits under 'd:', a photo under 'f:', a notification under 't:' and an entry of a pocket holder under 'p:'.
   They are stored per person, so they also survive a sign-in that stopped working. */
const SENDS = ['tx', 'plans', 'talk', 'chat', 'days', 'asks'], held = new Map(), writing = new Set(), DROPPED = 'This phone could not send it.';
const spot = k => `out:${uid}:${k}`, heldOf = t => [...held].filter(([k]) => k.startsWith(t + ':')).map(([k, v]) => [k, v]).sort((a, b) => a[1].at - b[1].at);
const apart = () => cloud.late || !navigator.onLine, busy = () => [...held].some(([k, v]) => /^[df]:/.test(k) && !v.bad);
cloud.isNet = e => !!e?.net || /^(FunctionsFetchError|FunctionsRelayError)$/.test(e?.name) || e?.context?.status >= 500 || e?.context?.status === 429;
async function hold(k, v) {
  const had = held.get(k); held.set(k, v); writing.add(k);
  try { await kv('readwrite', s => s.put(v, spot(k))) } catch { had ? held.set(k, had) : held.delete(k); throw trouble() } finally { writing.delete(k) }
  navigator.storage?.persist?.().catch(() => {}); cloud.onqueue?.();
}
async function unhold(k) { held.delete(k); await kv('readwrite', s => s.delete(spot(k))); cloud.onqueue?.() }
/* Another window of the app may have added to the list or sent from it. */
async function readHeld() {
  const from = spot(''), all = await kv('readonly', s => { const range = IDBKeyRange.bound(from, from + '\uffff'), out = {}; s.getAllKeys(range).onsuccess = e => { out.keys = e.target.result }; s.getAll(range).onsuccess = e => { out.rows = e.target.result }; return { result: out } });
  const now = new Map(all.keys.map((k, i) => [k.slice(from.length), all.rows[i]]));
  for (const k of [...held.keys()]) if (!now.has(k) && !writing.has(k)) held.delete(k);
  const fresh = [];
  for (const [k, v] of now) if (!writing.has(k) && held.get(k)?.n !== v.n || !held.has(k)) { held.set(k, v); if (k.startsWith('d:')) { lay(v); fresh.push(v.path) } }
  if (fresh.length) changed(fresh);
}
const lay = v => { touched.set(v.path, ++tick); v.data ? store.set(v.path, { data: v.data, rev: -1 }) : store.delete(v.path) };
/* A slow connection counts as none after a while. Sending the same thing twice does no harm, because its path stays the same. */
const soon = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(trouble()), ms) })]).finally(() => clearTimeout(t)) };
const SLOW = 12000, cut = q => q.abortSignal(AbortSignal.timeout(SLOW));
async function later(path, data) {
  const k = 'd:' + path, had = held.get(k), v = { path, data, base: had ? had.base : store.get(path)?.data || null, n: rand(), at: had?.at || Date.now() };
  await hold(k, v); lay(v); changed([path]); flush();
}
/* Saves now when that works, and otherwise keeps it for later. */
async function save(path, data, go) {
  if (!SENDS.includes(coll(path))) return go();
  if (!apart() && !busy() && !held.has('d:' + path)) try { return await soon(go(), SLOW + 2000) } catch (e) { if (!e?.net) throw e }
  await later(path, data);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* Someone else may have changed other fields of the same record meanwhile. Only what was changed here is put over it. */
function blend(theirs, { base, data }) { const d = { ...theirs }; for (const f of new Set([...Object.keys(base), ...Object.keys(data)])) if (f !== 'came' && !same(base[f], data[f])) { if (f in data) d[f] = data[f]; else delete d[f] } return d }
async function sendDoc(k, v) {
  let row = null, lost = false;
  if (v.data) {
    let data = v.data;
    if (v.base) { const r = await ask(cut(sb.from('docs').select('data,rev').eq('path', v.path)).maybeSingle()); if (r) data = blend(r.data, v); else lost = true }
    /* `came` is when the others could first see it, so that it still counts as new for them. */
    else data = { ...data, came: new Date().toISOString() };
    if (!lost) row = { data, rev: (await ask(cut(sb.from('docs').upsert({ home, path: v.path, data }, { onConflict: 'home,path' }).select('rev')).single())).rev };
  } else await ask(cut(sb.from('docs').delete().eq('path', v.path)));
  const now = held.get(k);
  /* It was changed again while it was being sent. */
  if (now && now.n !== v.n) return hold(k, { ...now, base: row?.data || null });
  await unhold(k); mark(v.path, row); if (lost) cloud.onlost?.();
}
const isThere = e => e?.statusCode === '409' || e?.status === 409 || /exists|duplicate/i.test(e?.message || '');
async function sendFile(id, b, ms) {
  const { error: e } = await soon(sb.storage.from('receipts').upload(id, b, { contentType: b.type, cacheControl: '31536000' }), ms).catch(error => ({ error }));
  if (e && !isThere(e)) throw Object.assign(new Error('The photo did not upload. Check your connection and try again.'), { net: e.net || !e.status || e.status >= 500 || e.status === 401 || e.status === 429 });
}
const sayTo = v => soon(family(v.pocket ? { op: 'pockettell', pocket: v.pocket, text: v.tell } : { op: 'tell', text: v.tell }), SLOW);
async function sendAll() {
  await readHeld(); if (!held.size) return false;
  /* Without a working sign-in the database would refuse everything. */
  if (!(await soon(sb.auth.getSession(), SLOW)).data?.session) return false;
  let sent = false;
  for (const [k, v] of heldOf('f')) try { await sendFile(v.file, v.blob, 120000); await unhold(k) } catch (e) { if (e.net) throw e; await hold(k, { ...v, bad: DROPPED }) }
  for (const [k, v] of heldOf('d')) if (!v.bad && held.get(k) === v) try { await sendDoc(k, v); sent = true } catch (e) { if (e.net || e.code === 'quota_exceeded') throw e; await hold(k, { ...held.get(k), bad: DROPPED }) }
  /* A long list would ring the others' phones again and again, so it goes as one. */
  let T = heldOf('t'); const many = T.filter(([, v]) => !v.pocket);
  if (many.length > 3) { await sayTo({ tell: 'Saved earlier without a connection:\n' + many.map(([, v]) => v.tell).join('\n') }).catch(e => { if (cloud.isNet(e)) throw e }); for (const [k] of many) await unhold(k); T = T.filter(x => !many.includes(x)) }
  for (const [k, v] of T) { await sayTo(v).catch(e => { if (cloud.isNet(e)) throw e }); await unhold(k) }
  return sent;
}
let sending = null, more = false;
function flush() {
  if (!uid || out || cloud.pocket || !navigator.onLine) return;
  if (sending) { more = true; return }
  const run = () => sendAll().then(sent => { if (sent) refresh() });
  sending = (navigator.locks ? navigator.locks.request('trace-send', run) : run()).catch(() => { more = false }).finally(() => { sending = null; cloud.onqueue?.(); if (more) { more = false; flush() } });
}
/* What still waits, for the app to show. */
/* An entry that was made and deleted before it was sent is nothing to anyone. */
cloud.queue = () => heldOf('d').map(([, v]) => v).filter(v => v.data || v.base);
cloud.waits = path => held.has('d:' + path);
cloud.again = async () => { for (const [k, v] of heldOf('d')) if (v.bad) await hold(k, { ...v, bad: '' }); flush() };
/* Gives up on something that can't be sent. What the others have comes back. */
cloud.giveUp = async path => { const v = held.get('d:' + path); if (!v) return; await unhold('d:' + path); if (v.base) store.set(path, { data: v.base, rev: -1 }); else store.delete(path); changed([path]); refresh() };
/* The page of a pocket holder keeps its own entries here. */
cloud.held = { all: () => heldOf('p').map(([k, v]) => ({ ...v, id: k.slice(2) })), put: (id, v) => hold('p:' + id, { at: Date.now(), ...v }), drop: id => unhold('p:' + id) };

/* ---------- records ---------- */
const mark = (path, row) => { if (WATCHED.includes(coll(path))) { touched.set(path, ++tick); if (row) { const h = store.get(path); if (!h || h.rev < row.rev) store.set(path, row) } else store.delete(path); changed([path]) } };
const copy = o => JSON.parse(JSON.stringify(o));
const watch = w => { watchers.add(w); if (fresh || store.size) queueMicrotask(() => tell(w)); return () => watchers.delete(w) };
const rand = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(36).padStart(2, '0')).join('');
const doc = path => ({
  id: last(path), path,
  async get() { const r = await ask(sb.from('docs').select('data,rev').eq('path', path).maybeSingle()); return { id: last(path), exists: !!r, data: () => r?.data, metadata: { fromCache: false } } },
  /* `now` is for long jobs, such as bringing back a copy, which stop and carry on instead of waiting on the phone. */
  async set(d, now) {
    const data = copy(d), go = async () => { const r = await ask(cut(sb.from('docs').upsert({ home, path, data }, { onConflict: 'home,path' }).select('rev')).single()); mark(path, { data, rev: r.rev }) };
    return now ? go() : save(path, data, go);
  },
  /* Another phone may have changed other fields just before. This phone may not have heard yet, so its copy counts as slightly older than the saved one, and the full record replaces it when it arrives. */
  async update(d) {
    const patch = copy(d), all = () => ({ ...store.get(path)?.data, ...patch }), go = async () => { const rev = await ask(cut(sb.rpc('doc_merge', { p: path, patch }))); if (!rev) throw trouble({ code: '23514', message: 'Not found', status: 400 }); mark(path, { data: all(), rev: rev - .5 }) };
    return store.has(path) ? save(path, all(), go) : go();
  },
  async delete(now) { const go = async () => { await ask(cut(sb.from('docs').delete().eq('path', path))); mark(path, null) }; return now ? go() : save(path, null, go) },
  onSnapshot: (fn, bad) => watch({ doc: path, fn, bad }),
});
const db = {
  doc,
  collection: c => ({
    doc: id => doc(c + '/' + (id || rand())),
    async get() { const rows = await pages([c]); return { metadata: { fromCache: false }, docs: rows.map(r => ({ id: last(r.path), exists: true, data: () => r.data })) } },
    onSnapshot: (fn, bad) => watch({ coll: c, fn, bad }),
  }),
};

/* ---------- receipts: private files, opened with links that stop working after an hour ---------- */
const links = new Map();
const assets = {
  async upload(b) {
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf' }[b.type];
    if (!ext) throw new Error('Choose a photo or a PDF file.');
    if (b.size > 10485760) throw new Error('This file is too big. The limit is 10 MB.');
    const id = home + '/' + crypto.randomUUID() + '.' + ext;
    /* The name is chosen here, so an entry can point to a photo that is still waiting on this phone. */
    try { if (apart()) throw trouble(); await sendFile(id, b, 20000) } catch (e) { if (!e.net) throw e; try { await hold('f:' + id, { file: id, blob: b, at: Date.now() }) } catch { throw new Error('The photo could not be kept. The phone may be full.') } flush() }
    return { id, contentType: b.type };
  },
  async delete(id) { if (held.has('f:' + id)) return unhold('f:' + id); const { error } = await sb.storage.from('receipts').remove([id]); if (error) throw error },
};
async function link(id) {
  const h = links.get(id); if (h && h.till > Date.now()) return h.url;
  const mine = held.get('f:' + id); if (mine) { const url = URL.createObjectURL(mine.blob); links.set(id, { url, till: Infinity }); return url }
  const { data, error } = await sb.storage.from('receipts').createSignedUrl(id, 3600); if (error) throw error;
  links.set(id, { url: data.signedUrl, till: Date.now() + 3e6 }); return data.signedUrl;
}
/* The receipt as a file, to send to a shop. */
cloud.file = async (id, name) => { const mine = held.get('f:' + id)?.blob, { data, error } = mine ? { data: mine } : await sb.storage.from('receipts').download(id); if (error) throw error; return new File([data], name + '.' + id.split('.').pop(), { type: data.type }) };
function fill() {
  for (const a of document.querySelectorAll('a[data-rc]:not([data-ok])')) {
    a.dataset.ok = 1;
    link(a.dataset.rc).then(u => { a.href = u; const i = a.querySelector('img'); if (i) i.src = u }, () => { a.textContent = 'This receipt can’t be opened now.' });
  }
}
new MutationObserver(fill).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- saving a file on the phone ---------- */
const downloads = {
  async save({ filename, data }) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: filename.endsWith('.csv') ? 'text/csv' : 'application/json' }));
    a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  },
};

/* The one function that runs on the server: invitations and notifications. */
async function family(body) { const { data, error } = await sb.functions.invoke('family', { body }); if (error) throw error; return data }
cloud.invite = async (kind, x = {}) => { const { code } = await family({ op: 'invite', kind, user: x.user, pocket: x.pocket }); if (!code) throw 0; return location.href.split('#')[0].split('?')[0] + '#join=' + code + (x.as ? '&as=' + encodeURIComponent(x.as) : '') };
/* A pocket is for a helper or a child. The family tells them things and switches their sign-in off. */
cloud.pocketTell = (pocket, text) => apart() || busy() ? laterTell({ tell: text, pocket }) : family({ op: 'pockettell', pocket, text }).catch(() => {});
cloud.pocketEnd = async pocket => { const r = await family({ op: 'pocketend', pocket }); if (r.problem) throw r.problem };

/* Proof of a gift to the developer, and the developer's thank-you. The two homes never see each other's records. */
cloud.support = gift => family({ op: 'support', gift });
cloud.thank = (id, text, name) => family({ op: 'thank', id, text, name });
/* Deletes this person's sign-in. The password is asked again, so a phone left open is not enough. */
cloud.leave = async (password, last) => {
  const { data: { user } = {} } = await sb.auth.getUser().catch(() => ({}));
  if (!user) throw 'Your account can’t be reached. Check your connection and try again.';
  const { error } = await sb.auth.signInWithPassword({ email: user.email, password }).catch(error => ({ error }));
  if (error) throw /invalid login/i.test(error.message) ? 'The password is not right.' : says(error);
  let r; try { r = await family({ op: 'leave', last }) } catch { throw 'Your account was not removed. Check your connection and try again.' }
  if (r.problem) throw r.problem;
  watchers.clear();
  const s = await push.sub().catch(() => null); await s?.unsubscribe().catch(() => {});
  await forget(true); await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  page('<h1 class="t">Your account is removed</h1><p>Thank you for tracing your money with Trac€. You can delete the app from this phone now.</p>');
};

/* ---------- notifications ---------- */
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const push = cloud.push = {
  can: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  blocked: () => push.can && Notification.permission === 'denied',
  async sub() { if (!push.can) return null; const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null },
  async isOn() { return !!(await push.sub()) && Notification.permission === 'granted' },
  async on() {
    if (await Notification.requestPermission() !== 'granted') throw 'Notifications are not allowed for this app. Allow them in the phone’s settings, then try again.';
    const { key } = await family({ op: 'key' }), r = await navigator.serviceWorker.ready;
    let s = await r.pushManager.getSubscription();
    if (s && localStorage['family-push'] !== key) { await s.unsubscribe(); s = null }
    s ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    try { await family({ op: 'on', sub: s.toJSON() }) } catch (e) { await s.unsubscribe().catch(() => {}); throw e }
    localStorage['family-push'] = key;
  },
  async off() { const s = await push.sub(); if (!s) return; await family({ op: 'off', endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe() },
  test: () => family({ op: 'test', text: 'Notifications work on this phone.' }),
};
/* Says how many phones were told. Saving never waits for this, and never fails because of it. */
const laterTell = v => hold('t:' + Date.now() + rand(), { ...v, at: Date.now() }).then(() => 0, () => 0);
cloud.tell = text => apart() || busy() ? laterTell({ tell: text }) : family({ op: 'tell', text }).then(r => r?.sent || 0, () => 0);

/* ---------- installing on the phone ---------- */
let prompt = null;
cloud.installed = () => matchMedia('(display-mode: standalone)').matches;
cloud.canInstall = () => !!prompt;
cloud.install = async () => { const p = prompt; if (!p) return false; prompt = null; p.prompt(); return (await p.userChoice).outcome === 'accepted' };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; cloud.oninstall?.() });
addEventListener('appinstalled', () => { prompt = null; cloud.oninstall?.() });

/* ---------- signing in and out ---------- */
const page = html => { $('nav').hidden = true; $('app').innerHTML = html };
const says = e => /invalid login/i.test(e?.message) ? 'The email or password is not right.' : e?.status === 429 ? 'Too many tries. Wait a few minutes, then try again.' : 'You could not be signed in. Check your connection and try again.';
function signIn() {
  page(`<div class="brand"><img src="icons/logo.svg" alt="" width="88" height="88"><h1>Trac€</h1></div><p>Sign in with the email and password that were set up for you.</p>
  <form id="si" class="panel stackf"><label>Email<input id="si_e" type="email" autocomplete="username" required></label><label>Password<input id="si_p" type="password" autocomplete="current-password" required></label>
  <p id="si_m" class="err" role="alert" hidden></p><button class="pri">Sign in</button></form>
  <p class="dim" style="margin-top:14px">You stay signed in on this phone. Forgot the password? Someone in your family can send you a link for a new one, from Settings.</p>`);
  return new Promise(ok => $('si').addEventListener('submit', async e => {
    e.preventDefault(); const b = e.target.querySelector('button'), m = $('si_m'); b.disabled = true; m.hidden = true;
    const { data, error } = await sb.auth.signInWithPassword({ email: $('si_e').value.trim(), password: $('si_p').value }).catch(error => ({ error }));
    if (!error) return page('<p class="dim">Opening your records…</p>'), ok(data.user.id);
    b.disabled = false; m.hidden = false; m.textContent = says(error);
  }));
}
/* Opening an invitation: choose an email and password, and the sign-in is made. */
async function welcome(code, inside) {
  const title = '<div class="brand"><img src="icons/logo.svg" alt="" width="88" height="88"><h1>Trac€</h1></div>', say = (t, b = 'Continue') => { page(`${title}<p>${t}</p><button id="si_a" class="pri">${b}</button>`); return new Promise(f => $('si_a').onclick = () => f(null)) };
  if (inside) return say('You are already signed in on this phone. To use this invitation, sign out first under Settings, then open the link again.');
  page(`${title}<p class="dim">Opening your invitation…</p>`);
  let look; for (;;) try { look = await family({ op: 'join', code }); break } catch { await say('The invitation can’t be opened. Check your connection.', 'Try again') }
  if (look.problem) return say(look.problem);
  const pw = look.kind === 'password', own = look.kind === 'pocket';
  page(`${title}<p>${pw ? 'Choose a new password.' : own ? 'You are invited to keep track of the money you are given and what you buy with it. Choose how you will sign in.' : look.kind === 'new' ? 'You are invited to keep your own records here, on your own or with your family. Nobody else can see them.' : 'You are invited to share the family’s records. Choose how you will sign in.'}</p>
  <form id="si" class="panel stackf">${pw ? '' : '<label>Email<input id="si_e" type="email" autocomplete="username" required></label>'}<label>New password, at least 8 characters<input id="si_p" type="password" autocomplete="new-password" minlength="8" required></label>
  <p id="si_m" class="err" role="alert" hidden></p><button class="pri">${pw ? 'Save the password' : 'Start'}</button></form>`);
  return new Promise(ok => $('si').addEventListener('submit', async e => {
    e.preventDefault(); const b = e.target.querySelector('button'), m = $('si_m'), password = $('si_p').value; b.disabled = true; m.hidden = true;
    const bad = t => { b.disabled = false; m.hidden = false; m.textContent = t };
    try {
      const r = await family({ op: 'join', code, email: $('si_e')?.value, password }); if (r.problem) return bad(r.problem);
      const { data, error } = await sb.auth.signInWithPassword({ email: r.email, password });
      page('<p class="dim">Opening your records…</p>'); ok(error ? null : data.user.id);
    } catch { bad('This did not go through. Check your connection and try again.') }
  }));
}
/* What waits to be sent is only cleared when someone signs out on purpose. */
async function forget(waiting) { out = true; uid = null; held.clear(); clearTimeout(keepT); store.clear(); links.clear(); for (const k of [ME, HOME, AS, 'family-push', 'family-tips', 'family-tips-off', 'family-copy', 'family-pocket', 'trace-drafts', 'trace-pocket-draft']) localStorage.removeItem(k); await local.clear(waiting) }
cloud.signOut = async () => { await push.off().catch(() => {}); await forget(true); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); location.reload() };
cloud.password = async p => { const { error } = await sb.auth.updateUser({ password: p }); if (error) throw error.code === 'weak_password' ? 'Choose a longer password.' : error.code === 'same_password' ? 'That is already your password.' : error.code === 'reauthentication_needed' ? 'Sign out, sign in again, then change it.' : 'The password was not changed. Check your connection and try again.' };

async function findHome(id) {
  const look = f => sb.from('members').select(f).eq('user_id', id).maybeSingle(); let r = await look('home,pocket,homes(owner)');
  /* A database that has not run the newest setup.sql has no pockets yet. */
  if (r.error?.code === '42703') r = await look('home,homes(owner)');
  const m = await ask(r); return m && { id: m.home, owner: !!m.homes?.owner, ...(m.pocket && { pocket: m.pocket }) }
}
/* A helper or child gets a page of their own instead of the app. The database gives them no records, so everything goes through the function. */
function openPocket() {
  cloud.pocket = async body => { const { data, error } = await sb.functions.invoke('family', { body: { op: 'pocket', ...body } }); if (error?.context?.status === 403) return { closed: true }; if (error) throw error; return data };
  const e = document.createElement('script'); e.src = 'pocket.js'; e.onerror = () => { e.remove(); page('<p>The app could not be opened. Check your connection.</p><button id="si_a" class="pri">Try again</button>'); $('si_a').onclick = openPocket }; document.head.append(e);
}
/* Opens with what is on the phone straight away when someone is already signed in, then checks with the database. */
const ready = (async () => {
  if (/YOUR-/.test(conf.url + conf.key)) { page('<div class="brand"><img src="icons/logo.svg" alt="" width="88" height="88"><h1>Trac€</h1></div><p>This copy of the app is not connected to a database yet. The steps are in the README file.</p>'); return new Promise(() => {}) }
  let id = localStorage[ME];
  const inv = new URLSearchParams(location.hash.slice(1));
  if (inv.get('join')) { history.replaceState(null, '', location.pathname); const got = await welcome(inv.get('join'), !!id); if (got) { id = got; localStorage[AS] = inv.get('as') || '' } }
  if (!localStorage[ME]) {
    const { data } = await sb.auth.getSession(); id ||= data.session?.user.id;
    for (;;) {
      id ||= await signIn();
      const h = await findHome(id).catch(() => false), ok = h === false ? null : !!h;
      if (ok) { localStorage[HOME] = JSON.stringify(h); break }
      if (ok === false) await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      page(`<div class="brand"><img src="icons/logo.svg" alt="" width="88" height="88"><h1>Trac€</h1></div><p>${ok === false ? 'This sign-in has no records of its own. Open the invitation link you were sent, or ask for a new one.' : 'The records can’t be reached. Check your connection.'}</p><button id="si_a" class="pri">Try again</button>`);
      await new Promise(f => $('si_a').onclick = f); if (ok === false) id = null;
    }
    localStorage[ME] = id;
  } else { const c = await local.get(); if (c?.uid === id) for (const [p, r] of c.docs) store.set(p, r) }
  const h = JSON.parse(localStorage[HOME]); uid = id; home = h.id; cloud.owner = h.owner;
  sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT' && !out) forget().then(() => location.reload()) });
  await readHeld().catch(() => {});
  /* Signed out for good while the app was closed, for example because the password was changed. */
  sb.auth.getSession().then(({ data, error }) => { if (!data.session && !error && !out) forget().then(() => location.reload()) });
  if (h.pocket) { openPocket(); return new Promise(() => {}) }
  listen(); refresh();
  addEventListener('online', refresh); addEventListener('offline', () => setLate(true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() });
  setInterval(() => { if (!document.hidden && navigator.onLine && (cloud.late || busy() || heldOf('t').length)) refresh() }, 30000);
})();

cloud.as = () => localStorage[AS] || ''; cloud.asDone = () => localStorage.removeItem(AS);
cloud.use = async n => { await ready; return { db, assets, downloads, user: { id: async () => uid } }[n] };
}
