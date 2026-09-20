// supabase/functions/create-pakasir-payment/index.ts
// Deno + Supabase Edge – membuat URL pembayaran Pakasir & row payment (anti duplicate order_id)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ========= ENV & KONFIGURASI =========
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const PAKASIR_BASE_URL = "https://app.pakasir.com";
const PAKASIR_PROJECT_SLUG = Deno.env.get("PAKASIR_PROJECT_SLUG") ?? "vex-technology";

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

const PENDING_STATUSES = ["pending_payment", "pending", "authorize"];

function buildPakasirUrl(orderId: string, amount: number) {
  return (
    `${PAKASIR_BASE_URL}/pay/${PAKASIR_PROJECT_SLUG}/${amount}` +
    `?order_id=${encodeURIComponent(orderId)}&qris_only=1`
  );
}

function makeUniqueOrderId(bookingId: string) {
  // bikin unik biar bisa “bayar ulang” berkali-kali tanpa tabrakan unique constraint
  const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 10);
  return `BOOK-${bookingId}-${suffix}`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const {
      booking_id,
      amount, // optional – kalau kosong pakai total
      subtotal,
      tax,
      service_fee,
      total,
    } = body ?? {};

    if (!booking_id || typeof total !== "number" || total <= 0) {
      return json({ error: "booking_id dan total wajib, total harus > 0" }, 400);
    }

    // Pastikan booking ada
    const { data: booking, error: bErr } = await supabase
      .from("bookings")
      .select("id")
      .eq("id", booking_id)
      .maybeSingle();

    if (bErr || !booking) {
      console.error("booking_not_found", bErr);
      return json({ error: "booking_not_found" }, 404);
    }

    const finalAmount = typeof amount === "number" && amount > 0 ? amount : total;

    // ✅ 1) Kalau masih ada payment pakasir pending untuk booking ini, return yang existing (re-use)
    const { data: lastPending, error: lpErr } = await supabase
      .from("payments")
      .select("id, order_id, redirect_url, status, total_amount")
      .eq("booking_id", booking_id)
      .eq("provider", "pakasir")
      .in("status", PENDING_STATUSES)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!lpErr && lastPending?.redirect_url) {
      return json(
        {
          payment_id: lastPending.id,
          order_id: lastPending.order_id,
          redirect_url: lastPending.redirect_url,
          reused: true,
        },
        200,
      );
    }

    // ✅ 2) Kalau tidak ada pending, bikin payment baru dengan order_id unik
    const insertPayment = async (orderId: string, redirectUrl: string) => {
      return await supabase
        .from("payments")
        .insert({
          booking_id,
          method: "qris",
          status: "pending_payment",
          subtotal_amount: subtotal ?? 0,
          tax_amount: tax ?? 0,
          service_fee: service_fee ?? 0,
          total_amount: total,
          provider: "pakasir",
          order_id: orderId,
          token: null,
          redirect_url: redirectUrl,
        })
        .select()
        .single();
    };

    let order_id = makeUniqueOrderId(booking_id);
    let paymentUrl = buildPakasirUrl(order_id, finalAmount);

    let { data: payment, error: pErr } = await insertPayment(order_id, paymentUrl);

    // kalau ada race-condition tetap aman: retry sekali bila 23505
    if (pErr?.code === "23505") {
      order_id = makeUniqueOrderId(booking_id);
      paymentUrl = buildPakasirUrl(order_id, finalAmount);
      const retry = await insertPayment(order_id, paymentUrl);
      payment = retry.data;
      pErr = retry.error;
    }

    if (pErr || !payment) {
      console.error("insert_payment_failed", pErr);
      return json(
        {
          error: "insert_payment_failed",
          code: pErr?.code ?? null,
          message: pErr?.message ?? null,
          details: pErr?.details ?? null,
        },
        500,
      );
    }

    return json(
      {
        payment_id: payment.id,
        order_id,
        redirect_url: paymentUrl,
        reused: false,
      },
      200,
    );
  } catch (e) {
    console.error("failed_to_create_pakasir_payment", e);
    return json({ error: "failed_to_create_pakasir_payment" }, 500);
  }
});
