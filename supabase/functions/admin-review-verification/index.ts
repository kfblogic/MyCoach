// supabase/functions/admin-review-verification/index.ts
//
// Setujui atau tolak KYC trainer dari panel admin, lalu beri tahu trainer-nya
// lewat notifikasi in-app dan email.
//
// Harus edge function, bukan UPDATE biasa dari browser, karena pengiriman email
// butuh RESEND_API_KEY yang tidak boleh ada di klien.
import { createClient } from "@supabase/supabase-js";
import { notifyUser } from "../_shared/notifyUser.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const caller = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
    } = await caller.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { data: callerProfile } = await caller
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();
    if (!callerProfile?.is_admin) return json({ error: "Forbidden" }, 403);

    const body = (await req.json().catch(() => null)) as {
      user_id?: string;
      status?: string;
      reason?: string | null;
    } | null;

    if (!body?.user_id || (body.status !== "approved" && body.status !== "rejected")) {
      return json({ error: "user_id wajib, status harus 'approved' atau 'rejected'" }, 400);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: before } = await admin
      .from("verifications")
      .select("user_id, status, updated_at")
      .eq("user_id", body.user_id)
      .maybeSingle();

    if (!before) return json({ error: "Data verifikasi tidak ditemukan" }, 404);

    const { data: after, error: updateErr } = await admin
      .from("verifications")
      // Alasan penolakan tidak punya kolom di `verifications`; ia hidup di baris
      // audit dan di notifikasi yang diterima trainer.
      .update({ status: body.status, updated_at: new Date().toISOString() })
      .eq("user_id", body.user_id)
      .select("user_id, status, updated_at")
      .single();

    if (updateErr) return json({ error: updateErr.message }, 500);

    const { error: auditErr } = await admin.from("admin_audit_log").insert({
      actor_id: user.id,
      action: body.status === "approved" ? "verification.approve" : "verification.reject",
      target_table: "verifications",
      target_id: body.user_id,
      before,
      after,
      note: body.reason ?? null,
    });
    if (auditErr) console.error("audit gagal:", auditErr.message);

    const { data: profile } = await admin
      .from("profiles")
      .select("email, full_name, role")
      .eq("id", body.user_id)
      .maybeSingle();

    const notify = await notifyUser(admin, {
      userId: body.user_id,
      email: profile?.email ?? null,
      role: profile?.role ?? null,
      fullName: profile?.full_name ?? null,
      event: body.status === "approved" ? "verification_approved" : "verification_rejected",
      reason: body.reason ?? null,
    });

    return json({ ok: true, verification: after, ...notify });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
