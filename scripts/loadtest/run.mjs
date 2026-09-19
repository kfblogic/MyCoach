// Load test read-only: N virtual user paralel membaca endpoint publik Supabase (anon key).
// Pakai: node scripts/loadtest/run.mjs [users=100] [rounds=5]
// Aman: hanya SELECT, tanpa tulis. Kredensial dari .env (EXPO_PUBLIC_SUPABASE_*).
import fs from "node:fs";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../../.env", import.meta.url), "utf8")
    .split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])
);
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL, KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const USERS = Number(process.argv[2] ?? 100), ROUNDS = Number(process.argv[3] ?? 5);

const endpoints = [
  ["categories", "service_categories?select=id,name&limit=50"],
  ["trainers", "trainer?select=id&limit=20"],
  ["videos", "trainer_videos?select=id,title,views&order=views.desc&limit=20"],
  ["settings", "payment_settings?select=tax,service_fee&limit=1"],
  ["blocks_view", "trainer_schedule_blocks_public?select=trainer_id,kind&limit=50"],
  ["faqs", "faqs?select=id&limit=25"],
  ["services", "service_categories?select=id,name,group_id&limit=50"],
];
// RPC/Storage (anon harus DITOLAK cepat — ikut diukur sebagai beban penolakan)
const denied = [
  ["rpc_denied", "rpc/ensure_referral_code", "POST", "{}"],
  ["storage_list", "storage/list/verification", "POST", '{"prefix":"","limit":5}'],
];

const stats = {};
const pct = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;

async function hit(name, path, method = "GET", body) {
  const t0 = performance.now();
  let status = 0;
  try {
    const base = path.startsWith("storage/list/") ? `${URL_}/storage/v1/object/${path.replace("storage/list/", "list/")}` : `${URL_}/rest/v1/${path}`;
    const r = await fetch(base, { method, body, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "content-type": "application/json" } });
    status = r.status; await r.arrayBuffer();
  } catch { status = -1; }
  const ms = performance.now() - t0;
  (stats[name] ??= { ms: [], codes: {} }).ms.push(ms);
  stats[name].codes[status] = (stats[name].codes[status] ?? 0) + 1;
}

async function user(i) {
  for (let r = 0; r < ROUNDS; r++) {
    for (const [n, p] of endpoints) await hit(n, p);
    for (const [n, p, m, b] of denied) await hit(n, p, m, b);
    await new Promise((res) => setTimeout(res, 200 + Math.random() * 600)); // think time
  }
}

const t0 = Date.now();
await Promise.all(Array.from({ length: USERS }, (_, i) => new Promise((r) => setTimeout(r, (i / USERS) * 3000)).then(() => user(i))));
console.log(`users=${USERS} rounds=${ROUNDS} durasi=${((Date.now() - t0) / 1000).toFixed(1)}s`);
for (const [n, s] of Object.entries(stats))
  console.log(n.padEnd(12), `n=${s.ms.length}`, `p50=${pct(s.ms, .5).toFixed(0)}ms`, `p95=${pct(s.ms, .95).toFixed(0)}ms`, `p99=${pct(s.ms, .99).toFixed(0)}ms`, `max=${Math.max(...s.ms).toFixed(0)}ms`, JSON.stringify(s.codes));
