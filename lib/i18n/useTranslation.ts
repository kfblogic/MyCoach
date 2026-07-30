// lib/i18n/useTranslation.ts
import { useLanguageStore } from "./store";
import { dict } from "./dict";

export function useTranslation() {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);

  function t<S extends keyof typeof dict>(
    section: S,
    key: keyof (typeof dict)[S],
    vars?: Record<string, string | number>
  ): string {
    const entry = dict[section][key] as { en: string; id: string };
    const text = entry[language];
    // Placeholder seperti "and {n} more" tampil mentah sebelum ini ada.
    // Placeholder yang tidak diisi sengaja dibiarkan apa adanya supaya
    // kelihatan saat testing, bukan hilang diam-diam.
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
      name in vars ? String(vars[name]) : whole
    );
  }

  return { t, language, setLanguage };
}
