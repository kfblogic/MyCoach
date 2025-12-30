// app/index.tsx
import React, { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { LogoMark } from "@ui/LogoMark";
import { AnimatedContainer, usePopIn } from "@ui/Ani";
import { supabase } from "@lib/supabase";

type Role = "customer" | "trainer";

async function resolveBootPath(): Promise<string> {
  // 1) session dari storage
  const { data } = await supabase.auth.getSession();
  const session = data.session;

  if (!session?.user?.id) {
    return "/welcome"; // atau "/login" kalau kamu mau skip welcome
  }

  const uid = session.user.id;

  // 2) ambil role dari profiles
  const { data: prof, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", uid)
    .maybeSingle();

  if (error) {
    // kalau gagal query profiles, fallback aman:
    return "/welcome";
  }

  const role = prof?.role as Role | null;

  if (role === "trainer") return "/trainer";
  if (role === "customer") return "/customer";

  // profile ada tapi role kosong / belum pilih role
  return "/signup/role?from=boot";
}

export default function Splash() {
  const router = useRouter();
  const pop = usePopIn(0, 0.9, 420);

  useEffect(() => {
    let alive = true;

    const minSplash = new Promise<void>((res) => setTimeout(res, 1200));

    (async () => {
      try {
        const [path] = await Promise.all([resolveBootPath(), minSplash]);
        if (!alive) return;
        router.replace(path);
      } catch {
        // kalau ada error tak terduga, tetap arahkan aman
        await minSplash;
        if (!alive) return;
        router.replace("/welcome");
      }
    })();

    return () => {
      alive = false;
    };
  }, [router]);

  return (
    <View className="flex-1 items-center justify-center">
      <AnimatedContainer style={pop}>
        <LogoMark size={88} />
      </AnimatedContainer>

      {/* optional biar ada “tanda loading” halus */}
      <View style={{ marginTop: 16, opacity: 0.6 }}>
        <ActivityIndicator />
      </View>
    </View>
  );
}
