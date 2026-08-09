// lib/customer/pinGate.ts
// Otorisasi transaksi customer dengan PIN (pembayaran booking & top up poin).
//
// Sebelumnya layar `/customer/pin?mode=verify` sudah ada tapi TIDAK PERNAH
// dipanggil dari mana pun, jadi PIN customer praktis tidak menjaga apa-apa.
// Helper ini yang menyambungkannya: caller `await requireCustomerPin()` dan
// layar PIN melaporkan hasilnya balik lewat resolver di bawah.
import { router } from "expo-router";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";

let resolver: ((ok: boolean) => void) | null = null;

/**
 * Minta PIN. Mengembalikan true kalau PIN benar (atau akun memang belum punya
 * PIN sama sekali — jangan sampai pembayaran mati total karena itu).
 */
export async function requireCustomerPin(): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("customer_has_pin");
    if (error) throw error;
    if (!data) return true;
  } catch (e) {
    logErrorToServer({ error: e, tag: "pinGate:hasPin" });
    return true;
  }

  return new Promise<boolean>((resolve) => {
    resolver = resolve;
    router.push("/customer/pin?mode=verify");
  });
}

/** Dipanggil layar PIN: true saat PIN cocok, false saat dibatalkan/keluar. */
export function resolveCustomerPin(ok: boolean) {
  const r = resolver;
  resolver = null;
  r?.(ok);
}

export function hasPendingPinRequest() {
  return resolver !== null;
}
