// lib/auth/persist-refresh-listener.ts
import { supabase } from "@lib/supabase";
import { setBiometricRefreshTokenSilentlyIfEnabled } from "@lib/auth/biometric";

export function attachRefreshTokenPersistence() {
  const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
    // DEBUG (hapus kalau sudah stabil)
    console.log("[auth event]", event, "has rt?", !!session?.refresh_token);

    const rt = session?.refresh_token;
    if (rt) {
      await setBiometricRefreshTokenSilentlyIfEnabled(rt).catch(() => {});
    }
  });
  return () => data.subscription.unsubscribe();
}
