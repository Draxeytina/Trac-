# Trac€

The name comes from “trace”: it shows where your money goes. The € is part of the name, not a currency.

A small money app for one person or a family. It installs on a phone from the browser, opens without a connection, splits income into banks by percentage, tracks bills, debts, pledges and goals, reads receipts on the phone, and keeps the receipt and guarantee of things you buy.

The app is plain HTML, CSS and JavaScript with no build step. Records are kept in [Supabase](https://supabase.com). This repository holds only the app: no records, no names and no private keys.

## Set it up

1. **Make a Supabase project** (the free plan is enough).
2. **Make the database.** Open the SQL editor, paste all of `supabase/setup.sql` and run it. It shows a piece of text that starts with `#join=`. Keep it for step 6.
3. **Add the function.** Deploy `supabase/functions/family` as an Edge Function named `family`, with “Verify JWT” turned off. The function checks who is calling by itself.
4. **Turn off sign-ups.** Under Authentication, Sign In / Providers, turn off “Allow new users to sign up”. People join by invitation only.
5. **Connect the app.** Put the project URL and the publishable key into `config.js`, run `node tools/stamp.mjs`, and turn on GitHub Pages for the main branch.
6. **Open your app's address with the `#join=…` text at the end.** Choose your email and password. Yours is the first home, and it can invite others from Settings, People.

## Who can see what

Every person or family has a home of its own. Rules inside the database check each request, so nobody can read or change another home's records or receipts, even with the publishable key, which is public by design. Never put a secret key in `config.js`.

A pocket is for a helper or a child. Its sign-in belongs to a home but gets no record of it: the same rules turn it away from everything, receipts included. What it sees comes from the `family` function, which picks out that one pocket field by field (`usePocket`). When you add something to the function, check that it still turns pockets away.

Locked money and banks bound to a person are different: the app keeps those rules, not the database. They stop mistakes and make people ask first, among members who already share the same records.

The person who owns the Supabase project can open the whole database from the Supabase dashboard. Tell the people you invite.

## Good to know

- A free Supabase project pauses after about a week with very little use. Its owner can start it again from the dashboard.
- The free plan makes no backups. Save a full copy now and then under Settings, Back up. It does not include receipt photos.
- After changing any file, run `node tools/stamp.mjs` before you push. Without it, phones keep the old version.
- When a change is one people will notice, first add a line about it to `updates.json`, newest first, in words they would use. People see the lines they don't have yet on the card that offers the new version. Don't reword old lines, because a changed line counts as new.

- Tips are in `guide.js`. The instructions on the help page, and their search, are in `help.js`. When a button or a step in the app changes, change its instructions too, then run `node tools/check-help.mjs`. It lists every button name in the instructions that the app no longer has. The number on the page “Support Trac€” is in `config.js`. Take that line out to hide the page.
- When `supabase/setup.sql` changes, run all of it again in the SQL editor, before deploying the function that needs it. It keeps every record.
- Without a connection, entries, plans, comments, chat, day plans and new requests wait on the phone (“what is saved without a connection” in `cloud.js`), with their photos and notifications. Anything that first reads the newest record, such as settings, is refused instead. A new kind of record waits only when it is added to `SENDS` there.
- The page for someone with a pocket, and its help, are in `pocket.js`.
- After changing `supabase/functions/family`, deploy it again. Pushing to GitHub does not do that.
- GitHub Pages normally publishes a merge within a minute or two. If phones don't get the new version, look at the run “pages build and deployment” under Actions. When GitHub has left it waiting, the next merge starts a new run, which publishes everything on the main branch.

## Parts made by others

supabase-js (MIT), Tesseract.js and Tesseract (Apache 2.0), Inter and Inter Tight (SIL Open Font License). The licences are beside the files.
