/* What a helper or a child sees: the money they hold, what they bought and what they asked for.
   cloud.js loads this instead of the family's records, which the database never gives to a pocket. Everything here comes
   from one place, cloud.pocket(), and the function on the server decides what is in it (usePocket).
   Buttons use data-pk, so they never meet the ones in app.js. */
{
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const KEEP = 'family-pocket', MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), today = () => iso(new Date());
const nice = d => { const [y, m, x] = d.split('-'); return d === today() ? 'Today' : +x + ' ' + MON[m - 1] + (y === today().slice(0, 4) ? '' : ' ' + y) };
const clock = at => { const d = new Date(at); return `${nice(iso(d))}, ${pad(d.getHours())}:${pad(d.getMinutes())}` };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10).padEnd(8, '0');
let V = null, tab = 'all', more = 40, page = 'home', late = false, photos = [], sending = '', open = null, pushOn = null, hq = '', T = 0;
/* V is what the page shows: what the server said last (B), with what still waits on this phone added. */
let B = null, queued = [];
try { B = JSON.parse(localStorage[KEEP] || 'null') } catch {}
function build() {
  queued = cloud.held.all().filter(q => !B?.list.some(e => e.id === q.id) && !B?.wants.some(w => w.id === q.id));
  const at = q => new Date(q.at).toISOString(), buys = queued.filter(q => q.body.do === 'buy'), asks = queued.filter(q => q.body.do === 'ask');
  V = B && { ...B, has: B.has - buys.reduce((a, q) => a + q.body.amt, 0),
    list: [...buys.reverse().map(q => ({ id: q.id, t: 'out', amt: -q.body.amt, desc: q.body.text, date: q.body.date, place: q.body.place, cat: B.cats.find(c => c.id === q.body.cat)?.name || '', photos: 0, kept: q.body.photos.length, wait: q.bad || 1 })), ...B.list].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0),
    wants: [...asks.reverse().map(q => ({ id: q.id, amt: q.body.amt, why: q.body.text, at: at(q), wait: q.bad || 1 })), ...B.wants] };
}
build();

