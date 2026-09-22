// supabase/functions/create-pakasir-package-payment/index.ts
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
const DEFAULT_TAX_RATE = 3.7;
const DEFAULT_SERVICE_FEE = 22000;
const FALLBACK_PPS = 175000;

function toNumber(v: any, fallback = 0) {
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

// ✅ order_id HARUS diawali "PACK-" supaya webhook detect package
function makeUniquePackageOrderId(packageSessionId: string) {
  const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 10);
  return `PACK-${packageSessionId}-${suffix}`;
}

type BookingType = "single" | "couple";

function normalizeBookingType(input: any): BookingType {
  const s = String(input ?? "single").toLowerCase();
  return s === "couple" ? "couple" : "single";
}

function normalizeSessionPackages(input: any): { sessions: number; type: BookingType; price?: number | null }[] {
  if (!Array.isArray(input)) return [];
  const out: { sessions: number; type: BookingType; price?: number | null }[] = [];

  for (const p of input) {
    if (!p) continue;

    // number: 5 (baris lama tanpa type — anggap "single")
    if (typeof p === "number") {
      out.push({ sessions: p, type: "single", price: null });
      continue;
    }

    // string: "5" / "5 sesi"
    if (typeof p === "string") {
      const n = parseInt(p.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n)) out.push({ sessions: n, type: "single", price: null });
      continue;
    }

    // object: { type: "couple", sessions: 5, price: 600000 }
    if (typeof p === "object") {
      const sRaw = (p as any).sessions ?? (p as any).count ?? (p as any).qty ?? (p as any).session_count;
      const priceRaw = (p as any).price ?? (p as any).total_price ?? (p as any).amount ?? (p as any).total;
      const type: BookingType = normalizeBookingType((p as any).type);

      const sessions =
        typeof sRaw === "number"
          ? sRaw
          : typeof sRaw === "string"
            ? parseInt(String(sRaw).replace(/[^0-9]/g, ""), 10)
            : NaN;

      const price =
        typeof priceRaw === "number"
          ? priceRaw
          : typeof priceRaw === "string"
            ? parseInt(String(priceRaw).replace(/[^0-9]/g, ""), 10)
            : null;

      if (Number.isFinite(sessions) && sessions > 0) out.push({ sessions, type, price });
    }
  }

  // dedupe by (type, sessions) — keep cheapest price if multiple
  const m = new Map<string, { sessions: number; type: BookingType; price?: number | null }>();
  for (const it of out) {
    const key = `${it.type}:${it.sessions}`;
    const prev = m.get(key);
    if (!prev) m.set(key, it);
    else {
      const prevP = Number(prev.price ?? Infinity);
      const curP = Number(it.price ?? Infinity);
      if (curP < prevP) m.set(key, it);
    }
  }

  return Array.from(m.values()).sort((a, b) => a.sessions - b.sessions);
}

async function loadPaymentSettings() {
  const { data, error } = await supabase
    .from("payment_settings")
    .select("tax, service_fee")
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return { taxRate: DEFAULT_TAX_RATE, serviceFee: DEFAULT_SERVICE_FEE };
  }

  return {
    taxRate: toNumber(data.tax, DEFAULT_TAX_RATE),
    serviceFee: toNumber(data.service_fee, DEFAULT_SERVICE_FEE),
  };
}

/**
 * Harga per sesi untuk tipe booking tertentu — coba `trainer_availability.prices_by_type`
 * dulu (harga per tipe, fitur baru), baru fallback ke `getPricePerSession` (flat/lama).
 */
async function getPricePerSessionForType(
  trainerId: string,
  serviceCategoryId: string | null | undefined,
  bookingType: BookingType
) {
  if (serviceCategoryId) {
    const { data: row } = await supabase
      .from("trainer_availability")
      .select("prices_by_type")
      .eq("trainer_id", trainerId)
      .eq("service_category_id", serviceCategoryId)
      .maybeSingle();

    const raw = row?.prices_by_type;
    const typed = raw && typeof raw === "object" ? toNumber((raw as any)[bookingType], 0) : 0;
    if (typed > 0) return typed;
  }

  return getPricePerSession(trainerId, serviceCategoryId ?? null);
}

