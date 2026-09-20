// Membuat akun UJI (1 trainer + N customer) untuk write_sim.mjs, lalu menulis .accounts.json (di-gitignore).
// Butuh service role key — JALANKAN SENDIRI, jangan kirim key ke chat/orang lain:
//   SERVICE_ROLE_KEY=<key> node scripts/loadtest/provision_accounts.mjs [customers=20]
// (Key hanya dibaca dari environment proses ini; tidak pernah ditulis ke file.)
// Akun ditandai user_metadata.loadtest=true supaya deprovision_accounts.mjs bisa membersihkannya.
import fs from "node:fs";
import crypto from "node:crypto";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../../.env", import.meta.url), "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])
);
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL;
const SK = process.env.SERVICE_ROLE_KEY;
if (!SK) { console.error("SERVICE_ROLE_KEY belum di-set di environment."); process.exit(1); }
const N = Number(process.argv[2] ?? 20);
if (!(N >= 1 && N <= 200)) { console.error("customers harus 1..200"); process.exit(1); }

const H = { apikey: SK, Authorization: `Bearer ${SK}`, "content-type": "application/json" };
const api = async (path, method = "GET", body, extra = {}) => {
  const r = await fetch(`${URL_}${path}`, { method, headers: { ...H, ...extra }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { ok: r.ok, status: r.status, j };
};
const pw = () => crypto.randomBytes(12).toString("base64url") + "aA1!";
const stamp = Date.now().toString(36);

async function makeUser(kind, i) {
  const email = `lt-${kind}-${stamp}-${String(i).padStart(3, "0")}@example.com`;
  const password = pw();
  const r = await api("/auth/v1/admin/users", "POST", {
    email, password, email_confirm: true,
    user_metadata: { loadtest: true, role: kind, full_name: `LT ${kind} ${i}` },
  });
  if (!r.ok) throw new Error(`createUser ${kind} ${i}: ${r.status} ${JSON.stringify(r.j).slice(0, 120)}`);
  const id = r.j.id;
  const up = { Prefer: "resolution=merge-duplicates" };
  const p = await api("/rest/v1/profiles?on_conflict=id", "POST", { id, full_name: `LT ${kind} ${i}`, role: kind, email }, up);
  if (!p.ok) console.warn(`profiles ${kind} ${i}: ${p.status} ${JSON.stringify(p.j).slice(0, 100)}`);
  const t = await api(`/rest/v1/${kind}?on_conflict=id`, "POST", { id }, up);
  if (!t.ok) console.warn(`${kind} row ${i}: ${t.status} ${JSON.stringify(t.j).slice(0, 100)}`);
  return { email, password, id };
}

const cat = await api("/rest/v1/service_categories?select=id,name&limit=1");
if (!cat.ok || !cat.j?.[0]) { console.error("Tidak menemukan service_categories", cat.status); process.exit(1); }

const trainer = await makeUser("trainer", 0);
const customers = [];
for (let i = 1; i <= N; i++) customers.push(await makeUser("customer", i));

fs.writeFileSync(new URL("./.accounts.json", import.meta.url), JSON.stringify(
  { trainer: { email: trainer.email, password: trainer.password }, categoryId: cat.j[0].id, customers: customers.map(({ email, password }) => ({ email, password })) }, null, 2));
console.log(`OK: 1 trainer + ${customers.length} customer dibuat. Kategori uji: ${cat.j[0].name}. Tulis ke scripts/loadtest/.accounts.json (gitignored).`);
console.log("Jalankan: node scripts/loadtest/write_sim.mjs " + N + " 5   |   Bersihkan: SERVICE_ROLE_KEY=<key> node scripts/loadtest/deprovision_accounts.mjs");