const money = c => { const a = Math.abs(c), s = (a % 100 ? (a / 100).toFixed(2) : String(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (c < 0 ? '-' : '') + (V?.cur || '$') + s };
const cents = v => { const s = String(v).trim().replace(/^[^\d.-]+/, ''), n = Number(/^\d+,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/[, ]/g, '')); return s && isFinite(n) ? Math.round(n * 100) : NaN };
const M = c => `<span class="num ${c < 0 ? 'neg' : ''}">${esc(money(c))}</span>`;
const toast = m => { $('toast').textContent = m; clearTimeout(T); T = setTimeout(() => $('toast').textContent = '', 6000) };
const val = i => $(i)?.value.trim() ?? '';

/* ---------- pages ---------- */
const waiting = () => V.wants.filter(w => !w.ans && !w.closed);
const title = e => e.t === 'out' ? e.desc : e.t === 'in' ? (e.amt < 0 ? 'Money taken back' : 'Money received') : e.amt < 0 ? 'Missing cash' : 'Cash corrected';
const row = e => `<button class="strip" data-pk="entry" data-v="${esc(e.id)}"><span>${esc(title(e))}</span><span class="num">${e.amt > 0 ? '+' : ''}${esc(money(e.amt))}</span><small>${esc([e.t === 'in' && e.from && (e.amt < 0 ? 'By ' : 'From ') + e.from, e.cat, e.place, (e.photos || e.kept) && 'Photo kept', e.wait && (e.wait === 1 ? 'Waiting to be sent' : 'Could not be sent'), e.talk?.length && (e.talk.length === 1 ? '1 message' : e.talk.length + ' messages')].filter(Boolean).join(' · '))}</small></button>`;
const answer = w => w.wait ? w.wait === 1 ? 'Waiting to be sent' : 'Could not be sent: ' + w.wait : w.closed ? 'Cancelled' : !w.ans ? 'Waiting for an answer' : w.ans === 'no' ? `${w.by || 'Your family'} said no` : `${w.by || 'Your family'} gave ${w.ans === 'part' ? money(w.got) + ' of it' : money(w.got)}`;
const wantRow = w => `<div class="strip"><span>${esc(w.why || 'More money')}</span>${M(w.amt)}<small>${esc(answer(w))} · ${esc(clock(w.at))}</small>${w.note ? `<p>“${esc(w.note)}”</p>` : ''}${!w.ans && !w.closed ? `<button class="fit" data-pk="${w.wait ? 'unwait' : 'cancel'}" data-v="${esc(w.id)}" style="grid-column:1/-1;justify-self:start">Cancel this request</button>` : ''}</div>`;
function home() {
  const L = V.list.filter(e => tab === 'all' || (tab === 'out' ? e.t === 'out' : e.t === 'in')), m = today().slice(0, 7);
  const spent = -V.list.filter(e => e.t === 'out' && e.date.startsWith(m)).reduce((a, e) => a + e.amt, 0);
  let h = '', d = '';
  for (const e of L.slice(0, more)) { if (e.date !== d) { h += `${d ? '</div>' : ''}<p class="day">${esc(nice(e.date))}</p><div class="strips">`; d = e.date } h += row(e) }
  return `<section class="hero"><div class="row"><p style="margin:0">Hello ${esc(V.name)}</p><button class="bell fit" data-pk="menu" aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>
    <h1 class="big">${esc(money(Math.abs(V.has)))}</h1><p class="dim" style="margin:6px 0 0">${V.has < 0 ? 'is owed to you, because you used your own money.' : 'is what you have now.'}</p></section>
  <div class="row" style="margin:12px 0"><button class="pri" data-pk="buy">I bought something</button><button data-pk="ask">Ask for money</button></div>
  ${waiting().length ? `<h2>Waiting for an answer</h2><div class="strips">${waiting().map(wantRow).join('')}</div>` : ''}
  <h2>History</h2>${spent ? `<p class="dim">You spent ${esc(money(spent))} this month.</p>` : ''}
  <div class="seg">${[['all', 'All'], ['out', 'Bought'], ['in', 'Received'], ['ask', 'Requests']].map(([k, n]) => `<button data-pk="tab" data-v="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div>
  ${tab === 'ask' ? (V.wants.length ? `<div class="strips" style="margin-top:12px">${V.wants.map(wantRow).join('')}</div>` : '<p class="dim" style="margin-top:14px">You have not asked for money yet.</p>')
    : h ? h + '</div>' + (L.length > more ? '<button data-pk="more" style="width:100%;margin-top:12px">Show more</button>' : '') : '<p class="dim" style="margin-top:14px">Nothing here yet.</p>'}`;
}
const back = t => `<div class="back"><button data-pk="go" data-v="${page === 'menu' ? 'home' : 'menu'}">Back</button><h2>${t}</h2></div>`;
const menuRow = (k, t, s, x = 'go') => `<button class="strip menu" data-pk="${x}" data-v="${k}"><span>${t}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg><small>${s}</small></button>`;
const PAGES = {
  home,
  menu: () => `${back('Menu')}<div class="strips">${menuRow('', 'Count my cash', 'See if it agrees with the app', 'count')}${menuRow('phone', 'This phone', 'Install, notifications, password, sign out')}${menuRow('help', 'Help', 'How things work here')}</div>`,
  phone: () => `${back('This phone')}<div class="stackf">
    ${cloud.installed() ? '' : `<div class="panel stackf"><h3>Install the app</h3>${cloud.canInstall() ? '<button class="pri" data-pk="install">Install on this phone</button>' : '<p style="margin:0">In Chrome, open the menu with the three dots and tap “Add to Home screen”, then Install.</p>'}</div>`}
    <div class="panel stackf"><h3>Notifications</h3>${!cloud.push.can ? '<p style="margin:0">This browser can’t show notifications. Install the app with Chrome, then look here again.</p>' : cloud.push.blocked() ? '<p style="margin:0">Notifications are blocked. Open the phone’s settings, then Apps, find this app or Chrome, and allow notifications.</p>' : pushOn == null ? '<p class="dim" style="margin:0">Checking…</p>' : pushOn ? '<p style="margin:0">On. This phone tells you when you get money, an answer or a message.</p><button data-pk="pushoff">Turn off</button>' : '<p style="margin:0">Know at once when you get money or an answer.</p><button data-pk="pushon">Turn on notifications</button>'}</div>
    <div class="panel stackf"><h3>Dark or light</h3><div class="seg">${[['', 'As my phone'], ['light', 'Light'], ['dark', 'Dark']].map(([k, n]) => `<button data-pk="theme" data-v="${k}" aria-pressed="${THEME.get() === k}">${n}</button>`).join('')}</div></div>
    <div class="panel stackf"><h3>Password</h3><label>New password, at least 8 characters<input id="q_pw" type="password" autocomplete="new-password"></label><button data-pk="newpw">Change password</button></div>
    <button data-pk="signout">Sign out of this phone</button><button class="warn" data-pk="leave">Remove my sign-in</button></div>`,
  help: () => `${back('Help')}<input id="q_find" type="search" placeholder="Type a word" aria-label="Search for an answer" value="${esc(hq)}"><div id="q_qa" class="panel" style="margin-top:12px">${answers()}</div>`,
};
/* The answers for someone with a pocket. They only speak about what is on these pages. Button names between “ ” are checked by tools/check-help.mjs. */
const HELP = [
  ['How do I record something I bought?', 'Tap “I bought something”. Type the amount and what you bought, add a photo of the receipt if you have one, and tap Save. The amount comes off your money.', 'spend shop purchase add enter'],
  ['How do I ask for more money?', 'Tap “Ask for money” and type the amount. If it is for one thing, such as vegetables, write that too. Leave it empty if your money is just running low. You see the answer under Requests.', 'request top up low finished petty cash'],
  ['What happens after I ask?', 'Your family can give all of it, give a part, or say no. When they say yes, the amount is added to your money here. They still have to hand you the cash or send it.', 'approve answer wait partial refuse'],
  ['How do I cancel a request?', 'Tap “Cancel this request” under it. You can do that until someone has answered.', 'stop remove mistake'],
  ['Can I use my own money?', 'Your family decides that. If it is allowed, record what you bought as usual. The top of the page then shows how much is owed to you, and you can tap “Ask for money” to get it back.', 'overspend more than owe paid back refund'],
  ['I typed something wrong. How do I fix it?', 'Tap the entry, then “Take back this entry”, and record it again. You can do that for one day. After that, write a message under the entry and ask your family to correct it.', 'delete change edit undo mistake'],
  ['How do I add a photo of the receipt?', 'Tap “I bought something”, then “Add a photo”. You can add up to 3. A photo can’t be added later, so take it before you save.', 'picture slip camera proof'],
  ['I pressed Back before I saved. Is it lost?', 'No. Tap “I bought something” again and what you typed is still there, with your photos. Tap “Start again” if you don’t want it.', 'unfinished half draft closed by mistake camera'],
  ['Someone asked me about something I bought. Where do I answer?', 'Tap the entry. The messages are at the end. Write your answer and tap Send.', 'message comment reply question'],
  ['What is “Count my cash” for?', 'Count the money in your hand and type it in. The app tells you if it agrees. If it does not, your family is told, so you can sort it out together.', 'missing check difference balance'],
  ['What can my family see?', 'Everything you record here: what you bought, the photos, your requests, your counts and your messages.', 'privacy private who'],
  ['What can I see?', 'Only your own money, what you bought, what you were given and what you asked for. You can’t see the family’s other money or their chat.', 'privacy private accounts'],
  ['How do I get notifications?', 'Open the menu at the top, then This phone, and tap “Turn on notifications”.', 'alert sound push'],
  ['I forgot my password.', 'Ask your family for a new password link. They find it in your pocket, in their app.', 'login sign in reset'],
  ['It says there is no connection.', 'You can still record what you buy, with a photo, and ask for money. It says “Waiting to be sent” and goes by itself when there is a connection and the app is open. Counting your cash and writing messages need a connection.', 'offline internet data'],
];
function answers() {
  const w = hq.toLowerCase().match(/[a-z0-9]{2,}/g) || [], L = HELP.map(x => [x, w.filter(k => x.join(' ').toLowerCase().includes(k)).length]).filter(x => !w.length || x[1]).sort((a, b) => b[1] - a[1]);
  return L.map(([[q, a]]) => `<details class="qa"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('') || '<p class="dim" style="margin:0">No answer has those words. Try another word, such as “photo”.</p>';
}
const busyTyping = () => $('app').contains(document.activeElement) && document.activeElement.matches('input');
function draw(force) {
  if (!V) { if (late) $('app').innerHTML = `<div class="brand"><img src="icons/logo.svg" alt="" width="88" height="88"><h1>Trac€</h1></div><p>Your money can’t be reached yet. Check your connection. This page keeps trying.</p>`; return }
  if (!force && busyTyping()) return;
  $('nav').hidden = true;
  $('app').innerHTML = (late ? '<p class="err">No connection. You can still record what you buy and ask for money. It is sent when the connection is back.</p>' : '') + PAGES[page]();
}

/* ---------- windows ---------- */
const ERR = '<p id="q_err" class="err" role="alert" hidden></p>';
function show(title, body, id = null) { open = id; sending = newId(); $('dlg').innerHTML = `<div class="dh row"><h3 id="dt">${esc(title)}</h3><button class="fit" data-pk="close">Close</button></div><div class="db stackf">${body}</div>`; if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0 }
const close = () => { open = null; if ($('dlg').open) $('dlg').close(); draw() };
const fail = m => { const e = $('q_err'); if (!e) return toast(m); e.hidden = !m; e.textContent = m; if (m) e.scrollIntoView({ block: 'center' }) };
const AMT = v => `<label>Amount<input id="q_amt" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(v || '')}" style="font-size:28px;min-height:58px"></label>`;
/* What was typed is kept on this phone until it is saved, in case of a mistaken Back. */
const HALF = 'trace-pocket-draft', half = () => { try { return JSON.parse(localStorage[HALF] || 'null') } catch { return null } }, halfDone = () => { photos = []; localStorage.removeItem(HALF) };
function keepHalf() {
  if (!$('q_ph') || !$('dlg').open) return; const d = { v: ['q_amt', 'q_what', 'q_cat', 'q_place', 'q_date'].map(i => [i, val(i)]), photos };
  if (!val('q_amt') && !val('q_what') && !val('q_place') && !photos.length) return localStorage.removeItem(HALF);
  try { localStorage[HALF] = JSON.stringify(d) } catch { try { localStorage[HALF] = JSON.stringify({ ...d, photos: [] }) } catch {} }
}
function buyWin() {
  const d = half(); photos = d?.photos || [];
  show('I bought something', `${d ? '<div class="note row"><span>This is what you had not saved yet.</span><button class="fit" data-pk="afresh">Start again</button></div>' : ''}${AMT()}<label>What did you buy?<input id="q_what" autocomplete="off" maxlength="200" placeholder="Bread"></label>${V.cats.length ? `<label>What kind of thing is it?<select id="q_cat"><option value="">Choose</option>${V.cats.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}<option value="other">Something else</option></select></label>` : ''}
  <label>Shop (if you want)<input id="q_place" autocomplete="off" maxlength="80"></label><label>Date<input id="q_date" type="date" max="${today()}" value="${today()}"></label>
  <label class="filebtn">Add a photo<input id="q_photo" type="file" accept="image/*"></label><div id="q_ph" class="thumbs"></div><p id="q_note" class="note" hidden></p>${ERR}<button class="pri" data-pk="savebuy">Save</button>`);
  for (const [i, v] of d?.v || []) if ($(i) && ($(i).tagName !== 'SELECT' || [...$(i).options].some(o => o.value === v))) $(i).value = v;
  drawPhotos(); buyNote();
  $('q_amt').focus();
}
/* Says before saving that their own money is in it. */
function buyNote() { const n = $('q_note'); if (!n) return; const a = cents(val('q_amt')), h = Math.max(0, V.has); n.hidden = !(a > h); n.textContent = V.own ? `You have ${money(h)}, so ${money(a - h)} of this is your own money. The app will show that it is owed to you.` : `You have ${money(h)}. Ask for money before you buy this.` }
function entryWin(id) {
  const e = V.list.find(x => x.id === id); if (!e) return close();
  if (e.wait) return show(title(e), `<div><div class="big">${esc(money(Math.abs(e.amt)))}</div><small>${esc([nice(e.date), e.cat, e.place, e.kept && 'photo kept'].filter(Boolean).join(' · '))}</small></div><p class="note">${e.wait === 1 ? 'This is saved on this phone. It is sent by itself when there is a connection and the app is open.' : 'This could not be sent. ' + esc(e.wait)}</p>${e.wait === 1 ? '' : '<button class="pri" data-pk="resend">Try again</button>'}<button class="warn" data-pk="unwait" data-v="${esc(e.id)}">Remove it</button>`, id);
  show(title(e), `<div><div class="big">${esc(money(Math.abs(e.amt)))}</div><small>${esc([nice(e.date), e.t === 'in' && e.from && (e.amt < 0 ? 'by ' : 'from ') + e.from, e.cat, e.place].filter(Boolean).join(' · '))}</small></div>
  ${e.photos ? `<div class="proof stackf">${Array.from({ length: e.photos }, (_, i) => `<button data-pk="photo" data-v="${i}">Show the photo${e.photos > 1 ? ' ' + (i + 1) : ''}</button>`).join('')}</div>` : ''}
  ${e.t === 'out' ? `<h3>Messages</h3><div id="q_talk" class="stackf">${talk(e)}</div><div class="row"><input id="q_msg" maxlength="200" autocomplete="off" placeholder="Write to your family" aria-label="Write to your family"><button class="fit" data-pk="reply">Send</button></div>` : ''}${ERR}${e.undo ? '<button class="warn" data-pk="undo">Take back this entry</button>' : ''}`, id);
}
const talk = e => (e.talk || []).map(c => `<div class="cmt${c.by ? '' : ' mine'}"><small>${esc(c.by || 'You')} · ${esc(clock(c.at))}</small><p>${esc(c.text)}</p></div>`).join('') || '<p class="dim" style="margin:0">None yet.</p>';
/* A photo is made small before it is sent, so it goes through on a slow connection. */
async function small(file) {
  const b = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72);
}
const drawPhotos = () => { $('q_ph').innerHTML = photos.map((p, i) => `<div><img alt="Photo ${i + 1}" src="${p}"><button data-pk="rmphoto" data-v="${i}" style="padding:4px 8px;margin-top:4px">Remove</button></div>`).join('') };