async function getPricePerSession(trainerId: string, serviceCategoryId?: string | null) {
  // ambil specializations approved + join category.price_per_session
  const { data: specs, error } = await supabase
    .from("trainer_specializations")
    .select(
      `
      id,
      status,
      price,
      service_categories (
        id,
        price_per_session
      )
    `
    )
    .eq("trainer_id", trainerId);

  if (error || !specs?.length) return FALLBACK_PPS;

  const approved = specs.filter((s: any) => s?.status === "approved" && s?.service_categories);

  const pickPrice = (row: any) => {
    const p1 = toNumber(row?.price, 0);
    if (p1 > 0) return p1;

    const p2 = toNumber(row?.service_categories?.price_per_session, 0);
    if (p2 > 0) return p2;

    return 0;
  };

  if (serviceCategoryId) {
    const match = approved.find(
      (s: any) => String(s?.service_categories?.id ?? "") === String(serviceCategoryId)
    );
    const p = match ? pickPrice(match) : 0;
    return p > 0 ? p : FALLBACK_PPS;
  }

  const prices = approved.map(pickPrice).filter((n: number) => n > 0);
  if (!prices.length) return FALLBACK_PPS;
  return Math.min(...prices);
}

async function resolveBasePackagePrice(args: {
  trainerId: string;
  serviceCategoryId?: string | null;
  packageSessions: number;
  bookingType: BookingType;
}) {
  const { trainerId, serviceCategoryId, packageSessions, bookingType } = args;

  // ambil availability rows
  const { data: rows, error } = await supabase
    .from("trainer_availability")
    .select("id, trainer_id, service_category_id, booking_types, session_packages")
    .eq("trainer_id", trainerId);

  if (error) {
    // fallback ke pps
    const pps = await getPricePerSessionForType(trainerId, serviceCategoryId ?? null, bookingType);
    return { basePackagePrice: pps * packageSessions, from: "pps_fallback" as const, availabilityRows: [] as any[] };
  }

  const arr = Array.isArray(rows) ? rows : [];

  // prefer rows yang cocok category dulu
  const preferred = serviceCategoryId
    ? arr.filter((r: any) => String(r.service_category_id ?? "") === String(serviceCategoryId))
    : arr;

  const sourceRows = preferred.length ? preferred : arr;

  // merge session_packages
  const merged: any[] = [];
  sourceRows.forEach((r: any) => {
    if (Array.isArray(r.session_packages)) merged.push(...r.session_packages);
  });

  const normalized = normalizeSessionPackages(merged);

  // cari package match — sessions DAN tipe booking harus sama (harga per tipe)
  const match = normalized.find((p) => Number(p.sessions) === Number(packageSessions) && p.type === bookingType);
  const fromDb = match && typeof match.price === "number" && match.price > 0 ? match.price : 0;

  if (fromDb > 0) {
    return { basePackagePrice: fromDb, from: "session_packages" as const, availabilityRows: sourceRows };
  }

  // fallback ke price per session (tipe booking yang sama)
  const pps = await getPricePerSessionForType(trainerId, serviceCategoryId ?? null, bookingType);
  return { basePackagePrice: pps * packageSessions, from: "pps_fallback" as const, availabilityRows: sourceRows };
}

