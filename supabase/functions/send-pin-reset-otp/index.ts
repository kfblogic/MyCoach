// supabase/functions/send-pin-reset-otp/index.ts
// Kirim 6 digit kode reset PIN ke email akun yang sedang login.
//
// Penerima SELALU email milik pemanggil (diambil dari token, bukan dari body),
// jadi tidak ada cara mengirim kode ke alamat orang lain.
// Email lewat _shared/mailer.ts: SMTP (secret SMTP_*) bila ada, kalau tidak Resend (RESEND_API_KEY).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendMail, mailConfigured } from "../_shared/mailer.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FROM = Deno.env.get("PIN_RESET_FROM") || undefined; // kosong -> mailer memilih dari secret yang ada

const PURPOSE = "pin_reset";
const TTL_MINUTES = 10;
const MAX_SENDS = 3;
const RATE_WINDOW_MINUTES = 15;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function emailHtml(code: string) {
  return `<!doctype html><html><body style="margin:0;background:#0A0A0A;padding:32px 16px;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:420px;margin:0 auto;background:#141414;border-radius:16px;padding:28px">
    <h1 style="margin:0 0 8px;color:#EFD36A;font-size:20px">Reset PIN MyCoach</h1>
    <p style="margin:0 0 20px;color:#C2C2C2;font-size:14px;line-height:22px">
      Masukkan kode di bawah ini pada aplikasi untuk membuat PIN baru.
      Kode berlaku ${TTL_MINUTES} menit.
    </p>
    <div style="background:#312E24;border-radius:12px;padding:16px;text-align:center">
      <span style="color:#EFD36A;font-size:32px;letter-spacing:8px;font-weight:bold">${code}</span>
    </div>
    <p style="margin:20px 0 0;color:#757575;font-size:12px;line-height:20px">
      Jangan bagikan kode ini kepada siapa pun, termasuk pihak yang mengaku dari MyCoach.
      Kalau kamu tidak meminta reset PIN, abaikan email ini.
    </p>
  </div></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!mailConfigured()) return json({ error: "Layanan email belum dikonfigurasi." }, 503);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) return json({ error: "missing authorization" }, 401);

  const asCaller = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userRes, error: userErr } = await asCaller.auth.getUser();
  const user = userRes?.user;
  if (userErr || !user?.email) return json({ error: "unauthorized" }, 401);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const since = new Date(Date.now() - RATE_WINDOW_MINUTES * 60 * 1000).toISOString();
  const { count } = await admin
    .from("email_otps")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("purpose", PURPOSE)
    .gte("created_at", since);

  if ((count ?? 0) >= MAX_SENDS) {
    return json({ error: `Terlalu banyak permintaan kode. Coba lagi ${RATE_WINDOW_MINUTES} menit lagi.` }, 429);
  }

  // RNG kriptografis (Math.random tidak aman untuk kode verifikasi). Rejection sampling
  // agar distribusi 6 digit merata.
  const rnd = new Uint32Array(1);
  do { crypto.getRandomValues(rnd); } while (rnd[0] >= 4_294_000_000);
  const code = String(100000 + (rnd[0] % 900000));
  const codeHash = await sha256(`${user.id}:${PURPOSE}:${code}`);

  const { error: insertErr } = await admin.from("email_otps").insert({
    user_id: user.id,
    purpose: PURPOSE,
    code_hash: codeHash,
    expires_at: new Date(Date.now() + TTL_MINUTES * 60 * 1000).toISOString(),
  });
  if (insertErr) {
    console.error("insert otp failed", insertErr);
    return json({ error: "Gagal membuat kode." }, 500);
  }

  const mail = await sendMail({
    from: FROM,
    to: user.email,
    subject: `Kode reset PIN MyCoach: ${code}`,
    html: emailHtml(code),
  });
  if (!mail.ok) {
    // Kode yang sudah tersimpan tidak berguna kalau email gagal terkirim — batalkan supaya
    // tidak menghabiskan jatah rate limit user.
    await admin.from("email_otps").delete().eq("user_id", user.id).eq("purpose", PURPOSE).eq("code_hash", codeHash);
    // Catat penyebab (tanpa kredensial) ke error_log supaya admin bisa mendiagnosis tanpa akses log fungsi.
    await admin.from("error_log").upsert(
      {
        user_id: user.id,
        device: "edge:send-pin-reset-otp",
        errors: [{ tag: "mail_failed", error: mail.error, detail: mail.detail ?? null, at: new Date().toISOString() }],
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,device" },
    );
    return json({ error: "Gagal mengirim email kode." }, 502);
  }

  return json({ ok: true, email: user.email, expiresInMinutes: TTL_MINUTES });
});
