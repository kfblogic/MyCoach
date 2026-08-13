import { supabase } from "@lib/supabase";

export type AccountStatus = "active" | "blocked" | "suspended" | "deleted";

export interface AccountStatusInfo {
  status: AccountStatus;
  reason: string | null;
  suspendedUntil: string | null;
}

/** Rute layar terminal saat akun tidak boleh dipakai. */
export const ACCOUNT_BLOCKED_PATH = "/account-blocked";

/**
 * Penangguhan berakhir sendiri: kalau `suspended_until` sudah lewat, akun
 * dianggap aktif lagi tanpa perlu job penjadwal di server.
 */
function isUsable(info: AccountStatusInfo): boolean {
  if (info.status === "active") return true;
  if (info.status !== "suspended") return false;
  if (!info.suspendedUntil) return false;
  return new Date(info.suspendedUntil).getTime() <= Date.now();
}

export async function fetchAccountStatus(userId: string): Promise<AccountStatusInfo | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("account_status, status_reason, suspended_until")
    .eq("id", userId)
    .maybeSingle();

  // Kolomnya baru ada setelah migration profiles_account_status.sql di-apply.
  // Sebelum itu, jangan mengunci siapa pun — fail open, bukan fail closed.
  if (error || !data) return null;

  return {
    status: (data.account_status as AccountStatus) ?? "active",
    reason: data.status_reason ?? null,
    suspendedUntil: data.suspended_until ?? null,
  };
}

/**
 * Gerbang akun. Mengembalikan rute tujuan bila akun tidak boleh dipakai, atau
 * `null` bila boleh lanjut.
 *
 * Akun `blocked` dan `deleted` langsung di-sign-out: sesinya tidak boleh
 * bertahan di perangkat. Akun `suspended` tidak di-sign-out supaya layar
 * penangguhan bisa menampilkan sisa waktunya dan memulihkan diri sendiri saat
 * masa tangguhnya lewat.
 */
export async function guardAccountStatus(userId: string): Promise<string | null> {
  const info = await fetchAccountStatus(userId);
  if (!info || isUsable(info)) return null;

  if (info.status !== "suspended") {
    await supabase.auth.signOut().catch(() => {});
  }

  const params = new URLSearchParams({ status: info.status });
  if (info.reason) params.set("reason", info.reason);
  if (info.suspendedUntil) params.set("until", info.suspendedUntil);

  return `${ACCOUNT_BLOCKED_PATH}?${params.toString()}`;
}