function availabilitySupportsBookingType(availabilityRows: any[], bookingType: BookingType) {
  // booking_types bisa ["Single","Couple"]
  const wanted = bookingType.toLowerCase();
  for (const r of availabilityRows ?? []) {
    const types = Array.isArray(r.booking_types) ? r.booking_types : [];
    const norm = types.map((t: any) => String(t ?? "").toLowerCase());
    if (norm.includes(wanted)) return true;
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  try {
    const body = await req.json().catch(() => ({}));

    const customer_id = body?.customer_id;
    const trainer_id = body?.trainer_id;
    const service_category_id = body?.service_category_id ?? null;
    const package_sessions = body?.package_sessions;
    const booking_type: BookingType = normalizeBookingType(body?.booking_type);
    const payWithPoints = body?.pay_with_points === true;
    console.log(body);

    if (!customer_id || !trainer_id) {
      return json({ error: "customer_id & trainer_id wajib" }, 400);
    }

    // Wajib user login dan customer_id harus milik pemanggil (sebelumnya body dipercaya begitu saja).
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const { data: authData } = token ? await supabase.auth.getUser(token) : { data: { user: null } };
    if (authData?.user?.id !== customer_id) return json({ error: "Unauthorized" }, 401);
    if (!package_sessions || typeof package_sessions !== "number" || package_sessions <= 0) {
      return json({ error: "package_sessions wajib dan harus > 0" }, 400);
    }

    // ====== (opsional tapi sesuai requirement) Reuse pending CPS yang sama ======
    // cari cps pending terakhir untuk kombinasi ini (biar user ga spam bikin banyak row)
    let cpsQuery = supabase
      .from("customer_package_session")
      .select("id, payment_id, total_amount, payment_status, booking_type")
      .eq("customer_id", customer_id)
      .eq("trainer_id", trainer_id)
      .eq("package_sessions", package_sessions)
      .eq("booking_type", booking_type)
      .eq("payment_status", "pending_payment")
      .eq("is_active", false)
      .order("created_at", { ascending: false })
      .limit(1);

    if (service_category_id) cpsQuery = cpsQuery.eq("service_category_id", service_category_id);
    else cpsQuery = cpsQuery.is("service_category_id", null);

    const { data: pendingCps } = await cpsQuery.maybeSingle();

    if (!payWithPoints && pendingCps?.payment_id) {
      const { data: pay } = await supabase
        .from("payments")
        .select("id, order_id, redirect_url, status, total_amount")
        .eq("id", pendingCps.payment_id)
        .maybeSingle();

      if (pay?.redirect_url && PENDING_STATUSES.includes(String(pay.status ?? "").toLowerCase())) {
        return json(
          {
            package_session_id: pendingCps.id,
            payment_id: pay.id,
            order_id: pay.order_id,
            redirect_url: pay.redirect_url,
            reused: true,
          },
          200
        );
      }
    }

    // ====== resolve base package price + validate booking type support ======
    const { basePackagePrice, from, availabilityRows } = await resolveBasePackagePrice({
      trainerId: trainer_id,
      serviceCategoryId: service_category_id,
      packageSessions: package_sessions,
      bookingType: booking_type,
    });

    // kalau couple, pastikan coach memang buka "Couple"
    if (booking_type === "couple") {
      // jika kita punya availability rows (dari query), validasi booking_types
      // kalau availabilityRows kosong (misal error), minimal jangan block (tapi lebih aman block).
      if (availabilityRows?.length && !availabilitySupportsBookingType(availabilityRows, booking_type)) {
        return json({ error: "trainer_not_support_couple" }, 400);
      }
    }

    // ====== load payment settings ======
    const { taxRate, serviceFee } = await loadPaymentSettings();

    // ====== compute server-side amounts ======
    // Harga sudah langsung per tipe booking (session_packages[].type /
    // prices_by_type) — tidak ada lagi perkalian ×2 hardcode untuk couple.
    const subtotal = Math.round(basePackagePrice);
    // payment_settings.tax disimpan pecahan (0.11) oleh admin, atau persen (11) — samakan seperti create-pakasir-payment
    const tax = Math.round(subtotal * (taxRate > 1 ? taxRate / 100 : taxRate));
    const service_fee = Math.round(serviceFee);
    const total = subtotal + tax + service_fee;

    if (!Number.isFinite(total) || total <= 0) {
      return json({ error: "computed_total_invalid" }, 500);
    }

    // 1) create cps pending
    const { data: cps, error: cpsErr } = await supabase
      .from("customer_package_session")
      .insert({
        customer_id,
        trainer_id,
        service_category_id: service_category_id ?? null,
        package_sessions,
        remaining_sessions: package_sessions,
        booking_type, // ✅ simpan booking type
        package_subtotal: subtotal,
        tax_amount: tax,
        service_fee: service_fee,
        total_amount: total,
        payment_status: "pending_payment",
        is_active: false,
      })
      .select()
      .single();

    if (cpsErr || !cps) {
      console.error("insert_customer_package_session_failed", cpsErr);
      return json({ error: "insert_customer_package_session_failed" }, 500);
    }

    // 1b) Bayar dengan POIN customer (1 poin = Rp 1.000, total penuh dibulatkan ke atas): potong poin +
    // aktifkan paket atomik di RPC pay_with_points.
    if (payWithPoints) {
      const points = Math.ceil(total / 1000);
      const { data: pay, error: payErr } = await supabase
        .from("payments")
        .insert({
          booking_id: null,
          package_session_id: cps.id,
          method: "loyalty_points",
          status: "pending_payment",
          subtotal_amount: subtotal,
          tax_amount: tax,
          service_fee: service_fee,
          total_amount: total,
          provider: "points",
          order_id: `POINTS-${cps.id}-${crypto.randomUUID().replaceAll("-", "").slice(0, 10)}`,
          token: null,
          redirect_url: null,
        })
        .select()
        .single();

      const cleanup = async () => {
        if (pay?.id) await supabase.from("payments").delete().eq("id", pay.id);
        await supabase.from("customer_package_session").delete().eq("id", cps.id);
      };

      if (payErr || !pay) {
        console.error("insert_points_payment_failed", payErr);
        await cleanup();
        return json({ error: "insert_payment_failed" }, 500);
      }

      await supabase.from("customer_package_session").update({ payment_id: pay.id }).eq("id", cps.id);

      const { data: spent, error: spendErr } = await supabase.rpc("pay_with_points", {
        p_payment_id: pay.id,
        p_points: points,
      });
      if (spendErr || !spent?.ok) {
        await cleanup();
        if (spent?.reason === "insufficient_points") {
          return json({ error: "insufficient_points", balance: spent.balance, needed: points }, 402);
        }
        console.error("pay_with_points_failed", spendErr, spent);
        return json({ error: "pay_with_points_failed" }, 500);
      }

      return json(
        { package_session_id: cps.id, payment_id: pay.id, paid_with_points: true, points, booking_type, computed: { subtotal, tax, service_fee, total } },
        200,
      );
    }

    // 2) create payment
    const order_id = makeUniquePackageOrderId(String(cps.id));
    const redirect_url = buildPakasirUrl(order_id, total);

    const { data: pay, error: pErr } = await supabase
      .from("payments")
      .insert({
        booking_id: null,
        package_session_id: cps.id,

        method: "qris",
        status: "pending_payment",
        subtotal_amount: subtotal,
        tax_amount: tax,
        service_fee: service_fee,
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

    await supabase
      .from("customer_package_session")
      .update({ payment_id: pay.id })
      .eq("id", cps.id);

    return json(
      {
        package_session_id: cps.id,
        payment_id: pay.id,
        order_id,
        redirect_url,
        reused: false,

        // optional: balikkan breakdown biar UI bisa sync
        booking_type,
        computed: { subtotal, tax, service_fee, total, taxRate, price_source: from },
      },
      200
    );
  } catch (e) {
    console.error("failed_to_create_package_payment", e);
    return json({ error: "failed_to_create_package_payment" }, 500);
  }
});
