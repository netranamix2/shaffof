"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { useSettings } from "@/components/providers";
import { Switch } from "@/components/ui/switch";
import { USE_MOCKS } from "@/lib/api";
import type { I18nKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const NAV: { href: string; key: I18nKey; match: string[] }[] = [
  { href: "/alerts", key: "nav.alerts", match: ["/alerts", "/tenders", "/groups", "/companies", "/dossiers"] },
  { href: "/market", key: "nav.market", match: ["/market"] },
  { href: "/documents", key: "nav.documents", match: ["/documents"] },
  { href: "/validation", key: "nav.validation", match: ["/validation"] },
];

export function TopBar() {
  const pathname = usePathname();
  const { t, lang, setLang, mask, setMask } = useSettings();

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="glass pointer-events-auto mx-auto flex min-h-14 max-w-[1320px] flex-wrap items-center gap-x-3 rounded-2xl !bg-[#0A1324]/60 px-3 pt-2 sm:h-14 sm:flex-nowrap sm:gap-6 sm:px-5 sm:pt-0">
        <Link href="/" aria-label="Tracer" className="shrink-0">
          <Logo />
        </Link>

        <nav className="relative order-3 -mx-1 flex w-full min-w-0 items-center gap-0.5 overflow-x-auto pb-1 [scrollbar-width:none] sm:order-none sm:mx-0 sm:w-auto sm:pb-0">
          {NAV.map((item) => {
            const active = item.match.some((m) => pathname.startsWith(m));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] transition-colors sm:px-3 sm:text-sm",
                  active ? "text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                {t(item.key)}
                {active && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute inset-x-2.5 bottom-0 h-[2px] sm:-bottom-[9px] rounded-full bg-amber shadow-[0_0_12px_1px_rgba(245,158,11,0.7)] sm:inset-x-3"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 text-sm sm:gap-4">
          {USE_MOCKS && (
            <span
              className="num hidden rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-fg-faint md:inline"
              title="NEXT_PUBLIC_USE_MOCKS: данные из web/mocks"
            >
              {t("demo.mocks")}
            </span>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-fg-muted" title={t("demo.maskHint")}>
            <span className="hidden text-[13px] sm:inline">{t("demo.mask")}</span>
            <Switch checked={mask} onCheckedChange={setMask} aria-label={t("demo.maskHint")} />
          </label>
          <div className="relative flex rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-[11px] font-medium">
            {(["ru", "uz"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={cn(
                  "num relative z-10 rounded-md px-2 py-1 uppercase transition-colors",
                  lang === l ? "text-fg" : "text-fg-faint hover:text-fg-muted",
                )}
              >
                {lang === l && (
                  <motion.span
                    layoutId="lang-pill"
                    className="absolute inset-0 -z-10 rounded-md bg-white/[0.1]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
