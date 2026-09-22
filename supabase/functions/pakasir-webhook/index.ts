// supabase/functions/pakasir-webhook/index.ts
// Terima webhook dari Pakasir dan update payments + bookings + customer_package_session

// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SERVICE_ROLE_KEY");
}

const supabase = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

// Optional: pastikan project sesuai
const PAKASIR_PROJECT_SLUG = Deno.env.get("PAKASIR_PROJECT_SLUG") ?? "mycoach-id";
const PAKASIR_BASE_URL = "https://app.pakasir.com";
const PAKASIR_API_KEY = Deno.env.get("PAKASIR_API_KEY") ?? "";

type OrderKind = "booking" | "package" | "topup" | "unknown";

function parseOrderType(order_id: string): { kind: OrderKind; id: string | null } {
  if (!order_id) return { kind: "unknown", id: null };
  if (order_id.startsWith("BOOK-")) return { kind: "booking", id: order_id.slice("BOOK-".length) };
  if (order_id.startsWith("PACK-")) return { kind: "package", id: order_id.slice("PACK-".length) };
  if (order_id.startsWith("TOPUP-")) return { kind: "topup", id: order_id.slice("TOPUP-".length) };
  return { kind: "unknown", id: null };
}

/**
 * Webhook ini tidak ditandatangani: siapa pun yang menebak order_id bisa POST
 * `status: completed`. Sebelum menandai lunas (booking, paket, top up) kita
 * tanya ulang ke Pakasir apakah transaksi dengan nominal itu memang lunas.
 * Tanpa PAKASIR_API_KEY verifikasi dianggap GAGAL (fail-closed).
 */
async function verifyWithPakasir(orderId: string, amount: number): Promise<boolean> {
  if (!PAKASIR_API_KEY) {
    console.error("PAKASIR_API_KEY belum diset — verifikasi top up gagal (fail-closed)");
    return false;
  }

  try {
    const url =
      `${PAKASIR_BASE_URL}/api/transactiondetail` +
      `?project=${encodeURIComponent(PAKASIR_PROJECT_SLUG)}` +
      `&amount=${encodeURIComponent(String(amount))}` +
      `&order_id=${encodeURIComponent(orderId)}` +
      `&api_key=${encodeURIComponent(PAKASIR_API_KEY)}`;

    const res = await fetch(url, { method: "GET" });
    if (!res.ok) {
      console.error("Pakasir verify HTTP error", res.status);
      return false;
    }

    const data = await res.json().catch(() => null) as any;
    const tx = data?.transaction ?? data;
    const status = String(tx?.status ?? "").toLowerCase();
    const paidAmount = Number(tx?.amount ?? NaN);

    if (status !== "completed" && status !== "success" && status !== "paid") return false;
    if (Number.isFinite(paidAmount) && paidAmount !== amount) return false;
    return true;
  } catch (e) {
    console.error("Pakasir verify failed", e);
    return false;
  }
}

function mapPakasirStatus(s: string | null | undefined): "paid" | "pending_payment" | "cancelled" {
  const status = (s || "").toLowerCase();
  if (status === "completed" || status === "success") return "paid";
  if (status === "pending" || status === "waiting") return "pending_payment";
  if (status === "failed" || status === "cancelled" || status === "canceled") return "cancelled";
  return "pending_payment";
}

