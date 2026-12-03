"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { useSettings } from "@/components/providers";
import { Button } from "@/components/ui/button";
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

const LANDING_NAV = [
  { href: "#problem", label: "Проблема" },
  { href: "#how", label: "Как работает" },
  { href: "#cartels", label: "Картели" },
  { href: "#data", label: "Данные" },
  { href: "#validation", label: "Проверка" },
];

/** Landing: section nav + one CTA, nothing else. */
function LandingBar() {
  return (
    <header className="no-print pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="glass pointer-events-auto mx-auto flex h-14 max-w-[1320px] items-center gap-6 !rounded-2xl pl-4 pr-2 sm:h-16 sm:pl-5">
        <Link href="/" aria-label="Shaffof — на главную" className="shrink-0">
          <Logo />
        </Link>
        <nav className="hidden items-center lg:flex">
          {LANDING_NAV.map((n) => (
            <a key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-[14.5px] text-fg-muted transition-colors hover:bg-amber/[0.06] hover:text-fg">
              {n.label}
            </a>
          ))}
        </nav>
        <Button asChild variant="accent" className="ml-auto h-10 px-4 sm:h-11 sm:px-5">
          <Link href="/alerts">
            Открыть рабочее место <ArrowRight />
          </Link>
        </Button>
      </div>
    </header>
  );
}

export function TopBar() {
  const pathname = usePathname();
  if (pathname === "/") return <LandingBar />;
  return <DossierBar pathname={pathname} />;
}

function DossierBar({ pathname }: { pathname: string }) {
  const { t, lang, setLang, mask, setMask } = useSettings();

  const nav = (
    <>
      {NAV.map((item) => {
        const active = item.match.some((m) => pathname.startsWith(m));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "relative whitespace-nowrap px-3 py-2 text-[14px] transition-colors",
              active ? "text-fg" : "text-fg-faint hover:text-fg",
            )}
          >
            {t(item.key)}
            {active && (
              <motion.span
                layoutId="nav-underline"
                className="absolute inset-x-3 bottom-0 h-px bg-amber"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              />
            )}
          </Link>
        );
      })}
    </>
  );

  return (
    <header className="no-print pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="glass pointer-events-auto mx-auto max-w-[1320px] !rounded-xl px-3 sm:px-5">
        <div className="flex h-12 items-center gap-6 sm:h-14">
          <Link href="/" aria-label="Shaffof — на главную" className="shrink-0">
            <Logo />
          </Link>
          <nav className="hidden items-center md:flex">{nav}</nav>
          <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-4">
            {USE_MOCKS && process.env.NEXT_PUBLIC_SHOW_DEBUG === "1" && (
              <span
                className="num hidden rounded border border-hairline-strong px-1.5 py-0.5 text-[13px] text-fg-faint lg:inline"
                title="NEXT_PUBLIC_USE_MOCKS: данные из web/mocks"
              >
                {t("demo.mocks")}
              </span>
            )}
            <label className="flex cursor-pointer items-center gap-2 text-fg-faint" title={t("demo.maskHint")}>
              <span className="hidden text-[13px] sm:inline">{t("demo.mask")}</span>
              <Switch checked={mask} onCheckedChange={setMask} aria-label={t("demo.maskHint")} />
            </label>
            <div className="flex rounded-md border border-hairline-strong p-0.5 text-[13px]">
              {(["ru", "uz"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  className={cn(
                    "num rounded px-2 py-0.5 transition-colors",
                    lang === l ? "bg-white/[0.12] text-fg" : "text-fg-faint hover:text-fg",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
        {/* mobile: nav on its own row, scrollable */}
        <nav className="no-scrollbar -mx-3 flex overflow-x-auto border-t border-hairline px-1 md:hidden">{nav}</nav>
      </div>
    </header>
  );
}
