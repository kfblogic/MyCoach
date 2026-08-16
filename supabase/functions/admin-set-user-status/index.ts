// supabase/functions/admin-set-user-status/index.ts
//
// Mengubah profiles.account_status dari panel admin.
//
// Harus service-role, bukan PostgREST biasa, karena satu alasan: memblokir user
// lewat UPDATE saja tidak mencabut sesi yang sedang berjalan. RLS mengotorisasi
// dari JWT, dan JWT tidak tahu soal account_status sampai ia refresh — jadi user
// yang baru diblokir tetap bisa memakai aplikasi sampai token kedaluwarsa.
// auth.admin.signOut(userId, "global") mencabut refresh token-nya seketika.
import { createClient } from "@supabase/supabase-js";
import { notifyUser, type NotifyEvent } from "../_shared/notifyUser.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const STATUSES = ["active", "blocked", "suspended", "deleted"] as const;
type Status = (typeof STATUSES)[number];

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
    // ── 1. Identitas pemanggil, lewat JWT-nya sendiri ────────────────────────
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

    // ── 2. Validasi payload ──────────────────────────────────────────────────
    const body = (await req.json().catch(() => null)) as {
      user_id?: string;
      status?: string;
      reason?: string;
      suspended_until?: string | null;
    } | null;

    if (!body?.user_id || !body?.status) {
      return json({ error: "user_id dan status wajib diisi" }, 400);
    }
    if (!STATUSES.includes(body.status as Status)) {
      return json({ error: `status harus salah satu dari: ${STATUSES.join(", ")}` }, 400);
    }
    // Tanpa ini, satu salah klik mengunci admin dari panelnya sendiri dan
    // pemulihannya hanya lewat SQL editor.
    if (body.user_id === user.id) {
      return json({ error: "Tidak bisa mengubah status akun sendiri" }, 400);
    }

    const status = body.status as Status;

    // ── 3. Tulis dengan service role ─────────────────────────────────────────
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: before, error: beforeErr } = await admin
      .from("profiles")
      .select("id, email, full_name, role, account_status, status_reason, suspended_until")
      .eq("id", body.user_id)
      .maybeSingle();

    if (beforeErr) return json({ error: beforeErr.message }, 500);
    if (!before) return json({ error: "User tidak ditemukan" }, 404);

    const { data: after, error: updateErr } = await admin
      .from("profiles")
      .update({
        account_status: status,
        status_reason: body.reason ?? null,
        status_changed_at: new Date().toISOString(),
        status_changed_by: user.id,
        suspended_until: status === "suspended" ? body.suspended_until ?? null : null,
      })
      .eq("id", body.user_id)
      .select("id, email, full_name, role, account_status, status_reason, suspended_until")
      .single();

    if (updateErr) return json({ error: updateErr.message }, 500);

    // ── 4. Cabut sesi yang sedang berjalan ───────────────────────────────────
    let signedOut = false;
    if (status !== "active") {
      const { error: signOutErr } = await admin.auth.admin.signOut(body.user_id, "global");
      // Kegagalan di sini tidak membatalkan perubahan status: statusnya sudah
      // tersimpan, dan yang hilang hanya kecepatan efeknya.
      if (signOutErr) console.error("signOut gagal:", signOutErr.message);
      else signedOut = true;
    }

    // ── 5. Audit ─────────────────────────────────────────────────────────────
    const { error: auditErr } = await admin.from("admin_audit_log").insert({
      actor_id: user.id,
      action: "user.status",
      target_table: "profiles",
      target_id: body.user_id,
      before,
      after,
      note: body.reason ?? null,
    });
    if (auditErr) console.error("audit gagal:", auditErr.message);

    // ── 6. Beri tahu user ────────────────────────────────────────────────────
    // Hanya untuk perubahan yang benar-benar dirasakan pemiliknya. Soft-delete
    // sengaja tidak mengirim apa pun: akunnya sudah dianggap tidak ada, dan
    // mengirim email ke sana lebih membingungkan daripada informatif.
    const EVENT_BY_STATUS: Partial<Record<Status, NotifyEvent>> = {
      blocked: "account_blocked",
      suspended: "account_suspended",
      active: "account_restored",
    };
    const event = EVENT_BY_STATUS[status];
    let notify = { notified: false, emailed: false };

    // Status yang tidak berubah tidak perlu diberitahukan lagi.
    if (event && before.account_status !== status) {
      notify = await notifyUser(admin, {
        userId: body.user_id,
        email: after.email ?? before.email ?? null,
        role: after.role ?? null,
        fullName: after.full_name ?? null,
        event,
        reason: body.reason ?? null,
        extra:
          status === "suspended" && after.suspended_until
            ? `Penangguhan berlaku sampai ${new Date(after.suspended_until).toLocaleString("id-ID", {
                dateStyle: "long",
                timeStyle: "short",
              })}.`
            : null,
      });
    }

    return json({ ok: true, profile: after, signed_out: signedOut, ...notify });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
