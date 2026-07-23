import { useEffect, useRef, useState } from "react";
import { supabase } from "@lib/supabase";

export type VerifStatus = "empty" | "pending" | "approved" | "rejected";

type Options = {
  withCertificate?: boolean; // trainer: true, customer: false
};

// ponytail: cache module-level per user — hindari flicker "loading/empty" tiap pindah halaman
// (Home, Akun, dst masing-masing mount hook ini sendiri-sendiri) selama hasil terakhir masih ada,
// tampilkan langsung, refetch+resubscribe tetap jalan di background buat sinkron ulang.
let cache: { uid: string; status: VerifStatus; hasIdCard: boolean; hasFace: boolean; hasCertificate: boolean } | null = null;

export function useVerificationStatus(options: Options = {}) {
  const { withCertificate = false } = options;

  const [loading, setLoading] = useState(!cache);
  const [status, setStatus] = useState<VerifStatus>(cache?.status ?? "empty");
  const [hasIdCard, setHasIdCard] = useState(cache?.hasIdCard ?? false);
  const [hasFace, setHasFace] = useState(cache?.hasFace ?? false);
  const [hasCertificate, setHasCertificate] = useState(cache?.hasCertificate ?? false);
  // ponytail: static channel topic collides across concurrent mounts (same class of bug fixed in useProfile.ts / useCategoriesRealtime.ts / useNotifications.ts) — suffix per-instance
  const instanceId = useRef(Math.random().toString(36).slice(2)).current;

  useEffect(() => {
    let isCancelled = false;
    let verifChannel: ReturnType<typeof supabase.channel> | null = null;
    let certChannel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) {
        if (!isCancelled) setLoading(false);
        return;
      }

      // ====== Initial fetch verifications ======
      const { data: v, error: vErr } = await supabase
        .from("verifications")
        .select("ktp_path, face_path, status")
        .eq("user_id", uid)
        .maybeSingle();

      if (!isCancelled && !vErr) {
        const st = (v?.status as VerifStatus) || "empty";
        setStatus(st);
        setHasIdCard(!!v?.ktp_path);
        setHasFace(!!v?.face_path);
        cache = { uid, status: st, hasIdCard: !!v?.ktp_path, hasFace: !!v?.face_path, hasCertificate: cache?.uid === uid ? cache.hasCertificate : false };
      }

      // ====== Initial fetch certificates (trainer only) ======
      if (withCertificate) {
        const { data: t, error: tErr } = await supabase
          .from("trainer")
          .select("certificates")
          .eq("id", uid)
          .maybeSingle();

        if (!isCancelled && !tErr) {
          const list = Array.isArray(t?.certificates)
            ? t.certificates
            : [];
          setHasCertificate(list.length > 0);
          if (cache?.uid === uid) cache = { ...cache, hasCertificate: list.length > 0 };
        }
      }

      if (isCancelled) return;

      // ====== Realtime: verifications ======
      verifChannel = supabase
        .channel(`verifications:user:${uid}:${instanceId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "verifications",
            filter: `user_id=eq.${uid}`,
          },
          (payload) => {
            const row: any = payload.new || payload.old || {};
            const st = (row.status as VerifStatus) || "empty";
            setStatus(st);
            setHasIdCard(!!row.ktp_path);
            setHasFace(!!row.face_path);
            if (cache?.uid === uid) cache = { ...cache, status: st, hasIdCard: !!row.ktp_path, hasFace: !!row.face_path };
          }
        )
        .subscribe();

      // ====== Realtime: trainer certificates ======
      if (withCertificate) {
        certChannel = supabase
          .channel(`trainer:certs:${uid}:${instanceId}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "trainer",
              filter: `id=eq.${uid}`,
            },
            (payload) => {
              const row: any = payload.new || {};
              const list = Array.isArray(row.certificates)
                ? row.certificates
                : [];
              setHasCertificate(list.length > 0);
              if (cache?.uid === uid) cache = { ...cache, hasCertificate: list.length > 0 };
            }
          )
          .subscribe();
      }

      if (!isCancelled) setLoading(false);
    })();

    return () => {
      isCancelled = true;
      if (verifChannel) supabase.removeChannel(verifChannel);
      if (certChannel) supabase.removeChannel(certChannel);
    };
  }, [withCertificate]);

  return {
    loading,
    status,
    hasIdCard,
    hasFace,
    hasCertificate,
  };
}
