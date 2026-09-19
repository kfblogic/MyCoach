// supabase/functions/push-chat-notification/index.ts
// Edge Function: Kirim push notification saat ada pesan baru di chat
//
// Dipanggil oleh PostgreSQL trigger pada tabel conversations (UPDATE).
// Menggunakan Expo Push API untuk kirim notifikasi ke FCM (Android) dan APNs (iOS).

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface PushPayload {
  conversation_id: string;
  trainer_id: string;
  customer_id: string;
  last_sender_id: string;
  last_message: string;
  unread_for_trainer: number;
  unread_for_customer: number;
}

Deno.serve(async (req) => {
  // Allow POST only
  if (req.method !== "POST") return json({ error: "Method Not Allowed" }, 405);

  try {
    // Autentikasi: fungsi ini memakai service role, jadi HARUS memastikan pemanggil adalah
    // pengirim pesan yang sah. Tanpa ini siapa pun (bahkan hanya dengan anon key) bisa mengirim
    // push berisi teks bebas ke user mana pun (phishing).
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const { data: authData, error: authErr } = token
      ? await supabase.auth.getUser(token)
      : { data: { user: null }, error: new Error("no token") };
    const caller = authData?.user;
    if (authErr || !caller) return json({ error: "Unauthorized" }, 401);

    const payload: PushPayload = await req.json();
    const { conversation_id, last_sender_id } = payload;
    const last_message = String(payload.last_message ?? "").slice(0, 200);

    if (!conversation_id || !last_sender_id) {
      return json({ error: "Missing required fields" }, 400);
    }
    if (last_sender_id !== caller.id) return json({ error: "Forbidden" }, 403);

    // Peserta percakapan diambil dari DB (bukan dari body) dan pengirim harus salah satunya.
    const { data: conv } = await supabase
      .from("conversations")
      .select("trainer_id, customer_id")
      .eq("id", conversation_id)
      .maybeSingle();
    if (!conv) return json({ error: "Conversation not found" }, 404);
    const trainer_id = String(conv.trainer_id);
    const customer_id = String(conv.customer_id);
    if (caller.id !== trainer_id && caller.id !== customer_id) return json({ error: "Forbidden" }, 403);

    // Tentukan siapa penerima notifikasi (yang BUKAN pengirim)
    const recipientId =
      last_sender_id === trainer_id ? customer_id : trainer_id;
    const senderRole = last_sender_id === trainer_id ? "trainer" : "customer";

    if (!recipientId) {
      return json({ ok: false, reason: "no_recipient" });
    }

    // 1) Ambil push token penerima
    const { data: tokenRows, error: tokenErr } = await supabase
      .from("push_tokens")
      .select("token")
      .eq("user_id", recipientId);

    if (tokenErr || !tokenRows?.length) {
      return json({
        ok: false,
        reason: "no_push_token",
        detail: tokenErr?.message,
      });
    }

    // 2) Ambil nama pengirim dari profiles
    const { data: senderProfile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", last_sender_id)
      .maybeSingle();

    const senderName = senderProfile?.full_name || (senderRole === "trainer" ? "Coach" : "Customer");

    // 3) Ambil kategori dari booking terbaru antara trainer & customer
    let categoryName = "";
    try {
      const { data: bookingRow } = await supabase
        .from("bookings")
        .select("service_category_id")
        .eq("customer_id", customer_id)
        .eq("trainer_id", trainer_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (bookingRow?.service_category_id) {
        const { data: catRow } = await supabase
          .from("service_categories")
          .select("name")
          .eq("id", bookingRow.service_category_id)
          .maybeSingle();

        categoryName = catRow?.name || "";
      }
    } catch (e) {
      console.error("[push-chat-notification] category fetch error:", e);
    }

    // 4) Build notification title
    const title = categoryName
      ? `Pesan baru dari ${senderName} - ${categoryName}`
      : `Pesan baru dari ${senderName}`;

    const body = last_message || "Kamu mendapat pesan baru.";

    // 5) Build data payload untuk deep linking
    const notifData: Record<string, string> = {
      type: "chat",
      conversationId: conversation_id,
      otherName: senderName,
    };

    // Tambahkan ID yang sesuai berdasarkan role penerima
    if (senderRole === "trainer") {
      // Pengirim trainer → penerima customer → kirim trainerId
      notifData.trainerId = trainer_id;
    } else {
      // Pengirim customer → penerima trainer → kirim customerId
      notifData.customerId = customer_id;
    }

    // 6) Kirim push notification via Expo Push API
    const messages = tokenRows.map((row: { token: string }) => ({
      to: row.token,
      title,
      body,
      data: notifData,
      sound: "default",
      priority: "high",
      channelId: "chat",
    }));

    const pushResponse = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(messages),
    });

    await pushResponse.json().catch(() => null);

    return json({
      ok: true,
      recipient: recipientId,
      sender: last_sender_id,
      title,
      tokens_sent: tokenRows.length,
    });
  } catch (e) {
    console.error("[push-chat-notification] error:", e);
    return json({ error: "Internal Server Error" }, 500);
  }
});
