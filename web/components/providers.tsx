"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { setDemoMask } from "@/lib/api";
import { translate, type I18nKey, type Lang } from "@/lib/i18n";

interface Settings {
  lang: Lang;
  setLang: (l: Lang) => void;
  mask: boolean;
  setMask: (m: boolean) => void;
  t: (key: I18nKey) => string;
}

const SettingsContext = createContext<Settings | null>(null);

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside <Providers>");
  return ctx;
}

const LS_LANG = "tracer.lang";
const LS_MASK = "tracer.demoMask";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } } }),
  );
  const [lang, setLangState] = useState<Lang>("ru");
  const [mask, setMaskState] = useState(true);

  // Restore saved settings after mount (keeps SSR markup stable).
  useEffect(() => {
    const l = localStorage.getItem(LS_LANG);
    if (l === "ru" || l === "uz") setLangState(l);
    const m = localStorage.getItem(LS_MASK);
    if (m === "0") {
      setDemoMask(false);
      setMaskState(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem(LS_LANG, l);
  }, []);

  const setMask = useCallback((m: boolean) => {
    setDemoMask(m); // before state change, so refetches triggered by the new query key use it
    setMaskState(m);
    localStorage.setItem(LS_MASK, m ? "1" : "0");
  }, []);

  const t = useCallback((key: I18nKey) => translate(lang, key), [lang]);

  return (
    <SettingsContext.Provider value={{ lang, setLang, mask, setMask, t }}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </SettingsContext.Provider>
  );
}
