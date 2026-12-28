// The jobs that must not run on a phone: making and removing sign-ins, sending "who spent what"
// to the other phones in the same home, and passing a gift and its thank-you between two homes.
// It makes its own notification keys the first time it runs and keeps them in push_keys,
// a table that only this function can read. No key has to be typed in anywhere.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { generateVAPIDKeys, sendNotification } from "npm:web-push-neo@0.1.2";

const url = Deno.env.get("SUPABASE_URL")!;
const newKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
const secret = newKeys.default ?? Object.values(newKeys)[0] ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const admin = createClient(url, secret as string, { auth: { persistSession: false, autoRefreshToken: false } });

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function signingKeys() {
  const read = async () => {
    const { data, error } = await admin.from("push_keys").select("public_key, private_key").maybeSingle();
    if (error) throw error;
    return data;
  };
  const have = await read();
  if (have) return have;
  const made = await generateVAPIDKeys();
  // If two phones get here together, the first pair saved wins and both use it.
  const { error } = await admin.from("push_keys").upsert(
    { id: 1, public_key: made.publicKey, private_key: made.privateKey },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (error) throw error;
  return (await read())!;
}

// `pocket` is set for a helper or child, who may use one pocket and nothing else of the home.
type Me = { id: string; home: string; pocket: string | null };
async function member(req: Request): Promise<Me | null> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  if (!data?.user) return null;
  const { data: row } = await admin.from("members").select("home,pocket").eq("user_id", data.user.id).maybeSingle();
  return row ? { id: data.user.id, home: row.home, pocket: row.pocket } : null;
}

const hash = async (code: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code)))].map((b) => b.toString(16).padStart(2, "0")).join("");

async function invite(kind: string, home: string | null, user_id: string | null = null, pocket: string | null = null) {
  const code = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const { error } = await admin.from("invites").insert({ code_hash: await hash(code), kind, home, user_id, pocket });
  if (error) throw error;
  return code;
}

/* Works once: the code is marked as used before anything is made, and freed again if that fails. */
async function join(body: { code?: string; email?: string; password?: string }) {
  const code_hash = await hash(String(body.code ?? "")), password = String(body.password ?? "");
  const email = String(body.email ?? "").trim().toLowerCase();
  const { data: look } = await admin.from("invites").select("kind").eq("code_hash", code_hash).is("used_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!look) return reply({ problem: "This link was already used, or it is more than a week old. Ask for a new one." });
  if (body.password === undefined) return reply({ kind: look.kind });
  if (password.length < 8) return reply({ problem: "Choose a password with at least 8 characters." });
  if (look.kind !== "password" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply({ problem: "Check the email address." });

  const { data: inv, error } = await admin.from("invites").update({ used_at: new Date().toISOString() }).eq("code_hash", code_hash).is("used_at", null).select().maybeSingle();
  if (error) throw error;
  if (!inv) return reply({ problem: "This link was already used. Ask for a new one." });
  let made = "", home = "";
  try {
    if (inv.kind === "password") {
      const { data, error } = await admin.auth.admin.updateUserById(inv.user_id, { password });
      if (error) throw error;
      return reply({ email: data.user.email });
    }
    const { data: u, error: e1 } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (e1) throw e1;
    made = u.user.id;
    let to = inv.home;
    if (inv.kind === "new") {
      const { count } = await admin.from("homes").select("id", { count: "exact", head: true });
      const { data: h, error: e2 } = await admin.from("homes").insert({ owner: count === 0 }).select("id").single();
      if (e2) throw e2;
      to = home = h.id;
    }
    const { error: e3 } = await admin.from("members").insert({ user_id: made, home: to, pocket: inv.kind === "pocket" ? inv.pocket : null });
    if (e3) throw e3;
    if (inv.kind === "pocket") await pocketJoined(to, inv.pocket);
    return reply({ email });
  } catch (e) {
    if (home) await admin.from("homes").delete().eq("id", home);
    if (made) await admin.auth.admin.deleteUser(made);
    await admin.from("invites").update({ used_at: null }).eq("code_hash", code_hash);
    const code = (e as { code?: string }).code;
    if (code === "23505") return reply({ problem: "Someone already signed in with this invitation. Ask for a new one." });
    if (code === "email_exists") return reply({ problem: "This email already has a sign-in. Use another email." });
    if (code === "weak_password") return reply({ problem: "This password is too easy to guess. Choose another." });
    throw e;
  }
}

type Phone = { endpoint: string; keys: { p256dh: string; auth: string } };
async function send(subs: Phone[], text: string) {
  const k = await signingKeys();
  const vapidDetails = { subject: url, publicKey: k.public_key, privateKey: k.private_key };
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ text }), { vapidDetails, TTL: 86400, urgency: "high" });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // The phone turned notifications off or removed the app.
      if (status === 404 || status === 410) await admin.from("push_subs").delete().eq("endpoint", s.endpoint);
      else console.error("not sent", status ?? (e as Error).message);
    }
  }));
  return sent;
}
const phones = () => admin.from("push_subs").select("endpoint, keys, members!inner(home,pocket)");
/* The phones of the people who share the whole home. What they are told may name any amount, so it never goes to a pocket. */
const family = (home: string) => phones().eq("members.home", home).is("members.pocket", null);
/* The record is already saved when this runs, so a phone that can't be told is not a failure. */
async function tryTell(q: PromiseLike<{ data: unknown; error: unknown }>, text: string) {
  try {
    const { data, error } = await q;
    if (error) throw error;
    await send(data as Phone[], text);
  } catch (e) { console.error("not told", (e as Error).message) }
}

