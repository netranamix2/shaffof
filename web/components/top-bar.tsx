"use client";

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
    <header className="sticky top-0 z-30 bg-navy text-white shadow-md">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-8 px-6">
        <Link href="/" aria-label="Tracer">
          <Logo />
        </Link>

        <nav className="flex items-center gap-1">
          {NAV.map((item) => {
            const active = item.match.some((m) => pathname.startsWith(m));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative rounded-md px-3 py-1.5 text-sm text-white/70 transition-colors hover:text-white",
                  active && "text-white after:absolute after:inset-x-3 after:-bottom-[11px] after:h-0.5 after:bg-amber",
                )}
              >
                {t(item.key)}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-5 text-sm">
          {USE_MOCKS && (
            <span
              className="rounded border border-white/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/60"
              title="NEXT_PUBLIC_USE_MOCKS: данные из web/mocks"
            >
              {t("demo.mocks")}
            </span>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-white/80" title={t("demo.maskHint")}>
            <span>{t("demo.mask")}</span>
            <Switch checked={mask} onCheckedChange={setMask} aria-label={t("demo.maskHint")} />
          </label>
          <div className="flex overflow-hidden rounded-md border border-white/20 text-xs font-medium">
            {(["ru", "uz"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={cn(
                  "px-2.5 py-1 uppercase transition-colors",
                  lang === l ? "bg-white text-navy" : "text-white/70 hover:text-white",
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
