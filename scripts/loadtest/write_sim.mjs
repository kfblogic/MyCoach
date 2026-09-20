// Simulasi TULIS terautentikasi: N customer uji + 1 trainer uji bekerja bersamaan.
//   1. customer sign-in -> insert booking (sessions pending_confirmation, notes "LOADTEST")
//   2. customer mencoba memaksa status (pending->upcoming, ->completed): HARUS ditolak trigger
//      bookings_guard_session_status (jika migration belum ter-apply dilaporkan "GUARD_MISSING")
//   3. trainer mengonfirmasi semua booking (pending->upcoming) paralel
//   4. customer & trainer saling kirim chat BERSAMAAN ke percakapan yang sama; akhirnya jumlah pesan
//      harus == yang dikirim (uji lost update; butuh RPC append_chat_message, jika belum -> "CHAT_RPC_MISSING")
//   5. penyelesaian sesi: trainer ongoing -> in_progress -> waiting_customer_confirm; customer memanggil RPC
//      complete_booking_session (harus berhasil SEKALI), panggilan kedua & panggilan trainer HARUS ditolak;
//      selisih trainer.total_points harus == jumlah points_added (tidak ada pembayaran ganda / hilang)
// Akun uji (JANGAN akun asli) di scripts/loadtest/.accounts.json (di-gitignore):
//   { "trainer": {"email":"..","password":".."}, "categoryId": "<uuid service_categories>",
//     "customers": [ {"email":"..","password":".."}, ... ] }
// Pakai: node scripts/loadtest/write_sim.mjs [maxUsers=100] [chatMsgsPerSide=5]
import fs from "node:fs";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../../.env", import.meta.url), "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])
);
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL, KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const accPath = new URL("./.accounts.json", import.meta.url);
if (!fs.existsSync(accPath)) {
  console.error([
    "scripts/loadtest/.accounts.json belum ada.",
    "Buat dulu akun uji (ganti KEY dengan service key asli, tanpa tanda kurung):",
    "  SERVICE_ROLE_KEY=KEY node scripts/loadtest/provision_accounts.mjs 20",
    "atau isi manual: format ada di komentar atas file ini.",
  ].join(String.fromCharCode(10)));
  process.exit(2);
}
const acc = JSON.parse(fs.readFileSync(accPath, "utf8"));
const N = Math.min(Number(process.argv[2] ?? 100), acc.customers.length);
const MSGS = Number(process.argv[3] ?? 5);

const lat = {}; const cnt = {};
const pct = (a, p) => (a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0);
const bump = (k) => (cnt[k] = (cnt[k] ?? 0) + 1);

async function call(tag, token, path, { method = "GET", body, prefer } = {}) {
  const t0 = performance.now();
  let r, j = null;
  try {
    r = await fetch(`${URL_}${path}`, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: { apikey: KEY, Authorization: `Bearer ${token ?? KEY}`, "content-type": "application/json", ...(prefer ? { Prefer: prefer } : {}) },
    });
    const t = await r.text(); try { j = JSON.parse(t); } catch { j = t; }
  } catch (e) { r = { status: -1, ok: false }; j = String(e); }
  (lat[tag] ??= []).push(performance.now() - t0);
  if (r.status >= 500 || r.status === -1) bump("5xx_or_network");
  return { status: r.status, ok: r.ok, j };
}
const login = async (a) => {
  const r = await call("login", null, "/auth/v1/token?grant_type=password", { method: "POST", body: { email: a.email, password: a.password } });
  if (!r.ok) throw new Error(`login gagal ${a.email}: ${r.status}`);
  return { token: r.j.access_token, id: r.j.user.id };
};

const trainer = await login(acc.trainer);
const users = [];
const ptsOf = async () => Number((await call("pts", trainer.token, `/rest/v1/trainer?id=eq.${trainer.id}&select=total_points`)).j?.[0]?.total_points ?? 0);
const ptsBefore = await ptsOf();
const t0 = performance.now();

await Promise.all(acc.customers.slice(0, N).map(async (c, i) => {
  try {
    const me = await login(c);
    const day = `2099-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 27)).padStart(2, "0")}`;
    const time = `${String(6 + (i % 14)).padStart(2, "0")}:00`;
    const ins = await call("booking_insert", me.token, "/rest/v1/bookings", {
      method: "POST", prefer: "return=representation",
      body: { customer_id: me.id, trainer_id: trainer.id, service_category_id: acc.categoryId, notes: "LOADTEST",
              sessions: [{ date: day, time, status: "pending_confirmation" }], address: {}, booking_type: "single", members: [] },
    });
    if (!ins.ok) { bump("booking_insert_fail"); return; }
    const b = Array.isArray(ins.j) ? ins.j[0] : ins.j;
    users.push({ me, b, day, time });

    // percobaan curang customer
    for (const st of ["upcoming", "completed"]) {
      const r = await call("guard_probe", me.token, `/rest/v1/bookings?id=eq.${b.id}`, {
        method: "PATCH", prefer: "return=minimal",
        body: { sessions: [{ date: day, time, status: st }] },
      });
      bump(r.ok ? "GUARD_MISSING" : "guard_blocked");
    }
  } catch (e) { bump("setup_error"); console.error(String(e).slice(0, 120)); }
}));

