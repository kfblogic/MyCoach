// supabase/functions/create-pakasir-topup-payment/index.ts
// Buat transaksi Pakasir untuk TOP UP POIN customer.
// Klien hanya mengirim jumlah poin; semua nominal dihitung ulang di server.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const PAKASIR_BASE_URL = "https://app.pakasir.com";
const PAKASIR_PROJECT_SLUG = Deno.env.get("PAKASIR_PROJECT_SLUG") ?? "vex-technology";

/** 1 poin = Rp 1.000 — harus sama dengan lib/customer/points.ts. */
const POINT_IDR = 1000;
const DEFAULT_TOPUP_SERVICE_FEE = 2000;
const MAX_POINTS_PER_TOPUP = 10000;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
}

const supabase = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toNumber(v: unknown, fallback = 0) {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function buildPakasirUrl(orderId: string, amount: number) {
  return (
    `${PAKASIR_BASE_URL}/pay/${PAKASIR_PROJECT_SLUG}/${amount}` +
    `?order_id=${encodeURIComponent(orderId)}&qris_only=1`
  );
}

async function loadTopupServiceFee(): Promise<number> {
  const { data, error } = await supabase
    .from("payment_settings")
    .select("topup_service_fee")
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return DEFAULT_TOPUP_SERVICE_FEE;
  return Math.round(toNumber(data.topup_service_fee, DEFAULT_TOPUP_SERVICE_FEE));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  try {
    // Autentikasi: pemanggil harus user login dan hanya boleh top up untuk DIRINYA SENDIRI
    // (sebelumnya customer_id dari body dipercaya begitu saja).
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const { data: authData, error: authErr } = token
      ? await supabase.auth.getUser(token)
      : { data: { user: null }, error: new Error("no token") };
    const caller = authData?.user;
    if (authErr || !caller) return json({ error: "Unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const customer_id = body?.customer_id;
    const points = body?.points;

    if (!customer_id) return json({ error: "customer_id_required" }, 400);
    if (customer_id !== caller.id) return json({ error: "Forbidden" }, 403);

    if (
      typeof points !== "number" ||
      !Number.isInteger(points) ||
      points < 1 ||
      points > MAX_POINTS_PER_TOPUP
    ) {
      return json({ error: "invalid_points" }, 400);
    }

    const subtotal = points * POINT_IDR;
    const service_fee = await loadTopupServiceFee();
    const total = subtotal + service_fee;

    const order_id = `TOPUP-${crypto.randomUUID()}`;
    const redirect_url = buildPakasirUrl(order_id, total);

    const { data: pay, error: pErr } = await supabase
      .from("payments")
      .insert({
        customer_id,
        booking_id: null,
        package_session_id: null,
        method: "qris",
        status: "pending_payment",
        subtotal_amount: subtotal,
        tax_amount: 0,
        service_fee,
        total_amount: total,
        provider: "pakasir",
        order_id,
        token: null,
        redirect_url,
      })
      .select()
      .single();

    if (pErr || !pay) {
      console.error("insert_payment_failed", pErr);
      return json({ error: "insert_payment_failed" }, 500);
    }

    return json({
      payment_id: pay.id,
      order_id,
      redirect_url,
      computed: { points, subtotal, service_fee, tax: 0, total },
    });
  } catch (e) {
    console.error("failed_to_create_topup_payment", e);
    return json({ error: "failed_to_create_topup_payment" }, 500);
  }
});
