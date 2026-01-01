export const isPendingPaymentStatus = (status?: string | null) => {
  const s = String(status || "").toLowerCase().trim();
  return [
    "pending_payment",
    "pending",
    "waiting",
    "authorize",
    "challenge",
    "in_progress",
  ].includes(s);
};

export const isPaidPaymentStatus = (status?: string | null) => {
  const s = String(status || "").toLowerCase().trim();
  return ["paid", "success", "settlement", "capture", "completed"].includes(s);
};