/* ---------- reading and saving ---------- */
function gone() {
  localStorage.removeItem(KEEP); V = B = null; clearInterval(beat); if ($('dlg').open) $('dlg').close();
  $('app').innerHTML = `<div class="brand"><img src="icons/logo.svg" alt="" width="88" height="88"><h1>Trac€</h1></div><p>Your access was switched off. Ask your family if you think this is a mistake.</p><button class="pri" data-pk="out">Sign out</button>`;
}
function take(r) {
  if (r.closed) { gone(); return false }
  if (!Array.isArray(r.list)) return false;
  B = r; late = false; build(); try { localStorage[KEEP] = JSON.stringify({ ...r, list: r.list.slice(0, 100) }) } catch {}
  draw(); if (open && $('q_talk')) { const e = V.list.find(x => x.id === open); if (e) $('q_talk').innerHTML = talk(e) }
  return true;
}
let reading = false;
async function read() { if (reading || document.hidden) return; reading = true; try { if (take(await cloud.pocket({ do: 'view' }))) await sendKept() } catch { if (!late) { late = true; draw() } } reading = false }
/* What was saved without a connection goes in the order it was made. Something that is refused stays, with the reason. */
async function sendKept(again) {
  for (const q of cloud.held.all()) if (again || !q.bad) {
    const r = await cloud.pocket(q.body); if (r.closed) return take(r); if (r.error) throw 0;
    if (r.problem) await cloud.held.put(q.id, { at: q.at, body: q.body, bad: r.problem }); else { await cloud.held.drop(q.id); take(r) }
  }
  build(); draw();
}
/* Sends one thing. The same id goes along when it is tried again, so it is never saved twice. */
async function send(b, body, done) {
  fail(''); b.disabled = true;
  try {
    const keep = /^(buy|ask)$/.test(body.do);
    let r; try { if (keep && (late || !navigator.onLine)) throw { net: true }; r = await cloud.pocket(body) } catch (x) { if (!keep || !cloud.isNet(x)) throw x; await cloud.held.put(body.id, { body }); late = true; build(); done?.(true); b.disabled = false; return }
    if (r.problem) throw r.problem; if (r.error) throw 0; if (take(r)) done?.() } catch (x) { fail(typeof x === 'string' ? x : 'This was not saved. Check your connection and try again.') }
  b.disabled = false;
}
const sure = (b, t) => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = t; return false };
const pushState = () => cloud.push.isOn().then(v => { pushOn = v; if (page === 'phone') draw() }, () => {});
const KEPT = 'Saved on this phone. It is sent when the connection is back.';
const act = {
  close, tab: v => { tab = v; more = 40; draw(true) }, more: () => { more += 60; draw(true) }, menu: () => act.go('menu'),
  go: v => { page = v; hq = ''; if (v === 'phone') pushState(); scrollTo(0, 0); draw(true) },
  buy: buyWin, afresh: () => { halfDone(); buyWin() }, entry: entryWin,
  ask: () => show('Ask for money', `${AMT(V.has < 0 ? String(-V.has / 100) : '')}<label>What is it for? (if you want)<input id="q_what" autocomplete="off" maxlength="200" placeholder="Vegetables"></label><small>Leave it empty if your money is just running low.</small>${ERR}<button class="pri" data-pk="saveask">Send the request</button>`),
  count: () => show('Count my cash', `<p>Count the money you hold and type it here. The app then compares it with ${esc(money(Math.max(0, V.has)))}.</p>${AMT()}${ERR}<button class="pri" data-pk="savecount">Save the count</button>`),
  savebuy: (v, b) => { const amt = cents(val('q_amt')), text = val('q_what'); if (!(amt > 0)) return fail('Enter the amount.'); if (!text) return fail('Say what you bought.'); if ($('q_cat') && !val('q_cat')) return fail('Choose what kind of thing it is.'); if (!val('q_date')) return fail('Choose the date.');
    if (V.own === false && amt > Math.max(0, V.has)) return fail(`You have ${money(Math.max(0, V.has))}, so this can’t be more than that. Ask for money first.`);
    send(b, { do: 'buy', id: sending, amt, text, cat: val('q_cat'), place: val('q_place'), date: val('q_date'), photos: photos.map(p => p.slice(p.indexOf(',') + 1)) }, kept => { halfDone(); close(); toast(kept ? KEPT : 'Saved') }) },
  saveask: (v, b) => { const amt = cents(val('q_amt')); if (!(amt > 0)) return fail('Enter how much you need.'); send(b, { do: 'ask', id: sending, amt, text: val('q_what') }, kept => { close(); toast(kept ? KEPT : 'Your request was sent') }) },
  savecount: (v, b) => { const amt = cents(val('q_amt')); if (!(amt >= 0)) return fail('Enter how much cash you have. It can be 0.'); const d = amt - Math.max(0, V.has); send(b, { do: 'count', id: sending, amt }, () => { close(); toast(d ? `That is ${money(Math.abs(d))} ${d < 0 ? 'less' : 'more'} than the app says. Your family was told.` : 'It agrees with the app. Well done!') }) },
  unwait: async (v, b) => { if (!sure(b, 'Tap again to remove it')) return; await cloud.held.drop(v).catch(() => {}); build(); close() },
  resend: async (v, b) => { b.disabled = true; try { await sendKept(true); close() } catch { b.disabled = false; toast('There is no connection yet.') } },
  cancel: (v, b) => { if (sure(b, 'Tap again to cancel it')) send(b, { do: 'cancel', id: v }, () => toast('Cancelled')) },
  undo: (v, b) => { if (sure(b, 'Tap again to take it back')) send(b, { do: 'undo', id: open }, () => { close(); toast('Taken back') }) },
  reply: (v, b) => { const text = val('q_msg'); if (!text) return $('q_msg').focus(); send(b, { do: 'reply', id: open, msg: sending, text }, () => { $('q_msg').value = ''; sending = newId() }) },
  photo: async (v, b) => { b.disabled = true; try { const r = await cloud.pocket({ do: 'photo', id: open, i: +v }); if (!r.url) throw 0; const i = new Image(); i.alt = 'Receipt'; i.src = r.url; b.replaceWith(i) } catch { b.disabled = false; fail('The photo can’t be opened now. Check your connection and try again.') } },
  rmphoto: v => { photos.splice(+v, 1); drawPhotos(); keepHalf() },
  theme: v => { THEME.set(v); draw(true) }, install: () => cloud.install().then(() => draw(true)),
  pushon: async (v, b) => { b.disabled = true; try { await cloud.push.on(); toast('Notifications are on') } catch (x) { toast(typeof x === 'string' ? x : 'Notifications were not turned on. Check your connection and try again.') } pushState() },
  pushoff: async (v, b) => { b.disabled = true; await cloud.push.off().catch(() => {}); pushState() },
  newpw: async (v, b) => { const p = $('q_pw').value; if (p.length < 8) return toast('Use at least 8 characters.'); b.disabled = true; try { await cloud.password(p); $('q_pw').value = ''; toast('Password changed') } catch (x) { toast(x) } b.disabled = false },
  signout: (v, b) => { if (sure(b, queued.length ? 'Something is not sent yet. Tap again to lose it and sign out' : 'Tap again to sign out')) { b.disabled = true; cloud.signOut() } }, out: () => cloud.signOut(),
  leave: () => show('Remove my sign-in', `<p>You will not be able to open this page any more. Your family keeps what you recorded.</p><label>Your password<input id="q_lpw" type="password" autocomplete="current-password"></label>${ERR}<button class="warn" data-pk="doleave">Remove my sign-in</button>`),
  doleave: async (v, b) => { if (!val('q_lpw')) return fail('Type your password.'); b.disabled = true; clearInterval(beat); try { await cloud.leave($('q_lpw').value, false); $('dlg').close() } catch (x) { b.disabled = false; beat = setInterval(read, 30000); fail(typeof x === 'string' ? x : 'It was not removed. Check your connection and try again.') } },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-pk]'); if (b && !b.disabled) act[b.dataset.pk]?.(b.dataset.v, b) });
document.addEventListener('input', e => { if (e.target.id === 'q_amt') buyNote(); if (/^q_(amt|what|cat|place|date)$/.test(e.target.id)) keepHalf(); if (e.target.id === 'q_find') { hq = e.target.value; $('q_qa').innerHTML = answers() } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'q_msg') { e.preventDefault(); document.querySelector('[data-pk=reply]').click() } });
document.addEventListener('change', async e => {
  const t = e.target; if (t.id !== 'q_photo' || !t.files.length) return; const f = t.files[0]; t.value = ''; fail('');
  if (photos.length >= 3) return fail('Three photos are the most for one entry.');
  try { const p = await small(f); if (!$('q_ph')) return; photos.push(p); drawPhotos(); keepHalf() } catch { fail('This photo can’t be used. Try another one.') }
});
cloud.oninstall = () => { if (page === 'phone') draw() };
/* A tap on a notification opens this page, and there is something new to read. */
navigator.serviceWorker?.addEventListener('message', read);
if (/^#(news|chat)$/.test(location.hash)) history.replaceState(null, '', location.pathname);
document.addEventListener('visibilitychange', read); addEventListener('online', read);
let beat = setInterval(read, 30000);
draw(true); read();
}
