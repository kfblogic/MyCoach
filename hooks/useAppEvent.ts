import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

export interface AppEvent {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  form_url: string | null;
  target_role: "customer" | "trainer" | "all";
}

const SEEN_KEY = "app_events_seen_v1";
const EVENT_BUCKET = "event-images";

async function readSeen(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Pop-up event yang dibuat admin dari panel.
 *
 * Hanya SATU event ditampilkan per pembukaan aplikasi, yang paling baru —
 * menumpuk beberapa dialog di depan pengguna yang baru membuka aplikasi adalah
 * cara tercepat membuat mereka menutup semuanya tanpa membaca.
 *
 * Penyaringan aktif dan rentang waktu dilakukan di policy database, jadi event
 * yang belum diaktifkan atau sudah lewat tidak pernah sampai ke perangkat.
 * Yang dikerjakan di sini hanya penyaringan peran dan "sudah pernah dilihat".
 */
export function useAppEvent(role: "customer" | "trainer" | null) {
  const [event, setEvent] = useState<AppEvent | null>(null);

  const dismiss = useCallback(async () => {
    const current = event;
    setEvent(null);
    if (!current) return;

    try {
      const seen = await readSeen();
      if (!seen.includes(current.id)) {
        // Batasi daftarnya supaya tidak tumbuh tanpa akhir di perangkat lama.
        const next = [current.id, ...seen].slice(0, 50);
        await AsyncStorage.setItem(SEEN_KEY, JSON.stringify(next));
      }
    } catch (e) {
      logErrorToServer({ error: e, tag: "useAppEvent:dismiss" });
    }
  }, [event]);

  useEffect(() => {
    if (!role) return;
    let alive = true;

    (async () => {
      try {
        const { data, error } = await supabase
          .from("app_events")
          .select("id, title, description, image_path, form_url, target_role")
          .in("target_role", [role, "all"])
          .order("created_at", { ascending: false })
          .limit(10);

        // Tabelnya belum tentu ada di setiap environment. Kegagalan di sini
        // tidak boleh mengganggu pembukaan aplikasi sama sekali.
        if (error || !alive || !data?.length) return;

        const seen = await readSeen();
        const next = data.find((e) => !seen.includes(e.id));
        if (!next || !alive) return;

        setEvent({
          id: next.id,
          title: next.title,
          description: next.description ?? null,
          form_url: next.form_url ?? null,
          target_role: next.target_role,
          image_url: next.image_path
            ? supabase.storage.from(EVENT_BUCKET).getPublicUrl(next.image_path).data.publicUrl
            : null,
        });
      } catch (e) {
        logErrorToServer({ error: e, tag: "useAppEvent:load" });
      }
    })();

    return () => {
      alive = false;
    };
  }, [role]);

  return { event, dismiss };
}
