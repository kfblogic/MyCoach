// lib/toLocalDateString.ts
// Date -> "YYYY-MM-DD" pakai komponen tanggal lokal. `toISOString()` konversi
// ke UTC dan menggeser tanggal mundur 1 hari untuk timezone Indonesia
// (WIB/WITA/WIT selalu lebih maju dari UTC).
export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
