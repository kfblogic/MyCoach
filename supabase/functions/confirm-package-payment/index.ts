// supabase/functions/confirm-package-payment/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const supabase = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const PAID_STATUSES = ["paid", "success", "settlement", "completed"];

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const { package_session_id } = body ?? {};

    if (!package_session_id) return json({ error: "package_session_id wajib" }, 400);

    const { data: cps, error: cpsErr } = await supabase
      .from("customer_package_session")
      .select("*")
      .eq("id", package_session_id)
      .maybeSingle();

    if (cpsErr || !cps) return json({ error: "package_session_not_found" }, 404);

    const { data: pay, error: pErr } = await supabase
      .from("payments")
      .select("id, status")
      .eq("id", cps.payment_id)
      .maybeSingle();

    if (pErr || !pay) {
      return json({ ok: false, status: "payment_not_found" }, 200);
    }

    const paid = PAID_STATUSES.includes(String(pay.status ?? "").toLowerCase());
    if (!paid) return json({ ok: false, status: pay.status }, 200);

    await supabase
      .from("customer_package_session")
      .update({
        payment_status: "paid",
        is_active: true,
        remaining_sessions: cps.remaining_sessions ?? cps.package_sessions,
        updated_at: new Date().toISOString(),
      })
      .eq("id", package_session_id);

    return json({ ok: true, status: "paid" }, 200);
  } catch (e) {
    console.error("confirm_package_payment_failed", e);
    return json({ error: "confirm_package_payment_failed" }, 500);
  }
});
