// lib/auth/on-auth-bootstrap.ts
import { supabase } from "@lib/supabase";
import { ensureRoleRecord } from "@lib/profile";

export function attachEnsureRoleOnSignIn() {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    console.log("[auth/bootstrap]", event, "user?", !!session?.user);

    if (
      event !== "SIGNED_IN" &&
      event !== "TOKEN_REFRESHED" &&
      event !== "INITIAL_SESSION"
    ) {
      return;
    }

    console.log(session);
    const uid = session?.user?.id;
    if (!uid) return;

    const meta: any = session?.user?.user_metadata ?? {};
    const metaRole: "customer" | "trainer" | null =
      meta.role === "customer" || meta.role === "trainer" ? meta.role : null;

    (async () => {
      try {
        const { data: p, error } = await supabase
          .from("profiles")
          .select("id, role")
          .eq("id", uid)
          .maybeSingle();

        if (error) {
          console.log("attachEnsureRoleOnSignIn:error ", error);
        }

        if (p && (p.role === "customer" || p.role === "trainer")) {
          const role = p.role as "customer" | "trainer";
          console.log("[auth/bootstrap] existing profile role:", role);

          const ensure = ensureRoleRecord(uid, role);
          void Promise.race([
            ensure,
            new Promise<void>((_, rej) =>
              setTimeout(() => rej(new Error("ensureRoleRecord timeout")), 5000)
            ).catch(() => {}),
          ]);
          return;
        }

        if (!metaRole) {
          console.log(
            "[auth/bootstrap] skip auto profile create: no profile.role & no meta.role – biarkan routeByRole / signup/role yang handle"
          );
          return;
        }

        const role: "customer" | "trainer" = metaRole;

        if (!p) {
          console.log("[auth/bootstrap] create profile from metaRole:", role);
          await supabase.from("profiles").upsert(
            { id: uid, role },
            { onConflict: "id" }
          );
        } else {
          console.log("[auth/bootstrap] update profile.role from metaRole:", role);
          await supabase
            .from("profiles")
            .update({ role })
            .eq("id", uid);
        }

        const ensure = ensureRoleRecord(uid, role);
        void Promise.race([
          ensure,
          new Promise<void>((_, rej) =>
            setTimeout(() => rej(new Error("ensureRoleRecord timeout")), 5000)
          ).catch(() => {}),
        ]);
      } catch (e) {
        console.log("attachEnsureRoleOnSignIn:ensureRoleRecord err ", e);
        logErrorToServer?.({
          error: e,
          tag: "attachEnsureRoleOnSignIn:ensureRoleRecord err",
        });
      }
    })();
  });

  return () => data.subscription.unsubscribe();
}

