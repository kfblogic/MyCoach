// lib/auth/biometric-kind.ts
import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";

export type BioKind = "face" | "fingerprint" | "iris" | "unknown";

export async function detectBiometricKind(): Promise<BioKind> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return "face";
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return "iris";
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return "fingerprint";
    return "unknown";
  } catch {
    return "unknown";
  }
}

export function kindToLabel(kind: BioKind) {
  if (kind === "face") return Platform.OS === "ios" ? "Face ID" : "Face";
  if (kind === "fingerprint") return Platform.OS === "ios" ? "Touch ID" : "Fingerprint";
  if (kind === "iris") return "Iris";
  return "Biometric";
}
