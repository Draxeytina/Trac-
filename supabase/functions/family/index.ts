// Two jobs that must not run on a phone: making sign-ins from invitations, and sending
// "who spent what" to the other phones in the same home.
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

type Me = { id: string; home: string };
async function member(req: Request): Promise<Me | null> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  if (!data?.user) return null;
  const { data: row } = await admin.from("members").select("home").eq("user_id", data.user.id).maybeSingle();
  return row ? { id: data.user.id, home: row.home } : null;
}

const hash = async (code: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code)))].map((b) => b.toString(16).padStart(2, "0")).join("");

async function invite(kind: string, home: string | null, user_id: string | null = null) {
  const code = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const { error } = await admin.from("invites").insert({ code_hash: await hash(code), kind, home, user_id });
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
    const { error: e3 } = await admin.from("members").insert({ user_id: made, home: to });
    if (e3) throw e3;
    return reply({ email });
  } catch (e) {
    if (home) await admin.from("homes").delete().eq("id", home);
    if (made) await admin.auth.admin.deleteUser(made);
    await admin.from("invites").update({ used_at: null }).eq("code_hash", code_hash);
    const code = (e as { code?: string }).code;
    if (code === "email_exists") return reply({ problem: "This email already has a sign-in. Use another email." });
    if (code === "weak_password") return reply({ problem: "This password is too easy to guess. Choose another." });
    throw e;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.op === "join") return await join(body);

    const me = await member(req);
    if (!me) return reply({ error: "Not allowed" }, 403);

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
      const q = admin.from("push_subs").select("endpoint, keys, members!inner(home)").eq("members.home", me.home);
      const { data: subs, error } = await (body.op === "test" ? q.eq("user_id", me.id) : q.neq("user_id", me.id));
      if (error) throw error;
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
      return reply({ sent });
    }
    return reply({ error: "Unknown request" }, 400);
  } catch (e) {
    console.error((e as Error).message ?? e);
    return reply({ error: "Something went wrong" }, 500);
  }
});