const id = () => crypto.randomUUID().replaceAll("-", "");
const line = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
async function write(home: string, path: string, data: unknown) {
  const { error } = await admin.from("docs").upsert({ home, path, data }, { onConflict: "home,path" });
  if (error) throw error;
}
const notice = (home: string, data: Record<string, unknown>) => write(home, "notices/" + id(), { at: new Date().toISOString(), ...data });

/* A gift was sent outside the app. The proof is copied to the owner's home, which can't see anything else of the sender's. */
async function support(me: Me, g: Record<string, unknown> = {}) {
  const { data: own, error } = await admin.from("homes").select("id").eq("owner", true).maybeSingle();
  if (error) throw error;
  const amt = Math.round(Number(g.amt)), files = (Array.isArray(g.rc) ? g.rc : []).slice(0, 3) as { id: string; type: string }[];
  const mine = new RegExp(`^${me.home}/[0-9a-f-]{36}\\.(jpg|png|webp|gif|heic|heif|pdf)$`);
  if (!own || !(amt > 0 && amt < 1e9) || !files.length || files.some((f) => !mine.test(f?.id))) return reply({ problem: "Add the amount and the proof of payment." });
  const { data: today, error: e1 } = await admin.from("docs").select("data").eq("home", own.id).eq("coll", "gifts").gt("updated_at", new Date(Date.now() - 864e5).toISOString());
  if (e1) throw e1;
  if (today.filter((d) => d.data.uid === me.id).length >= 5) return reply({ problem: "You have sent several today. Try again tomorrow." });

  const gift = { at: new Date().toISOString(), uid: me.id, name: line(g.name, 60), amt, cur: line(g.cur, 4), way: line(g.way, 20), note: line(g.note, 400) };
  const rc = files.map((f) => ({ id: f.id, type: line(f.type, 40) })), path = "gifts/" + id(), copies = [];
  for (const f of rc) {
    const to = `${own.id}/${crypto.randomUUID()}.${f.id.split(".").pop()}`;
    const { error } = await admin.storage.from("receipts").copy(f.id, to);
    if (error) throw error;
    copies.push({ ...f, id: to });
  }
  if (me.home !== own.id) await write(me.home, path, { ...gift, rc });
  await write(own.id, path, { ...gift, rc: copies, home: me.home });
  const text = `${gift.name || "Someone"} sent ${gift.cur}${amt / 100} to support Trac€.`;
  await notice(own.id, { kind: "support", title: "Someone supported Trac€", text, go: "sect:support" }).catch((e) => console.error(e.message));
  await tryTell(family(own.id), text);
  return reply({ ok: true });
}

