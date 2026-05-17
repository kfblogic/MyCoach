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
    const payload: PushPayload = await req.json();
    const {
      conversation_id,
      trainer_id,
      customer_id,
      last_sender_id,
      last_message,
      unread_for_trainer,
      unread_for_customer,
    } = payload;

    if (!conversation_id || !last_sender_id) {
      return json({ error: "Missing required fields" }, 400);
    }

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

    const pushResult = await pushResponse.json();

    return json({
      ok: true,
      recipient: recipientId,
      sender: last_sender_id,
      title,
      tokens_sent: tokenRows.length,
      push_result: pushResult,
    });
  } catch (e) {
    console.error("[push-chat-notification] error:", e);
    return json({ error: "Internal Server Error", detail: String(e) }, 500);
  }
});
