export const formatRupiah = (value?: number | null) => {
  if (!value || isNaN(Number(value))) return "-";
  const str = String(Math.floor(Number(value)));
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
  const n = Number(numeric || "0");
  return Number.isFinite(n) ? n : 0;
};
