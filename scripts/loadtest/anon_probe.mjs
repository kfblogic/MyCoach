// Probe RLS: baca tabel sensitif dengan anon key (tanpa login). Diharapkan 0 baris / 401 / 403.
import fs from "node:fs";
const env = Object.fromEntries(fs.readFileSync(new URL("../../.env", import.meta.url), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
const U = env.EXPO_PUBLIC_SUPABASE_URL, K = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const tables = ["profiles","customer","trainer","bookings","payments","customer_health_profiles","notifications","verifications","messages","chat_messages","conversations","trainer_bank_accounts","trainer_bank_config","customer_security","phone_verifications","booking_complaints","session_notes","session_plans","booking_attachments","trainer_schedule_blocks","trainer_videos","trainer_video_comments","withdrawals","customer_package_session","trainer_certificates","certificates","user_devices","push_tokens","error_logs","points_transactions","admin_logs"];
for (const t of tables) {
  const r = await fetch(`${U}/rest/v1/${t}?select=*&limit=3`, { headers: { apikey: K, Authorization: `Bearer ${K}` } });
  const body = await r.text(); let n = "";
  try { const j = JSON.parse(body); n = Array.isArray(j) ? `${j.length} baris` : (j.code || j.message || ""); } catch {}
  console.log(t.padEnd(28), r.status, n, Array.isArray(JSON.parse(body||"[]")) && JSON.parse(body).length ? "  <-- TERBACA ANON" : "");
}
