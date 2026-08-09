// supabase/functions/verify-pin-reset-otp/index.ts
// Verifikasi kode reset PIN LALU langsung menyetel PIN barunya.
//
// Reset dilakukan di sini (service role) supaya `*_reset_pin` tidak bisa
// dipanggil client tanpa kode yang benar — sebelumnya klien memanggil RPC reset
// itu sendiri setelah OTP, jadi OTP-nya cuma formalitas di sisi UI.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const PURPOSE = "pin_reset";
const MAX_ATTEMPTS = 5;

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

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) return json({ error: "missing authorization" }, 401);

  let payload: { code?: string; newPin?: string; role?: "trainer" | "customer" };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Body tidak valid." }, 400);
  }

  const code = String(payload.code ?? "").replace(/[^0-9]/g, "");
  const newPin = String(payload.newPin ?? "").replace(/[^0-9]/g, "");
  const role = payload.role === "customer" ? "customer" : "trainer";
  const expectedLength = role === "customer" ? 4 : 6;

  if (code.length !== 6) return json({ error: "Kode tidak valid." }, 400);
  if (newPin.length !== expectedLength) {
    return json({ error: `PIN harus ${expectedLength} digit.` }, 400);
  }

  const asCaller = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userRes, error: userErr } = await asCaller.auth.getUser();
  const user = userRes?.user;
  if (userErr || !user) return json({ error: "unauthorized" }, 401);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const { data: row, error } = await admin
    .from("email_otps")
    .select("id, code_hash, attempts, expires_at, consumed_at")
    .eq("user_id", user.id)
    .eq("purpose", PURPOSE)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("lookup failed", error);
    return json({ error: "Gagal memeriksa kode." }, 500);
  }
  if (!row) return json({ error: "Belum ada kode. Minta kode baru." }, 404);
  if (row.consumed_at) return json({ error: "Kode sudah dipakai. Minta kode baru." }, 410);
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return json({ error: "Kode sudah kedaluwarsa. Minta kode baru." }, 410);
  }
  if ((row.attempts ?? 0) >= MAX_ATTEMPTS) {
    return json({ error: "Terlalu banyak percobaan. Minta kode baru." }, 429);
  }

  const expected = await sha256(`${user.id}:${PURPOSE}:${code}`);
  if (expected !== row.code_hash) {
    await admin
      .from("email_otps")
      .update({ attempts: (row.attempts ?? 0) + 1 })
      .eq("id", row.id);
    return json({ error: "Kode salah." }, 401);
  }

  // Reset PIN sebagai user yang bersangkutan (fungsi RPC memakai auth.uid()).
  const { error: rpcErr } = await asCaller.rpc(
    role === "customer" ? "customer_reset_pin" : "trainer_reset_pin",
    { p_new_pin: newPin }
  );
  if (rpcErr) {
    console.error("reset pin failed", rpcErr);
    return json({ error: rpcErr.message ?? "Gagal menyetel PIN baru." }, 500);
  }

  await admin.from("email_otps").update({ consumed_at: new Date().toISOString() }).eq("id", row.id);

  return json({ ok: true });
});
