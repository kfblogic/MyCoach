// lib/formatChatTime.ts
//
// Stempel waktu daftar chat.
//
// Sebelumnya `new Date(x).toLocaleString()` tanpa argumen, yang mengikuti locale
// perangkat — di perangkat berlokal Amerika hasilnya "8/10/2026, 3:53:48 AM",
// berdetik dan berformat bulan-dulu, padahal seluruh aplikasi memakai
// "10 Agu 2026". Detik juga tidak pernah berguna di daftar chat.
//
// Aturannya sama seperti aplikasi pesan pada umumnya: hari ini cukup jamnya,
// tahun ini cukup tanggal dan bulan, selebihnya lengkap dengan tahun.

const LOCALE = "id-ID";

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/**
 * @param iso  Waktu pesan terakhir. Kosong atau tidak valid mengembalikan "".
 * @param now  Titik acuan; disuntikkan supaya bisa diuji.
 */
export function formatChatTime(iso?: string | null, now: Date = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";

  if (sameDay(d, now)) {
    return d.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
  }
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
  }
  return d.toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric" });
}
