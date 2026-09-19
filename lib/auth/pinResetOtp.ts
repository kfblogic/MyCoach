// lib/auth/pinResetOtp.ts
// Reset PIN lewat kode 6 digit yang dikirim ke email akun.
//
// Sebelumnya alur ini memakai `supabase.auth.signInWithOtp`, tapi email yang
// terkirim mengikuti template "Magic Link" bawaan Supabase — isinya tautan,
// bukan kode. Terbukti saat pengujian di device, jadi Forgot PIN tidak pernah
// bisa diselesaikan. Sekarang emailnya dikirim edge function sendiri (Resend).
import { functionErrorMessage } from "@lib/functionError";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

export type PinResetResult = { ok: true; email?: string } | { ok: false; message: string };

export async function sendPinResetOtp(): Promise<PinResetResult> {
  try {
    const { data, error } = await supabase.functions.invoke("send-pin-reset-otp", { body: {} });
    if (error) throw error;
    if (data?.error) return { ok: false, message: String(data.error) };
    return { ok: true, email: data?.email };
  } catch (e: any) {
    logErrorToServer({ error: e, tag: "pinResetOtp:send" });
    return { ok: false, message: await functionErrorMessage(e, "Gagal mengirim kode ke email.") };
  }
}

/** Verifikasi kode sekaligus menyetel PIN baru (reset dilakukan di server). */
export async function verifyPinResetOtp(
  code: string,
  newPin: string,
  role: "trainer" | "customer"
): Promise<PinResetResult> {
  try {
    const { data, error } = await supabase.functions.invoke("verify-pin-reset-otp", {
      body: { code, newPin, role },
    });
    if (error) throw error;
    if (data?.error) return { ok: false, message: String(data.error) };
    return { ok: true };
  } catch (e: any) {
    logErrorToServer({ error: e, tag: "pinResetOtp:verify" });
    return { ok: false, message: await functionErrorMessage(e, "Gagal memverifikasi kode.") };
  }
}
