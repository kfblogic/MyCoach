// supabase/functions/_shared/notifyUser.ts
//
// Satu tempat untuk memberi tahu customer/trainer soal keputusan admin:
// verifikasi, blokir, suspend, dan pemulihan akun. Mengirim dua kanal sekaligus
// — baris `notifications` (masuk daftar in-app + push lewat trigger yang sudah
// ada) dan email lewat Resend.
//
// Keduanya best-effort: keputusan admin sudah tersimpan sebelum fungsi ini
// dipanggil, jadi gangguan provider email tidak boleh membatalkannya.
import type { SupabaseClient } from "@supabase/supabase-js";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM = Deno.env.get("ADMIN_NOTIFY_FROM") ?? "MyCoach Indonesia <onboarding@resend.dev>";

export type NotifyEvent =
  | "verification_approved"
  | "verification_rejected"
  | "account_blocked"
  | "account_suspended"
  | "account_restored";

interface Copy {
  subject: string;
  heading: string;
  /** Paragraf utama email + isi notifikasi in-app. */
  body: string;
  /** Ditampilkan sebagai judul notifikasi in-app. */
  title: string;
  tone: "good" | "bad";
}

function copyFor(event: NotifyEvent, name: string, reason: string | null): Copy {
  const hi = name ? `Halo ${name},` : "Halo,";
  const alasan = reason ? ` Alasan: ${reason}.` : "";

  switch (event) {
    case "verification_approved":
      return {
        title: "Verifikasi disetujui",
        subject: "Verifikasi akun MyCoach kamu disetujui",
        heading: "Verifikasi Disetujui",
        body: `${hi} verifikasi identitasmu sudah disetujui admin. Semua fitur trainer — jadwal, ketersediaan, dan riwayat — sekarang terbuka. Selamat bergabung.`,
        tone: "good",
      };
    case "verification_rejected":
      return {
        title: "Verifikasi ditolak",
        subject: "Verifikasi akun MyCoach kamu perlu diperbaiki",
        heading: "Verifikasi Ditolak",
        body: `${hi} data verifikasimu belum bisa kami setujui.${alasan} Kamu bisa mengirim ulang lewat menu Verifikasi Akun di aplikasi.`,
        tone: "bad",
      };
    case "account_blocked":
      return {
        title: "Akun diblokir",
        subject: "Akun MyCoach kamu diblokir",
        heading: "Akun Diblokir",
        body: `${hi} akunmu diblokir oleh admin dan tidak bisa dipakai untuk masuk.${alasan} Hubungi dukungan MyCoach kalau kamu merasa ini keliru.`,
        tone: "bad",
      };
    case "account_suspended":
      return {
        title: "Akun ditangguhkan",
        subject: "Akun MyCoach kamu ditangguhkan sementara",
        heading: "Akun Ditangguhkan",
        body: `${hi} akunmu ditangguhkan sementara.${alasan} Kamu akan bisa masuk lagi setelah masa penangguhan berakhir.`,
        tone: "bad",
      };
    case "account_restored":
      return {
        title: "Akun aktif kembali",
        subject: "Akun MyCoach kamu aktif kembali",
        heading: "Akun Aktif Kembali",
        body: `${hi} akunmu sudah aktif kembali dan bisa dipakai seperti biasa.`,
        tone: "good",
      };
  }
}

function emailHtml(c: Copy, extra: string | null) {
  const accent = c.tone === "good" ? "#2AC659" : "#E56D61";
  return `<!doctype html><html><body style="margin:0;background:#0A0A0A;padding:32px 16px;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:480px;margin:0 auto;background:#141414;border-radius:16px;padding:28px">
    <h1 style="margin:0 0 12px;color:${accent};font-size:20px">${c.heading}</h1>
    <p style="margin:0 0 16px;color:#C2C2C2;font-size:14px;line-height:22px">${escapeHtml(c.body)}</p>
    ${
      extra
        ? `<div style="background:#1C1C1C;border-left:3px solid ${accent};border-radius:8px;padding:12px 14px;margin:0 0 16px">
             <p style="margin:0;color:#9E9E9E;font-size:13px;line-height:20px">${extra}</p>
           </div>`
        : ""
    }
    <p style="margin:20px 0 0;color:#757575;font-size:12px;line-height:20px">
      Email ini dikirim otomatis oleh sistem MyCoach Indonesia. Balasan ke alamat ini tidak terbaca.
    </p>
  </div></body></html>`;
}

/** Lolos HTML apa pun yang masuk dari catatan admin — isinya ditulis manusia. */
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (ch) =>
    ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch === '"' ? "&quot;" : "&#39;"
  );

export async function notifyUser(
  admin: SupabaseClient,
  opts: {
    userId: string;
    email: string | null;
    /** Kolom notifications.role — nilainya mengikuti profiles.role penerima. */
    role: string | null;
    fullName?: string | null;
    event: NotifyEvent;
    reason?: string | null;
    /** Ditambahkan sebagai blok terpisah di email, mis. tanggal berakhirnya suspend. */
    extra?: string | null;
  }
): Promise<{ notified: boolean; emailed: boolean }> {
  const reason = opts.reason?.trim() || null;
  const c = copyFor(opts.event, opts.fullName?.trim() ?? "", reason);

  let notified = false;
  const { error: notifErr } = await admin.from("notifications").insert({
    user_id: opts.userId,
    role: opts.role,
    // Tipe yang dijamin ada di whitelist notifications_type_check setelah
    // migrasi panel admin. Menebak tipe baru akan me-rollback insert ini.
    type: "admin_broadcast",
    title: c.title,
    message: c.body,
    data: { event: opts.event, reason },
    is_read: false,
  });
  if (notifErr) console.error("notifyUser: insert notifikasi gagal:", notifErr.message);
  else notified = true;

  let emailed = false;
  if (RESEND_API_KEY && opts.email) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          to: [opts.email],
          subject: c.subject,
          html: emailHtml(c, opts.extra ? escapeHtml(opts.extra) : null),
        }),
      });
      if (res.ok) emailed = true;
      else console.error("notifyUser: resend gagal", res.status, await res.text().catch(() => ""));
    } catch (e) {
      console.error("notifyUser: resend error", e);
    }
  } else if (!RESEND_API_KEY) {
    console.warn("notifyUser: RESEND_API_KEY belum diset — email dilewati.");
  }

  return { notified, emailed };
}
