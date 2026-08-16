// hooks/useNotifications.ts
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { supabase } from "@lib/supabase";

export type NotificationType =
  | "upcoming"
  | "ongoing"
  | "canceled"
  | "rescheduled"
  | "booking_confirmed"
  | "booking_rejected"
  | "booking_cancelled"
  | "training_done"
  | "pending_confirm_reminder"
  | "new_booking_request"
  // Pengumuman massal dari panel admin. Tidak tertaut booking, jadi layar
  // notifikasi merendernya lewat jalur generik title + message.
  | "admin_broadcast"
  // Sengaja terbuka: `notifications.type` adalah CHECK di database, bukan enum
  // Postgres, dan daftarnya sudah pernah berubah lewat tiga migration berbeda.
  // Tanpa ini, satu tipe baru di server membuat layar notifikasi gagal
  // mengetik, bukan sekadar kehilangan gaya khususnya.
  | (string & {});

export type NotificationRole = "trainer" | "customer";

export type AppNotification = {
  id: string;
  user_id: string;
  role: NotificationRole;
  type: NotificationType;
  title: string;
  message: string | null;
  booking_id: string | null;
  data: any; // jsonb bebas
  is_read: boolean;
  created_at: string;
};

type UseNotificationsOptions = {
  userId?: string; // opsional: kalau mau pakai userId spesifik
  onlyUnread?: boolean; // kalau true, hanya ambil yg belum dibaca
  role?: NotificationRole; // filter berdasarkan role (trainer / customer)
};

export function useNotifications(options: UseNotificationsOptions = {}) {
  const { userId: userIdProp, onlyUnread, role } = options;

  const [userId, setUserId] = useState<string | null>(userIdProp ?? null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const removeLocal = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // ponytail: static channel topic collides across concurrent mounts (same class of bug fixed in useProfile.ts / useCategoriesRealtime.ts) — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;


  // Ambil user id dari auth kalau tidak diberikan dari luar
  useEffect(() => {
    let isActive = true;

    const ensureUser = async () => {
      if (userIdProp) return; // sudah dikasih dari props

      const { data, error } = await supabase.auth.getUser();
      if (!isActive) return;

      if (error || !data.user) {
        setError("User belum login");
        setLoading(false);
        return;
      }

      setUserId(data.user.id);
    };

    ensureUser();

    return () => {
      isActive = false;
    };
  }, [userIdProp]);

  // Fetch awal + realtime subscription
  useEffect(() => {
    const effectiveUserId = userIdProp ?? userId;
    if (!effectiveUserId) return;

    let isActive = true;

    const fetchInitial = async () => {
      setLoading(true);
      setError(null);

      let query = supabase
        .from("notifications")
        .select("*")
        .eq("user_id", effectiveUserId)
        .order("created_at", { ascending: false });

      if (onlyUnread) {
        query = query.eq("is_read", false);
      }
      if (role) {
        query = query.eq("role", role);
      }

      const { data, error } = await query;

      if (!isActive) return;

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      const rows = (data ?? []) as AppNotification[];

      setNotifications(rows);
      setLoading(false);
    };

    fetchInitial();

    const channel = supabase
      .channel(`notifications:${effectiveUserId}:${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${effectiveUserId}`,
        },
        (payload) => {
          setNotifications((current) => {
            const newRow =
              (payload.new ?? payload.old) as AppNotification | undefined;
            if (role && newRow && newRow.role !== role) {
              return current;
            }

            const next = [...current];

            if (payload.eventType === "INSERT") {
              const inserted = payload.new as AppNotification;
              if (onlyUnread && inserted.is_read) return next;
              return [inserted, ...next];
            }

            if (payload.eventType === "UPDATE") {
              const updated = payload.new as AppNotification;
              const idx = next.findIndex((n) => n.id === updated.id);

              if (onlyUnread && updated.is_read) {
                if (idx !== -1) {
                  next.splice(idx, 1);
                  return [...next];
                }
                return next;
              }

              if (idx !== -1) {
                next[idx] = updated;
                return [...next];
              }

              return [updated, ...next];
            }

            if (payload.eventType === "DELETE") {
              const oldRow = payload.old as AppNotification;
              const idx = next.findIndex((n) => n.id === oldRow.id);
              if (idx !== -1) {
                next.splice(idx, 1);
                return [...next];
              }
            }

            return next;
          });
        }
      )
      .subscribe();

    return () => {
      isActive = false;
      supabase.removeChannel(channel);
    };
  }, [userId, userIdProp, onlyUnread, role]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const reload = useCallback(async () => {
    const effectiveUserId = userIdProp ?? userId;
    if (!effectiveUserId) return;

    let query = supabase
      .from("notifications")
      .select("*")
      .eq("user_id", effectiveUserId)
      .order("created_at", { ascending: false });

    if (onlyUnread) query = query.eq("is_read", false);
    if (role) query = query.eq("role", role);

    const { data, error: reloadErr } = await query;
    if (reloadErr) { setError(reloadErr.message); return; }
    setNotifications((data ?? []) as AppNotification[]);
  }, [userIdProp, userId, onlyUnread, role]);

  return {
    notifications,
    loading,
    error,
    unreadCount,
    removeLocal,
    reload,
  };
}
