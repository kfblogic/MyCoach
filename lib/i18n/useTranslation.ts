// lib/i18n/useTranslation.ts
import { useLanguageStore } from "./store";
import { dict } from "./dict";

export function useTranslation() {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);

  function t<S extends keyof typeof dict>(section: S, key: keyof (typeof dict)[S]): string {
    const entry = dict[section][key] as { en: string; id: string };
    return entry[language];
  }

  return { t, language, setLanguage };
}
