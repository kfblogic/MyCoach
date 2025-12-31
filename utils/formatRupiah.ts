export const formatRupiah = (value?: number | null) => {
  if (value == null) return "-";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return "-";

  const str = String(Math.floor(n));
  const parts = str.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Rp ${parts[0]}${parts[1] ? `,${parts[1]}` : ""}`;
};

export const formatRupiahInput = (text: string) => {
  const numeric = text.replace(/[^0-9]/g, "");
  if (!numeric) return "";
  const withDots = numeric.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Rp ${withDots}`;
};

export const rupiahInputToNumber = (text: string) => {
  const numeric = text.replace(/[^0-9]/g, "");
  const n = Number(numeric);
  return Number.isFinite(n) ? n : 0;
};
