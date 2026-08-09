import { useEffect, useState } from "react";
import { supabase } from "@lib/supabase";

export function usePaymentSettings(
  defaultTaxRate = 0.037,
  defaultServiceFee = 22000,
  defaultTopupServiceFee = 2000
) {
  const [taxRate, setTaxRate] = useState<number>(defaultTaxRate);
  const [serviceFee, setServiceFee] = useState<number>(defaultServiceFee);
  // Biaya layanan top up poin terpisah dari biaya layanan booking.
  const [topupServiceFee, setTopupServiceFee] = useState<number>(defaultTopupServiceFee);

  useEffect(() => {
    const load = async () => {
      try {
        const { data, error } = await supabase
          .from("payment_settings")
          .select("tax, service_fee, topup_service_fee")
          .order("id", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) return;

        if (data) {
          if (typeof data.tax === "number") setTaxRate(data.tax);
          if (typeof data.service_fee === "number") setServiceFee(Number(data.service_fee));
          if (typeof data.topup_service_fee === "number") setTopupServiceFee(Number(data.topup_service_fee));
        }
      } catch {}
    };

    load();
  }, []);

  return { taxRate, serviceFee, topupServiceFee };
}

export function asPercent(taxRate: number) {
  return taxRate > 1 ? taxRate : taxRate * 100;
}

export function computeTax(subtotal: number, taxRate: number) {
  const r = taxRate > 1 ? taxRate / 100 : taxRate;
  return Math.round(subtotal * r);
}
