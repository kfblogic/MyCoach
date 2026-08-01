// lib/customer/points.ts

/**
 * Nilai 1 poin CUSTOMER dalam rupiah (keputusan user, mengikuti Figma
 * "1 points ≈ Rp 1.000").
 *
 * JANGAN disatukan dengan poin trainer. Poin trainer dipakai untuk penarikan
 * dana dan bernilai Rp 1 per poin (lihat migration trainer_submit_withdraw_fix_amount).
 * Keduanya kebetulan bernama "poin" tapi mata uangnya berbeda — menyatukannya
 * akan membuat pembayaran atau penarikan meleset 1000x.
 */
export const CUSTOMER_POINT_IDR = 1000;

/** Rupiah -> poin (dibulatkan ke atas supaya tidak pernah kurang bayar). */
export function idrToPoints(idr: number): number {
  return Math.ceil(idr / CUSTOMER_POINT_IDR);
}

/** Poin -> rupiah. */
export function pointsToIdr(points: number): number {
  return points * CUSTOMER_POINT_IDR;
}

export function formatIdr(v: number): string {
  return `Rp ${Math.round(v).toLocaleString("id-ID")}`;
}
