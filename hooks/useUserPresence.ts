// hooks/useUserPresence.ts
import { useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { supabase } from "@lib/supabase";
// Dipakai di tujuh jalur error di bawah tapi tidak pernah diimpor: setiap
// kegagalan presence justru melempar ReferenceError dari dalam blok catch-nya
// sendiri, jadi errornya tidak pernah sampai ke server dan malah jadi
// unhandled rejection tiap 60 detik.
import { logErrorToServer } from "@lib/errorLogger";

export function useUserPresence() {
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const userIdRef = useRef<string | null>(null);
  const heartbeatRef = useRef<NodeJS.Timeout | null>(null);

  const startHeartbeat = (userId: string) => {
    if (heartbeatRef.current) return;

    heartbeatRef.current = setInterval(() => {
      (async () => {
        try {
          const { error } = await supabase
            .from("user_status")
            .update({
              last_seen_at: new Date().toISOString(),
              is_online: true,
            })
            .eq("user_id", userId);

          if (error) {
            logErrorToServer({
              error: error,
              tag: "useUserPresence:startHeartbeat(heartbeatError)"
            });
          }
        } catch (e) {
          logErrorToServer({
            error: e,
            tag: "useUserPresence:startHeartbeat(heartbeatFatal)"
          });
        }
      })();
    }, 60_000); // tiap 60 detik
  };

  const stopHeartbeat = () => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  };

  const markOnlineOnce = () => {
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const user = data.user;
        if (!user) return;

        userIdRef.current = user.id;

        const { error } = await supabase
          .from("user_status")
          .upsert(
            {
              user_id: user.id,
              last_seen_at: new Date().toISOString(),
              is_online: true,
            },
            { onConflict: "user_id" }
          );

        if (error) {
          logErrorToServer({
            error: error,
            tag: "useUserPresence:markOnlineOnce(upsertError)"
          });
        }

        startHeartbeat(user.id);
      } catch (e) {
        logErrorToServer({
          error: e,
          tag: "useUserPresence:markOnlineOnce(upsertFatal)"
        });
      }
    })();
  };

  useEffect(() => {
    // 1) Saat mount, cek apakah sudah login → mark online (best effort)
    markOnlineOnce();

    // 2) Listen perubahan auth (SIGNED_IN / SIGNED_OUT) — TIDAK async
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      try {
        if (event === "SIGNED_IN" && session?.user) {
          const uid = session.user.id;
          userIdRef.current = uid;

          // Fire-and-forget, jangan di-await
          (async () => {
            try {
              const { error } = await supabase
                .from("user_status")
                .upsert(
                  {
                    user_id: uid,
                    last_seen_at: new Date().toISOString(),
                    is_online: true,
                  },
                  { onConflict: "user_id" }
                );

              if (error) {
                logErrorToServer({
                  error: error,
                  tag: "useUserPresence:SIGNED_IN(upsertError)"
                });
              }

              startHeartbeat(uid);
            } catch (e) {
              logErrorToServer({
                error: e,
                tag: "useUserPresence:SIGNED_IN(upsetFatal)"
              });
            }
          })();
        }

        if (event === "SIGNED_OUT") {
          stopHeartbeat();
          userIdRef.current = null;
        }
      } catch (e) {
        logErrorToServer({
          error: e,
          tag: "useUserPresence:auth state(fatal)"
        });
      }
    });

    // 3) Listen AppState (app ke background / foreground)
    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextState === "active"
      ) {
        // balik ke foreground → update last_seen + restart heartbeat
        markOnlineOnce();
      }
      appState.current = nextState;
    });

    return () => {
      stopHeartbeat();
      appStateSub.remove();
      sub.subscription.unsubscribe();
    };
  }, []);
}
