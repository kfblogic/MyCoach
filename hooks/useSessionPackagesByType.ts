// hooks/useSessionPackagesByType.ts
// Sama seperti useSessionPackages.ts, tapi tiap booking type (single/couple/group/
// corporate) punya set tier paket + harga sendiri-sendiri. Hook lama dipertahankan
// utuh (masih dipakai app/trainer/availability/index.tsx) — ini file baru khusus
// AddEditServiceModal supaya tidak ada risiko merusak layar Availability lama.
import { useEffect, useMemo, useState } from "react";
import { formatRupiah, formatRupiahInput, rupiahInputToNumber } from "@utils/formatRupiah";
import type { BookingTypeKey, SessionPackage } from "@hooks/trainer/useTrainerAvailabilityRealtime";

type TypeState = { selectedCounts: number[]; priceInputs: Record<number, string> };
const emptyTypeState = (): TypeState => ({ selectedCounts: [], priceInputs: {} });

export function useSessionPackagesByType(params: {
  selectedCategoryId: string | null;
  activeTypes: BookingTypeKey[];
  perSessionPriceByType: Partial<Record<BookingTypeKey, number | null>>;
}) {
  const { selectedCategoryId, activeTypes, perSessionPriceByType } = params;

  const [enabled, setEnabled] = useState(false);
  const [byType, setByType] = useState<Partial<Record<BookingTypeKey, TypeState>>>({});

  const canEnable = useMemo(() => !!selectedCategoryId && activeTypes.length > 0, [selectedCategoryId, activeTypes]);

  useEffect(() => {
    if (!selectedCategoryId) {
      setEnabled(false);
      setByType({});
    }
  }, [selectedCategoryId]);

  // Cap harga tiap tier ke sessions * harga-per-sesi tipe itu — samakan seperti
  // hook lama (useSessionPackages), tapi per tipe.
  useEffect(() => {
    if (!enabled) return;
    setByType((prev) => {
      let changed = false;
      const next = { ...prev };
      activeTypes.forEach((type) => {
        const pps = perSessionPriceByType[type];
        const st = next[type];
        if (!st || !pps || pps <= 0) return;
        const inputs = { ...st.priceInputs };
        let stChanged = false;
        st.selectedCounts.forEach((sessions) => {
          const current = rupiahInputToNumber(inputs[sessions] || "");
          const max = sessions * pps;
          if (current > max) {
            inputs[sessions] = formatRupiahInput(String(max));
            stChanged = true;
          }
        });
        if (stChanged) {
          next[type] = { ...st, priceInputs: inputs };
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [enabled, perSessionPriceByType, activeTypes]);

  const toggleCount = (type: BookingTypeKey, sessions: number) => {
    setByType((prev) => {
      const st = prev[type] ?? emptyTypeState();
      const exists = st.selectedCounts.includes(sessions);
      const selectedCounts = exists
        ? st.selectedCounts.filter((x) => x !== sessions)
        : [...st.selectedCounts, sessions].sort((a, b) => a - b);

      const priceInputs = { ...st.priceInputs };
      if (exists) {
        delete priceInputs[sessions];
      } else {
        const pps = perSessionPriceByType[type];
        const defaultTotal = pps && pps > 0 ? sessions * pps : 0;
        priceInputs[sessions] = defaultTotal ? formatRupiahInput(String(defaultTotal)) : "";
      }

      return { ...prev, [type]: { selectedCounts, priceInputs } };
    });
  };

  const setPrice = (type: BookingTypeKey, sessions: number, text: string) => {
    setByType((prev) => {
      const st = prev[type] ?? emptyTypeState();
      return { ...prev, [type]: { ...st, priceInputs: { ...st.priceInputs, [sessions]: text } } };
    });
  };

  const reset = () => {
    setEnabled(false);
    setByType({});
  };

  const applyEditToSessionPackages = (categoryId: string | null | undefined, pkgs?: SessionPackage[] | null) => {
    if (!categoryId) {
      reset();
      return;
    }

    const list = (pkgs ?? [])
      .map((p) => ({
        type: (p.type ?? "single") as BookingTypeKey,
        sessions: Number(p.sessions),
        price: Number(p.price),
      }))
      .filter((p) => Number.isFinite(p.sessions) && Number.isFinite(p.price) && p.sessions > 0 && p.price > 0);

    if (!list.length) {
      reset();
      return;
    }

    const next: Partial<Record<BookingTypeKey, TypeState>> = {};
    list.forEach((p) => {
      const st = next[p.type] ?? emptyTypeState();
      st.selectedCounts.push(p.sessions);
      st.priceInputs[p.sessions] = formatRupiahInput(String(p.price));
      next[p.type] = st;
    });
    Object.values(next).forEach((st) => st!.selectedCounts.sort((a, b) => a - b));

    setEnabled(true);
    setByType(next);
  };

  const validateAndBuild = (): {
    ok: boolean;
    title?: string;
    message?: string;
    payload?: SessionPackage[];
  } => {
    if (!enabled) return { ok: true, payload: [] };

    const payload: SessionPackage[] = [];

    for (const type of activeTypes) {
      const st = byType[type];
      if (!st || st.selectedCounts.length === 0) continue;

      const pps = perSessionPriceByType[type];
      if (!pps || pps <= 0) {
        return {
          ok: false,
          title: "Harga per sesi belum ada",
          message: `Isi harga per sesi untuk tipe ${type} terlebih dahulu sebelum mengatur paketnya.`,
        };
      }

      for (const sessions of st.selectedCounts) {
        const price = rupiahInputToNumber(st.priceInputs[sessions] || "");
        const max = sessions * pps;

        if (!price || price <= 0) {
          return { ok: false, title: "Harga paket belum valid", message: `Masukkan harga paket ${sessions} sesi (${type}).` };
        }
        if (price > max) {
          return {
            ok: false,
            title: "Harga terlalu tinggi",
            message: `Harga paket ${sessions} sesi (${type}) maksimal ${formatRupiah(max)}.`,
          };
        }
        payload.push({ type, sessions, price });
      }
    }

    return { ok: true, payload };
  };

  const getTypeState = (type: BookingTypeKey): TypeState => byType[type] ?? emptyTypeState();

  return {
    enabled,
    setEnabled,
    canEnable,
    getTypeState,
    toggleCount,
    setPrice,
    validateAndBuild,
    reset,
    applyEditToSessionPackages,
  };
}
