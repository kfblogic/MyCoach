// supabase/functions/create-pakasir-payment/index.ts
// Deno + Supabase Edge – membuat URL pembayaran Pakasir & row payment untuk BOOKING (anti duplicate order_id).
//
// VERSI AMAN (belum di-deploy — pembayaran Pakasir dibekukan; lihat plan/PRD_PAKASIR_PAYMENTS.md P0-2).
// Perbedaan dari versi produksi (snapshot di commit sebelumnya):
//   1. Wajib JWT user login; booking harus milik pemanggil (customer_id = auth.uid()).
//   2. TIDAK mempercayai `amount/subtotal/tax/service_fee/total` dari klien: semuanya dihitung ulang dari DB
//      (jumlah sesi × harga per tipe booking, pajak & biaya layanan dari payment_settings) — versi lama
//      membiarkan customer membayar Rp 1 untuk booking apa pun dan URL Pakasir memakai `amount` klien.
//   3. Booking yang sudah lunas tidak bisa dibuatkan pembayaran lagi; payment pending lama hanya dipakai ulang
//      bila nominalnya sama dengan hasil hitung ulang.
//   4. Baris `payments` menyimpan nominal hasil hitung server; URL Pakasir memakai total yang sama.
// Respons tetap kompatibel: { payment_id, order_id, redirect_url, reused, computed }.

// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const PAKASIR_BASE_URL = "https://app.pakasir.com";
const PAKASIR_PROJECT_SLUG = Deno.env.get("PAKASIR_PROJECT_SLUG") ?? "mycoach-id";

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
const PAID_STATUSES = ["paid", "success", "settlement", "completed"];
// Cadangan terakhir bila harga tak ditemukan — sama dengan app/customer/booking/index.tsx.
const FALLBACK_PRICE_PER_SESSION = 175000;
const DEFAULT_TAX_PERCENT = 3.7;
const DEFAULT_SERVICE_FEE = 22000;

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
    `?order_id=${encodeURIComponent(orderId)}`
  );
}

function makeUniqueOrderId(bookingId: string) {
  // unik supaya bisa "bayar ulang" berkali-kali tanpa tabrakan unique constraint; prefiks BOOK- dibaca webhook
  const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 10);
  return `BOOK-${bookingId}-${suffix}`;
}

/** payment_settings.tax bisa tersimpan sebagai persen (5) atau pecahan (0.05) — samakan ke persen. */
function taxAsPercent(raw: unknown): number {
  const n = toNumber(raw, NaN);
  if (!Number.isFinite(n)) return DEFAULT_TAX_PERCENT;
  return n > 1 ? n : n * 100;
}

async function loadSettings() {
  const { data, error } = await supabase
    .from("payment_settings")
    .select("tax, service_fee")
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return { taxPercent: DEFAULT_TAX_PERCENT, serviceFee: DEFAULT_SERVICE_FEE };
  return { taxPercent: taxAsPercent(data.tax), serviceFee: toNumber(data.service_fee, DEFAULT_SERVICE_FEE) };
}