function json(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  try {
    const body = await req.json();

    const {
      amount,
      order_id,
      project,
      status,
      payment_method,
      completed_at,
    } = body as {
      amount: number;
      order_id: string;
      project: string;
      status: string;
      payment_method: string;
      completed_at?: string;
      [key: string]: any;
    };

    if (!order_id) {
      console.log("Webhook tanpa order_id, ignore");
      return new Response("OK (no order_id)", { status: 200 });
    }

    // Optional: pastikan project sesuai
    if (project && project !== PAKASIR_PROJECT_SLUG) {
      console.log("Project mismatch, ignore", { project, expected: PAKASIR_PROJECT_SLUG });
      return new Response("OK (project mismatch)", { status: 200 });
    }

    const { kind, id } = parseOrderType(order_id);
    if (kind === "unknown" || !id) {
      console.log("Unknown order_id, ignore", { order_id });
      return new Response("OK (unknown order type)", { status: 200 });
    }

    const payment_status = mapPakasirStatus(status);
    const nowIso = completed_at ?? new Date().toISOString();

    // Cari payment by order_id
    // ✅ tambahin package_session_id kalau kolomnya ada
    const { data: payment, error: payErr } = await supabase
      .from("payments")
      // JANGAN tambahkan kolom yang tidak dipakai. `payments` tidak punya
      // customer_id, dan PostgREST menolak SELURUH permintaan kalau satu kolom
      // tidak dikenal — bukan hanya kolom itu. Akibatnya webhook ini menyimpulkan
      // "payment not found", membalas 200, dan Pakasir berhenti mencoba ulang:
      // setiap pembayaran tersangkut pending_payment selamanya, tanpa satu pun
      // pesan error. Customer pemilik pembayaran dicari lewat booking_id atau
      // package_session_id kalau memang dibutuhkan.
      .select("id, booking_id, package_session_id, total_amount, status")
      .eq("order_id", order_id)
      .maybeSingle();

    if (payErr || !payment) {
      console.log("Payment not found for order_id", order_id, payErr);
      // tetap 200 biar pakasir nggak retry terus
      return new Response("OK (payment not found)", { status: 200 });
    }

    // Webhook tidak ditandatangani → status "paid" hanya dipercaya bila nominalnya
    // sama dengan payments.total_amount DAN Pakasir mengonfirmasi lewat API
    // (fail-closed). Berlaku untuk SEMUA jenis order (booking, paket, top up).
    if (payment_status === "paid") {
      const expected = Number(payment.total_amount ?? NaN);
      if (!Number.isFinite(expected) || Number(amount ?? NaN) !== expected) {
        console.error("Amount mismatch, tidak diproses", { order_id, reported: amount, expected });
        return new Response("OK (amount mismatch)", { status: 200 });
      }
      if (!(await verifyWithPakasir(order_id, expected))) {
        console.error("Gagal diverifikasi ke Pakasir, tidak diproses", { order_id });
        // 502 (bukan 200) supaya kegagalan sementara di API Pakasir masih bisa di-retry.
        return new Response("Unverified", { status: 502 });
      }
    } else if (payment.status === "paid") {
      // webhook palsu/telat tidak boleh menurunkan pembayaran yang sudah lunas (mis. menonaktifkan paket)
      console.log("Payment sudah paid, abaikan status baru", { order_id, status });
      return new Response("OK (already paid)", { status: 200 });
    }

    // ===== 1) Handle BOOKING =====
    // Catatan: status PEMBAYARAN dilacak di tabel `payments` (lihat bagian 3).
    // Status SESI (`sessions[].status`) adalah alur konfirmasi trainer dan TIDAK
    // diubah di sini. Sesi tetap `pending_confirmation` setelah dibayar, sampai
    // trainer mengkonfirmasi (pending_confirmation → upcoming) lewat kalender trainer.
    // Sebelumnya webhook memaksa status sesi ke `upcoming`, sehingga melewati
    // langkah konfirmasi trainer — itu sudah dihapus.

    // ===== 2) Handle PACKAGE SESSION =====
    if (kind === "package") {
      // sumber package_session_id paling aman: payments.package_session_id
      // fallback: parsing dari order_id (PACK-<id>)
      const pkgId = payment.package_session_id ? String(payment.package_session_id) : String(id);

      // load paket untuk validasi minimal
      const { data: pkg, error: pkgErr } = await supabase
        .from("customer_package_session")
        .select("id, package_sessions, remaining_sessions, is_active, payment_status")
        .eq("id", pkgId)
        .maybeSingle();

      if (pkgErr || !pkg) {
        console.log("Package session not found", { pkgId, pkgErr });
        // tetap 200
      } else {
        // aturan update paket:
        // - paid: is_active=true, payment_status='paid'
        // - cancelled: is_active=false, payment_status='cancelled'
        // - pending: payment_status='pending_payment' (is_active biarkan false/apa adanya)
        if (payment_status === "paid") {
          // ✅ pastikan remaining_sessions minimal tidak kosong/0 jika baru dibeli
          // default: remaining_sessions = package_sessions kalau remaining_sessions <= 0
          const packTotal = Number(pkg.package_sessions ?? 0);
          const remainingNow = Number(pkg.remaining_sessions ?? 0);

          const nextRemaining = remainingNow > 0 ? remainingNow : packTotal;

          const { error: upPkgErr } = await supabase
            .from("customer_package_session")
            .update({
              payment_status: "paid",
              is_active: true,
              remaining_sessions: nextRemaining,
              updated_at: nowIso,
            })
            .eq("id", pkgId);

          if (upPkgErr) console.log("Failed update customer_package_session (paid)", pkgId, upPkgErr);
        } else if (payment_status === "cancelled") {
          const { error: upPkgErr } = await supabase
            .from("customer_package_session")
            .update({
              payment_status: "cancelled",
              is_active: false,
              updated_at: nowIso,
            })
            .eq("id", pkgId);

          if (upPkgErr) console.log("Failed update customer_package_session (cancelled)", pkgId, upPkgErr);
        } else {
          // pending_payment
          const { error: upPkgErr } = await supabase
            .from("customer_package_session")
            .update({
              payment_status: "pending_payment",
              updated_at: nowIso,
            })
            .eq("id", pkgId);

          if (upPkgErr) console.log("Failed update customer_package_session (pending)", pkgId, upPkgErr);
        }
      }
    }

    // ===== 3) Update PAYMENTS row (selalu) =====
    const { error: upPayErr } = await supabase
      .from("payments")
      .update({
        status: payment_status, // 'paid' | 'pending_payment' | 'cancelled'
        method: payment_method ?? "qris",
        payment_type: payment_method ?? "qris",
        provider: "pakasir",
        provider_status: status,
        provider_raw: body,
        updated_at: nowIso,
      })
      .eq("id", payment.id);

    if (upPayErr) {
      console.log("Failed update payments", payment.id, upPayErr);
      return new Response("OK (DB update failed)", { status: 200 });
    }

    // ===== 3b) Notify trainer (booking bayar online) =====
    // Booking dibuat SEBELUM customer bayar (lihat create-pakasir-payment), jadi
    // notifikasi "Booking Baru" baru dikirim di sini — saat pembayaran benar-benar
    // lunas — bukan saat row `bookings` dibuat. Guard `payment.status !== "paid"`
    // (status SEBELUM update di atas) supaya webhook retry dari Pakasir tidak
    // mengirim notifikasi dobel.
    if (kind === "booking" && payment_status === "paid" && payment.status !== "paid" && payment.booking_id) {
      const { error: notifyErr } = await supabase.rpc("notify_trainer_new_booking_for", {
        p_booking_id: payment.booking_id,
      });
      if (notifyErr) console.log("Failed notify_trainer_new_booking_for", payment.booking_id, notifyErr);
    }

    // ===== 4) Handle TOP UP POIN =====
    // Dijalankan SETELAH payments di-update supaya RPC membaca status 'paid'.
    // Jumlah poin dihitung dari payments.subtotal_amount yang tersimpan, bukan
    // dari body webhook; nominal & verifikasi Pakasir sudah dicek di atas.
    if (kind === "topup" && payment_status === "paid") {
      const { data: credit, error: creditErr } = await supabase.rpc("customer_credit_topup", {
        p_order_id: order_id,
      });

      if (creditErr) console.error("customer_credit_topup gagal", order_id, creditErr);
      else console.log("customer_credit_topup", order_id, credit);
    }

    return new Response("OK", { status: 200 });
  } catch (e) {
    console.error("pakasir-webhook error", e);
    return new Response("Internal error", { status: 500 });
  }
});
