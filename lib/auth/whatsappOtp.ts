// lib/auth/whatsappOtp.ts
// Klien untuk verifikasi nomor WhatsApp saat signup (edge function
// send-whatsapp-otp / verify-whatsapp-otp, WhatsApp Cloud API resmi Meta).
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

export type OtpResult = { ok: true } | { ok: false; message: string };

/** 08xx / 62xx / +62xx -> 62xxxxxxxxxx (E.164 tanpa "+"), null kalau tidak masuk akal. */
export function normalizePhone(raw: string): string | null {
  const digits = String(raw ?? "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  let out = digits;
  if (out.startsWith("0")) out = `62${out.slice(1)}`;
  if (!out.startsWith("62")) out = `62${out}`;
  if (out.length < 11 || out.length > 15) return null;
  return out;
}

/** Tampilan enak dibaca: +62 812-3456-7890 */
export function formatPhone(raw: string): string {
  const n = normalizePhone(raw);
  if (!n) return raw;
  const rest = n.slice(2);
  const parts = rest.match(/.{1,4}/g) ?? [rest];
  return `+62 ${parts.join("-")}`;
}

export async function sendWhatsappOtp(phone: string): Promise<OtpResult> {
  const normalized = normalizePhone(phone);
  if (!normalized) return { ok: false, message: "Nomor WhatsApp tidak valid." };

  try {
    const { data, error } = await supabase.functions.invoke("send-whatsapp-otp", {
      body: { phone: normalized },
    });
    if (error) throw error;
    if (data?.error) return { ok: false, message: String(data.error) };
    return { ok: true };
  } catch (e: any) {
    logErrorToServer({ error: e, tag: "whatsappOtp:send" });
    return {
      ok: false,
      message:
        e?.message?.includes("503") || e?.message?.includes("dikonfigurasi")
          ? "Verifikasi WhatsApp belum aktif di server."
          : e?.message ?? "Gagal mengirim kode WhatsApp.",
    };
  }
}

export async function verifyWhatsappOtp(
  phone: string,
  code: string,
  userId?: string
): Promise<OtpResult> {
  const normalized = normalizePhone(phone);
  if (!normalized) return { ok: false, message: "Nomor WhatsApp tidak valid." };

  try {
    const { data, error } = await supabase.functions.invoke("verify-whatsapp-otp", {
      body: { phone: normalized, code, userId },
    });
    if (error) throw error;
    if (data?.error) return { ok: false, message: String(data.error) };
    return { ok: true };
  } catch (e: any) {
    logErrorToServer({ error: e, tag: "whatsappOtp:verify" });
    return { ok: false, message: e?.message ?? "Gagal memverifikasi kode." };
  }
}
