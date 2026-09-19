// lib/ScaledText.tsx
// Menggantikan `Text` bawaan React Native (lihat alias di metro.config.js) supaya
// pengaturan "Ukuran Teks" berlaku di SELURUH app tanpa menyentuh tiap layar.
// Hanya fontSize/lineHeight/letterSpacing yang di-set eksplisit yang dikalikan;
// teks turunan (nested) mewarisi dari induknya seperti biasa.
import React from "react";
import { StyleSheet, type TextProps } from "react-native";
// Path ini dilewatkan alias (asal impor = file ini) sehingga menunjuk ke Text asli RN.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TextImpl: React.ComponentType<any> = require("react-native/Libraries/Text/Text").default;
import { getTextFactor } from "./displayScale";

export default function ScaledText(props: TextProps & { ref?: React.Ref<any> }) {
  const f = getTextFactor();
  if (f === 1 || !props.style) return <TextImpl {...(props as any)} />;

  const flat = StyleSheet.flatten(props.style) as Record<string, any> | undefined;
  if (!flat || typeof flat.fontSize !== "number") return <TextImpl {...(props as any)} />;

  const scaled: Record<string, any> = { ...flat, fontSize: flat.fontSize * f };
  if (typeof flat.lineHeight === "number") scaled.lineHeight = flat.lineHeight * f;
  if (typeof flat.letterSpacing === "number") scaled.letterSpacing = flat.letterSpacing * f;
  return <TextImpl {...(props as any)} style={scaled} />;
}
