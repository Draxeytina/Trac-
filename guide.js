/* What Trac€ says: tips worked out from a person's own records, and the answers on the help page.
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
/* Asked during setup and again later, so these stand under two topics. */
const BILLS_Q = ['Where do I put recurring expenses, such as rent?', 'During setup, under “Which bills come back?”. Later, open Plans and choose “Add a bill”. Give the amount, the next date and how often it comes back. If this month’s is still unpaid, use its date, and it shows as due or late. No money leaves your banks until you record the payment.'];
const PLEDGE_Q = ['I have pledges I haven’t fulfilled. How do I add them?', 'Add each one under “Debts, pledges and goals” during setup, or later under Plans. For a fixed total, enter the whole pledge and what you have already given, and the app follows the rest. For one that repeats, choose the first date you have not given for yet, and the missed ones show as late. No money leaves your banks until you tap the pledge and record what you give.'];
const HELP = [
  ['start', 'Setting up', [
    ['I received income before I started. How do I add it?', 'Under “How much do you have now?”, type only what you still have today, in each place where you keep it. Then choose to share it by your percentages. It is split just like new income, tithe included. If you have already tithed or split it, choose to type each bank, and enter what is left in each one.'],
    ['Can that earlier income show with its own date?', 'Yes. Leave that money out of “How much do you have now?”. When the setup is finished, record it with Add as income on the date you received it, then record what you have already spent from it. Choose one way or the other, because doing both counts the money twice.'],
    PLEDGE_Q,
    BILLS_Q,
    ['Why is there already a cash place for each person?', 'The app makes one from each name you type, plus “Cash at home”, so it can tell whose cash is whose. They show where the money really is, not who owns it. Tap one to rename or remove it, and add your bank accounts and wallets beside them.'],
    ['I borrowed or lent money before I started. How do I add it?', 'Under “Debts, pledges and goals”, add who it is, the full amount and what has been paid back so far. Leave the bank on “None”, because that money is already part of what you counted.'],
    ['What if I make a mistake or don’t know an amount yet?', 'Carry on. Back takes you to the step before, and what you saved stays. After the setup, Settings holds your banks, places, categories and names, Plans holds bills, pledges, goals and debts, and “Count the money” on Home corrects what you have.']]],
  ['home', 'The Home page', [
    ['What is the big amount at the top?', 'All the money you have recorded, in every bank and place together. Money set aside for goals is part of it. Money you expect but have not received is not.'],
    ['Why is the same money shown twice?', '“Where the money is” tells you which pocket, account or wallet it sits in. “What it is for” tells you what it is meant for, such as tithe, savings or expenses. It is one amount seen from two sides, so both lists add up to the same total.'],
    ['Where do the tips come from?', 'From your own records: your bills, pledges, goals, charges and past months. They are worked out in the app and are not sent to anyone. Tap “Next tip” for another, or “Got it” to put one away for two weeks. You can turn tips off at the bottom of this page.'],
    ['What does “Has no place yet” mean?', 'You have money in your split banks, but the app does not know whether it is cash, in an account or in a wallet. Tap “Say where it is” and type what each place really holds.']]],
  ['list', 'Adding income and spending', [
    ['How do I record something?', 'Tap Add in the middle of the bar below. Choose Spent or Income, type the amount, say what it was, and save. For spending you also choose which split bank pays and where the money comes from.'],
    ['Can the app read my receipt?', 'Yes. Add a photo of the receipt, then tap the button to read it. The reading happens on your phone and it can make mistakes, so check the amount before you save. The first time, it downloads about 5 MB.'],
    ['I made a mistake. Can I change it?', 'Yes. Open Entries, tap the entry, change it and save, or delete it. The balances correct themselves.'],
    ['What if a bank does not have enough?', 'A split bank can’t go below zero. The app offers to borrow the missing part from another bank and reminds you to put it back. Or record the income first.'],
    ['Can I add entries without a connection?', 'You can open the app and look at everything. Saving needs a connection, and the app tells you when something was not saved.'],
    ['Can I bring in old records?', 'Yes. Under Settings, Bring in past records, download the template, fill it in with Google Sheets or Excel, save it as CSV and import it. You check everything before it is saved, and you can undo it.']]],
  ['split', 'Split banks', [
    ['What is a split bank?', 'An envelope for one purpose, such as tithe, savings or seeds. Each income is shared into them by your percentages. It is not an account at a real bank.'],
    ['How is income split?', 'Shares of “the full income” come off first. Shares of “what is left” come off what remains after that. The bank that keeps the rest gets everything else. Settings, Split banks, shows how 1,000 would be shared.'],
    ['Can I change the percentages later?', 'Yes, at any time, and also add or remove banks. New income follows the new percentages. Money already in the banks stays where it is until you choose to share it again.'],
    ['Can I move money from one split bank to another?', 'Yes. On Home, tap “Move money between split banks”. The bank that gave the money then shows how much it is short and what it should hold by your percentages.'],
    ['What can I do about a bank that is short?', 'Three things. Put the money back when you can. Change the percentages so that it fits how you really live. Or let it go, and the bank starts fresh with the next income.'],
    ['What is an invoice in the app?', 'For a bank such as tithe, each income makes a small invoice so you can see what is due. Paying from that bank settles the oldest one first.']]],
  ['charges', 'Accounts, wallets and charges', [
    ['How do I add a bank account or wallet?', 'Settings, Where money is kept. Add each account, wallet or cash place, with what it charges for a swipe, a withdrawal and a transfer.'],
    ['Which kind of payment should I choose?', 'Choose Swipe when you pay by card in a shop, Transfer when you send money, and Cash withdrawal when you take cash out. Wallets say Pay a merchant, Send money and Cash out. The app then takes off the right charge.'],
    ['Why do charges matter so much?', 'Swiping, transferring and withdrawing can each cost a different amount for the same shopping. When your charges are filled in, the app takes them off and can tell you which way is cheapest.'],
    ['What is IMTT?', 'A government tax on electronic transfers in Zimbabwe. You enter the rate once, under Settings, Where money is kept, and the app adds it to transfers only. The rate can change, so check it with your bank or wallet.'],
    ['How do I remove an account or wallet I no longer use?', 'Settings, Where money is kept. Tap it, then use the button at the end. Its money and past entries move to a place you choose, so nothing is lost.'],
    ['The app and my account do not agree.', 'Tap “Count the money” on Home and type what each place really holds. The app shows the difference and lets you record it as missing cash, or leave it until you find it. A charge that was not recorded is a common reason.']]],
  ['plans', 'Bills, pledges, goals and debts', [
    BILLS_Q,
    PLEDGE_Q,
    ['How do I see what I need for next week or next month?', 'Open Plans and tap “What we need”, or tap it on Home. Choose a number of weeks, a month or a date. It counts unpaid bills, pledges and debts, late ones included.'],
    ['What is “Income coming”?', 'Money you expect, such as a salary or a customer who will pay. It stays out of your banks until you mark it as received, so you never plan with money you don’t have.'],
    ['How do goals work?', 'Say what you want, what it costs and by when. The app tells you how much to put in each month, and keeps that money apart until you buy it.'],
    ['Is borrowed money counted as income?', 'No. Money you borrow or lend, and paying it back, is kept under Debts. It is not split and not counted as earnings or spending.'],
    ['What are Assets?', 'Things you bought and kept, with the receipt, serial number and guarantee. If something breaks, you can send all of it to the shop from there.']]],
  ['year', 'The year and the budget', [
    ['How do I make a budget?', 'Open Year, then Budget. It starts from your own monthly averages. Change what will be different and save.'],
    ['Can I see one month or one person?', 'Yes. On Year, tap a month in the chart. If you share the app, choose a person at the top.'],
    ['Can I use the figures somewhere else?', 'Yes. Settings, Back up, downloads all entries as a file that opens in Google Sheets or Excel.']]],
  ['family', 'Family and privacy', [
    ['How do I add a family member?', 'Settings, People and money sign, Add a family member. Type their name and send them the link. It works once, for one week. They choose their own email and password.'],
    ['Who can see my records?', 'You and the people you invited into your home in the app. Other people who use Trac€ can’t see them. The person who runs this copy of Trac€ looks after the database, so they are technically able to open it, as with any online service.'],
    ['Does Trac€ have my bank password or PIN?', 'No, and it never asks. Trac€ is a record book. It is not connected to your bank or wallet and it can’t move real money. If anyone asks for your PIN in the name of Trac€, do not give it.'],
    ['How do I remove my account?', 'Settings, This phone, Remove my account. If others share your home, the records stay with them and only your sign-in is deleted. If you are the only one, everything is deleted for good, so save a full copy first if you may want it.'],
    ['Can I use it on my own?', 'Yes. During setup choose “Just me”. You can add someone later.']]],
  ['together', 'Doing it together', [
    ['Where do I see what the others did?', 'Tap the bell at the top of Home. It lists new entries, comments, day plans, locks and requests. A number on the bell counts what is new. To hear about them while the app is closed, turn on notifications under Settings, This phone.'],
    ['How do I comment on something?', 'Open the spending, income, bill, pledge, goal, debt or day plan. The comments are at the end of the window. The others get a notification and can answer there, or tap Like.'],
    ['What does locking money do?', 'A locked split bank must keep at least the amount you set. To go below that, someone asks for an amount and another person in your home has to allow it. Tap a split bank on Home, then “Lock money in this bank”.'],
    ['How do I use locked money?', 'Tap the split bank and choose “Ask to use some”, or record the payment and tap the button that asks. Once the other person allows it, record the payment as usual. The permission covers that amount only.'],
    ['Who can change a lock?', 'Anyone can raise it. To lower it or take it off, another person has to agree. A lock needs two people who have both signed in. If only one is left, the lock holds nothing back.'],
    ['Does a lock stop money at my real bank?', 'No. It is an agreement inside Trac€. It can’t hold money in your account or wallet.'],
    ['What is a plan for the day?', 'A short list of what you expect to spend. The others see it and can like it or comment. No money moves until you tap a line and record it, and then the plan shows what you really spent.']]],
  ['phone', 'Your phone', [
    ['How do I install it?', 'Open the app in Chrome, then Settings, This phone. If there is no install button, open Chrome’s menu with the three dots and choose “Add to Home screen”.'],
    ['How do I get notifications?', 'Settings, This phone, Turn on notifications, on each phone. Then send a test to see that it works.'],
    ['I forgot my password.', 'Ask someone in your home to open Settings, People, and send you a link for a new password. If you use the app alone, ask the person who invited you.'],
    ['I have a new phone.', 'Open the same address on it and sign in with your email and password. Your records are kept online. Sign out on the old phone.'],
    ['Should I save a copy?', 'Yes, once a month, under Settings, Back up. It holds everything except the receipt photos.']]],
  ['about', 'About Trac€', [
    ['Why is it called Trac€?', 'It comes from “trace”, because it traces where your money goes. The € is part of the name. It does not mean that the app counts in euros.'],
    ['Which currencies can I use?', 'One for now. You choose its sign under Settings, People and money sign, and every amount is in that currency. More currencies are on the way. Until then, change other money into your main currency before you type it in.'],
    ['Does changing the money sign convert my amounts?', 'No. It only changes the sign in front of them.'],
    ['Does it cost anything?', 'No. If it helps you, you can support the developer under Settings, Support Trac€. Nothing in the app is locked if you don’t.'],
    ['Is this financial advice?', 'No. The tips are reminders and arithmetic from your own records. Big decisions deserve a conversation with someone you trust.']]],
];
/* Which topic opens from each page. */
const TOPIC = { home: 'home', list: 'list', plans: 'plans', need: 'plans', year: 'year', split: 'split', kept: 'charges', people: 'family', news: 'together', phone: 'phone', import: 'list' };
return { tips, HELP, TOPIC };
})();
