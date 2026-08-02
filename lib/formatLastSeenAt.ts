// lib/formatLastSeenAt.ts
// Format "Last seen" di chatroom pakai titik dua (13:00:05), beda dari
// format jam sesi lain di app (formatSessionDate pakai titik "13.00" sesuai
// Figma) - permintaan eksplisit user, bukan berlaku ke jam lain.
export function formatLastSeenAt(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  const s = String(d.getSeconds()).padStart(2, "0");
  return `${date} ${h}:${m}:${s}`;
}
