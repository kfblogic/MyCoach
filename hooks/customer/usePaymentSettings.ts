import { useEffect, useState } from "react";
import { supabase } from "@lib/supabase";
import { queryWithFallback } from "@lib/db/gracefulQuery";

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
        // topup_service_fee baru ada setelah ADMIN_BAGIAN_0. Tanpa jaring ini
        // satu kolom hilang membatalkan SELURUH permintaan, jadi tax dan
        // service_fee ikut jatuh ke bawaan kode — checkout menagih angka yang
        // berbeda dari yang diatur admin, diam-diam.
        const { data, error } = await queryWithFallback<{
          tax?: number | null;
          service_fee?: number | null;
          topup_service_fee?: number | null;
        }>(
          "payment_settings.topup_service_fee",
          () =>
            supabase
              .from("payment_settings")
              .select("tax, service_fee, topup_service_fee")
              .order("id", { ascending: false })
              .limit(1)
              .maybeSingle(),
          () =>
            supabase
              .from("payment_settings")
              .select("tax, service_fee")
              .order("id", { ascending: false })
              .limit(1)
              .maybeSingle()
        );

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
