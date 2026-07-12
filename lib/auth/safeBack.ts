// lib/auth/safeBack.ts
import { router } from "expo-router";

// router.back() logs "GO_BACK was not handled" when the screen is the root of
// the stack (fresh app open landed directly here, e.g. reload while deep-linked,
// or opened via a password-reset email link) — no history to pop. Fall back to
// a sensible route instead of a no-op warning.
export function safeBack(fallback: string) {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