// trainer mengonfirmasi (jalur sah)
await Promise.all(users.map(async (u) => {
  const r = await call("trainer_confirm", trainer.token, `/rest/v1/bookings?id=eq.${u.b.id}`, {
    method: "PATCH", prefer: "return=minimal",
    body: { sessions: [{ date: u.day, time: u.time, status: "upcoming" }] },
  });
  bump(r.ok ? "trainer_confirm_ok" : "trainer_confirm_fail");
}));

// chat bersamaan
await Promise.all(users.map(async (u) => {
  const conv = await call("conv_upsert", u.me.token, "/rest/v1/conversations?on_conflict=trainer_id,customer_id", {
    method: "POST", prefer: "resolution=merge-duplicates,return=representation",
    body: { trainer_id: trainer.id, customer_id: u.me.id, messages: [], last_message: "LOADTEST", last_message_at: new Date().toISOString(), last_sender_id: u.me.id },
  });
  const c = Array.isArray(conv.j) ? conv.j[0] : conv.j;
  if (!conv.ok || !c?.id) { bump("conv_fail"); return; }
  const before = (c.messages ?? []).length;
  const send = (tok, who, k) => call("chat_send", tok, "/rest/v1/rpc/append_chat_message", {
    method: "POST", body: { p_conversation_id: c.id, p_message: { id: `${who}-${k}-${Math.random()}`, text: `LT ${who} ${k}`, created_at: new Date().toISOString() }, p_last_message: `LT ${who} ${k}` },
  });
  const rs = await Promise.all(Array.from({ length: MSGS }, (_, k) => [send(u.me.token, "c", k), send(trainer.token, "t", k)]).flat());
  if (rs.some((r) => r.status === 404)) { bump("CHAT_RPC_MISSING"); return; }
  const fin = await call("conv_read", u.me.token, `/rest/v1/conversations?id=eq.${c.id}&select=messages`);
  const got = (fin.j?.[0]?.messages ?? []).length - before;
  bump(got === MSGS * 2 ? "chat_no_loss" : "CHAT_LOST_MESSAGES");
}));

// penyelesaian sesi
let paid = 0;
await Promise.all(users.map(async (u) => {
  for (const st of ["ongoing", "in_progress", "waiting_customer_confirm"]) {
    const r = await call("trainer_progress", trainer.token, `/rest/v1/bookings?id=eq.${u.b.id}`, {
      method: "PATCH", prefer: "return=minimal", body: { sessions: [{ date: u.day, time: u.time, status: st }] },
    });
    if (!r.ok) { bump("trainer_progress_fail"); return; }
  }
  const rpc = (tok) => call("complete_rpc", tok, "/rest/v1/rpc/complete_booking_session", {
    method: "POST", body: { p_trainer_id: trainer.id, p_booking_id: u.b.id, p_session_date: u.day, p_session_time: u.time },
  });
  const t = await rpc(trainer.token);
  bump(t.ok ? "MONEY_TRAINER_SELF_COMPLETE" : "trainer_self_complete_blocked");
  const c1 = await rpc(u.me.token);
  if (c1.ok) { bump("customer_complete_ok"); paid += Number(c1.j?.points_added ?? 0); } else bump("customer_complete_fail");
  const c2 = await rpc(u.me.token);
  bump(c2.ok ? "MONEY_DOUBLE_PAYMENT" : "double_complete_blocked");
}));
const ptsAfter = await ptsOf();
bump(ptsAfter - ptsBefore === paid ? "points_delta_matches" : "MONEY_POINTS_MISMATCH");
console.log(`poin trainer: ${ptsBefore} -> ${ptsAfter} (selisih ${ptsAfter - ptsBefore}, dibayar RPC ${paid})`);

const dur = ((performance.now() - t0) / 1000).toFixed(1);
console.log(`\nWRITE SIM: ${users.length}/${N} user aktif, ${dur}s`);
console.table(Object.fromEntries(Object.entries(lat).map(([k, a]) => [k, { n: a.length, p50: Math.round(pct(a, 0.5)), p95: Math.round(pct(a, 0.95)), max: Math.round(Math.max(...a)) }])));
console.log("hasil:", cnt);
const bad = ["GUARD_MISSING", "CHAT_LOST_MESSAGES", "CHAT_RPC_MISSING", "5xx_or_network", "setup_error", "trainer_confirm_fail", "trainer_progress_fail", "customer_complete_fail", "MONEY_TRAINER_SELF_COMPLETE", "MONEY_DOUBLE_PAYMENT", "MONEY_POINTS_MISMATCH", "booking_insert_fail", "conv_fail"].filter((k) => cnt[k]);
console.log(bad.length ? `TEMUAN: ${bad.join(", ")}` : "SEMUA PASS");
process.exit(bad.length ? 1 : 0);
