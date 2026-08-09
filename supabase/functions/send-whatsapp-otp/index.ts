// supabase/functions/send-whatsapp-otp/index.ts
// Kirim kode OTP 6 digit lewat WhatsApp Cloud API RESMI (Meta).
//
// Kenapa Cloud API dan bukan library WhatsApp tidak resmi (Baileys/whatsapp-web):
// yang tidak resmi melanggar ToS WhatsApp dan nomor pengirimnya cepat diblokir —
// justru risiko yang ingin dihindari. Cloud API-nya sendiri gratis dipakai;
// pesan kategori "authentication" ke Indonesia berbayar per pesan sesuai tarif Meta.
//
// Secret yang harus diisi (Supabase → Edge Functions → Secrets):
//   WHATSAPP_TOKEN            token permanen System User milik WhatsApp Business
//   WHATSAPP_PHONE_NUMBER_ID  id nomor pengirim dari Meta
//   WHATSAPP_OTP_TEMPLATE     nama template authentication (default: "otp_verification")
//   WHATSAPP_TEMPLATE_LANG    kode bahasa template (default: "id")
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const WHATSAPP_TOKEN = Deno.env.get("WHATSAPP_TOKEN");
const PHONE_NUMBER_ID = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
const TEMPLATE = Deno.env.get("WHATSAPP_OTP_TEMPLATE") ?? "otp_verification";
const TEMPLATE_LANG = Deno.env.get("WHATSAPP_TEMPLATE_LANG") ?? "id";
const GRAPH_VERSION = "v22.0";

const OTP_TTL_MINUTES = 10;
/** Maksimal pengiriman per nomor dalam jendela waktu di bawah. */
const MAX_SENDS = 3;
const RATE_WINDOW_MINUTES = 15;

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
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    // Fail-closed: jangan pura-pura terkirim.
    return json(
      { error: "WhatsApp belum dikonfigurasi. Isi WHATSAPP_TOKEN & WHATSAPP_PHONE_NUMBER_ID." },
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

  const code = String(Math.floor(100000 + Math.random() * 900000));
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

  // Template authentication Meta: body punya 1 parameter (kode) dan tombol
  // copy-code juga menerima kode yang sama.
  const body = {
    messaging_product: "whatsapp",
    to: phone,
    type: "template",
    template: {
      name: TEMPLATE,
      language: { code: TEMPLATE_LANG },
      components: [
        { type: "body", parameters: [{ type: "text", text: code }] },
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: code }],
        },
      ],
    },
  };

  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const result = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("whatsapp send failed", res.status, result);
    return json(
      { error: result?.error?.message ?? "Gagal mengirim kode lewat WhatsApp." },
      502
    );
  }

  return json({ ok: true, expiresInMinutes: OTP_TTL_MINUTES });
});
