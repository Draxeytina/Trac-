/* Tells people when a new version of the app is on their phone, and changes to it with one tap.
   A new version downloads by itself and then waits (sw.js), so the open app never mixes old and new files. Someone who
   does not tap gets it the next time the app is closed fully and opened again.
   What is new comes from updates.json: the card lists the lines that the open version's own copy does not have.
   This file does not need app.js to have started, so an update can still repair a version that doesn't open. */
{
const sw = navigator.serviceWorker, box = document.getElementById('upd');
const EVERY = 60 * 60e3, DONE = 'trace-updated', SHOWN = 4;
let reg = null, next = null, looked = Date.now(), mine = null, busy = false, watch = 0;

const lines = l => Array.isArray(l) ? l.flatMap(x => x.new || []) : [];
const own = () => mine ??= fetch('updates.json').then(r => r.json()).then(lines).catch(() => []);
/* The waiting version answers with its own copy of the list. */
const theirs = w => new Promise(ok => {
  const c = new MessageChannel(); setTimeout(() => ok([]), 3000);
  c.port1.onmessage = e => ok(lines(e.data)); w.postMessage('updates', [c.port2]);
});

/* Changing version opens the page again, so it waits for anything typed, open or being saved. */
function calm() {
  if (document.querySelector('dialog[open]') || document.getElementById('si') || document.getElementById('si_a')) return false;
  if (document.activeElement?.matches('input:not([type=checkbox]),select,textarea')) return false;
  /* A closed window keeps its old fields, which don't matter. Only the chat keeps a half-written message for later. */
  if ([...document.querySelectorAll('main input:not([type=checkbox],[type=search]),#chi')].some(i => i.value !== i.defaultValue)) return false;
  try { return !(S.busy || S.dirty || S.set?.setup) } catch { return true }
}
const show = () => { box.hidden = !calm() };

function draw(news) {
  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e };
  const h = el('h3', 'A new version of Trac€ is ready'), list = document.createElement('ul'), row = el('div', '', 'row'), now = el('button', 'Update now', 'pri'), later = el('button', 'Later', 'fit');
  list.append(...news.slice(0, SHOWN).map(t => el('li', t)));
  if (news.length > SHOWN) list.append(el('li', `And ${news.length - SHOWN} more`));
  now.onclick = () => change(now); later.onclick = () => { clearInterval(watch); watch = 0; box.hidden = true };
  row.append(now, later);
  box.replaceChildren(h, news.length ? list : el('p', 'It has small fixes.'), row);
}
async function offer(w) {
  if (!w || w === next) return;
  next = w; const [a, b] = await Promise.all([own(), theirs(w)]);
  if (w !== next) return;
  draw(b.filter(t => !a.includes(t)));
  clearInterval(watch); watch = setInterval(() => { if (!busy) show() }, 1000); show();
}
function change(b) {
  busy = true; b.disabled = true; b.textContent = 'Updating';
  try { sessionStorage[DONE] = 1 } catch {}
  /* Another window may have changed the version already. Then there is nothing to wait for. */
  if (!reg?.waiting) return location.reload();
  reg.waiting.postMessage('update'); setTimeout(() => location.reload(), 8000);
}

if (sw) {
  let had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (busy) location.reload(); had = true });
  own();
  sw.register('sw.js').then(r => {
    reg = r; if (r.waiting && had) offer(r.waiting);
    const follow = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && had) offer(w) });
    follow(r.installing); r.addEventListener('updatefound', () => follow(r.installing));
    /* An installed app can stay open for days, so it also looks for a new version by itself. */
    const look = () => { if (!document.hidden && Date.now() - looked >= EVERY) { looked = Date.now(); r.update().catch(() => {}) } };
    document.addEventListener('visibilitychange', look); setInterval(look, EVERY / 4);
  }).catch(() => {});
}
try { if (sessionStorage[DONE]) { delete sessionStorage[DONE]; toast('Trac€ is up to date') } } catch {}
}