/* Only the owner's home can thank, and only for a gift that was really sent. */
async function thank(me: Me, body: { id?: string; text?: string; name?: string }) {
  const { data: own } = await admin.from("homes").select("owner").eq("id", me.home).single();
  const text = line(body.text, 400), from = line(body.name, 60), path = "gifts/" + String(body.id);
  if (!own?.owner) return reply({ error: "Not allowed" }, 403);
  const { data: row, error } = await admin.from("docs").select("data").eq("home", me.home).eq("path", path).maybeSingle();
  if (error) throw error;
  if (!row || !text) return reply({ problem: "This could not be found. Open the page again." });
  if (row.data.thanks) return reply({ problem: "You have already sent a thank-you for this." });
  const { data: to } = await admin.from("members").select("home").eq("user_id", row.data.uid).maybeSingle();
  if (!to || to.home !== row.data.home) return reply({ problem: "This person no longer uses the app, so the thank-you can’t reach them." });
  const title = from ? `Thank you from ${from}` : "Thank you for supporting Trac€";
  await notice(to.home, { kind: "thanks", uid: row.data.uid, title, text, from });
  await write(me.home, path, { ...row.data, thanks: text, from });
  if (to.home !== me.home) {
    const { data: theirs } = await admin.from("docs").select("data").eq("home", to.home).eq("path", path).maybeSingle();
    if (theirs) await write(to.home, path, { ...theirs.data, thanks: text, from });
  }
  await tryTell(phones().eq("user_id", row.data.uid), `${title}: ${text}`);
  return reply({ ok: true });
}

/* Removes the caller's sign-in. The last one out takes the whole home along. Everyone else keeps the records,
   with the name of the person who left still on what they added. */
async function leave(req: Request, last: boolean) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data } = token ? await admin.auth.getUser(token) : { data: null };
  if (!data?.user) return reply({ error: "Not allowed" }, 403);
  const me = await member(req);
  // Without a home there is only the sign-in left, for example when an earlier try stopped halfway.
  if (me?.pocket) {
    await pocketLeft(me.home, me.pocket, true);
  } else if (me) {
    const { data: here, error } = await admin.from("members").select("user_id, pocket").eq("home", me.home);
    if (error) throw error;
    const all = here.filter((m) => !m.pocket);
    const alone = all.length === 1;
    // What the person agreed to must still be what happens.
    if (alone !== last) return reply({ problem: "Someone joined or left your home just now. Close this window, open it again and read it once more." });
    if (alone) {
      const { data: h, error } = await admin.from("homes").select("owner").eq("id", me.home).single();
      if (error) throw error;
      if (h.owner) return reply({ problem: "You run this copy of Trac€, so your account can’t be removed here." });
      const box = admin.storage.from("receipts");
      for (;;) {
        const { data: files, error } = await box.list(me.home, { limit: 100 });
        if (error) throw error;
        if (!files.length) break;
        const { data: gone, error: e2 } = await box.remove(files.map((f) => `${me.home}/${f.name}`));
        if (e2) throw e2;
        if (!gone.length) throw new Error("Receipts could not be removed");
      }
      const { error: e3 } = await admin.from("homes").delete().eq("id", me.home);
      if (e3) throw e3;
      // Pockets go with the home, so their sign-ins open nothing any more.
      for (const m of here.filter((m) => m.pocket)) await admin.auth.admin.deleteUser(m.user_id);
    } else {
      const { data: people, error } = await admin.from("docs").select("path, data").eq("home", me.home).eq("coll", "people");
      if (error) throw error;
      for (const p of people.filter((p) => p.data.uid === me.id)) {
        const { uid: _, seen: _s, ...rest } = p.data;
        await write(me.home, p.path, rest);
        await notice(me.home, { kind: "left", title: `${rest.name || "Someone"} left`, text: `${rest.name || "Someone"} removed their account. Everything they recorded is still here.` });
      }
    }
  }
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  if (error) throw error;
  return reply({ ok: true });
}

