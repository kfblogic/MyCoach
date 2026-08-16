// app/index.tsx
import React, { useEffect } from "react";
import { View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { AnimatedContainer, usePopIn } from "@ui/Ani";
import { CategoryLoader } from "@ui/CategoryLoader";
import { supabase } from "@lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { guardAccountStatus } from "@lib/auth/accountStatus";

type Role = "customer" | "trainer";

async function resolveBootPath(): Promise<string> {
  // 1) session dari storage
  const { data } = await supabase.auth.getSession();
  const session = data.session;

  if (!session?.user?.id) {
    const hasSeenOnboarding = await AsyncStorage.getItem("has_seen_onboarding_v1");
    return hasSeenOnboarding ? "/sign-in" : "/onboarding";
  }

  const uid = session.user.id;

  // 2) akun diblokir/ditangguhkan/dihapus admin tidak boleh masuk ke panel
  const blockedPath = await guardAccountStatus(uid);
  if (blockedPath) return blockedPath;

  // 3) ambil role dari profiles
  const { data: prof, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", uid)
    .maybeSingle();

  if (error) {
    // kalau gagal query profiles, fallback aman:
    return "/sign-in";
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
        router.replace("/sign-in");
      }
    })();

    return () => {
      alive = false;
    };
  }, [router]);

  return (
    <LinearGradient
      colors={["#1C1708", "#0A0A0A", "#000000"]}
      locations={[0, 0.55, 1]}
      style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
    >
      <AnimatedContainer style={pop}>
        <CategoryLoader label="Memuat akun kamu..." />
      </AnimatedContainer>
    </LinearGradient>
  );
}
