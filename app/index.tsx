//app/index.tsx
import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { LogoMark } from "@ui/LogoMark";
import { AnimatedContainer, usePopIn } from "@ui/Ani";

export default function Splash() {
  const router = useRouter();
  const pop = usePopIn(0, 0.9, 420);

  useEffect(() => {
    const t = setTimeout(() => router.replace("/welcome"), 1200);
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