/* ---------- pockets: a helper or a child who only sees their own money ----------
   The database turns these sign-ins away from every record, so what follows is all they can reach.
   Each answer is put together field by field. Never send a whole record: it names banks, places and people. */
type Row = Record<string, any>;
const PHOTO: [string, string, number[]][] = [["jpg", "image/jpeg", [0xff, 0xd8, 0xff]], ["png", "image/png", [0x89, 0x50, 0x4e, 0x47]], ["webp", "image/webp", [0x52, 0x49, 0x46, 0x46]]];
const DAY = 864e5, tooOld = (at: string) => !(Date.now() - new Date(at).getTime() < DAY);

async function doc(home: string, path: string): Promise<Row | null> {
  const { data, error } = await admin.from("docs").select("data").eq("home", home).eq("path", path).maybeSingle();
  if (error) throw error;
  return data?.data ?? null;
}
/* Adds a record once. The phone sends the same id when it tries again, so nothing is counted twice. */
async function once(home: string, path: string, data: Row) {
  const { error } = await admin.from("docs").insert({ home, path, data });
  if (error && error.code !== "23505") throw error;
  return !error;
}
async function pocketDocs(home: string, coll: string, key: string, value: string) {
  const { data, error } = await admin.from("docs").select("path,data").eq("home", home).eq("coll", coll).eq("data->>" + key, value).order("path", { ascending: false }).limit(300);
  if (error) throw error;
  return data.map((d) => ({ ...d.data, id: d.path.slice(coll.length + 1) })) as Row[];
}
async function book(home: string, pocket: string): Promise<{ has: number; list: { id: string; amt: number; data: Row }[] }> {
  const { data, error } = await admin.rpc("pocket_book", { h: home, p: pocket });
  if (error) throw error;
  return data;
}
/* A removed bank or category can point at the one that took over. */
function follow(list: Row[], id: string) {
  let x = list.find((o) => o.id === id);
  for (let n = 0; x?.off && x.to && n < 9; n++) x = list.find((o) => o.id === x!.to);
  return x;
}
const cash = (set: Row, c: number) => (c < 0 ? "-" : "") + (set.currency || "$") + (Math.abs(c) / 100).toFixed(2).replace(/\.00$/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");

async function pocketView(home: string, pocket: string, P: Row, set: Row) {
  const me = "k:" + pocket, [B, W, T, people] = await Promise.all([book(home, pocket), pocketDocs(home, "wants", "p", pocket), pocketDocs(home, "talk", "pk", pocket),
    admin.from("docs").select("path,data").eq("home", home).eq("coll", "people").then(({ data, error }) => { if (error) throw error; return data })]);
  const name = (id: string) => people.find((p) => p.path === "people/" + id)?.data.name || "";
  return {
    name: P.name, cur: set.currency || "$", own: P.own !== false, has: B.has,
    cats: (P.cats ?? []).map((id: string) => follow(set.cats, id)).filter((c: Row | undefined, i: number, l: Row[]) => c && !c.off && l.indexOf(c) === i).map((c: Row) => ({ id: c.id, name: c.name })),
    list: B.list.map(({ id, amt, data: t }) => {
      const base = { id, amt, date: t.date, at: t.at };
      if (t.kind === "pocket") return { ...base, t: "in", from: name(t.by) };
      if (t.kind !== "out" || t.count) return { ...base, t: "fix" };
      return { ...base, t: "out", desc: t.desc, place: t.place || "", cat: follow(set.cats, t.cat)?.name || "", photos: (t.rc ?? []).length, undo: t.by === me && !tooOld(t.at),
        talk: T.filter((c) => c.on === "tx:" + id).sort((a, b) => a.at < b.at ? -1 : 1).map((c) => ({ by: c.by === me ? "" : name(c.by) || "Your family", at: c.at, text: c.text })) };
    }),
    wants: W.filter((w) => w.kind !== "count").sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 40).map((w) => ({ id: w.id, amt: w.amt, why: w.why || "", at: w.at, ans: w.ans || "", got: w.got || 0, note: w.note || "", by: w.ansBy ? name(w.ansBy) : "", closed: !!w.closed })),
  };
}

