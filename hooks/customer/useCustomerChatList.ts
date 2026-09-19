import { useCallback, useEffect, useState, useRef } from "react";
import { supabase } from "@lib/supabase";
import * as Notifications from "expo-notifications";
import { registerPushToken } from "@lib/auth/registerPushToken";

export type CustomerChatPreview = {
  id: string; // conversation id atau "new-<trainer_id>"
  trainerId: string;
  name: string;
  avatar: string;
  lastMessage: string;
  lastTime: string;
  isNew: boolean;
  online: boolean;
  unread: number;
};

type LoadOptions = {
  showSpinner?: boolean;
};

import { hasActiveChatSessions } from "@lib/chat/activeChatSessions";
import { formatChatTime } from "@lib/formatChatTime";

export function useCustomerChatList() {
  const [chats, setChats] = useState<CustomerChatPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const myIdRef = useRef<string | null>(null);
  const chatsRef = useRef<CustomerChatPreview[]>([]);
  // ponytail: static channel topic collides across concurrent mounts — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  const load = useCallback(
    async (opts?: LoadOptions) => {
      const showSpinner = opts?.showSpinner ?? !hasLoadedOnce;
      try {
        if (showSpinner) setLoading(true);

        const { data: auth } = await supabase.auth.getUser();
        const customerId = auth.user?.id;
        if (!customerId) {
          setChats([]);
          return;
        }
        myIdRef.current = customerId;

        // 1) bookings milik customer ini → filter aktif dari sessions
        const { data: bRows, error: bErr } = await supabase
          .from("bookings")
          .select("trainer_id, sessions")
          .eq("customer_id", customerId);

        if (bErr) {
          logErrorToServer({
            error: bErr,
            tag: "useCustomerChatList: load customer bookings",
          });
          setChats([]);
          return;
        }

        // Trainer dengan percakapan yang SUDAH ADA tetap harus muncul biarpun semua
        // booking-nya sudah completed - lihat catatan di useTrainerChatList.ts untuk
        // sisi trainer (bug yang sama, helper `hasActiveChatSessions` dipakai bareng).
        const { data: existingConvs, error: convIdsErr } = await supabase
          .from("conversations")
          .select("trainer_id")
          .eq("customer_id", customerId);

        if (convIdsErr) {
          logErrorToServer({
            error: convIdsErr,
            tag: "useCustomerChatList:loadExistingConversationIds",
          });
        }

        const trainerIds = Array.from(
          new Set([
            ...(bRows ?? [])
              .filter((b: any) =>
                hasActiveChatSessions(Array.isArray(b.sessions) ? b.sessions : [])
              )
              .map((b: any) => b.trainer_id)
              .filter(Boolean),
            ...(existingConvs ?? []).map((c: any) => c.trainer_id).filter(Boolean),
          ])
        ) as string[];

        if (!trainerIds.length) {
          setChats([]);
          return;
        }

        // 2) profiles trainer
        const { data: profiles, error: pErr } = await supabase
          .from("profiles_public")
          .select("id, full_name, avatar_url")
          .in("id", trainerIds);

        if (pErr) {
          logErrorToServer({
            error: pErr,
            tag: "useCustomerChatList: load trainer profiles",
          });
        }

        const profileMap = new Map<string, any>();
        (profiles ?? []).forEach((p: any) => profileMap.set(p.id, p));

        // 3) conversations untuk customer ini
        const { data: convs, error: cErr } = await supabase
          .from("conversations")
          .select(
            "id, trainer_id, customer_id, last_message, last_message_at, unread_for_trainer, unread_for_customer"
          )
          .eq("customer_id", customerId)
          .order("last_message_at", { ascending: false });

        if (cErr) {
          logErrorToServer({
            error: cErr,
            tag: "useCustomerChatList: load customer converstaion",
          });
        }

        const convMap = new Map<string, any>();
        (convs ?? []).forEach((c: any) => convMap.set(c.trainer_id, c));

        // 4) user_status → online/offline trainer
        const { data: statusRows, error: sErr } = await supabase
          .from("user_status")
          .select("user_id, last_seen_at, is_online")
          .in("user_id", trainerIds);

        if (sErr) {
          logErrorToServer({
            error: sErr,
            tag: "useCustomerChatList: load trainer user_status",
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

        // 5) gabung jadi list
        const withTs = trainerIds.map((tid) => {
          const profile = profileMap.get(tid);
          const conv = convMap.get(tid);

          const name = profile?.full_name || "Coach";
          const rawAvatar = profile?.avatar_url;
          const avatar =
            rawAvatar ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(
              name
            )}&background=171717&color=facc15`;

          const lastAt = conv?.last_message_at as string | null;
          const lastTs = lastAt ? new Date(lastAt).getTime() : 0;
          const lastTime = formatChatTime(lastAt);

          const online = statusMap.get(tid) ?? false;
          const unread = conv?.unread_for_customer ?? 0;

          return {
            id: conv?.id ?? `new-${tid}`,
            trainerId: tid,
            name,
            avatar,
            lastMessage: conv?.last_message || "Tap to start chat",
            lastTime,
            isNew: !conv,
            online,
            unread,
            lastTs,
          };
        });

        withTs.sort((a, b) => {
          if (a.lastTs !== b.lastTs) return b.lastTs - a.lastTs;
          return a.name.localeCompare(b.name);
        });

        const finalList = withTs.map(({ lastTs, ...rest }) => rest);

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
    // first load
    load({ showSpinner: true });

    // Register push token untuk background notifications
    registerPushToken();

    const channel = supabase
      .channel(`customer-chat-list:${instanceId}`)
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
            (newRow.unread_for_customer || 0) > (oldRow.unread_for_customer || 0)
          ) {
            console.log("Pesan baru:", payload);

            // Cari nama coach dari chats state & kategori dari booking
            const trainerId = newRow.trainer_id as string | undefined;
            const currentChats = chatsRef.current;
            const coachChat = trainerId
              ? currentChats.find((c) => c.trainerId === trainerId)
              : undefined;
            const coachName = coachChat?.name || "Coach";

            // Fetch category name dari booking terkait
            (async () => {
              let categoryName = "";
              try {
                if (trainerId && myIdRef.current) {
                  const { data: bookingRow } = await supabase
                    .from("bookings")
                    .select("service_category_id")
                    .eq("customer_id", myIdRef.current)
                    .eq("trainer_id", trainerId)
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
                console.log("[useCustomerChatList] fetch category for notif error:", e);
              }

              const title = categoryName
                ? `Pesan baru dari ${coachName} - ${categoryName}`
                : `Pesan baru dari ${coachName}`;

              Notifications.scheduleNotificationAsync({
                content: {
                  title,
                  body: newRow.last_message || "Kamu mendapat pesan baru dari pelatih.",
                  data: {
                    type: "chat",
                    trainerId: trainerId || "",
                    otherName: coachName,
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
