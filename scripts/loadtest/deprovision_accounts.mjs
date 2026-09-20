// Menghapus SEMUA akun uji (user_metadata.loadtest=true) beserta data turunannya. Jalankan sendiri:
//   SERVICE_ROLE_KEY=<key> node scripts/loadtest/deprovision_accounts.mjs
import fs from "node:fs";
const env = Object.fromEntries(
  fs.readFileSync(new URL("../../.env", import.meta.url), "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])
);
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL, SK = process.env.SERVICE_ROLE_KEY;
if (!SK) { console.error("SERVICE_ROLE_KEY belum di-set."); process.exit(1); }
const H = { apikey: SK, Authorization: `Bearer ${SK}`, "content-type": "application/json" };
const call = async (p, m = "GET", b) => { const r = await fetch(URL_ + p, { method: m, headers: H, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { ok: r.ok, status: r.status, j }; };

const ids = [];
for (let page = 1; page <= 20; page++) {
  const r = await call(`/auth/v1/admin/users?page=${page}&per_page=200`);
  const us = r.j?.users ?? [];
  ids.push(...us.filter((u) => u.user_metadata?.loadtest === true).map((u) => u.id));
  if (us.length < 200) break;
}
console.log(`${ids.length} akun uji ditemukan.`);
if (!ids.length) process.exit(0);
const inList = `in.(${ids.join(",")})`;
const steps = [
  ["training_session_reports", "customer_id"], ["trainer_points_history", "trainer_id"], ["booking_complaints", "customer_id"],
  ["notifications", "user_id"], ["push_tokens", "user_id"], ["conversations", "customer_id"], ["conversations", "trainer_id"],
  ["bookings", "customer_id"], ["bookings", "trainer_id"], ["customer", "id"], ["trainer", "id"], ["profiles", "id"],
];
for (const [t, col] of steps) {
  const r = await call(`/rest/v1/${t}?${col}=${inList}`, "DELETE");
  console.log(`${r.ok ? "ok  " : "GAGAL"} ${t}.${col} ${r.ok ? "" : r.status + " " + JSON.stringify(r.j).slice(0, 90)}`);
}
let fail = 0;
for (const id of ids) { const r = await call(`/auth/v1/admin/users/${id}`, "DELETE"); if (!r.ok) { fail++; console.warn("gagal hapus user", id, r.status, JSON.stringify(r.j).slice(0, 90)); } }
console.log(`Selesai. user dihapus: ${ids.length - fail}, gagal: ${fail}`);
try { fs.unlinkSync(new URL("./.accounts.json", import.meta.url)); console.log(".accounts.json dihapus"); } catch {}