async function usePocket(home: string, pocket: string, body: Row) {
  const [P, set] = await Promise.all([doc(home, "pockets/" + pocket), doc(home, "settings/main")]);
  if (!P || P.closed || !set) return reply({ closed: true });
  const me = "k:" + pocket, at = new Date().toISOString(), amt = Number(body.amt), said = line(body.text, 200), key = String(body.id ?? "");
  const good = Number.isInteger(amt) && amt > 0 && amt < 1e9, view = async (x = {}) => reply({ ...await pocketView(home, pocket, P, set), ...x });
  const tell = (text: string) => tryTell(family(home), text);
  const isNew = /^[a-z0-9]{10,40}$/.test(key), entry = async () => (await book(home, pocket)).list.find((x) => x.id === key);

  if (body.do === "view") return await view();

  if (body.do === "buy") {
    if (!isNew || !good) return reply({ problem: "Enter the amount." });
    if (!said) return reply({ problem: "Say what you bought." });
    const day = new Date(String(body.date) + "T12:00:00Z").getTime();
    if (!/^\d{4}-\d\d-\d\d$/.test(String(body.date)) || !(day < Date.now() + 1.5 * DAY && day > Date.now() - 62 * DAY)) return reply({ problem: "Choose a date in the last two months." });
    const path = `tx/k${pocket}-${key}`;
    if (await doc(home, path)) return await view();
    const B = await book(home, pocket), mine = Math.max(0, amt - Math.max(0, B.has));
    if (mine && P.own === false) return reply({ problem: `You have ${cash(set, Math.max(0, B.has))}, so this can’t be more than that. Ask for money first.` });
    if (B.list.filter((x) => x.data.by === me && !tooOld(x.data.at)).length >= 60) return reply({ problem: "That is a lot of entries for one day. Try again tomorrow." });
    const rc = [], photos = (Array.isArray(body.photos) ? body.photos : []).slice(0, 3);
    for (const b64 of photos) {
      let bytes: Uint8Array;
      try { if (typeof b64 !== "string" || b64.length > 4e6) throw 0; bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); } catch { return reply({ problem: "A photo could not be used. Take it again." }) }
      const kind = PHOTO.find((k) => k[2].every((v, i) => bytes[i] === v));
      if (!kind) return reply({ problem: "Only photos can be added here." });
      const file = `${home}/${crypto.randomUUID()}.${kind[0]}`, { error } = await admin.storage.from("receipts").upload(file, bytes, { contentType: kind[1], cacheControl: "31536000" });
      if (error) throw error;
      rc.push({ id: file, type: kind[1] });
    }
    const cat = (P.cats ?? []).includes(body.cat) && follow(set.cats, body.cat), bank = follow(set.banks, P.bank), main = set.banks.find((b: Row) => b.main);
    const isMade = await once(home, path, {
      kind: "out", p: pocket, date: body.date, amt, desc: said, place: line(body.place, 80), who: me, by: me, at, rc, plan: "", occ: "",
      bank: (bank && !bank.off ? bank : main).id, cat: cat && !cat.off ? cat.id : "other", split: { [me]: -amt }, acc: "k_" + pocket, ch: { ["k_" + pocket]: -amt }, ...(mine && { own: mine }),
    });
    const has = B.has - amt;
    if (isMade && P.tell !== "ask") await tell(`${P.name} spent ${cash(set, amt)} on ${said}. ${has < 0 ? `You owe ${P.name} ${cash(set, -has)}.` : `${P.name} has ${cash(set, has)} left.`}`);
    return await view();
  }

  if (body.do === "ask") {
    if (!isNew || !good) return reply({ problem: "Enter how much you need." });
    const path = `wants/${key}`;
    if (await doc(home, path)) return await view();
    if ((await pocketDocs(home, "wants", "p", pocket)).filter((w) => w.kind !== "count" && !w.ans && !w.closed).length >= 5) return reply({ problem: "You already have 5 requests waiting. Cancel one, or wait for an answer." });
    if (await once(home, path, { p: pocket, kind: "ask", amt, why: said, at })) await tell(`${P.name} asks for ${cash(set, amt)}${said ? ` for ${said}` : ""}. Open the app to answer.`);
    return await view();
  }

  if (body.do === "cancel") {
    const w = isNew && await doc(home, "wants/" + key);
    if (w && w.p === pocket && w.kind === "ask" && !w.ans) await write(home, "wants/" + key, { ...w, closed: true });
    return await view();
  }

  if (body.do === "count") {
    if (!isNew || !Number.isInteger(amt) || amt < 0 || amt > 1e9) return reply({ problem: "Enter how much cash you have. It can be 0." });
    const { has } = await book(home, pocket);
    if (await once(home, `wants/${key}`, { p: pocket, kind: "count", amt, said: has, at }) && amt !== Math.max(0, has)) await tell(`${P.name} counted ${cash(set, amt)}. The app says ${cash(set, Math.max(0, has))}.`);
    return await view();
  }

  // What is left is about one entry that has to be in this pocket.
  const e = await entry();
  if (!e || e.data.kind !== "out" || e.data.count) return reply({ problem: "This entry is not there any more." });

  if (body.do === "undo") {
    if (e.data.by !== me || tooOld(e.data.at)) return reply({ problem: "This entry can’t be taken back any more. Write a message under it instead." });
    const gone = ["tx/" + key];
    for (const c of await pocketDocs(home, "talk", "on", "tx:" + key)) gone.push("talk/" + c.id);
    const { error } = await admin.from("docs").delete().eq("home", home).in("path", gone);
    if (error) throw error;
    await tell(`${P.name} took back an entry: ${cash(set, e.data.amt)} on ${e.data.desc}.`);
    return await view();
  }
  if (body.do === "reply") {
    if (!said) return reply({ problem: "Write a message first." });
    const c = String(body.msg ?? "");
    if (!/^[a-z0-9]{10,40}$/.test(c)) return reply({ error: "Unknown request" }, 400);
    if (await once(home, "talk/" + c, { on: "tx:" + key, by: me, pk: pocket, at, text: said })) await tell(`${P.name} on ${e.data.desc}: “${said}”`);
    return await view();
  }
  if (body.do === "photo") {
    const f = (e.data.rc ?? [])[Number(body.i)];
    if (!f) return reply({ problem: "This photo is not there any more." });
    const { data, error } = await admin.storage.from("receipts").createSignedUrl(f.id, 600);
    if (error) throw error;
    return reply({ url: data.signedUrl });
  }
  return reply({ error: "Unknown request" }, 400);
}

