// supabase/functions/midtrans-webhook/index.ts
// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { crypto } from "https://deno.land/std@0.224.0/crypto/mod.ts";
// ===== ENV =====
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const MIDTRANS_SERVER_KEY = Deno.env.get("MIDTRANS_SERVER_KEY");
if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.log("Missing SUPABASE_URL or SERVICE_ROLE_KEY");
}
if (!MIDTRANS_SERVER_KEY) {
  console.log("Missing MIDTRANS_SERVER_KEY");
}
// ===== Supabase client (service role, no RLS) =====
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false
  }
});
// ===== Helpers =====
async function sha512Hex(input) {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-512", data);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
}
function humanPaymentMethod(body) {
  const t = String(body?.payment_type || "").toLowerCase();
  if (t === "bank_transfer") {
    return "Bank Transfer";
  }
  if (t === "echannel") return "Mandiri Bill";
  if (t === "credit_card") return "Credit/Debit Card";
  if (t === "qris") return "QRIS";
  if (t === "gopay") return "GoPay";
  if (t === "shopeepay") return "ShopeePay";
  if (t === "ovo") return "OVO";
  if (t === "danamon_online") return "Danamon Online";
  if (t === "akulaku") return "Akulaku";
  return t || "Snap";
}
function extractExtraFields(body) {
  const t = String(body?.payment_type || "").toLowerCase();
  const extra = {};
  if (t === "bank_transfer") {
    extra.bank = body?.va_numbers?.[0]?.bank || (body?.permata_va_number ? "permata" : null);
    extra.va_number = body?.va_numbers?.[0]?.va_number || body?.permata_va_number || null;
  }
  if (t === "echannel") {
    extra.bill_key = body?.bill_key || null;
    extra.biller_code = body?.biller_code || null;
  }
  return extra;
}
function normalizeAmount(gross_amount) {
  if (typeof gross_amount === "number") return String(gross_amount);
  return String(gross_amount);
}
// Map status Midtrans → status internal payment.status
function mapStatus(txStatus, fraudStatus) {
  if (txStatus === "capture") {
    if (fraudStatus === "challenge") return "pending_payment";
    return "paid";
  }
  if (txStatus === "settlement") return "paid";
  if (txStatus === "pending") return "pending_payment";
  if (txStatus === "deny") return "cancelled";
  if (txStatus === "cancel") return "cancelled";
  if (txStatus === "expire") return "expired";
  if (txStatus === "refund" || txStatus === "partial_refund") {
    return "refunded";
  }
  return "pending_payment";
}
// Parse order_id:
// - "BOOK-<uuid>"  -> { kind: "booking", id: "<uuid>" }
// - "PACK-<uuid>"  -> { kind: "package", id: "<uuid>" }
function parseOrderType(order_id) {
  if (!order_id) return {
    kind: "unknown",
    id: null
  };
  if (order_id.startsWith("BOOK-")) {
    return {
      kind: "booking",
      id: order_id.slice("BOOK-".length)
    };
  }
  if (order_id.startsWith("PACK-")) {
    return {
      kind: "package",
      id: order_id.slice("PACK-".length)
    };
  }
  return {
    kind: "unknown",
    id: null
  };
}
// ===== Handler =====
Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", {
      status: 405
    });
  }
  try {
    const body = await req.json();
    const { order_id, status_code, gross_amount, signature_key, transaction_status, fraud_status, payment_type, transaction_id } = body;
    // ===== Verifikasi Signature =====
    // signature_key = sha512(order_id + status_code + gross_amount + serverKey)
    const expected = await sha512Hex(`${order_id}${status_code}${normalizeAmount(gross_amount)}${MIDTRANS_SERVER_KEY}`);
    if (expected !== signature_key) {
      console.log("Invalid Midtrans signature", {
        order_id
      });
      return new Response("Invalid signature", {
        status: 403
      });
    }
    // Tentukan jenis order: BOOK / PACK
    const { kind, id } = parseOrderType(order_id);
    if (!id || kind === "unknown") {
      console.log("Unknown order_id type", order_id);
      // Tetap 200 supaya Midtrans tidak retry terus
      return new Response("OK (unknown order type)", {
        status: 200
      });
    }
    // ===== Map ke status internal =====
    const payment_status = mapStatus(transaction_status, fraud_status); // 'paid', 'pending_payment', dst
    const method = humanPaymentMethod(body);
    const extra = extractExtraFields(body);
    const nowIso = new Date().toISOString();
    // =====================================================
    // CASE 1: BOOKING (BOOK-<booking_id>)
    // =====================================================
    // =====================================================
    // CASE 1: BOOKING (BOOK-<booking_id>)
    // =====================================================
    if (kind === "booking") {
      const booking_id = id;

      // Temukan payment by order_id di tabel payments
      const { data: pay, error: payErr } = await supabase
        .from("payments")
        .select("id, booking_id")
        .eq("order_id", order_id)
        .maybeSingle();

      if (payErr || !pay) {
        console.log("Payment not found for booking", { order_id, booking_id });
        return new Response("OK (payment not found)", { status: 200 });
      }

      // === UPDATE BOOKINGS.SESSIONS KETIKA PAYMENT "PAID" ===
      if (payment_status === "paid") {
        // ambil sessions eksisting dulu
        const { data: bookingRow, error: bookingFetchErr } = await supabase
          .from("bookings")
          .select("sessions")
          .eq("id", pay.booking_id)
          .maybeSingle();

        if (bookingFetchErr || !bookingRow) {
          console.log("Booking not found or fetch error", {
            booking_id: pay.booking_id,
            bookingFetchErr,
          });
        } else {
          const rawSessions = bookingRow.sessions;
          const sessions = Array.isArray(rawSessions) ? rawSessions : [];

          // set status tiap sesi jadi "upcoming"
          const updatedSessions = sessions.map((s: any) => {
            // jika sudah punya status lain, tetap di-override ke "upcoming"
            // kalau mau cuma yang belum punya status, bisa pakai: s.status ?? "upcoming"
            return {
              ...s,
              status: "upcoming",
            };
          });

          const { error: upBookingErr } = await supabase
            .from("bookings")
            .update({
              sessions: updatedSessions,
              updated_at: nowIso,
            })
            .eq("id", pay.booking_id);

          if (upBookingErr) {
            console.log("Failed update booking sessions", booking_id, upBookingErr);
            // jangan hard-fail ke Midtrans, tetap balas 200
          }
        }
      }

      // ===== Update payments (tetap sama seperti sebelumnya) =====
      const { error: upPayErr } = await supabase
        .from("payments")
        .update({
          status: payment_status,
          method,
          transaction_id,
          payment_type,
          provider_status: transaction_status,
          provider_raw: body,
          bank: extra.bank ?? null,
          va_number: extra.va_number ?? null,
          bill_key: extra.bill_key ?? null,
          biller_code: extra.biller_code ?? null,
          updated_at: nowIso,
        })
        .eq("id", pay.id);

      if (upPayErr) {
        console.log("Failed update payments", pay.id, upPayErr);
        return new Response("OK (DB update failed, check logs)", { status: 200 });
      }

      return new Response("OK", { status: 200 });
    }

    // =====================================================
    // CASE 2: PACKAGE (PACK-<package_order_id>)
    // =====================================================
    if (kind === "package") {
      const package_order_id = id;
      // Temukan payment by order_id di tabel package_payments
      const { data: packPay, error: packPayErr } = await supabase.from("package_payments").select("id, package_order_id").eq("order_id", order_id).maybeSingle();
      if (packPayErr || !packPay) {
        console.log("Package payment not found", {
          order_id,
          package_order_id
        });
        return new Response("OK (package payment not found)", {
          status: 200
        });
      }
      // Jika paid/settlement → update package_orders.status = 'paid'
      if (payment_status === "paid") {
        const { error: upOrderErr } = await supabase.from("package_orders").update({
          status: "paid",
          updated_at: nowIso
        }).eq("id", packPay.package_order_id);
        if (upOrderErr) {
          console.log("Failed update package_orders", packPay.package_order_id, upOrderErr);
          // tetap lanjut update payment, biar trigger points masih bisa jalan
        }
      }
      // Update package_payments
      const { error: upPackPayErr } = await supabase.from("package_payments").update({
        status: payment_status,
        method,
        transaction_id,
        payment_type,
        provider_status: transaction_status,
        provider_raw: body,
        bank: extra.bank ?? null,
        va_number: extra.va_number ?? null,
        bill_key: extra.bill_key ?? null,
        biller_code: extra.biller_code ?? null,
        updated_at: nowIso
      }).eq("id", packPay.id);
      if (upPackPayErr) {
        console.log("Failed update package_payments", packPay.id, upPackPayErr);
        return new Response("OK (DB update failed, check logs)", {
          status: 200
        });
      }
      // NOTE:
      // Trigger award_points_for_package_payment akan jalan
      // ketika status/provider_status mengindikasikan pembayaran berhasil
      // dan otomatis menambah customer.points = subtotal/100
      return new Response("OK", {
        status: 200
      });
    }
    // fallback (harusnya nggak kesini)
    return new Response("OK (no-op)", {
      status: 200
    });
  } catch (e) {
    console.log("Webhook error", e);
    return new Response("Internal error", {
      status: 500
    });
  }
});
