// supabase/functions/create-midtrans-transaction/index.ts
// Deno + Supabase Edge compatible, tanpa midtrans-client
// ===== ENV =====
const MIDTRANS_SERVER_KEY = Deno.env.get("MIDTRANS_SERVER_KEY");
const MIDTRANS_PRODUCTION = Deno.env.get("MIDTRANS_PRODUCTION") === "true";
console.log(MIDTRANS_PRODUCTION);
const APP_BASE_URL = Deno.env.get("APP_BASE_URL") ?? "my-coach://";
if (!MIDTRANS_SERVER_KEY) {
  console.error("MIDTRANS_SERVER_KEY is not set");
}
const MIDTRANS_BASE_URL = MIDTRANS_PRODUCTION ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
// basic auth midtrans: base64("SERVER_KEY:")
function buildAuthHeader() {
  const token = btoa(`${MIDTRANS_SERVER_KEY}:`);
  return `Basic ${token}`;
}
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const supabase = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  // DEPRECATED (QA 2026-09): tidak dipakai app (pembayaran memakai Pakasir), menerima jumlah
  // dari client tanpa autentikasi, dan menulis tabel payments dengan service role. Dinonaktifkan.
  return new Response(JSON.stringify({ error: "Gone" }), { status: 410, headers: { "Content-Type": "application/json" } });
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  try {
    const body = await req.json();
    // sekarang kirim komponen biaya juga dari client:
    const { booking_id, amount, customer, subtotal, tax, service_fee, total } = body || {};
    if (!booking_id || !amount || !total) {
      return new Response(JSON.stringify({ error: "booking_id, amount, total required" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }

    // verify booking exists (opsional)
    const { data: b, error: bErr } = await supabase.from("bookings").select("id").eq("id", booking_id).maybeSingle();
    if (bErr || !b) {
      return new Response(JSON.stringify({ error: "booking_not_found" }), { status: 404, headers: { "Content-Type": "application/json" } });
    }

    const order_id = `BOOK-${booking_id}`;
    const payload = {
      transaction_details: { order_id, gross_amount: amount },
      customer_details: {
        first_name: customer?.name,
        email: customer?.email,
        phone: customer?.phone
      },
      callbacks: {
        finish: `${APP_BASE_URL}midtrans/finish?order_id=${order_id}`
      }
    };

    const res = await fetch(`${MIDTRANS_BASE_URL}/snap/v1/transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: buildAuthHeader() },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return new Response(JSON.stringify({ error: "midtrans_request_failed", detail: errText || `HTTP ${res.status}` }), { status: 500, headers: { "Content-Type": "application/json" } });
    }

    const tx = await res.json(); // { token, redirect_url }

    // INSERT ke payments
    const { data: payment, error: pErr } = await supabase
      .from("payments")
      .insert({
        booking_id,
        method: "Snap",
        status: "pending_payment",
        subtotal_amount: subtotal ?? 0,
        tax_amount: tax ?? 0,
        service_fee: service_fee ?? 0,
        total_amount: total,
        provider: "midtrans",
        order_id,
        token: tx.token,
        redirect_url: tx.redirect_url
      })
      .select()
      .single();

    if (pErr || !payment) {
      return new Response(JSON.stringify({ error: "insert_payment_failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({
      payment_id: payment.id,
      order_id,
      token: tx.token,
      redirect_url: tx.redirect_url
    }), { status: 200, headers: { "Content-Type": "application/json" } });

  } catch (e) {
    return new Response(JSON.stringify({ error: "failed_to_create_midtrans_transaction" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});