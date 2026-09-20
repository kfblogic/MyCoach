// supabase/functions/delete-account/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.0";

const VERIFY_BUCKET = "verification";             // bucket KTP/selfie (nama lama "verification-assets" TIDAK ada -> file KTP tidak pernah terhapus)
const TRAINING_PHOTO_BUCKET = "training-session-photos"; // bucket foto training (nama lama "training-photos" tidak ada)
const AVATAR_BUCKET = "avatars";                 // bucket avatar

type Role = "customer" | "trainer" | null;

type SupabaseClient = ReturnType<typeof createClient>;

function parseAllowedOrigins(env?: string | null): string[] {
  if (!env) return ["http://localhost:5173"]; // fallback dev
  return env.split(",").map(s => s.trim()).filter(Boolean);
}

Deno.serve(async (req) => {
  const allowedOrigins = parseAllowedOrigins(Deno.env.get("ALLOWED_ORIGINS"));
  const origin = req.headers.get("origin") ?? "";
  const isOriginAllowed = origin ? allowedOrigins.includes(origin) : false;
  const corsHeadersInit: Record<string, string> = {};
  if (isOriginAllowed) {
    corsHeadersInit["Access-Control-Allow-Origin"] = origin;
    corsHeadersInit["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    corsHeadersInit["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    // If you need cookies/credentials, uncomment:
    // corsHeadersInit["Access-Control-Allow-Credentials"] = "true";
  }

  function json(body: any, status = 200) {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...corsHeadersInit,
      };
      return new Response(JSON.stringify(body), { status, headers });
    }

  if (req.method === "OPTIONS") {
      // If origin not allowed, return 204 with no CORS headers (browser will block)
      return new Response(null, {
        status: 204,
        headers: corsHeadersInit,
      });
    }

    // Only allow POST for actual delete
    if (req.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!supabaseUrl || !serviceRoleKey) {
      console.error("[delete-account] Missing SUPABASE_URL or SERVICE_ROLE key");
      return json({ error: "Server misconfigured" }, 500);
    }

    // Client yang membawa Authorization user → untuk getUser & query based on user
    const supabaseUser = createClient(supabaseUrl, serviceRoleKey, {
      global: {
        headers: {
          Authorization: req.headers.get("Authorization") ?? "",
        },
      },
    });

    // Client admin murni service_role → untuk auth.admin.deleteUser
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // ============================================================
    // 1. Ambil user yang meminta delete
    // ============================================================
    const {
      data: { user },
      error: userErr,
    } = await supabaseUser.auth.getUser();

    if (userErr || !user) {
      console.log("[delete-account] auth.getUser error:", userErr);
      return json({ error: "Unauthorized" }, 401);
    }

    const userId = user.id;
    console.log("[delete-account] start for user:", userId);

    // ============================================================
    // 2. Helper URL & Storage
    // ============================================================

    function extractKeyFromUrl(raw: string, bucket?: string): string | null {
      const trimmed = raw.trim();
      if (!trimmed) return null;

      // Bukan URL → anggap sudah key relatif
      if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
        return trimmed;
      }

      if (!bucket) return null;

      try {
        const u = new URL(trimmed);
        // Pola Supabase:
        // /storage/v1/object/public/<bucket>/<key...>
        const marker = `/storage/v1/object/public/${bucket}/`;
        const idx = u.pathname.indexOf(marker);
        if (idx === -1) return null;
        const key = u.pathname.substring(idx + marker.length);
        return key || null;
      } catch {
        return null;
      }
    }

    function normalizeKey(raw: any, bucket?: string): string | null {
      if (!raw || typeof raw !== "string") return null;
      const trimmed = raw.trim();
      if (!trimmed) return null;

      if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        return extractKeyFromUrl(trimmed, bucket);
      }

      return trimmed;
    }

    function extractPhotoPathsFromJson(value: any): string[] {
      const result: string[] = [];
      if (!value) return result;

      const v = value;

      if (Array.isArray(v)) {
        for (const item of v) {
          if (typeof item === "string") {
            const k = normalizeKey(item, TRAINING_PHOTO_BUCKET);
            if (k) result.push(k);
          } else if (item && typeof item === "object") {
            if (typeof (item as any).path === "string") {
              const k = normalizeKey((item as any).path, TRAINING_PHOTO_BUCKET);
              if (k) result.push(k);
            } else if (typeof (item as any).key === "string") {
              const k = normalizeKey((item as any).key, TRAINING_PHOTO_BUCKET);
              if (k) result.push(k);
            }
          }
        }
      } else if (typeof v === "object") {
        if (typeof (v as any).path === "string") {
          const k = normalizeKey((v as any).path, TRAINING_PHOTO_BUCKET);
          if (k) result.push(k);
        }
        if (Array.isArray((v as any).paths)) {
          for (const p of (v as any).paths) {
            if (typeof p === "string") {
              const k = normalizeKey(p, TRAINING_PHOTO_BUCKET);
              if (k) result.push(k);
            }
          }
        }
      }

      return result;
    }

    // ============================================================
    // 3. Helper DB: safeDelete & fetch-list
    // ============================================================
    async function safeDelete(
      supabase: SupabaseClient,
      table: string,
      filter: (q: any) => any,
      note?: string
    ) {
      try {
        let q = supabase.from(table).delete();
        q = filter(q);
        const { error } = await q;
        if (error) {
          console.log(
            `[delete-account] delete ${table} error:`,
            error,
            note ?? ""
          );
        }
      } catch (e) {
        console.log(
          `[delete-account] delete ${table} catch:`,
          e,
          note ?? ""
        );
      }
    }

    async function getBookingIdsBy(
      supabase: SupabaseClient,
      field: "customer_id" | "trainer_id",
      value: string
    ): Promise<string[]> {
      const { data, error } = await supabase
        .from("bookings")
        .select("id")
        .eq(field, value);

      if (error || !data) {
        console.log("[delete-account] getBookingIds error:", error);
        return [];
      }
      return data.map((b: any) => b.id as string);
    }

    async function getPackageOrderIds(
      supabase: SupabaseClient,
      customerId: string
    ): Promise<string[]> {
      const { data, error } = await supabase
        .from("package_orders")
        .select("id")
        .eq("customer_id", customerId);

      if (error || !data) {
        console.log("[delete-account] getPackageOrderIds error:", error);
        return [];
      }
      return data.map((r: any) => r.id as string);
    }

    // ============================================================
    // 4. Ambil profile & role (kalau ada)
    // ============================================================
    let role: Role = null;
    let avatarUrl: string | null = null;

    {
      const { data: profile, error: profErr } = await supabaseUser
        .from("profiles")
        .select("role, avatar_url")
        .eq("id", userId)
        .maybeSingle();

      if (profErr) {
        console.log("[delete-account] profiles fetch error:", profErr);
      } else if (profile) {
        role = (profile.role as Role) ?? null;
        avatarUrl = (profile.avatar_url as string | null) ?? null;
      }
    }

    // ============================================================
    // 5. Hapus file Storage (KTP, selfie, foto training, avatar)
    // ============================================================

    // 5.1. KTP + Selfie dari tabel verifications
    async function deleteVerificationFiles() {
      try {
        const { data: verifRow, error: verifErr } = await supabaseUser
          .from("verifications")
          .select("ktp_path, face_path")
          .eq("user_id", userId)
          .maybeSingle();

        if (verifErr) {
          console.log(
            "[delete-account] verifications fetch error:",
            verifErr
          );
          return;
        }

        let keys: string[] = [];
        if (verifRow) {
          const ktpKey = normalizeKey(verifRow.ktp_path);
          const faceKey = normalizeKey(verifRow.face_path);
          if (ktpKey) keys.push(ktpKey);
          if (faceKey) keys.push(faceKey);
        }

        keys = Array.from(new Set(keys));
        if (keys.length === 0) return;

        const { error: delErr } = await supabaseUser.storage
          .from(VERIFY_BUCKET)
          .remove(keys);

        if (delErr) {
          console.log(
            "[delete-account] storage KTP/selfie delete error:",
            delErr
          );
        }
      } catch (e) {
        console.log("[delete-account] storage KTP/selfie catch:", e);
      }
    }

    // 5.2. Foto-foto training dari training_session_reports (customer & trainer)
    async function deleteTrainingPhotos() {
      try {
        let trainingPhotoKeys: string[] = [];

        const { data: tsrCustomer, error: tsrCustErr } = await supabaseUser
          .from("training_session_reports")
          .select("photo_path")
          .eq("customer_id", userId);

        if (tsrCustErr) {
          console.log(
            "[delete-account] tsr customer fetch error:",
            tsrCustErr
          );
        } else if (tsrCustomer) {
          for (const row of tsrCustomer) {
            trainingPhotoKeys.push(
              ...extractPhotoPathsFromJson(row.photo_path)
            );
          }
        }

        const { data: tsrTrainer, error: tsrTrainerErr } = await supabaseUser
          .from("training_session_reports")
          .select("photo_path")
          .eq("trainer_id", userId);

        if (tsrTrainerErr) {
          console.log(
            "[delete-account] tsr trainer fetch error:",
            tsrTrainerErr
          );
        } else if (tsrTrainer) {
          for (const row of tsrTrainer) {
            trainingPhotoKeys.push(
              ...extractPhotoPathsFromJson(row.photo_path)
            );
          }
        }

        trainingPhotoKeys = Array.from(new Set(trainingPhotoKeys));
        if (trainingPhotoKeys.length === 0) return;

        const { error: delTrainErr } = await supabaseUser.storage
          .from(TRAINING_PHOTO_BUCKET)
          .remove(trainingPhotoKeys);

        if (delTrainErr) {
          console.log(
            "[delete-account] storage training photos delete error:",
            delTrainErr
          );
        }
      } catch (e) {
        console.log("[delete-account] storage training photos catch:", e);
      }
    }

    // 5.3. Avatar di bucket avatars
    async function deleteAvatar() {
      try {
        if (!avatarUrl) return;
        const avatarKey = normalizeKey(avatarUrl, AVATAR_BUCKET);
        if (!avatarKey) return;

        const { error: delAvatarErr } = await supabaseUser.storage
          .from(AVATAR_BUCKET)
          .remove([avatarKey]);

        if (delAvatarErr) {
          console.log(
            "[delete-account] storage avatar delete error:",
            delAvatarErr
          );
        }
      } catch (e) {
        console.log("[delete-account] storage avatar catch:", e);
      }
    }

    // Jalankan storage delete paralel (aman karena tidak ada FK)
    await Promise.all([
      deleteVerificationFiles(),
      deleteTrainingPhotos(),
      deleteAvatar(),
    ]);

    // ============================================================
    // 6. Hapus data generic (tidak tergantung role)
    // ============================================================
    async function deleteGenericData() {
      await Promise.all([
        // conversations
        safeDelete(
          supabaseUser,
          "conversations",
          (q) => q.eq("trainer_id", userId),
          "conversations trainer"
        ),
        safeDelete(
          supabaseUser,
          "conversations",
          (q) => q.eq("customer_id", userId),
          "conversations customer"
        ),

        // notifications
        safeDelete(supabaseUser, "notifications", (q) => q.eq("user_id", userId)),

        // feedback_app
        safeDelete(supabaseUser, "feedback_app", (q) => q.eq("user_id", userId)),

        // error_log
        safeDelete(supabaseUser, "error_log", (q) => q.eq("user_id", userId)),

        // user_status
        safeDelete(supabaseUser, "user_status", (q) => q.eq("user_id", userId)),

        // verification_drafts & verifications
        safeDelete(
          supabaseUser,
          "verification_drafts",
          (q) => q.eq("user_id", userId)
        ),
        safeDelete(
          supabaseUser,
          "verifications",
          (q) => q.eq("user_id", userId)
        ),

        // training_feedbacks by customer_id & trainer_id
        safeDelete(
          supabaseUser,
          "training_feedbacks",
          (q) => q.eq("customer_id", userId),
          "tfb customer"
        ),
        safeDelete(
          supabaseUser,
          "training_feedbacks",
          (q) => q.eq("trainer_id", userId),
          "tfb trainer"
        ),
        safeDelete(
          supabaseUser,
          "contact_messages",
          (q) => q.eq("replied_by", userId),
          "contact_messages replied_by"
        ),
      ]);
    }

    await deleteGenericData();

    // ============================================================
    // 7. Hapus data spesifik CUSTOMER
    // ============================================================
    async function deleteCustomerData() {
      const { data: customerRow } = await supabaseUser
        .from("customer")
        .select("id")
        .eq("id", userId)
        .maybeSingle();

      const isCustomer = role === "customer" || !!customerRow;
      if (!isCustomer) return;

      const customerId = userId;

      // 7.1. customer_package_usage (by customer)
      await safeDelete(
        supabaseUser,
        "customer_package_usage",
        (q) => q.eq("customer_id", customerId),
        "cpu by customer"
      );

      // 7.2. customer_points_history
      await safeDelete(
        supabaseUser,
        "customer_points_history",
        (q) => q.eq("customer_id", customerId)
      );

      // 7.3. customer_referral_claims
      await safeDelete(
        supabaseUser,
        "customer_referral_claims",
        (q) => q.eq("code_owner_id", customerId),
        "ref owner"
      );
      await safeDelete(
        supabaseUser,
        "customer_referral_claims",
        (q) => q.eq("claimer_id", customerId),
        "ref claimer"
      );

      // 7.4. customer_package_sessions
      await safeDelete(
        supabaseUser,
        "customer_package_sessions",
        (q) => q.eq("customer_id", customerId)
      );

      // 7.5. package_orders & package_payments
      const packageOrderIds = await getPackageOrderIds(
        supabaseUser,
        customerId
      );
      if (packageOrderIds.length > 0) {
        await safeDelete(
          supabaseUser,
          "package_payments",
          (q) => q.in("package_order_id", packageOrderIds),
          "pkg payments"
        );
        await safeDelete(
          supabaseUser,
          "package_orders",
          (q) => q.in("id", packageOrderIds),
          "pkg orders"
        );
      }

      // 7.6. bookings & turunannya (sebagai customer)
      const bookingIdsAsCustomer = await getBookingIdsBy(
        supabaseUser,
        "customer_id",
        customerId
      );

      if (bookingIdsAsCustomer.length > 0) {
        await safeDelete(
          supabaseUser,
          "notifications",
          (q) => q.in("booking_id", bookingIdsAsCustomer),
          "notif by booking (customer)"
        );
        await safeDelete(
          supabaseUser,
          "payments",
          (q) => q.in("booking_id", bookingIdsAsCustomer),
          "payments by booking (customer)"
        );
        await safeDelete(
          supabaseUser,
          "training_session_reports",
          (q) => q.in("booking_id", bookingIdsAsCustomer),
          "tsr by booking (customer)"
        );
        await safeDelete(
          supabaseUser,
          "training_feedbacks",
          (q) => q.in("booking_id", bookingIdsAsCustomer),
          "tfb by booking (customer)"
        );
        await safeDelete(
          supabaseUser,
          "customer_package_usage",
          (q) => q.in("booking_id", bookingIdsAsCustomer),
          "cpu by booking (customer)"
        );

        await safeDelete(
          supabaseUser,
          "bookings",
          (q) => q.in("id", bookingIdsAsCustomer),
          "bookings (customer)"
        );
      }

      // 7.7. training_session_reports by customer_id (extra safety)
      await safeDelete(
        supabaseUser,
        "training_session_reports",
        (q) => q.eq("customer_id", customerId),
        "tsr customer"
      );

      // 7.8. Hapus row customer
      await safeDelete(
        supabaseUser,
        "customer",
        (q) => q.eq("id", customerId),
        "customer row"
      );
    }

    // ============================================================
    // 8. Hapus data spesifik TRAINER
    // ============================================================
    async function deleteTrainerData() {
      const { data: trainerRow } = await supabaseUser
        .from("trainer")
        .select("id")
        .eq("id", userId)
        .maybeSingle();

      const isTrainer = role === "trainer" || !!trainerRow;
      if (!isTrainer) return;

      const trainerId = userId;

      // 8.1. trainer_withdraw_requests
      await safeDelete(
        supabaseUser,
        "trainer_withdraw_requests",
        (q) => q.eq("trainer_id", trainerId)
      );

      // 8.2. trainer_points_history
      await safeDelete(
        supabaseUser,
        "trainer_points_history",
        (q) => q.eq("trainer_id", trainerId)
      );

      // 8.3. trainer_bank_accounts
      await safeDelete(
        supabaseUser,
        "trainer_bank_accounts",
        (q) => q.eq("trainer_id", trainerId)
      );

      // 8.4. trainer_security
      await safeDelete(
        supabaseUser,
        "trainer_security",
        (q) => q.eq("trainer_id", trainerId)
      );

      // 8.5. trainer_availability
      await safeDelete(
        supabaseUser,
        "trainer_availability",
        (q) => q.eq("trainer_id", trainerId)
      );

      // 8.6. trainer_specializations (FK ke profiles.id = userId)
      await safeDelete(
        supabaseUser,
        "trainer_specializations",
        (q) => q.eq("trainer_id", trainerId)
      );

      // 8.7. bookings & turunannya (sebagai trainer)
      const bookingIdsAsTrainer = await getBookingIdsBy(
        supabaseUser,
        "trainer_id",
        trainerId
      );

      if (bookingIdsAsTrainer.length > 0) {
        await safeDelete(
          supabaseUser,
          "notifications",
          (q) => q.in("booking_id", bookingIdsAsTrainer),
          "notif by booking (trainer)"
        );
        await safeDelete(
          supabaseUser,
          "payments",
          (q) => q.in("booking_id", bookingIdsAsTrainer),
          "payments by booking (trainer)"
        );
        await safeDelete(
          supabaseUser,
          "training_session_reports",
          (q) => q.in("booking_id", bookingIdsAsTrainer),
          "tsr by booking (trainer)"
        );
        await safeDelete(
          supabaseUser,
          "training_feedbacks",
          (q) => q.in("booking_id", bookingIdsAsTrainer),
          "tfb by booking (trainer)"
        );

        await safeDelete(
          supabaseUser,
          "bookings",
          (q) => q.in("id", bookingIdsAsTrainer),
          "bookings (trainer)"
        );
      }

      // 8.8. training_session_reports by trainer_id (extra safety)
      await safeDelete(
        supabaseUser,
        "training_session_reports",
        (q) => q.eq("trainer_id", trainerId),
        "tsr trainer"
      );

      // 8.9. Hapus row trainer
      await safeDelete(
        supabaseUser,
        "trainer",
        (q) => q.eq("id", trainerId),
        "trainer row"
      );
    }

    await deleteCustomerData();
    await deleteTrainerData();

    // ============================================================
    // 9. Hapus row profiles (setelah trainer_specializations selesai)
    // ============================================================
    async function deleteProfileRow() {
      const { data, error } = await supabaseAdmin
        .from("profiles")
        .delete()
        .eq("id", userId)
        .select("id"); // <<-- akan mengembalikan row yang terhapus

      console.log("[delete-account] delete profiles deleted rows:", data);

      if (error) {
        console.log("[delete-account] delete profiles error (FATAL):", error);
      }
    }

    await deleteProfileRow();


    // ============================================================
    // 9b. Sapu SEMUA file milik user berdasarkan folder pemilik (service role).
    // Langkah-langkah di atas bergantung pada isi kolom DB (dan sempat memakai nama
    // bucket yang salah), jadi file bisa tertinggal. Pola path aktual (diaudit dari
    // storage.objects): avatars/<uid>/*, verification/verif/<uid>/*,
    // certificate/trainer/<uid>/*, trainer-videos/trainer/<uid>/*, trainer-photos/<uid>/*.
    // ============================================================
    async function sweepPrefix(bucket: string, prefix: string) {
      try {
        for (let guard = 0; guard < 20; guard++) {
          const { data, error } = await supabaseAdmin.storage.from(bucket).list(prefix, { limit: 100 });
          if (error || !data || data.length === 0) return;
          const files = data.filter((f: any) => f.id).map((f: any) => `${prefix}/${f.name}`);
          const folders = data.filter((f: any) => !f.id).map((f: any) => `${prefix}/${f.name}`);
          for (const folder of folders) await sweepPrefix(bucket, folder);
          if (files.length === 0) return;
          const { error: rmErr } = await supabaseAdmin.storage.from(bucket).remove(files);
          if (rmErr) {
            console.log(`[delete-account] sweep ${bucket}/${prefix} error:`, rmErr);
            return;
          }
          if (data.length < 100) return;
        }
      } catch (e) {
        console.log(`[delete-account] sweep ${bucket}/${prefix} catch:`, e);
      }
    }

    await Promise.all([
      sweepPrefix("avatars", userId),
      sweepPrefix("verification", `verif/${userId}`),
      sweepPrefix("certificate", `trainer/${userId}`),
      sweepPrefix("trainer-videos", `trainer/${userId}`),
      sweepPrefix("trainer-photos", userId),
      // training-session-photos (privat): folder per pemilik unggahan — laporan sesi (trainer),
      // lampiran manual (trainer), bukti keluhan (customer). Skema path lihat
      // supabase/migrations/training_session_photos_private.sql.
      sweepPrefix(TRAINING_PHOTO_BUCKET, `trainer-${userId}`),
      sweepPrefix(TRAINING_PHOTO_BUCKET, `attachments/${userId}`),
      sweepPrefix(TRAINING_PHOTO_BUCKET, `complaints/${userId}`),
    ]);

    // ============================================================
    // 10. Terakhir: hapus user di Auth (pakai ADMIN client)
    // ============================================================
    const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (delErr) {
      console.log("[delete-account] auth.deleteUser error:", delErr);
      return json({ ok: false, error: delErr.message }, 500);
    }

    console.log("[delete-account] success for user:", userId);
    return json({ ok: true }, 200);
  } catch (e) {
    console.log("[delete-account] fatal error:", e);
    return new Response(JSON.stringify({ ok: false, error: `${e}` }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
