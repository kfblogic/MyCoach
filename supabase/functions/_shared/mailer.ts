// supabase/functions/_shared/mailer.ts
//
// Satu pintu untuk kirim email dari Edge Function. Provider dipilih dari secret yang ada:
//   1. SMTP  — SMTP_HOST + SMTP_USERNAME + SMTP_PASSWORD (+ SMTP_PORT, default 465)
//   2. Resend — RESEND_API_KEY (pengirim onboarding@resend.dev hanya boleh ke pemilik akun
//      Resend; untuk penerima lain butuh domain terverifikasi)
// Alamat pengirim: `mailFrom` (argumen) -> MAIL_FROM -> SMTP_FROM -> SMTP_USERNAME.
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

export type MailResult = { ok: true; provider: "smtp" | "resend" } | { ok: false; error: "not_configured" | "send_failed"; detail?: string };

const env = (k: string) => (Deno.env.get(k) ?? "").trim();

export function mailConfigured(): boolean {
  return !!(env("SMTP_HOST") && env("SMTP_USERNAME") && env("SMTP_PASSWORD")) || !!env("RESEND_API_KEY");
}

function fromAddress(preferred?: string): string {
  const u = env("SMTP_USERNAME");
  return preferred?.trim() || env("MAIL_FROM") || env("SMTP_FROM") || (u.includes("@") ? `MyCoach Indonesia <${u}>` : "MyCoach Indonesia <onboarding@resend.dev>");
}

export async function sendMail(opts: { to: string; subject: string; html: string; from?: string }): Promise<MailResult> {
  const host = env("SMTP_HOST");
  const user = env("SMTP_USERNAME");
  const pass = env("SMTP_PASSWORD");

  if (host && user && pass) {
    const port = Number(env("SMTP_PORT")) || 465;
    const client = new SMTPClient({
      connection: {
        hostname: host,
        port,
        // 465 = TLS langsung (SMTPS); 587/25 = STARTTLS otomatis oleh klien.
        tls: port === 465,
        auth: { username: user, password: pass },
      },
    });
    try {
      // `from` di header harus alamat yang diizinkan server SMTP; kalau tidak berformat email
      // (mis. SMTP_USERNAME bukan email) pengiriman ditolak server dan errornya muncul di detail.
      await client.send({ from: fromAddress(opts.from), to: opts.to, subject: opts.subject, html: opts.html });
      return { ok: true, provider: "smtp" };
    } catch (e) {
      console.error("mailer: smtp gagal", host, port, String(e));
      return { ok: false, error: "send_failed", detail: String(e).slice(0, 200) };
    } finally {
      try { await client.close(); } catch { /* koneksi sudah tertutup */ }
    }
  }

  const key = env("RESEND_API_KEY");
  if (key) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: fromAddress(opts.from), to: [opts.to], subject: opts.subject, html: opts.html }),
      });
      if (res.ok) return { ok: true, provider: "resend" };
      const detail = await res.text().catch(() => "");
      console.error("mailer: resend gagal", res.status, detail);
      return { ok: false, error: "send_failed", detail: `${res.status} ${detail}`.slice(0, 200) };
    } catch (e) {
      console.error("mailer: resend error", String(e));
      return { ok: false, error: "send_failed", detail: String(e).slice(0, 200) };
    }
  }

  return { ok: false, error: "not_configured" };
}
