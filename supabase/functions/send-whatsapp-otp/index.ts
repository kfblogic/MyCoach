// supabase/functions/send-whatsapp-otp/index.ts
// Kirim kode OTP 6 digit lewat GOWA (go-whatsapp-web-multidevice), self-hosted
// gateway WhatsApp yang jalan di server sendiri (Docker, https://gowa.vextech.digital).
//
// Kenapa GOWA dan bukan WhatsApp Cloud API resmi Meta:
// GOWA pakai WhatsApp Web multi-device (unofficial), gratis tanpa biaya per pesan,
// tapi berisiko nomor pengirim diblokir WhatsApp kalau volume/pola pengiriman
// mencurigakan. Pastikan device GOWA (lihat GET /app/status) berstatus
// is_connected=true & is_logged_in=true sebelum pakai di production.
//
// Secret yang harus diisi (Supabase → Edge Functions → Secrets):
//   GOWA_BASE_URL     base URL server GOWA, contoh: https://gowa.vextech.digital
//   GOWA_BASIC_AUTH   kredensial basic auth GOWA, format "username:password"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const GOWA_BASE_URL = Deno.env.get("GOWA_BASE_URL");
const GOWA_BASIC_AUTH = Deno.env.get("GOWA_BASIC_AUTH");

const OTP_TTL_MINUTES = 10;
/** Maksimal pengiriman per nomor dalam jendela waktu di bawah. */
const MAX_SENDS = 3;
const RATE_WINDOW_MINUTES = 15;

/**
 * Safety net anti-banned: semua OTP keluar dari SATU device GOWA (WhatsApp Web
 * multi-device unofficial). WhatsApp mem-flag akun yang mengirim terlalu
 * banyak pesan dalam waktu singkat sebagai spam/bot dan bisa langsung
 * logout/restrict device-nya (sudah pernah terjadi). Limit ini lintas-nomor
 * (global), beda dengan rate limit per-nomor di atas.
 */
const DEVICE_MAX_SENDS_PER_MINUTE = 8;
const DEVICE_RATE_WINDOW_MINUTES = 1;

const supabase = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** 6281234567890 — buang spasi/tanda, ubah 0/62 ke bentuk E.164 tanpa "+". */
function normalizePhone(raw: string): string | null {
  const digits = String(raw ?? "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  let out = digits;
  if (out.startsWith("0")) out = `62${out.slice(1)}`;
  if (!out.startsWith("62")) out = `62${out}`;
  // 62 + 9..13 digit
  if (out.length < 11 || out.length > 15) return null;
  return out;
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return json({ error: "Server belum dikonfigurasi." }, 500);
  }
  if (!GOWA_BASE_URL || !GOWA_BASIC_AUTH) {
    // Fail-closed: jangan pura-pura terkirim.
    return json(
      { error: "WhatsApp belum dikonfigurasi. Isi GOWA_BASE_URL & GOWA_BASIC_AUTH." },
      503
    );
  }

  let payload: { phone?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Body tidak valid." }, 400);
  }

  const phone = normalizePhone(payload.phone ?? "");
  if (!phone) return json({ error: "Nomor WhatsApp tidak valid." }, 400);

  // Rate limit per nomor.
  const since = new Date(Date.now() - RATE_WINDOW_MINUTES * 60 * 1000).toISOString();
  const { count, error: countErr } = await supabase
    .from("phone_verifications")
    .select("id", { count: "exact", head: true })
    .eq("phone", phone)
    .gte("created_at", since);

  if (countErr) {
    console.error("count error", countErr);
    return json({ error: "Gagal memeriksa batas pengiriman." }, 500);
  }
  if ((count ?? 0) >= MAX_SENDS) {
    return json(
      { error: `Terlalu banyak permintaan kode. Coba lagi dalam ${RATE_WINDOW_MINUTES} menit.` },
      429
    );
  }

  // Rate limit global per device GOWA (lintas nomor) — safety net anti-banned.
  const deviceSince = new Date(
    Date.now() - DEVICE_RATE_WINDOW_MINUTES * 60 * 1000
  ).toISOString();
  const { count: deviceCount, error: deviceCountErr } = await supabase
    .from("phone_verifications")
    .select("id", { count: "exact", head: true })
    .gte("created_at", deviceSince);

  if (deviceCountErr) {
    console.error("device rate count error", deviceCountErr);
    return json({ error: "Gagal memeriksa batas pengiriman." }, 500);
  }
  if ((deviceCount ?? 0) >= DEVICE_MAX_SENDS_PER_MINUTE) {
    // Fail-closed dengan status khusus supaya klien bisa retry singkat, bukan
    // dianggap error permanen.
    return json(
      { error: "Sistem sedang sibuk mengirim kode lain. Coba lagi sebentar." },
      429
    );
  }

  // RNG kriptografis + rejection sampling (Math.random tidak aman untuk kode verifikasi).
  const rnd = new Uint32Array(1);
  do { crypto.getRandomValues(rnd); } while (rnd[0] >= 4_294_000_000);
  const code = String(100000 + (rnd[0] % 900000));
  const codeHash = await sha256(`${phone}:${code}`);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000).toISOString();

  const { error: insertErr } = await supabase.from("phone_verifications").insert({
    phone,
    code_hash: codeHash,
    expires_at: expiresAt,
  });
  if (insertErr) {
    console.error("insert error", insertErr);
    return json({ error: "Gagal membuat kode verifikasi." }, 500);
  }

  const message =
    `Kode verifikasi MyCoach kamu: ${code}\n\n` +
    `Kode berlaku ${OTP_TTL_MINUTES} menit. Jangan bagikan kode ini ke siapa pun.`;

  const res = await fetch(`${GOWA_BASE_URL.replace(/\/$/, "")}/send/message`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(GOWA_BASIC_AUTH)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      phone: `${phone}@s.whatsapp.net`,
      message,
    }),
  });

  const result = await res.json().catch(() => ({}));
  if (!res.ok || result?.code !== "SUCCESS") {
    console.error("gowa send failed", res.status, result);
    return json(
      { error: result?.message ?? "Gagal mengirim kode lewat WhatsApp." },
      502
    );
  }

  return json({ ok: true, expiresInMinutes: OTP_TTL_MINUTES });
});