/** Harga per sesi: harga per tipe booking → harga spesialisasi approved → default kategori → cadangan. */
async function pricePerSession(trainerId: string, categoryId: string | null, bookingType: string): Promise<number> {
  const type = String(bookingType || "single").toLowerCase();

  if (categoryId) {
    const { data: avail } = await supabase
      .from("trainer_availability")
      .select("prices_by_type")
      .eq("trainer_id", trainerId)
      .eq("service_category_id", categoryId)
      .maybeSingle();
    const raw = avail?.prices_by_type;
    const typed = raw && typeof raw === "object" ? toNumber((raw as any)[type], 0) : 0;
    if (typed > 0) return typed;

    const { data: spec } = await supabase
      .from("trainer_specializations")
      .select("price")
      .eq("trainer_id", trainerId)
      .eq("category_id", categoryId)
      .or("status.eq.approved,status.is.null")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const sp = toNumber(spec?.price, 0);
    if (sp > 0) return sp;

    const { data: cat } = await supabase
      .from("service_categories")
      .select("price_per_session")
      .eq("id", categoryId)
      .maybeSingle();
    const cp = toNumber(cat?.price_per_session, 0);
    if (cp > 0) return cp;
  }
  return FALLBACK_PRICE_PER_SESSION;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  try {
    // 1) Autentikasi: hanya user login (bukan sekadar anon key).
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const { data: authData, error: authErr } = token
      ? await supabase.auth.getUser(token)
      : { data: { user: null }, error: new Error("no token") };
    const caller = authData?.user;
    if (authErr || !caller) return json({ error: "Unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const booking_id = body?.booking_id;
    if (!booking_id || typeof booking_id !== "string") return json({ error: "booking_id wajib" }, 400);

    // 2) Booking harus milik pemanggil.
    const { data: booking, error: bErr } = await supabase
      .from("bookings")
      .select("id, customer_id, trainer_id, service_category_id, booking_type, sessions")
      .eq("id", booking_id)
      .maybeSingle();
    if (bErr || !booking) return json({ error: "booking_not_found" }, 404);
    if (booking.customer_id !== caller.id) return json({ error: "Forbidden" }, 403);

    // 3) Sudah lunas → tidak perlu bayar lagi.
    const { data: paidRow } = await supabase
      .from("payments")
      .select("id")
      .eq("booking_id", booking_id)
      .in("status", PAID_STATUSES)
      .limit(1)
      .maybeSingle();
    if (paidRow) return json({ error: "already_paid" }, 409);

    // 4) Hitung ulang nominal di server.
    const sessions: any[] = Array.isArray(booking.sessions) ? booking.sessions : [];
    const billable = sessions.filter((s) => String(s?.status ?? "") !== "cancelled").length;
    if (billable <= 0) return json({ error: "no_billable_sessions" }, 400);

    const unit = await pricePerSession(String(booking.trainer_id), booking.service_category_id ?? null, booking.booking_type);
    const { taxPercent, serviceFee } = await loadSettings();
    const subtotal = billable * unit;
    const tax = Math.round((subtotal * taxPercent) / 100);
    const service_fee = subtotal > 0 ? Math.round(serviceFee) : 0;
    const total = subtotal + tax + service_fee;
    if (!(total > 0)) return json({ error: "invalid_total" }, 400);

    const computed = { subtotal, tax, service_fee, total, sessions: billable, price_per_session: unit };

    // 4b) Bayar dengan POIN customer (1 poin = Rp 1.000): total penuh (harga + pajak + biaya) dibulatkan
    // ke atas. Pemotongan poin + penandaan lunas atomik di RPC pay_with_points (service_role).
    if (body?.pay_with_points === true) {
      const points = Math.ceil(total / 1000);
      const pointsOrderId = `POINTS-${booking_id}-${crypto.randomUUID().replaceAll("-", "").slice(0, 10)}`;
      const { data: pay, error: payErr } = await supabase
        .from("payments")
        .insert({
          booking_id,
          method: "loyalty_points",
          status: "pending_payment",
          subtotal_amount: subtotal,
          tax_amount: tax,
          service_fee,
          total_amount: total,
          provider: "points",
          order_id: pointsOrderId,
          token: null,
          redirect_url: null,
        })
        .select()
        .single();
      if (payErr || !pay) {
        console.error("insert_points_payment_failed", payErr);
        return json({ error: "insert_payment_failed" }, 500);
      }

      const { data: spent, error: spendErr } = await supabase.rpc("pay_with_points", {
        p_payment_id: pay.id,
        p_points: points,
      });
      if (spendErr || !spent?.ok) {
        await supabase.from("payments").delete().eq("id", pay.id); // jangan tinggalkan baris pending yatim
        if (spent?.reason === "insufficient_points") {
          return json({ error: "insufficient_points", balance: spent.balance, needed: points }, 402);
        }
        console.error("pay_with_points_failed", spendErr, spent);
        return json({ error: "pay_with_points_failed" }, 500);
      }

      // sama seperti webhook Pakasir: notifikasi "Booking Baru" ke trainer saat lunas
      const { error: notifyErr } = await supabase.rpc("notify_trainer_new_booking_for", { p_booking_id: booking_id });
      if (notifyErr) console.error("notify_trainer_new_booking_for", notifyErr);

      return json({ paid_with_points: true, points, payment_id: pay.id, order_id: pointsOrderId, computed }, 200);
    }

    // 5) Pakai ulang payment pending HANYA bila nominalnya sama dengan hasil hitung ulang.
    const { data: lastPending, error: lpErr } = await supabase
      .from("payments")
      .select("id, order_id, redirect_url, status, total_amount")
      .eq("booking_id", booking_id)
      .eq("provider", "pakasir")
      .in("status", PENDING_STATUSES)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!lpErr && lastPending?.redirect_url && toNumber(lastPending.total_amount, -1) === total) {
      return json(
        {
          payment_id: lastPending.id,
          order_id: lastPending.order_id,
          redirect_url: lastPending.redirect_url,
          reused: true,
          computed,
        },
        200,
      );
    }

    // 6) Buat payment baru (retry sekali bila tabrakan order_id).
    const insertPayment = (orderId: string, redirectUrl: string) =>
      supabase
        .from("payments")
        .insert({
          booking_id,
          method: "qris",
          status: "pending_payment",
          subtotal_amount: subtotal,
          tax_amount: tax,
          service_fee,
          total_amount: total,
          provider: "pakasir",
          order_id: orderId,
          token: null,
          redirect_url: redirectUrl,
        })
        .select()
        .single();

    let order_id = makeUniqueOrderId(booking_id);
    let paymentUrl = buildPakasirUrl(order_id, total);
    let { data: payment, error: pErr } = await insertPayment(order_id, paymentUrl);

    if (pErr?.code === "23505") {
      order_id = makeUniqueOrderId(booking_id);
      paymentUrl = buildPakasirUrl(order_id, total);
      const retry = await insertPayment(order_id, paymentUrl);
      payment = retry.data;
      pErr = retry.error;
    }

    if (pErr || !payment) {
      console.error("insert_payment_failed", pErr);
      return json({ error: "insert_payment_failed", code: pErr?.code ?? null }, 500);
    }

    return json({ payment_id: payment.id, order_id, redirect_url: paymentUrl, reused: false, computed }, 200);
  } catch (e) {
    console.error("failed_to_create_pakasir_payment", e);
    return json({ error: "failed_to_create_pakasir_payment" }, 500);
  }
});
