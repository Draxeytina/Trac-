/* The knowledge base: instructions for everything the app does, and the search that finds them.
   app.js loads this file the first time someone opens help, so it costs nothing until then.

   One answer is { q: question, a: text, s: steps, n: note after the steps, k: other words people may search for, go: where the button leads }.
   Words between “ ” that name a button must be the button's exact words. tools/check-help.mjs compares them with the app.
   ~we~, ~our~ and ~us~ become I, my and me for someone who uses the app alone, as everywhere in the app. */
window.HELP = (() => {
const bills = { q: 'Where do I put recurring expenses, such as rent?', k: 'repeat regular monthly standing order subscription school fees electricity zesa internet add bill calendar', go: 'plans:cal',
  s: ['During the setup, use the step “Which bills come back?”. Later, open Plans, then Calendar.', 'Tap “Add a bill”.', 'Type what it is and the amount, and choose the bank and category.', 'Choose how often it comes back and the next date it is due.', 'Tap Save.'],
  n: 'It then shows on the calendar, and on Home when it is due. If this month’s is still unpaid, use its date. No money leaves your banks until you record the payment.' };
const pledges = { q: 'I have pledges I haven’t fulfilled. How do I add them?', k: 'church partnership promise arrears behind unpaid old outstanding vow', go: 'plans:pledge',
  s: ['During the setup, use the step “Debts, pledges and goals”. Later, open Plans, then Pledges, and tap “Add a pledge”.', 'For a fixed total, enter the whole pledge, and what you have already given.', 'For one that repeats, choose the first date you have not given for yet. The missed ones then show as late.', 'Tap Save.'],
  n: 'No money leaves your banks until you tap the pledge and record what you give.' };

const TOPICS = [
  ['start', 'Setting up', [
    { q: 'How do I start using Trac€?', k: 'begin first time new get started guide setup wizard steps',
      s: ['Open the link you were sent and choose your email and password.', 'Tap “Set it up”.', 'Answer the seven steps: who uses it, how income is split, where you keep money, how much you have now, what you spend on, which bills come back, and your debts, pledges and goals.', 'Tap Next after each step and Finish at the end.'],
      n: 'You can leave a step as it is and change it later.' },
    { q: 'I received income before I started. How do I add it?', k: 'earlier old previous money already had opening balance starting initial tithe split',
      s: ['Go to the step “How much do you have now?”.', 'Type only what you still have today, in each place where you keep it.', 'Choose to share it by your percentages. It is split just like new income, tithe included.', 'If you have already tithed or split it, choose “I will type each bank” and enter what is left in each one.'] },
    { q: 'Can that earlier income show with its own date?', k: 'backdate past income date before count twice',
      s: ['Leave that money out of “How much do you have now?”.', 'Finish the setup.', 'Tap Add, choose “Received”, and record it on the date you received it.', 'Record what you have already spent from it.'],
      n: 'Choose one way or the other. Doing both counts the money twice.' },
    pledges, bills,
    { q: 'Why is there already a cash place for each person?', k: 'cash with preset default names place cash at home',
      a: 'The app makes one from each name you type, plus “Cash at home”, so it can tell whose cash is whose. They show where the money really is, not who owns it. Tap one to rename or remove it, and add your bank accounts and wallets beside them.' },
    { q: 'I borrowed or lent money before I started. How do I add it?', k: 'old debt loan existing owe before',
      s: ['During the setup, use the step “Debts, pledges and goals”. Later, open Plans, then Debts.', 'Choose “Money ~we~ owe” or “Money owed to ~us~”.', 'Type who it is, the full amount, and what has been paid back so far.', 'For the bank, choose “None, it is from before ~we~ used the app”, because that money is already part of what you counted.', 'Tap Save.'], go: 'plans:debt' },
    { q: 'What if I make a mistake or don’t know an amount yet?', k: 'skip wrong back change setup later unsure',
      a: 'Carry on. Back takes you to the step before, and what you saved stays. After the setup, Settings holds your banks, places, categories and names, Plans holds bills, pledges, goals and debts, and “Count the money” on Home corrects what you have.' },
    { q: 'Can I do the setup again?', k: 'restart redo begin again fresh start over', a: 'Yes. Under Settings, Reset the app, choose “Start from scratch”. The app keeps a copy first, so you can bring everything back.', go: 'set:reset' }]],

  ['home', 'The Home page', [
    { q: 'What is the big amount at the top?', k: 'total balance all our money wealth', a: 'All the money you have recorded, in every bank and place together. Money set aside for goals is part of it. Money you expect but have not received is not.', go: 'home' },
    { q: 'Why is the same money shown twice?', k: 'double duplicate where it is what it is for two lists', a: '“Where the money is” tells you which pocket, account or wallet it sits in. “What it is for” tells you what it is meant for, such as tithe, savings or expenses. It is one amount seen from two sides, so both lists add up to the same total.' },
    { q: 'What does “You can really spend” mean?', k: 'usable available after charges real spendable', a: 'What you could pay out after your bank and wallet charges are taken off. The app uses the highest charge you have set for each place, so the real figure is never lower. If some money is locked, the line below says how much of it that is.' },
    { q: 'What does “Has no place yet” mean?', k: 'not sorted unsorted missing location', s: ['Your split banks hold money, but the app does not know whether it is cash, in an account or in a wallet.', 'On Home, tap “Say where it is”.', 'Type what each place really holds and save the count.'], go: 'act:count' },
    { q: 'Where do the tips come from?', k: 'advice hints suggestions card private', a: 'From your own records: your bills, pledges, goals, charges and past months. They are worked out in the app and are not sent to anyone. Tap “Next tip” for another, or “Got it” to put one away for two weeks.' },
    { q: 'How do I turn the tips off or on?', k: 'hide stop disable tips advice', a: 'At the bottom of the page Settings, Help and questions, untick “Show tips on Home on this phone”. Tick it again to bring them back.', go: 'set:help' },
    { q: 'What does “Due soon” show?', k: 'coming up late upcoming reminders', a: 'Bills, pledges, debts and expected income of the next two weeks, and anything late. Tap one to record it. The full list is under Plans, Calendar.', go: 'plans:cal' },
    { q: 'How do I see how much was spent today or this week?', k: 'spending daily weekly summary total spent end of day', a: 'Scroll down on Home to Spending. It shows today, this week and this month, and how much of the month’s budget is used if you saved a budget.', go: 'home' }]],

  ['list', 'Adding income and spending', [
    { q: 'How do I record spending?', k: 'add expense payment bought paid purchase money out enter expenditure groceries airtime fuel shop shopping', go: 'act:add',
      s: ['Tap Add in the bar with the page names.', 'Leave “Spent” chosen and type the amount.', 'Say what it was for.', 'Choose where the money came from and how it left, such as a swipe or a transfer.', 'Choose the split bank it is for, and a category.', 'Tap Save.'] },
    { q: 'How do I record income?', k: 'add salary received earnings wage payment in money in got paid deposit', go: 'act:income',
      s: ['Tap Add, then “Received”.', 'Type the amount and where it came from.', 'Choose where the money went in, such as cash or your bank account.', 'Look at how it will be split, and tap Save.'], n: 'It is shared between your split banks by itself.' },
    { q: 'How do I put a whole income into one bank?', k: 'not split all into one gift designated', s: ['Tap Add, then “Received”, and fill in the amount.', 'Under “Where it goes”, choose the bank that gets all of it instead of “Split between the banks”.', 'Tap Save.'], go: 'act:income' },
    { q: 'How do I add a receipt?', k: 'receit reciept photo proof picture attach evidence invoice slip upload camera', go: 'act:add',
      s: ['While adding an entry, tap “Take a photo” or “Choose a file”.', 'Wait until the picture shows.', 'Tap Save.'], n: 'For an entry you already saved, open it under Entries and add the photo there. Photos and PDF files up to 10 MB work.' },
    { q: 'Can the app read my receipt?', k: 'scan ocr fill in automatically reader', s: ['Tap Add and take a photo of the receipt.', 'Tap “Fill in from this receipt”.', 'Check the amount, the shop and the date, because the reader can make mistakes.', 'Fill in the rest and save.'], n: 'The reading happens on your phone. The first time, it downloads about 5 MB.', go: 'act:add' },
    { q: 'How do I change or correct an entry?', k: 'edit fix mistake wrong amount update modify', s: ['Open Entries and tap the entry.', 'Change what is wrong.', 'Tap Save. The balances correct themselves.'], n: 'You can change the entries you recorded yourself. For someone else’s entry, write a comment and let them correct it.', go: 'list' },
    { q: 'How do I delete an entry?', k: 'remove erase cancel undo duplicate', s: ['Open Entries and tap the entry.', 'Tap “Delete this entry” at the end, and tap again to confirm.'], n: 'The money goes back to where it was before the entry. You can delete the entries you recorded yourself.', go: 'list' },
    { q: 'Why can’t I change someone else’s entry?', k: 'edit another person spouse only recorder not allowed locked read see view permission', a: 'Only the person who recorded an entry can change or delete it. You can see everything about it, like it, and write a comment if something is not right. What counts is who typed the entry, not the name chosen under Who.', n: 'If that person has not joined yet or has left your home, anyone can correct it. Imported entries can also be corrected by anyone.', go: 'list' },
    { q: 'How do I find an old entry?', k: 'search filter look for history month person category transactions', s: ['Open Entries.', 'Type a word, a shop or a category in Search.', 'Or choose a month, a person, a bank or a category from the lists.'], go: 'list' },
    { q: 'How do I see which payments have no receipt?', k: 'missing receipt without proof', a: 'Open Entries and tick “Only those missing a receipt”. The box shows when a payment from a bank that needs receipts has none.', go: 'list' },
    { q: 'What if a bank does not have enough?', k: 'insufficient short not enough below zero negative borrow another bank', a: 'A split bank can’t go below zero. The app offers to borrow the missing part from another bank and reminds you to put it back. Or record the income first.' },
    { q: 'How do I record money I borrowed or lent?', k: 'loan debt lend friend', s: ['Tap Add and choose “Spent” or “Received”.', 'Under “What kind of money is it?”, choose “Lent, it will come back” or “Borrowed, ~we~ must return it”.', 'Fill in who it is and when it is due.', 'Tap Save.'], go: 'plans:debt' },
    { q: 'Can I add entries without a connection?', k: 'offline internet data network no signal', a: 'You can open the app and look at everything. Saving needs a connection, and the app tells you when something was not saved.' },
    { q: 'How do I tell someone about an entry on WhatsApp?', k: 'share message notify spouse send', a: 'After you save an entry, tap the WhatsApp button. It opens a ready message with the amount, the bank and what is left. The number comes from Settings, People and money sign. The button shows when you share the app with someone.', go: 'set:people' }]],

  ['split', 'Split banks', [
    { q: 'What is a split bank?', k: 'envelope pot jar budget bank meaning', a: 'An envelope for one purpose, such as tithe, savings or seeds. Each income is shared into them by your percentages. It is not an account at a real bank.' },
    { q: 'How is income split?', k: 'percentage share calculation tithe offerings formula', a: 'Shares of “The full income” come off first. Shares of “What is left after the first share” come off what remains after that. The bank that keeps the rest gets everything else. Settings, Split banks and percentages, shows how 1,000 would be shared.', go: 'set:split' },
    { q: 'How do I change the percentages?', k: 'edit percent split adjust tithe 10%', s: ['Open Settings, then Split banks and percentages.', 'Tap the bank.', 'Type the new percent and look at the example below it.', 'Tap Save.'], n: 'New income follows the new percentages. The money already in the banks stays where it is until you choose to share it again.', go: 'set:split' },
    { q: 'How do I add a split bank?', k: 'new envelope create savings emergency', s: ['Open Settings, then Split banks and percentages.', 'Tap “Add a bank”.', 'Type its name and percent, and choose what it is taken from.', 'Tick “Make an invoice for each income” if you want to see what is due, as with tithe.', 'Tap Save.'], go: 'set:split' },
    { q: 'How do I rename or remove a split bank?', k: 'delete close envelope', s: ['Open Settings, then Split banks and percentages.', 'Tap the bank and change its name, or scroll down to “Remove this bank”.', 'Choose which bank gets its money and past entries.', 'Tap the remove button twice.'], n: 'A locked bank can’t be removed until the lock is off. The bank that keeps the rest can be renamed but not removed.', go: 'set:split' },
    { q: 'How do I move money from one split bank to another?', k: 'transfer shift between envelopes reallocate', s: ['On Home, tap “Move money between split banks”.', 'Choose the two banks and the amount.', 'Add a date to put it back, if you know it.', 'Tap “Move it”.'], n: 'The bank that gave the money then shows how much it is short. This does not move real money between accounts.', go: 'act:shift' },
    { q: 'What can I do about a bank that is short?', k: 'deficit owes shortfall put back repay settle let go', s: ['On Home, tap the line under “To put back in ~our~ banks”.', 'Put the money back when you can, with “Put it back”.', 'Or tap “Change the percentages” so that they fit how you really live.', 'Or tap “Let it go”, and the bank starts fresh with the next income.'], go: 'home' },
    { q: 'How do I correct what the banks hold?', k: 'reconcile balance wrong adjust fix share again reset amounts', s: ['Open Settings, then Split banks and percentages.', 'Tap “Reconcile banks”.', 'Type what each bank should hold, or tap “Share the total by ~our~ percentages”.', 'Tap “Save bank amounts”.'], go: 'act:recon' },
    { q: 'What is an invoice in the app?', k: 'tithe bill due owed open invoice', a: 'For a bank such as tithe, each income makes a small invoice so you can see what is due. Paying from that bank settles the oldest one first. Tap the bank on Home to see them all.', go: 'home' },
    { q: 'How do I pay my tithe?', k: 'church ten percent offering give pay invoice', s: ['On Home, tap the pay button beside the tithe that is due, or tap the tithe bank and record a payment.', 'Check the amount, which is filled in with what is due.', 'Choose where the money comes from.', 'Add a photo of the receipt.', 'Tap Save.'], go: 'home' },
    { q: 'How do I make a bank ask for a receipt?', k: 'proof required payments need', s: ['Open Settings, then Split banks and percentages.', 'Tap the bank and tick “Payments need a receipt”.', 'Tap Save.'], go: 'set:split' }]],

  ['charges', 'Accounts, wallets and charges', [
    { q: 'How do I add a bank account or wallet?', k: 'ecocash innbucks cbz stanbic onemoney new account place cash mobile money', s: ['Open Settings, then Where money is kept.', 'Tap “Add a bank account, wallet or cash place”.', 'Choose what it is and type its name.', 'Enter what it charges for a swipe, a withdrawal and a transfer.', 'Tap Save.'], go: 'set:kept' },
    { q: 'How do I move money between my accounts, or take out cash?', k: 'transfer withdraw atm cash out deposit ecocash bank to wallet', s: ['On Home, or under Settings, Where money is kept, tap “Move money”.', 'Choose where it comes from, how it leaves and where it goes.', 'Type the amount that arrives. The app adds the charge.', 'Tap “Move it”.'], n: 'This records what you did. Trac€ can’t move real money.', go: 'act:xfer' },
    { q: 'How do I count my money and correct the balances?', k: 'count cash check balance does not match missing difference reconcile account wrong', s: ['On Home, or under Settings, Where money is kept, tap “Count the money”.', 'Type what each place really holds.', 'If there is a difference, choose what should happen to it.', 'Tap “Save the count”.'], n: 'You can record a shortage as missing cash, or leave it until you find it. A charge that was not recorded is a common reason.', go: 'act:count' },
    { q: 'I counted more money than the app shows.', k: 'extra income found count surplus record too much', s: ['Tap “Count the money” and type what each place really holds.', 'Under the difference, leave “It is income, record it now”.', 'Tap Next, say where it came from, and save. The count is saved with it.'], n: 'It is shared between your split banks like any other income. If it is not income, choose to add it to the bank that keeps the rest.', go: 'act:count' },
    { q: 'Which kind of payment should I choose?', k: 'swipe pos transfer withdrawal merchant send money cash out type', a: 'Choose “Swipe (POS)” when you pay by card in a shop, “Transfer” when you send money, and “Cash withdrawal” when you take cash out. Wallets say “Pay a merchant”, “Send money” and “Cash out”. The app then takes off the right charge.' },
    { q: 'How do I change what my bank charges?', k: 'fee rate percent update edit charges bank fees', s: ['Open Settings, then Where money is kept.', 'Tap the account or wallet.', 'Change the charges, as a percent or as an amount.', 'Tap Save.'], n: 'Past entries keep the charge they had.', go: 'set:kept' },
    { q: 'How do I change the charge for one payment?', k: 'different fee once special', a: 'While adding the entry, tap “Change the charge for this one” and type it. Your settings stay as they are.' },
    { q: 'What is IMTT and where do I set it?', k: 'tax two percent 2% government transfer tax intermediated', s: ['IMTT is a government tax on electronic transfers in Zimbabwe.', 'Open Settings, then Where money is kept, and tap “IMTT tax on transfers”.', 'Type the rate and tap Save.'], n: 'The app adds it to transfers only, for all your banks and wallets. The line shows once you have added a bank account or wallet. The rate can change, so check it with your bank.', go: 'set:kept' },
    { q: 'How do I add my bank’s monthly fee?', k: 'service fee account maintenance ledger', s: ['Open Settings, then Where money is kept, and tap the account.', 'Under Monthly fee, type the amount and when it is taken.', 'Tap Save. It then shows on the calendar like a bill.'], go: 'set:kept' },
    { q: 'Which bank pays the charge?', k: 'fee comes from expenses', a: 'The bank that keeps the rest, such as Expenses. If it does not have enough, the bank you are paying from covers the charge.' },
    { q: 'Why do charges matter so much?', k: 'cheapest save fees cheaper', a: 'Swiping, transferring and withdrawing can each cost a different amount for the same shopping. When your charges are filled in, the app takes them off and can tell you which way is cheapest.' },
    { q: 'How do I remove an account or wallet I no longer use?', k: 'delete close account place', s: ['Open Settings, then Where money is kept, and tap it.', 'Tap the remove button at the end.', 'Choose where its money and past entries go, and confirm.'], go: 'set:kept' }]],

  ['cats', 'Categories', [
    { q: 'What is a category?', k: 'type of spending difference bank', a: 'It says what you spent on, such as groceries or fuel. The split bank says whose envelope paid. Categories feed the yearly figures and the budget.' },
    { q: 'How do I add a category or sub-category?', k: 'new create expense type under', s: ['Open Settings, then Expense categories.', 'Tap “Add a category” and type its name.', 'To put it under another one, choose that one under “Where does it belong?”.', 'Tap Save.'], go: 'set:cats' },
    { q: 'How do I rename or remove a category?', k: 'delete edit merge join', s: ['Open Settings, then Expense categories, and tap it.', 'Change the name and tap Save, or go down to “Remove this category”.', 'Choose where its past entries go, and confirm.'], go: 'set:cats' },
    { q: 'What does it cost me per category?', k: 'how much spent on groceries fuel by category report', s: ['On Home, go down to “Where ~our~ money goes”, or open Year.', 'Tap a category to see its share and its sub-categories.', 'Tap “See the entries” for the list.'], go: 'year:look' }]],

  ['plans', 'Bills, calendar and expected income', [
    bills,
    { q: 'How do I record that a bill is paid?', k: 'pay rent bill settle mark tick off done', s: ['On Home under “Due soon”, or on Plans, Calendar, tap the bill.', 'Check the amount and where the money comes from.', 'Tap Save.'], n: 'If you already recorded the payment another way, tap “Already paid, just tick it off”.', go: 'plans:cal' },
    { q: 'How do I change or stop a bill?', k: 'edit delete cancel end recurring subscription', s: ['Open Plans, then Calendar, and go down to “Bills that repeat”.', 'Tap the bill.', 'Change it and tap Save, give it a last date, or tap Delete.'], go: 'plans:cal' },
    { q: 'How do I see what I need for next week or next month?', k: 'how much need upcoming total weeks date forecast plan ahead', s: ['On Home or on Plans, Calendar, tap “What ~we~ need in the next week”.', 'Choose a number of weeks, a month or a date.', 'Look under “Which bank pays” to see if any bank is short.'], n: 'It counts unpaid bills, pledges and debts, late ones included.', go: 'plans:need' },
    { q: 'How do I use the calendar?', k: 'dates month due day view', s: ['Open Plans, then Calendar.', 'Tap a day to see what is due on it.', 'Tap Back or Next beside the month to change it.', 'Choose from the list above the calendar to see only bills, pledges, debts, goals or income.'], go: 'plans:cal' },
    { q: 'What is “Income coming”?', k: 'expected salary customer will pay future invoice debtor', a: 'Money you expect, such as a salary or a customer who will pay. It stays out of your banks until you mark it as received, so you never plan with money you don’t have.' },
    { q: 'How do I add income I am expecting?', k: 'salary expected future customer', s: ['Open Plans, then Calendar.', 'Tap “Add income coming”.', 'Type where it comes from, the amount and the date, and how often.', 'Tap Save.'], go: 'plans:cal' },
    { q: 'The income I expected has arrived. What do I do?', k: 'received salary mark arrived part of it', s: ['Open Plans, then Calendar, and tap it under Income coming.', 'Tap “It has arrived”.', 'Change the amount if you received less or more, and tap Save.'], n: 'If only a part came, tick that the rest is still coming. If it will not come at all, tap “It is not coming, take it off”.', go: 'plans:cal' }]],

  ['giving', 'Pledges and goals', [
    pledges,
    { q: 'How do I record giving towards a pledge?', k: 'pay pledge church give partnership contribution', s: ['Open Plans, then Pledges, and tap the pledge.', 'Tap “Give towards it”.', 'Check the amount and where the money comes from, and tap Save.'], go: 'plans:pledge' },
    { q: 'How do I change or delete a pledge?', k: 'edit remove stop end', s: ['Open Plans, then Pledges, and tap the pledge.', 'Tap “Change the details”.', 'Change it and tap Save, or tap Delete.'], go: 'plans:pledge' },
    { q: 'How do I save for something?', k: 'goal target savings buy car fridge holiday set aside', s: ['Open Plans, then Goals, and tap “Add a goal”.', 'Say what you want, what it costs and by when. The app shows how much that is a month.', 'Tap Save.', 'Tap the goal and put money in with “Put money into this goal”.'], n: 'That money is kept apart until you buy it.', go: 'plans:goal' },
    { q: 'How do I buy what I saved for?', k: 'spend goal money reached purchase', s: ['Open Plans, then Goals, and tap the goal.', 'Tap “Spend it: ~we are~ buying it”.', 'Check the amount and tap Save.', 'Open the goal again and tap “Finish this goal”.'], go: 'plans:goal' },
    { q: 'How do I take money out of a goal or end it?', k: 'return cancel delete goal withdraw', s: ['Open Plans, then Goals, and tap the goal.', 'Tap the button that returns the money to the bank.', 'Open it again and tap “Finish this goal”. To erase it, tap “Change the details”, then Delete.'], go: 'plans:goal' }]],

  ['debts', 'Debts and loans', [
    { q: 'How do I add money I owe?', k: 'borrowed loan credit creditor instalments interest', s: ['Open Plans, then Debts, and tap “Add money ~we~ borrowed”.', 'Type who lent it, the amount and the interest, if any.', 'Choose how it is paid back: at once, in instalments or with no date yet.', 'Choose where the money went, and tap Save.'], go: 'plans:debt' },
    { q: 'How do I add money someone owes me?', k: 'lent debtor owed credit customer', s: ['Open Plans, then Debts, and tap “Add money ~we~ lent”.', 'Type who borrowed it, the amount and the interest, if any.', 'Choose how it comes back, and which bank and place it came from.', 'Tap Save.'], go: 'plans:debt' },
    { q: 'How do I record a debt payment?', k: 'pay back repay instalment loan repayment coming back', s: ['Open Plans, then Debts, and tap the name.', 'Tap “Record a payment”, or “Record money coming back” when someone pays you.', 'Check the amount and tap Save.'], go: 'plans:debt' },
    { q: 'How do I close a debt that was forgiven or settled?', k: 'cancel write off finished paid', s: ['Open Plans, then Debts, and tap the name.', 'Tap “Mark as settled”, and tap again to confirm.'], n: 'If someone else recorded the debt, they have to do this. Anyone can record a payment on it.', go: 'plans:debt' },
    { q: 'How is interest worked out?', k: 'percent monthly compound simple', a: 'You choose: a percentage charged once, a percentage every month, or a fixed amount. Monthly interest is counted on the amount first borrowed, not on earlier interest.' },
    { q: 'Is borrowed money counted as income?', k: 'loan tithe earnings', a: 'No. Money you borrow or lend, and paying it back, is kept under Debts. It is not split and not counted as earnings or spending.' }]],

  ['day', 'Plans for the day', [
    { q: 'How do I plan the day’s spending?', k: 'today shopping list intend daily plan tomorrow', s: ['On Home, tap “Plan the day” under your balance, or open Plans, then “Plan the day”.', 'Tap “Plan today’s spending” and choose the day.', 'Type what you expect to spend on and how much. Tap “Add another line” for more.', 'Tap “Save the plan”.'], n: 'The others in your home see it and can like it or comment. No money moves.', go: 'plans:day' },
    { q: 'How do I record what I spent from the plan?', k: 'tick done bought planned actual', s: ['Open Plans, then “Plan the day”, and tap your plan.', 'Tap the line you have spent.', 'Check the amount and tap Save. The plan then shows what you really spent.'], go: 'plans:day' },
    { q: 'How do I change or delete a day plan?', k: 'edit remove cancel', s: ['Open Plans, then “Plan the day”, and tap your plan.', 'Tap “Change this plan”.', 'Change it and save, or tap “Delete this plan”.'], n: 'You can only change your own plans.', go: 'plans:day' },
    { q: 'Where are the older day plans?', k: 'past previous history', a: 'Open Plans, then “Plan the day”. Plans of earlier days are listed at the end, and “See all day plans” shows the rest when there are many.', go: 'plans:day' }]],

  ['assets', 'Assets and guarantees', [
    { q: 'What are Assets?', k: 'things bought own property warranty', a: 'Things you bought and kept, with the receipt, serial number and guarantee. If something breaks, you can send all of it to the shop from there.' },
    { q: 'How do I add something I bought?', k: 'new phone fridge warranty guarantee serial imei register item', s: ['Open Plans, then Assets, and tap “Add an asset”.', 'Add a photo of the receipt or guarantee card.', 'Type what it is, the price, the shop and the serial number.', 'Choose how long the guarantee is, and tap Save.'], n: 'This does not take money from your banks. To record the payment too, use Add and tick “Keep it as an asset, such as a phone or a fridge”.', go: 'plans:own' },
    { q: 'Something broke. How do I claim the guarantee?', k: 'warranty claim repair return faulty shop receipt send', s: ['Open Plans, then Assets, and tap the item.', 'Tap “Send the details and receipt”.', 'Choose WhatsApp, email or another app.'], n: 'Home also tells you 30 days before a guarantee ends.', go: 'plans:own' },
    { q: 'I sold or gave away an asset. What now?', k: 'remove dispose thrown', s: ['Open Plans, then Assets, and tap the item.', 'Tap “Sold, given away or thrown out”.'], n: 'It stays at the end of the list, and you can put it back.', go: 'plans:own' }]],

  ['year', 'The year and the budget', [
    { q: 'How do I see how the year is going?', k: 'report summary chart income versus spending analysis monthly statistics', s: ['Open Year and stay on “How it went”.', 'Choose the year, and a person if you share the app.', 'Tap a month in the chart to see only that month. Tap it again for the whole year.'], go: 'year:look' },
    { q: 'How do I see who earned or spent what?', k: 'person individual combined husband wife partner compare', s: ['Open Year.', 'Choose a person in the list at the top, or go down to “Who earned”.'], go: 'year:look' },
    { q: 'How do I make a budget?', k: 'plan monthly limit next year spending', s: ['Open Year, then Budget, and choose the year.', 'Type the income you expect each month.', 'Change the amount for each category. It starts from your own monthly averages.', 'Look at the top to see if it fits, and save.'], n: '“Cut all by 5%” lowers every line at once.', go: 'year:budget' },
    { q: 'How do I see if I am inside my budget?', k: 'over budget progress remaining compare', a: 'On Home, under Spending, the bar shows this month’s expenses beside the budget. Under Year, Budget, each category of this year also shows what was spent so far this month.', go: 'home' },
    { q: 'Can I use the figures somewhere else?', k: 'excel google sheets export csv download print', a: 'Yes. Under Settings, Back up, tap “Download all entries”. The file opens in Google Sheets or Excel.', go: 'set:back' }]],

  ['together', 'Doing it together', [
    { q: 'How do I add a family member?', k: 'invite wife husband spouse partner share join link person child', s: ['Open Settings, then People and money sign.', 'Tap “Add a family member” and type their name.', 'Tap “Make the invitation” and send them the link.', 'They open it and choose their own email and password.'], n: 'The link works once, for one week.', go: 'set:people' },
    { q: 'The invitation link does not work.', k: 'expired used invalid link new invite', s: ['A link works once and for one week.', 'Open Settings, then People and money sign.', 'Tap the invite button beside the name and send the new link.'], n: 'If the person is already signed in on that phone with another account, they sign out first.', go: 'set:people' },
    { q: 'How do I change a name or phone number?', k: 'rename whatsapp number edit person', s: ['Open Settings, then People and money sign.', 'Change the name or the WhatsApp number, with the country code and no plus sign.', 'Tap “Save names and money sign”.'], go: 'set:people' },
    { q: 'Where do I see what the others did?', k: 'notifications bell activity news updates new', a: 'Tap the bell at the top of Home. It lists new entries, comments, day plans, locks and requests. Chat messages are counted on the chat button. A number on the bell counts what is new.', go: 'act:news' },
    { q: 'How do I comment on something or like it?', k: 'reply message discuss heart thumbs', s: ['Open the spending, income, bill, pledge, goal, debt or day plan.', 'Go to Comments at the end of the window.', 'Tap Like, or write a comment and tap Send.'], n: 'The others get a notification and can answer there. You can delete your own comments.', go: 'list' },
    { q: 'How do I chat with my family in the app?', k: 'message talk discussion conversation write group members text', s: ['Tap the round chat button at the bottom right of any page.', 'Write your message and tap Send. On a computer, Enter sends it too.', 'Tap Close to go back.'], n: 'Everyone in your home can read it, also people who join later. The button shows once a second person is added, and a number on it counts new messages. Messages are text only, up to 1,000 letters. With phone notifications on, the others are told about each one.', go: 'act:chat' },
    { q: 'How do I delete a chat message?', k: 'remove edit undo message', s: ['Open the chat.', 'Tap Delete under your message, and tap again to confirm.'], n: 'You can only delete your own messages. A message can’t be changed after it is sent, so delete it and write it again.', go: 'act:chat' },
    { q: 'Where are the older chat messages?', k: 'earlier history previous scroll', a: 'Open the chat, go to the top and tap “Show earlier messages”.', go: 'act:chat' },
    { q: 'Should I use the chat or a comment?', k: 'difference discuss', a: 'Use a comment when it is about one entry, bill or plan, because it stays with that record. Use the chat for everything else.' },
    { q: 'How do I lock money?', k: 'protect freeze reserve savings minimum block restrict', s: ['On Home, tap the split bank.', 'Tap “Lock money in this bank”.', 'Type the amount it must always keep, and tap Save.'], n: 'To go below that, another person in your home has to agree. A lock needs two people who have both signed in.', go: 'home' },
    { q: 'How do I use locked money?', k: 'unlock request permission approve ask', s: ['On Home, tap the split bank and tap “Ask to use some”.', 'Type the amount and what it is for, and send the request.', 'When the other person allows it, record the payment as usual.'], n: 'The permission covers that amount only.', go: 'home' },
    { q: 'How do I answer a request for locked money?', k: 'approve allow refuse say no permission', s: ['Tap the bell on Home.', 'Tap “Allow it” or “Say no”.'], go: 'act:news' },
    { q: 'How do I change or remove a lock?', k: 'unlock lower raise take off', s: ['On Home, tap the split bank, then “Change the lock”.', 'Type a new amount, or 0 to take it off.'], n: 'Anyone can raise it. To lower it or take it off, another person has to agree. If only one person is left, the lock holds nothing back.', go: 'home' },
    { q: 'Does a lock stop money at my real bank?', k: 'real account block', a: 'No. It is an agreement inside Trac€. It can’t hold money in your account or wallet.' }]],

  ['family', 'Privacy and your account', [
    { q: 'Who can see my records?', k: 'private secure safe data security confidential', a: 'You and the people you invited into your home in the app. Other people who use Trac€ can’t see them. The person who runs this copy of Trac€ looks after the database, so they are technically able to open it, as with any online service.' },
    { q: 'Does Trac€ have my bank password or PIN?', k: 'safe fraud scam security connected bank', a: 'No, and it never asks. Trac€ is a record book. It is not connected to your bank or wallet and it can’t move real money. If anyone asks for your PIN in the name of Trac€, do not give it.' },
    { q: 'How do I remove my account?', k: 'delete account close leave erase data quit', s: ['Open Settings, then This phone.', 'Tap “Remove my account” and read what will happen.', 'Type your password, tick the box and confirm.'], n: 'If others share your home, the records stay with them and only your sign-in is deleted. If you are the only one, everything is deleted for good, so save a full copy first if you may want it.', go: 'set:phone' },
    { q: 'Can I use it on my own?', k: 'alone single individual just me', a: 'Yes. During the setup choose “Just me”. You can add someone later under Settings, People and money sign.' },
    { q: 'How do I share the app with friends?', k: 'invite others new user another family recommend', a: 'New homes need an invitation from the person who runs this copy of Trac€. If that is you, tap “Make an invitation” under Settings, People and money sign. They can’t see your records, and you can’t see theirs.', go: 'set:people' }]],

  ['phone', 'Your phone', [
    { q: 'How do I install the app?', k: 'download icon home screen add android iphone play store', s: ['Open the app in Chrome.', 'Open Settings, then This phone, and tap the install button.', 'If that button is missing, open Chrome’s menu with the three dots and choose “Add to Home screen”.'], go: 'set:phone' },
    { q: 'How do I use Trac€ on a computer?', k: 'desktop laptop pc windows mac web browser big screen wide', s: ['Open the same address in the computer’s browser and sign in with your email and password.', 'To install it, open Settings, then This computer, and use the install button, or the install icon in the address bar of Chrome or Edge.'], n: 'It shows the same records. On a wide screen the menu stands at the side.' },
    { q: 'How do I change to dark or light?', k: 'theme dark mode night colours colors black white bright appearance look', s: ['Open Settings, then “Dark or light”.', 'Choose “Same as my device”, “Light” or “Dark”.'], n: 'Each phone or computer keeps its own choice.', go: 'set:look' },
    { q: 'How do I get notifications?', k: 'alerts push turn on enable sound tell me', s: ['Open Settings, then This phone.', 'Tap “Turn on notifications” and allow them.', 'Tap “Send a test” to see that it works.'], n: 'Do this on each phone.', go: 'set:phone' },
    { q: 'I don’t get any notifications.', k: 'not working blocked missing alerts', s: ['Open Settings, then This phone, and see whether notifications are on.', 'If they are blocked, open the phone’s own settings, then Apps, find Trac€ or Chrome, and allow notifications.', 'Come back and tap “Send a test”.'], n: 'You are only told about what others do, not about your own entries.', go: 'set:phone' },
    { q: 'How do I change my password?', k: 'new password security update', s: ['Open Settings, then This phone.', 'Type the new password, with at least 8 characters.', 'Tap “Change password”.'], go: 'set:phone' },
    { q: 'I forgot my password.', k: 'reset lost can’t sign in log in locked out', s: ['Ask someone in your home to open Settings, then People and money sign.', 'They tap “New password link” beside your name and send you the link.', 'Open it and choose a new password.'], n: 'If you use the app alone, ask the person who invited you.' },
    { q: 'How do I sign out?', k: 'log out logout leave exit', s: ['Open Settings, then This phone.', 'Tap the sign out button, and tap again to confirm.'], n: 'Your records stay online.', go: 'set:phone' },
    { q: 'I have a new phone.', k: 'change device lost stolen second phone tablet computer', a: 'Open the same address on it and sign in with your email and password. Your records are kept online. Sign out on the old phone. If it was lost, change your password.' },
    { q: 'How do I update the app?', k: 'new version upgrade latest release play store download update now whats new', s: ['When a new version is ready, a card in the app says so and lists what is new.', 'Tap “Update now”. The app opens again in the new version.'], n: 'You need a connection to get a new version, but nothing from a store. The card waits while you are typing or have a window open. If you tap “Later”, the update happens the next time you close the app fully and open it again. Your records are not touched.' },
    { q: 'The app looks old or a new feature is missing.', k: 'update refresh version upgrade stuck icon cache', s: ['If a card says a new version is ready, tap “Update now”.', 'If there is no card, close the app fully and open it again with a connection.', 'If it still looks old, close and open it once more.', 'An old icon goes away when you install the app again.'] }]],

  ['data', 'Bringing in, copying and clearing records', [
    { q: 'Can I bring in old records?', k: 'import csv excel google sheets spreadsheet upload past history', s: ['Open Settings, then Bring in past records.', 'Tap “Download the CSV template” and fill it in with Google Sheets or Excel.', 'Save it as CSV and choose it on the same page.', 'Check what the app found, and import it.'], n: 'Choose “Yearly figures only” if you have already typed in what your banks hold, or that money counts twice.', go: 'set:import' },
    { q: 'How do I undo an import?', k: 'remove delete csv wrong file', a: 'Open Settings, Bring in past records. Your imported files are listed there, and each one can be removed.', go: 'set:import' },
    { q: 'How do I back up my records?', k: 'copy save export safe download backup', s: ['Open Settings, then Back up.', 'Tap “Save a full copy”.', 'Keep the file somewhere safe, such as Google Drive.'], n: 'Do it once a month. It holds everything except the receipt photos.', go: 'set:back' },
    { q: 'How do I bring back a saved copy?', k: 'restore recover backup undo reset lost', s: ['Open Settings, then Reset the app.', 'Choose a copy in the list, or tap “Add a copy from a file”.', 'Tap “Bring it back”, and tap again to confirm.'], go: 'set:reset' },
    { q: 'How do I clear the figures and start again?', k: 'reset erase delete everything zero wipe fresh start over', s: ['Open Settings, then Reset the app.', 'Choose “Reset figures only” to keep your banks, places and categories, or “Start from scratch” to clear everything.', 'Read what will be cleared, and confirm.'], n: 'This changes the app for everyone in your home. The chat stays when you reset only the figures. The app keeps a copy first, so you can bring it all back.', go: 'set:reset' }]],

  ['trouble', 'Messages and problems', [
    { q: 'It says the entry was not saved.', k: 'error failed connection this was not saved try again', a: 'The phone had no connection at that moment. What you typed stays in the window, so check your data or Wi-Fi and tap Save again.' },
    { q: 'It says “No connection”.', k: 'offline can’t be reached loading internet stuck opening', a: 'You see the records as they were the last time this phone was online, and nothing new can be saved for now. Check your data or Wi-Fi. The app connects again by itself.' },
    { q: 'It says a place has only a certain amount.', k: 'choose another place not enough cash account has only', s: ['The app thinks this account, wallet or cash place holds less than you are paying.', 'If the money came from somewhere else, choose that place.', 'If the figure is wrong, tap “Count the money” on Home and type what is really there.'], go: 'act:count' },
    { q: 'It asks me to enter the charge.', k: 'charge not set imtt not set fee missing', s: ['Type what the bank or wallet took, or 0 if there was none.', 'To stop the question, set the charges once under Settings, Where money is kept.'], go: 'set:kept' },
    { q: 'It says the percentages add up to more than 100%.', k: 'too much split error percent', a: 'The banks that share the same money can’t take more than all of it. Lower one of them first, then raise the other.', go: 'set:split' },
    { q: 'I can’t delete an entry because of someone else’s.', k: 'only can change or delete it recorded payment on debt', a: 'An entry can’t be deleted if that would also delete one that another person recorded, such as their payment on your debt. The app names the person. Ask them to delete theirs first.' },
    { q: 'I can’t change the amount of an entry.', k: 'already put back locked edit part of this', a: 'If someone else recorded it, only they can change it. If money borrowed for it was already put back into the other bank, delete the entry and add it again. If the bank is locked, someone else in your home has to agree first.' },
    { q: 'I can’t sign in.', k: 'login password email wrong too many tries', s: ['Check the email address and the password, capital letters too.', 'After too many tries, wait a few minutes.', 'If you forgot the password, ask someone in your home for a new password link.'] },
    { q: 'My receipt photo does not upload.', k: 'picture failed too big attach', a: 'Check your connection and try again. Only photos and PDF files up to 10 MB work. You can also save the entry now and add the photo later.' }]],

  ['about', 'About Trac€', [
    { q: 'Why is it called Trac€?', k: 'name meaning euro trace', a: 'It comes from “trace”, because it traces where your money goes. The € is part of the name. It does not mean that the app counts in euros.' },
    { q: 'Which currencies can I use?', k: 'usd zig rand dollar euro multiple currency exchange', a: 'One for now. You choose its sign under Settings, People and money sign, and every amount is in that currency. More currencies are on the way. Until then, change other money into your main currency before you type it in.', go: 'set:people' },
    { q: 'How do I change the money sign?', k: 'currency symbol dollar convert', s: ['Open Settings, then People and money sign.', 'Type the sign under Money sign.', 'Tap “Save names and money sign”.'], n: 'It only changes the sign in front of the amounts. Nothing is converted.', go: 'set:people' },
    { q: 'Does it cost anything?', k: 'free price pay subscription', a: 'No. If it helps you, you can support the developer under Settings, Support Trac€. Nothing in the app is locked if you don’t.' },
    { q: 'How do I support Trac€?', k: 'donate donation gift thank developer ecocash innbucks tip proof', s: ['Open Settings, then Support Trac€.', 'Send any amount to the number shown, in your own wallet app.', 'Tap “I have sent something” and add a screenshot of the payment.', 'Tap “Send it”.'], n: 'Your personal thank-you comes as a notification.', go: 'set:support' },
    { q: 'Is this financial advice?', k: 'legal responsibility guarantee', a: 'No. The tips are reminders and arithmetic from your own records. Big decisions deserve a conversation with someone you trust.' }]],
];

/* ---------- search ---------- */
/* Words that say nothing about what is wanted. */
const SKIP = new Set('a an and are as at be been but by can could did do does done for from get go has have how i if in into is it its just like me my of on or our please should so some something that the their them then there they this to was we what when where which who why will with would you your am im id want need way tell show'.split(' '));
/* Everyday words for the same thing. The first word of each line stands for the others. */
const SAME = ['spend expense expenditure purchase buy bought spent paid pay payment cost', 'income salary wage earning earn receive received deposit', 'delete remove erase cancel wipe clear', 'edit change correct update modify fix adjust amend',
  'add create new insert enter record register put', 'debt loan borrow borrowed owe owing lend lent credit', 'wallet ecocash innbucks onemoney omari', 'charge fee cost rate', 'move transfer shift send', 'photo picture image camera receipt slip proof',
  'invite invitation link join', 'family wife husband spouse partner member', 'password passcode pin login signin logon', 'notification alert push reminder bell', 'backup copy export', 'import upload bring', 'guarantee warranty', 'goal target saving save',
  'pledge partnership vow promise', 'tithe tenth', 'bill recurring repeat subscription rent', 'category type group', 'percent percentage share split', 'lock protect freeze', 'comment reply', 'donate support donation', 'currency dollar zig rand usd', 'total balance', 'budget limit', 'plan schedule', 'search find look', 'error problem fail failed wrong'];
const plain = s => s.toLowerCase().replace(/~/g, '').replace(/€/g, 'e').normalize('NFD').replace(/[\u0300-\u036f’'‘]/g, '');
const stem = w => w.length < 5 ? w.replace(/([^s])s$/, '$1') : w.replace(/ies$/, 'y').replace(/(ing|ed|es|s)$/, '').replace(/(.)\1$/, '$1').replace(/e$/, '');
const words = s => (plain(s).match(/[a-z0-9]+%?/g) || []);
const KIN = {}; SAME.forEach((l, i) => { for (const w of l.split(' ')) (KIN[stem(w)] ??= new Set()).add(i) });
const cousins = {}; SAME.forEach((l, i) => cousins[i] = l.split(' ').map(stem));

/* Up to `max` letters typed wrong, missing, extra or swapped. */
function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const r = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], p2[j - 2] + 1);
      low = Math.min(low, r[j]);
    }
    if (low > max) return false; p2 = p; p = r;
  }
  return p[b.length] <= max;
}
/* For each word: which answers have it, and how much it counts there. Made once, at the first search. */
let index, list;
function build() {
  const at = new Map(); index = new Map();
  for (const [, title, L] of TOPICS) for (const x of L) at.set(x, [...(at.get(x) || []), title]);
  list = [...at.keys()];
  list.forEach((x, i) => {
    const put = (s, n) => { for (const w of words(s || '')) { const k = stem(w), m = index.get(k) || index.set(k, new Map()).get(k); if ((m.get(i) || 0) < n) m.set(i, n) } };
    put([x.a, ...(x.s || []), x.n].join(' '), 1); put(at.get(x).join(' '), 1.5); put(x.k, 3); put(x.q, 4);
  });
}
/* The answers that fit best, best first. `sure` is false when only part of what was typed was found. */
function find(text) {
  if (!index) build();
  const typed = words(text), all = [...new Set(typed.map(stem))], kept = all.filter((k, i) => !SKIP.has(typed[i] ?? k) && !SKIP.has(k)), want = kept.length ? kept : all, vocab = [...index.keys()], score = new Map(), hits = new Map();
  want.forEach((w, n) => {
    const best = new Map(), take = (k, f) => { const m = index.get(k); if (m) { const rare = Math.log(1 + list.length / m.size); for (const [i, v] of m) best.set(i, Math.max(best.get(i) || 0, v * f * rare)) } };
    take(w, 1);
    for (const g of KIN[w] || []) for (const c of cousins[g]) if (c !== w) take(c, .55);
    /* The word being typed right now is often not finished. */
    if (w.length > 1) for (const k of vocab) if (k !== w && k.startsWith(w)) take(k, n === want.length - 1 ? .8 : .5);
    if (!best.size && w.length > 3) for (const k of vocab) if (k.length > 3 && near(w, k, w.length > 6 ? 2 : 1)) { take(k, .6); for (const g of KIN[k] || []) for (const c of cousins[g]) take(c, .35) }
    for (const [i, v] of best) { score.set(i, (score.get(i) || 0) + v); hits.set(i, (hits.get(i) || 0) + 1) }
  });
  const L = [...score].map(([i, v]) => [i, v * (hits.get(i) / want.length) ** 1.5]).sort((a, b) => b[1] - a[1]), top = L[0]?.[1] || 0;
  return { list: L.filter(x => x[1] >= top * .35).slice(0, 8).map(([i]) => list[i]), sure: L.length > 0 && hits.get(L[0][0]) * 2 >= want.length };
}
return { TOPICS, find };
})();
