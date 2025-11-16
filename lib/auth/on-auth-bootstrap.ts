// lib/auth/on-auth-bootstrap.ts
import { supabase } from "@lib/supabase";
import { ensureRoleRecord } from "@lib/profile";

export function attachEnsureRoleOnSignIn() {
  const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
    console.log("[auth/bootstrap]", event, "user?", !!session?.user);

    if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") {
      const uid = session?.user?.id;
      if (!uid) return;

      // Jalankan tanpa memblok UI
      (async () => {
        try {
          const { data: p, error } = await supabase
            .from("profiles")
            .select("id, role")
            .eq("id", uid)
            .maybeSingle();
          if (error) throw error;

          let role: "customer" | "trainer" =
            p?.role === "trainer" || p?.role === "customer"
              ? p.role
              : (session.user?.user_metadata?.role === "trainer" ? "trainer" : "customer");

          if (!p) {
            await supabase.from("profiles").upsert({ id: uid, role }, { onConflict: "id" });
          }

          // Beri timeout internal agar tidak nyangkut
          const ensure = ensureRoleRecord(uid, role);
          void Promise.race([
            ensure,
            new Promise<void>((_, rej) =>
              setTimeout(() => rej(new Error("ensureRoleRecord timeout")), 5000)
            ).catch(e => logErrorToServer({error: e,tag: "attachEnsureRoleOnSignIn:ensureRoleRecord"}))
          ]);
        } catch (e) {
          logErrorToServer({
            error: e,
            tag: "attachEnsureRoleOnSignIn:ensureRoleRecord err"
          })
        }
      })();
    }
  });

  return () => data.subscription.unsubscribe();
}