async function pocketJoined(home: string, pocket: string) {
  const P = await doc(home, "pockets/" + pocket);
  if (!P) return;
  await write(home, "pockets/" + pocket, { ...P, joined: new Date().toISOString() });
  await tryTell(family(home), `${P.name} joined.`);
}
/* The sign-in is gone. The money and the history stay with the family. */
async function pocketLeft(home: string, pocket: string, self: boolean) {
  const P = await doc(home, "pockets/" + pocket);
  if (!P) return;
  const { joined: _, ...rest } = P;
  await write(home, "pockets/" + pocket, rest);
  if (self) await notice(home, { kind: "left", title: `${P.name} left`, text: `${P.name} removed their sign-in. Everything they recorded is still here.` });
}

/* What the family does with a pocket: invite, send a new password link, answer, switch the sign-in off. */
async function runPocket(me: Me, body: Row) {
  const pocket = String(body.pocket), P = await doc(me.home, "pockets/" + pocket);
  if (!P) return reply({ problem: "This could not be found. Open the page again." });
  const { data: m, error } = await admin.from("members").select("user_id").eq("home", me.home).eq("pocket", pocket).maybeSingle();
  if (error) throw error;
  if (body.op === "pockettell") {
    if (m) await tryTell(phones().eq("user_id", m.user_id), line(body.text, 600));
    return reply({ ok: true });
  }
  if (body.op === "pocketend") {
    // A link that was sent but never used must not open the pocket again.
    const { error: e1 } = await admin.from("invites").delete().eq("home", me.home).eq("pocket", pocket).is("used_at", null);
    if (e1) throw e1;
    if (m) {
      const { error: e2 } = await admin.auth.admin.deleteUser(m.user_id);
      if (e2) throw e2;
    }
    await pocketLeft(me.home, pocket, false);
    return reply({ ok: true });
  }
  if (body.kind === "password") return m ? reply({ code: await invite("password", me.home, m.user_id) }) : reply({ error: "Not allowed" }, 403);
  if (body.kind === "pocket" && !m && !P.closed) return reply({ code: await invite("pocket", me.home, null, pocket) });
  return reply({ error: "Not allowed" }, 403);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.op === "join") return await join(body);
    if (body.op === "leave") return await leave(req, body.last === true);

    const me = await member(req);
    if (!me) return reply({ error: "Not allowed" }, 403);

    // From here on, a pocket may only do what is listed in this block.
    if (me.pocket) {
      if (body.op === "pocket") return await usePocket(me.home, me.pocket, body);
      if (!["key", "on", "off", "test"].includes(body.op)) return reply({ error: "Not allowed" }, 403);
    }

    if (body.op === "support") return await support(me, body.gift);
    if (body.op === "thank") return await thank(me, body);

    if (body.op === "pockettell" || body.op === "pocketend" || (body.op === "invite" && body.pocket)) return await runPocket(me, body);
    if (body.op === "invite") {
      if (body.kind === "join") return reply({ code: await invite("join", me.home) });
      if (body.kind === "new") {
        const { data: h } = await admin.from("homes").select("owner").eq("id", me.home).single();
        return h?.owner ? reply({ code: await invite("new", null) }) : reply({ error: "Not allowed" }, 403);
      }
      if (body.kind === "password") {
        // Only for someone in the same home.
        const { data: m } = await admin.from("members").select("user_id").eq("home", me.home).eq("user_id", String(body.user)).maybeSingle();
        return m ? reply({ code: await invite("password", me.home, m.user_id) }) : reply({ error: "Not allowed" }, 403);
      }
    }

    if (body.op === "key") return reply({ key: (await signingKeys()).public_key });

    if (body.op === "on") {
      const s = body.sub;
      if (!/^https:\/\//.test(s?.endpoint ?? "") || s.endpoint.length > 2000 || typeof s.keys?.p256dh !== "string" || typeof s.keys?.auth !== "string") {
        return reply({ error: "Not a phone" }, 400);
      }
      const { error } = await admin.from("push_subs").upsert({ endpoint: s.endpoint, user_id: me.id, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } });
      if (error) throw error;
      return reply({ ok: true });
    }

    if (body.op === "off") {
      const { error } = await admin.from("push_subs").delete().eq("endpoint", String(body.endpoint)).eq("user_id", me.id);
      if (error) throw error;
      return reply({ ok: true });
    }

    if (body.op === "tell" || body.op === "test") {
      const text = String(body.text ?? "").slice(0, 600);
      if (!text) return reply({ error: "Nothing to send" }, 400);
      const { data: subs, error } = await (body.op === "test" ? phones().eq("user_id", me.id) : family(me.home).neq("user_id", me.id));
      if (error) throw error;
      return reply({ sent: await send(subs, text) });
    }
    return reply({ error: "Unknown request" }, 400);
  } catch (e) {
    console.error((e as Error).message ?? e);
    return reply({ error: "Something went wrong" }, 500);
  }
});
