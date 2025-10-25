import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { LogoMark } from "@ui/LogoMark";
import { AnimatedContainer, usePopIn } from "@ui/Ani";
import { supabase, isSessionStale24h } from "@lib/supabase";

export default function Splash() {
  const router = useRouter();
  const pop = usePopIn(0, 0.9, 420);
  // const targetRef = useRef<string>("/welcome"); // default

  useEffect(() => {
    const t = setTimeout(() => router.replace("/welcome"), 1200);
  //   let mounted = true;

  //   (async () => {
  //     try {
  //       // 1) Kalau session lebih dari 24 jam → paksa logout
  //       const stale = await isSessionStale24h();
  //       if (stale) {
  //         await supabase.auth.signOut();
  //         targetRef.current = "/welcome";
  //       } else {
  //         // 2) Ada session valid?
  //         const { data: { session } } = await supabase.auth.getSession();
  //         const user = session?.user;

  //         if (user && user.email_confirmed_at) {
  //           // 3) Baca role dari profiles (fallback metadata)
  //           let role: "customer" | "trainer" = "customer";
  //           const { data: prof } = await supabase
  //             .from("profiles")
  //             .select("role")
  //             .eq("id", user.id)
  //             .maybeSingle();

  //           if (prof?.role === "trainer") role = "trainer";
  //           if (prof?.role === "customer") role = "customer";
  //           if (!prof) {
  //             const r = user.user_metadata?.role;
  //             if (r === "trainer" || r === "customer") role = r;
  //           }
  //           targetRef.current = role === "trainer" ? "/trainer" : "/customer";
  //         } else {
  //           targetRef.current = "/welcome";
  //         }
  //       }
  //     } catch {
  //       targetRef.current = "/welcome";
  //     } finally {
  //       if (!mounted) return;
  //       setTimeout(() => router.replace(targetRef.current), 900);
  //     }
  //   })();

  //   return () => { mounted = false; };
    return () => clearTimeout(t);
  }, [router]);

  

  return (
    <View className="flex-1 items-center justify-center">
      <AnimatedContainer style={pop}>
        <LogoMark size={88} />
      </AnimatedContainer>
    </View>
  );
}
