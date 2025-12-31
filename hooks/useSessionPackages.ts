import { useEffect, useMemo, useState } from "react";
import { formatRupiah, formatRupiahInput, rupiahInputToNumber } from "@lib/formatRupiah";
import type { SessionPackage } from "@components/trainer/availability/PackageSessionSection";

export function useSessionPackages(params: {
  selectedCategoryId: string | null;
  perSessionPrice: number | null;
}) {
  const { selectedCategoryId, perSessionPrice } = params;

  const [enabled, setEnabled] = useState(false);
  const [selectedCounts, setSelectedCounts] = useState<number[]>([]);
  const [priceInputs, setPriceInputs] = useState<Record<number, string>>({});

  const canEnable = useMemo(() => !!selectedCategoryId, [selectedCategoryId]);

  useEffect(() => {
    if (!selectedCategoryId) {
      setEnabled(false);
      setSelectedCounts([]);
      setPriceInputs({});
    }
  }, [selectedCategoryId]);

  useEffect(() => {
    if (!enabled) return;
    if (!perSessionPrice || perSessionPrice <= 0) return;

    setPriceInputs((prev) => {
      const next = { ...prev };
      selectedCounts.forEach((sessions) => {
        const current = rupiahInputToNumber(next[sessions] || "");
        const max = sessions * perSessionPrice;
        if (current > max) next[sessions] = formatRupiahInput(String(max));
      });
      return next;
    });
  }, [enabled, perSessionPrice, selectedCounts]);

  const toggleCount = (sessions: number) => {
    setSelectedCounts((prev) => {
      const exists = prev.includes(sessions);
      const next = exists ? prev.filter((x) => x !== sessions) : [...prev, sessions];
      next.sort((a, b) => a - b);
      return next;
    });

    setPriceInputs((prev) => {
      const exists = Object.prototype.hasOwnProperty.call(prev, sessions);
      if (exists) {
        const next = { ...prev };
        delete next[sessions];
        return next;
      }
      const defaultTotal = perSessionPrice && perSessionPrice > 0 ? sessions * perSessionPrice : 0;
      return { ...prev, [sessions]: defaultTotal ? formatRupiahInput(String(defaultTotal)) : "" };
    });
  };

  const setPrice = (sessions: number, text: string) => {
    setPriceInputs((prev) => ({ ...prev, [sessions]: text }));
  };

  const reset = () => {
    setEnabled(false);
    setSelectedCounts([]);
    setPriceInputs({});
  };

  const applyEditToSessionPackages = (
    categoryId: string | null | undefined,
    pkgs?: SessionPackage[] | null
  ) => {
    if (!categoryId) {
      reset();
      return;
    }

    const list = (pkgs ?? [])
      .map((p) => ({ sessions: Number(p.sessions), price: Number(p.price) }))
      .filter(
        (p) =>
          Number.isFinite(p.sessions) &&
          Number.isFinite(p.price) &&
          p.sessions > 0 &&
          p.price > 0
      )
      .sort((a, b) => a.sessions - b.sessions);

    if (!list.length) {
      reset();
      return;
    }

    const counts = list.map((p) => p.sessions);
    const inputs: Record<number, string> = {};
    list.forEach((p) => {
      inputs[p.sessions] = formatRupiahInput(String(p.price));
    });

    setEnabled(true);
    setSelectedCounts(counts);
    setPriceInputs(inputs);
  };


  const validateAndBuild = (): {
    ok: boolean;
    title?: string;
    message?: string;
    payload?: SessionPackage[];
  } => {
    if (!enabled) return { ok: true, payload: [] };

    if (!perSessionPrice || perSessionPrice <= 0) {
      return {
        ok: false,
        title: "Harga per sesi belum ada",
        message: "Silakan atur harga layanan kamu di halaman Category Trainer (Specialist) terlebih dahulu.",
      };
    }

    if (selectedCounts.length === 0) {
      return { ok: false, title: "Peringatan", message: "Pilih minimal 1 paket sesi (5/10/15/20/30)." };
    }

    const payload: SessionPackage[] = [];

    for (const sessions of selectedCounts) {
      const input = priceInputs[sessions] || "";
      const price = rupiahInputToNumber(input);
      const max = sessions * perSessionPrice;

      if (!price || price <= 0) {
        return { ok: false, title: "Harga paket belum valid", message: `Masukkan harga untuk Paket ${sessions} sesi.` };
      }
      if (price > max) {
        return {
          ok: false,
          title: "Harga terlalu tinggi",
          message: `Harga Paket ${sessions} sesi maksimal ${formatRupiah(max)}.`,
        };
      }
      payload.push({ sessions, price });
    }

    return { ok: true, payload };
  };

  return {
    enabled,
    setEnabled,
    canEnable,
    selectedCounts,
    priceInputs,
    toggleCount,
    setPrice,
    validateAndBuild,
    reset,
    applyEditToSessionPackages,
  };
}
