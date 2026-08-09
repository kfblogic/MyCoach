// supabase/functions/verify-whatsapp-otp/index.ts
// Cek kode OTP WhatsApp. Kode dibandingkan sebagai hash, dibatasi 5 percobaan
// per kode, dan hanya kode terbaru untuk nomor itu yang berlaku.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const MAX_ATTEMPTS = 5;

const supabase = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function normalizePhone(raw: string): string | null {
  const digits = String(raw ?? "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  let out = digits;
  if (out.startsWith("0")) out = `62${out.slice(1)}`;
  if (!out.startsWith("62")) out = `62${out}`;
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
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return json({ error: "Server belum dikonfigurasi." }, 500);

  let payload: { phone?: string; code?: string; userId?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Body tidak valid." }, 400);
  }

  const phone = normalizePhone(payload.phone ?? "");
  const code = String(payload.code ?? "").replace(/[^0-9]/g, "");
  if (!phone || code.length !== 6) return json({ error: "Nomor atau kode tidak valid." }, 400);

  const { data: row, error } = await supabase
    .from("phone_verifications")
    .select("id, code_hash, attempts, expires_at, verified_at")
    .eq("phone", phone)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("lookup error", error);
    return json({ error: "Gagal memeriksa kode." }, 500);
  }
  if (!row) return json({ error: "Belum ada kode untuk nomor ini." }, 404);
  if (row.verified_at) return json({ ok: true, alreadyVerified: true });
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return json({ error: "Kode sudah kedaluwarsa. Minta kode baru." }, 410);
  }
  if ((row.attempts ?? 0) >= MAX_ATTEMPTS) {
    return json({ error: "Terlalu banyak percobaan. Minta kode baru." }, 429);
  }

  const expected = await sha256(`${phone}:${code}`);
  if (expected !== row.code_hash) {
    await supabase
      .from("phone_verifications")
      .update({ attempts: (row.attempts ?? 0) + 1 })
      .eq("id", row.id);
    return json({ error: "Kode salah." }, 401);
  }

  const now = new Date().toISOString();
  await supabase
    .from("phone_verifications")
    .update({ verified_at: now, user_id: payload.userId ?? null })
    .eq("id", row.id);

  // Kalau signup sudah punya user, tandai profilnya sekalian.
  if (payload.userId) {
    await supabase
      .from("profiles")
      .update({ phone: phone, phone_verified_at: now })
      .eq("id", payload.userId);
  }

  return json({ ok: true, phone });
});
