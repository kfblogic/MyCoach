import { useCallback, useEffect, useState, useRef } from "react";
import { supabase } from "@lib/supabase";
import * as Notifications from "expo-notifications";
import { registerPushToken } from "@lib/auth/registerPushToken";

export type TrainerChatPreview = {
  id: string; // conversation id atau "new-<customer_id>"
  customerId: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastTime: string; // sudah di-format local
  isNew: boolean; // true kalau belum ada conversation
  online: boolean; // status online
  unread: number;
};

type LoadOptions = {
  showSpinner?: boolean; // default true untuk first load, false untuk reload silent
};

import { hasActiveChatSessions } from "@lib/chat/activeChatSessions";
import { formatChatTime } from "@lib/formatChatTime";

export function useTrainerChatList() {
  const [chats, setChats] = useState<TrainerChatPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const myIdRef = useRef<string | null>(null);
  const chatsRef = useRef<TrainerChatPreview[]>([]);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(
    async (opts?: LoadOptions) => {
      const showSpinner = opts?.showSpinner ?? !hasLoadedOnce;
      try {
        if (showSpinner) setLoading(true);

        const { data: auth } = await supabase.auth.getUser();
        const trainerId = auth.user?.id;
        if (!trainerId) {
          setChats([]);
          return;
        }
        myIdRef.current = trainerId;

        // 1) bookings milik trainer ini, filter di sisi client berdasarkan sessions[].status
        const { data: bRows, error: bErr } = await supabase
          .from("bookings")
          .select("customer_id, sessions")
          .eq("trainer_id", trainerId);

        if (bErr) {
          logErrorToServer({
            error: bErr,
            tag: "useTrainerChatList:loadBookingsChat(error load bookings for chat)",
          });
          setChats([]);
          return;
        }

        // Customer dengan percakapan yang SUDAH ADA (pernah kirim/terima pesan) tetap
        // harus muncul di list biarpun semua booking-nya sudah completed - kalau tidak,
        // histori chat jadi tidak bisa diakses lagi begitu booking selesai (ditemukan
        // saat QA live testing: pesan customer tersimpan tapi hilang dari Chat list trainer).
        const { data: existingConvs, error: convIdsErr } = await supabase
          .from("conversations")
          .select("customer_id")
          .eq("trainer_id", trainerId);

        if (convIdsErr) {
          logErrorToServer({
            error: convIdsErr,
            tag: "useTrainerChatList:loadExistingConversationIds",
          });
        }

        const customerIds = Array.from(
          new Set([
            ...(bRows ?? [])
              .filter((b: any) =>
                hasActiveChatSessions(Array.isArray(b.sessions) ? b.sessions : [])
              )
              .map((b: any) => b.customer_id)
              .filter(Boolean),
            ...(existingConvs ?? []).map((c: any) => c.customer_id).filter(Boolean),
          ])
        ) as string[];

        if (!customerIds.length) {
          setChats([]);
          return;
        }

        // 2) profiles customer
        const { data: profiles, error: pErr } = await supabase
          .from("profiles_public")
          .select("id, full_name, avatar_url")
          .in("id", customerIds);

        if (pErr) {
          logErrorToServer({
            error: pErr,
            tag: "useTrainerChatList:loadProfilesChat(error load profiles for chat)",
          });
        }

        const profileMap = new Map<string, any>();
        (profiles ?? []).forEach((p: any) => profileMap.set(p.id, p));

        // 3) conversations per customer
        const { data: convs, error: cErr } = await supabase
          .from("conversations")
          .select(
            "id, customer_id, last_message, last_message_at, unread_for_trainer, unread_for_customer"
          )
          .eq("trainer_id", trainerId)
          .order("last_message_at", { ascending: false });

        if (cErr) {
          logErrorToServer({
            error: cErr,
            tag: "useTrainerChatList:loadConversations(error load conversations)",
          });
        }

        const convMap = new Map<string, any>();
        (convs ?? []).forEach((c: any) => convMap.set(c.customer_id, c));

        // 4) user_status → online/offline
        const { data: statusRows, error: sErr } = await supabase
          .from("user_status")
          .select("user_id, last_seen_at, is_online")
          .in("user_id", customerIds);

        if (sErr) {
          logErrorToServer({
            error: sErr,
            tag: "useTrainerChatList:loadUserStatus(error load user_status)",
          });
        }

        const now = Date.now();
        const statusMap = new Map<string, boolean>();
        (statusRows ?? []).forEach((row: any) => {
          const last = row.last_seen_at
            ? new Date(row.last_seen_at).getTime()
            : 0;
          const diffMs = now - last;
          const isOnline =
            row.is_online === true && diffMs < 5 * 60 * 1000; // 5 menit
          statusMap.set(row.user_id, isOnline);
        });

        // 5) gabung jadi list (pakai lastTs buat sorting)
        const withTs = customerIds.map((cid) => {
          const profile = profileMap.get(cid);
          const conv = convMap.get(cid);

          const name = profile?.full_name || "Customer";
          const rawAvatar = profile?.avatar_url;
          const avatar =
            rawAvatar ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(
              name
            )}&background=2b2b2b&color=facc15`;

          const lastAt = conv?.last_message_at as string | null;
          const lastTs = lastAt ? new Date(lastAt).getTime() : 0;
          const lastTime = formatChatTime(lastAt);

          const online = statusMap.get(cid) ?? false;
          const unread = conv?.unread_for_trainer ?? 0;

          return {
            id: conv?.id ?? `new-${cid}`,
            customerId: cid,
            name,
            avatar,
            lastMessage: conv?.last_message || "Tap to start chat",
            lastTime,
            isNew: !conv,
            online,
            unread,
            lastTs, // internal only
          };
        });

        // sort: paling baru di atas
        withTs.sort((a, b) => {
          if (a.lastTs !== b.lastTs) return b.lastTs - a.lastTs;
          return a.name.localeCompare(b.name);
        });

        const finalList: TrainerChatPreview[] = withTs.map(
          ({ lastTs, ...rest }) => rest
        );

        setChats(finalList);
        chatsRef.current = finalList;
      } finally {
        if (!hasLoadedOnce) setHasLoadedOnce(true);
        if (opts?.showSpinner ?? !hasLoadedOnce) {
          setLoading(false);
        }
      }
    },
    [hasLoadedOnce]
  );

  useEffect(() => {
    // pertama kali → tampilkan spinner
    load({ showSpinner: true });

    // Register push token untuk background notifications
    registerPushToken();

    // Realtime channel: reload tanpa spinner
    const channel = supabase
      .channel(`trainer-chat-list:${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bookings",
        },
        () => {
          load({ showSpinner: false });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
        },
        (payload) => {
          const newRow = payload.new as any;
          const oldRow = payload.old as any;
          if (
            payload.eventType === "UPDATE" &&
            newRow &&
            oldRow &&
            myIdRef.current &&
            newRow.last_sender_id !== myIdRef.current &&
            (newRow.unread_for_trainer || 0) > (oldRow.unread_for_trainer || 0)
          ) {
            console.log("Pesan Baru:", payload)
            // Cari nama customer dari chats state & kategori dari booking
            const customerId = newRow.customer_id as string | undefined;
            const currentChats = chatsRef.current;
            const customerChat = customerId
              ? currentChats.find((c) => c.customerId === customerId)
              : undefined;
            const customerName = customerChat?.name || "Customer";

            // Fetch category name dari booking terkait
            (async () => {
              let categoryName = "";
              try {
                if (customerId && myIdRef.current) {
                  const { data: bookingRow } = await supabase
                    .from("bookings")
                    .select("service_category_id")
                    .eq("customer_id", customerId)
                    .eq("trainer_id", myIdRef.current)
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
                }
              } catch (e) {
                console.log("[useTrainerChatList] fetch category for notif error:", e);
              }

              const title = categoryName
                ? `Pesan baru dari ${customerName} - ${categoryName}`
                : `Pesan baru dari ${customerName}`;

              Notifications.scheduleNotificationAsync({
                content: {
                  title,
                  body: newRow.last_message || "Kamu mendapat pesan baru.",
                  data: {
                    type: "chat",
                    customerId: customerId || "",
                    otherName: customerName,
                    conversationId: newRow.id || "",
                  },
                },
                trigger: null,
              });
            })();
          }
          load({ showSpinner: false });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "user_status",
        },
        () => {
          load({ showSpinner: false });
        }
      )
      .subscribe();

    // fallback polling tiap 25 detik (tanpa spinner)
    const interval = setInterval(() => {
      load({ showSpinner: false });
    }, 25_000);

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [load]);

  const reload = useCallback(() => load({ showSpinner: false }), [load]);

  return { chats, loading, reload };
}
