/* What Trac€ says: tips worked out from a person's own records, and which help topic belongs to each page.
   No storage and no drawing happens here. app.js hands over its helpers in `k` and shows what comes back.

   How the tips are written: they look ahead, they are about this person's own figures, and they praise what
   went well. They never say how much is "left to spend", because seeing that number tends to make people
   spend more towards the end of a month. */
window.TRACE = (() => {
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);

/* Each tip: key (so it can be put away), head, text, and go: what its button does, as [action, value, id] steps. */
function tips(k) {
  const { money, sum, nice, addDays, step } = k, t = k.today(), month = t.slice(0, 7), dom = +t.slice(8), L = [];
  const wd = new Date(t + 'T12:00').getDay(), B = k.balances(), main = k.mainBank().id;
  const add = (rank, key, head, text, button, ...go) => L.push({ rank, key, head, text, button, go });
  const big = E => E.reduce((a, e) => e.amt > a.amt ? e : a), dayName = d => k.days(t, d) < 7 ? DAYS[new Date(d + 'T12:00').getDay()] : nice(d);

  /* Whether the banks can pay everything up to a date, counting income that is expected by then. */
  const cover = to => {
    const need = {}, inn = sum(k.comingIn([t, to])), share = k.split(inn, k.banks());
    for (const e of k.needIn([t, to])) { const b = e.bank || main; need[b] = (need[b] || 0) + e.amt }
    const now = [], after = [];
    for (const b in need) { const s = need[b] - Math.max(0, B[b] || 0); if (s > 0) now.push([b, s]); if (s > (share[b] || 0)) after.push([b, s - (share[b] || 0)]) }
    const say = l => and(l.map(([b, s]) => `${k.bank(b).name} is ${money(s)} short`));
    return !now.length ? 'Your banks already hold enough for it, so all you have to do is leave that money alone.' : !after.length ? `${say(now)} today, but the income you expect by then covers it.` : `${say(after)}${inn ? ', even after the income you expect' : ''}. Better to know now than on the day.`;
  };

  /* ---------- this month, next week, the next few days ---------- */
  const end = step(t, 0, 'end'), M = k.needIn([t, end]);
  if (dom <= 6 && M.length) {
    const b = big(M), ev = k.everyday(t.slice(0, 4), k.days(t, end) + 1);
    add(100, 'month:' + month, 'A new month', `${MONTHS[+month.slice(5) - 1]} needs ${money(sum(M))}. The biggest is ${b.name}, ${money(b.amt)}${b.date < t ? ', and it is late' : ' on ' + nice(b.date)}.${ev ? ` Your budget adds about ${money(ev)} for everyday things.` : ''} ${cover(end)}`, 'See the whole month', ['nd', month], ['need']);
  }
  const mon = addDays(t, (8 - wd) % 7 || 7), sun = addDays(mon, 6), W = k.needIn([mon, sun]);
  if ((wd === 0 || wd >= 4) && W.length) {
    const b = big(W);
    add(95, 'week:' + mon, 'Looking ahead', `Next week needs ${money(sum(W))}${W.length > 1 ? `, and ${b.name} is the biggest at ${money(b.amt)}` : ` for ${b.name}`}. ${cover(sun)}`, 'See what is due', ['nd', 'w2'], ['need']);
  }
  const N = k.needIn([t, addDays(t, 6)]);
  if (wd >= 1 && wd <= 3 && N.length) {
    const b = N.find(e => e.date >= t) || N[0];
    add(90, 'days:' + mon, 'This week', `The next 7 days need ${money(sum(N))}. ${b.date < t ? `${b.name} is already late` : `First up is ${b.name}, ${money(b.amt)} ${b.date === t ? 'today' : 'on ' + dayName(b.date)}`}. ${cover(addDays(t, 6))}`, 'See what is due', ['nd', 'w1'], ['need']);
  }
  const I = k.comingIn([t, addDays(t, 6)]).filter(e => e.date >= t)[0];
  if (I && k.banks().length > 1) {
    const s = k.split(I.amt, k.banks()), l = k.banks().filter(b => !b.main && s[b.id] > 0);
    if (l.length) add(80, 'inc:' + I.id + I.date, 'Money on the way', `${I.name} should bring ${money(I.amt)} ${I.date === t ? 'today' : 'on ' + dayName(I.date)}. ${money(I.amt - s[main])} of it goes to ${l.length > 3 ? l.length + ' banks' : and(l.map(b => b.name))} first, and ${money(s[main])} stays for ${k.bank(main).name}. Plan with the second number, not the first.`, 'See what it must cover', ['nd', 'm1'], ['need']);
  }

  /* ---------- pledges, goals and debts ---------- */
  const P = k.plansOf('pledge').map(p => ({ p, x: k.pledgeList(p).find(x => x.left) })).filter(o => o.x && o.x.date > addDays(t, 6) && o.x.date <= addDays(t, 45)).sort((a, b) => a.x.date < b.x.date ? -1 : 1)[0];
  if (P) {
    const n = k.days(t, P.x.date), w = Math.floor(n / 7), b = k.bank(P.p.bank), has = Math.max(0, B[b.id] || 0), miss = P.x.left - has;
    add(85, 'pledge:' + P.p.id + P.x.date, 'A promise coming up', `Your pledge for ${P.p.name} is next: ${money(P.x.left)} on ${nice(P.x.date)}, ${n} days from now. ${miss <= 0 ? `${b.name} already holds enough for it.` : w > 1 ? `${b.name} holds ${money(has)}, so about ${money(Math.ceil(miss / w / 100) * 100)} a week gets you there.` : `${b.name} holds ${money(has)}, so ${money(miss)} is still to find.`}`, 'Open the pledge', ['pledge', '', P.p.id]);
  }
  const G = k.plansOf('goal').map(g => ({ g, p: k.goalPace(g) })).filter(o => o.p.left > 0).sort((a, b) => a.g.due < b.g.due ? -1 : 1);
  const slow = G.find(o => o.p.still > 0), good = G.find(o => !o.p.still && k.goalGot(o.g) > 0);
  if (slow && dom >= 7) add(70, 'goal:' + slow.g.id + month, 'One step closer', `${slow.g.name} still needs ${money(slow.p.still)} this month to be ready by ${nice(slow.g.due)}. A little now is easier than a lot at the end.`, 'Put money in', ['goal', '', slow.g.id]);
  if (good) add(58, 'good:' + good.g.id + month, 'Well done', `This month’s part of ${good.g.name} is in. That makes ${money(k.goalGot(good.g))} of ${money(good.g.amt)}. Keep that pace and it is yours by ${nice(good.g.due)}.`, 'See the goal', ['goal', '', good.g.id]);
  const D = k.debts().filter(x => x.left && x.d.dir === 'owe' && x.d.itype === 'pctm' && +x.d.int > 0).sort((a, b) => b.d.int - a.d.int)[0];
  if (D) add(66, 'debt:' + D.t.id + month, 'Worth a look', `The money from ${D.d.who} costs about ${money(Math.round(D.t.amt * D.d.int / 100))} in interest each month. When there is something extra, this is a good place to send it.`, 'Open the debt', ['debt', '', D.t.id]);

  /* ---------- the cheapest way to pay, from the charges people have set ---------- */
  const away = k.places().filter(a => a.type !== 'cash');
  if (k.payCost && away.length) {
    const amt = 10000, ways = away.map(a => ({ a, l: k.PAY.map(([v]) => ({ v, c: k.payCost(amt, a.id, v) })).filter(x => x.c != null).sort((x, y) => x.c - y.c) })).filter(o => o.l.length > 1 && o.l.at(-1).c > o.l[0].c);
    const w = ways.sort((x, y) => (y.l.at(-1).c - y.l[0].c) - (x.l.at(-1).c - x.l[0].c))[0];
    if (w) {
      const nm = x => k.payName(x.v, w.a.id), [best, ...rest] = w.l;
      add(64, 'cheap:' + w.a.id, 'Did you know?', `From ${w.a.name}, paying ${money(amt)} costs ${best.c ? money(best.c) : 'nothing'} with “${nm(best)}”. With ${and(rest.map(x => `“${nm(x)}” it is ${money(x.c)}`))}. Same shopping, and up to ${money(rest.at(-1).c - best.c)} stays with you.`, 'See your charges', ['tab', 'set'], ['sect', 'kept']);
    } else if (!ways.length && away.some(a => k.PAY.some(([v]) => k.payCost(amt, a.id, v) == null)))
      add(50, 'charges', 'Did you know?', `Swiping, sending and withdrawing can each cost something different. Fill in what ${away[0].name} charges, and Trac€ shows you the cheapest way to pay.`, 'Fill in the charges', ['tab', 'set'], ['sect', 'kept']);
  }
  const fees = k.all().filter(e => e.kind === 'out' && e.date.startsWith(month) && (e.feeOf || e.cat === 'fees')), F = sum(fees);
  if (F >= 200 && fees.length > 2) add(56, 'fees:' + month, 'Worth a look', `Charges have taken ${money(F)} this month, a little at a time over ${fees.length} payments. At this pace that is about ${money(Math.round(F / dom * 365 / 100) * 100)} in a year.`, 'See them', ['catd', month, 'fees']);

  /* ---------- how spending is going ---------- */
  const past = [1, 2, 3].map(i => step(month + '-01', -i, 'month').slice(0, 7)), exp = k.all().filter(k.isExp), top = e => k.catTop(e.cat)?.id || 'other';
  const had = past.filter(m => exp.some(e => e.date.startsWith(m)));
  if (had.length > 1) {
    const before = exp.filter(e => had.some(m => e.date.startsWith(m))), usual = k.group(before, top), now = k.group(exp.filter(e => e.date.startsWith(month)), top);
    const up = Object.keys(now).filter(c => c !== 'fees').map(c => ({ c, v: now[c], u: (usual[c] || 0) / had.length })).filter(x => x.u > 0 && x.v > x.u * 1.2 && x.v - x.u > 1000).sort((a, b) => (b.v - b.u) - (a.v - a.u))[0];
    if (up) add(75, 'up:' + up.c + month, 'Worth a look', `${k.cat(up.c)?.name || 'Other'} has reached ${money(up.v)} this month. A usual month is about ${money(Math.round(up.u / 100) * 100)}. If you planned it, all good. If not, the entries will show you where it went.`, 'See the entries', ['catd', month, up.c]);
    if (dom <= 12 && had.length > 2 && had[0] === past[0]) {
      const last = sum(before.filter(e => e.date.startsWith(past[0]))), rest = (sum(before) - last) / (had.length - 1), less = Math.round(rest - last);
      if (less > rest * .05) add(78, 'less:' + month, 'Well done', `You spent ${money(Math.round(less / 100) * 100)} less in ${MONTHS[+past[0].slice(5) - 1]} than in the two months before it. Give that money a job, such as a goal, before it finds one by itself.`, 'See your goals', ['pv', 'goal']);
    }
    const each = Math.round(sum(before) / had.length / 100) * 100;
    if (each > 0) add(30, 'cushion', 'A soft landing', `A month of expenses is about ${money(each)} for you. Keeping that much aside means one bad month stays one bad month. Start with a tenth of it, ${money(Math.round(each / 1000) * 100)}.`, 'Make it a goal', ['plan', 'goal']);
  }
  const lost = sum(exp.filter(e => e.date.startsWith(t.slice(0, 4)) && e.cat === 'unexp'));
  if (lost > 0) add(54, 'lost:' + month, 'Follow the trail', `${money(lost)} went missing this year without a story. Counting the money once a week keeps the trail short enough to follow.`, 'Count the money', ['count']);
  const lastAt = k.S.tx.reduce((a, e) => e.date > a && e.date <= t ? e.date : a, '');
  if (lastAt && k.days(lastAt, t) >= 3) add(88, 'quiet:' + lastAt, 'The trail went quiet', `Nothing has been recorded since ${nice(lastAt)}. Think back to the taxi, the bread, the airtime. Small cash payments are the first ones people forget.`, 'Add one now', ['add']);

  /* ---------- getting more out of the app ---------- */
  if (!k.plansOf('rec').length) add(60, 'nobills', 'Give Trac€ something to follow', 'Add your rent, electricity and other bills once. After that you hear what each week and month needs before it arrives.', 'Add a bill', ['plan', 'rec']);
  const ny = String(+t.slice(0, 4) + 1);
  if (+t.slice(5, 7) >= 11 && !k.S.bud[ny] && exp.length > 20) add(62, 'budget:' + ny, 'Looking ahead', `${ny} has no budget yet. Trac€ can start one from what you really spent this year, and you only change what will be different.`, 'Start the budget', ['tab', 'year'], ['plan2', 'budget']);

  const E = [
    ['first', 'Save first', 'Money saved on the day it arrives stays saved. Money saved at the end of the month is whatever is left. The split already does the first kind for you.'],
    ['list', 'Before the shop', 'Write the list and the most you will pay before you leave home. What is not on the list has to earn its place.'],
    ['twelve', 'Times twelve', `Small monthly costs hide well. ${money(1500)} a month is ${money(18000)} a year. Pick one and ask if you would pay the yearly price today.`],
    ['wait', 'Sleep on it', 'If you did not plan to buy it, wait one day. If you still want it tomorrow, it was a real wish. Often it was only a good shop window.'],
    ['kilo', 'Bigger is not always cheaper', 'Compare the price for one kilogram or one litre, not for the packet. The big one does not always win.'],
    ['yearly', 'No surprises', 'Licences and school fees come back every year, so they are not emergencies. Put them on the calendar and keep a part of them each month.'],
    ['now', 'Leave a trace', 'Record a payment before the phone goes back into your pocket. It takes seconds now and guesswork later.'],
    ['proof', 'Keep the proof', 'A receipt fades and gets lost. A photo of it does neither, and it can save you when something breaks under guarantee.'],
  ], doy = k.days(t.slice(0, 4) + '-01-01', t);
  for (let i = 0; i < 2; i++) { const [key, head, text] = E[(doy + i) % E.length]; add(20 - i, 'e:' + key, head, text) }
  return L.sort((a, b) => b.rank - a.rank);
}

/* ---------- the help page: topics, each with questions and answers ---------- */
/* Which help topic opens from each page. The answers are in help.js. */
const TOPIC = { home: 'home', todo: 'home', money: 'split', list: 'list', cal: 'plans', need: 'plans', debt: 'debts', pledge: 'giving', goal: 'giving', own: 'assets', day: 'day', look: 'phone', year: 'year', split: 'split', kept: 'charges', cats: 'cats', people: 'together', pockets: 'pockets', news: 'together', phone: 'phone', import: 'data', back: 'data', reset: 'data', support: 'about' };
return { tips, TOPIC };
})();
