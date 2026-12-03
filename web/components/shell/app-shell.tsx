"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BrainCircuit,
  ChevronRight,
  DatabaseZap,
  FileSearch,
  FileSignature,
  GraduationCap,
  Inbox,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { Background } from "@/components/fx/background";
import { SmoothScroll } from "@/components/fx/smooth-scroll";
import { LogoMark } from "@/components/logo";
import { PERIODS, useSettings, type Period } from "@/components/providers";
import { openTour, Tour } from "@/components/help";
import { PipelinePill } from "@/components/pipeline/status-pill";
import { GlobalSearch } from "@/components/shell/search";
import { TopBar } from "@/components/top-bar";
import { Switch } from "@/components/ui/switch";
import { api, USE_MOCKS } from "@/lib/api";
import { caseNumber, useCases } from "@/lib/cases";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Debug chips (e.g. «моки») only with NEXT_PUBLIC_SHOW_DEBUG=1: never in the demo video. */
const SHOW_DEBUG = process.env.NEXT_PUBLIC_SHOW_DEBUG === "1";

/** Landing and the dossier document keep the editorial layout; everything else is the workstation. */
const isEditorial = (p: string) => p === "/" || /^\/dossiers\/.+/.test(p);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (isEditorial(pathname)) {
    return (
      <>
        <Background />
        <SmoothScroll />
        <TopBar />
        <main>{children}</main>
      </>
    );
  }
  return <Workstation>{children}</Workstation>;
}

/* ───────────────────────── layout ───────────────────────── */

const ShellCtx = createContext<{ drawer: boolean; setDrawer: (v: boolean) => void }>({ drawer: false, setDrawer: () => {} });
const LS_COLLAPSED = "tracer.sidebar.collapsed";

function Workstation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => setCollapsed(localStorage.getItem(LS_COLLAPSED) === "1"), []);
  useEffect(() => setDrawer(false), [pathname]);

  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(LS_COLLAPSED, c ? "0" : "1");
      return !c;
    });

  return (
    <ShellCtx.Provider value={{ drawer, setDrawer }}>
      <Background />
      <div className="min-h-dvh lg:flex">
        {/* desktop sidebar */}
        {/* the column stretches with the page (continuous background); only its content is sticky */}
        <aside
          className={cn(
            "no-print hidden shrink-0 border-r border-line/80 bg-paper/70 backdrop-blur-xl transition-[width] duration-200 lg:block",
            collapsed ? "w-[72px]" : "w-[264px]",
          )}
        >
          <div className="sticky top-0 h-dvh">
            <Sidebar collapsed={collapsed} onToggle={toggle} />
          </div>
        </aside>
        {/* mobile drawer */}
        <AnimatePresence>
          {drawer && (
            <>
              <motion.div
                className="fixed inset-0 z-50 bg-[#0f172a]/40 lg:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setDrawer(false)}
              />
              <motion.aside
                className="fixed inset-y-0 left-0 z-50 w-[288px] border-r border-line bg-paper lg:hidden"
                initial={{ x: -300 }}
                animate={{ x: 0 }}
                exit={{ x: -300 }}
                transition={{ type: "spring", stiffness: 420, damping: 40 }}
              >
                <Sidebar collapsed={false} mobile onClose={() => setDrawer(false)} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="min-w-0 flex-1">
          <Toolbar />
          <main className="px-3 pb-12 pt-4 sm:px-6 lg:px-8">
            <Breadcrumbs />
            {children}
            <Tour />
          </main>
        </div>
      </div>
    </ShellCtx.Provider>
  );
}

/* ───────────────────────── sidebar ───────────────────────── */

const NAV: { href: string; label: string; Icon: LucideIcon; match: string[]; badge?: boolean }[] = [
  { href: "/alerts", label: "Лента", Icon: Inbox, match: ["/alerts", "/tenders"], badge: true },
  { href: "/groups", label: "Группы", Icon: Network, match: ["/groups", "/companies"] },
  { href: "/market", label: "Рынок", Icon: BarChart3, match: ["/market"] },
  { href: "/documents", label: "Документы", Icon: FileSearch, match: ["/documents"] },
  { href: "/dossiers", label: "Досье", Icon: FileSignature, match: ["/dossiers"] },
  { href: "/validation", label: "Проверка модели", Icon: ShieldCheck, match: ["/validation"] },
  { href: "/model", label: "Модель", Icon: BrainCircuit, match: ["/model"] },
  { href: "/sources", label: "Источники данных", Icon: DatabaseZap, match: ["/sources"] },
];

function Sidebar({
  collapsed,
  onToggle,
  mobile,
  onClose,
}: {
  collapsed: boolean;
  onToggle?: () => void;
  mobile?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { mask } = useSettings();
  const { get } = useCases();
  const all = useQuery({ queryKey: ["alerts-all", mask], queryFn: () => api.alertsAll() });
  const health = useQuery({ queryKey: ["health"], queryFn: api.health });
  const fresh = all.data?.items.filter((a) => get(a.tender_id, a)?.status === "new").length;

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-16 items-center border-b border-line", collapsed ? "justify-center" : "gap-3 px-5")}>
        <Link href="/" aria-label="Shaffof — на главную" className="flex items-center gap-2.5">
          <LogoMark className="h-8 w-8" animate={false} />
          {!collapsed && <span className="text-[18px] font-semibold tracking-[-0.02em]">Shaffof</span>}
        </Link>
        {mobile && (
          <button type="button" onClick={onClose} aria-label="Закрыть меню" className="ml-auto rounded-md p-1.5 text-fg-faint hover:text-fg">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {!collapsed && <div className="px-3 pb-2 pt-2 text-[12px] font-medium uppercase tracking-[0.08em] text-fg-faint">Рабочее место</div>}
        {NAV.map(({ href, label, Icon, match, badge }) => {
          const active = match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                "group relative flex h-11 items-center rounded-[10px] text-[15px] transition-colors",
                collapsed ? "justify-center" : "gap-3 px-3",
                active ? "font-medium text-on-accent" : "text-fg-muted hover:bg-amber/[0.05] hover:text-fg",
              )}
            >
              {active && (
                <motion.span
                  layoutId={mobile ? "nav-pill-m" : "nav-pill"}
                  className="bg-accent-grad absolute inset-0 rounded-[10px] shadow-[0_6px_16px_-6px_rgba(59,91,253,0.55)]"
                  transition={{ type: "spring", stiffness: 420, damping: 38 }}
                />
              )}
              <Icon className={cn("relative h-[19px] w-[19px] shrink-0 stroke-[1.75]", active ? "text-on-accent" : "text-fg-faint group-hover:text-fg-muted")} />
              {!collapsed && <span className="relative truncate">{label}</span>}
              {badge && fresh != null && fresh > 0 && (
                <span
                  aria-label={`Новые дела: ${fresh}`}
                  className={cn(
                    "group/badge num rounded-full text-[12px] font-semibold",
                    active ? "bg-paper text-amber" : "bg-accent-grad text-on-accent",
                    collapsed ? "absolute right-2 top-1.5 min-w-[18px] px-1 text-center" : "relative ml-auto min-w-[22px] px-1.5 py-px text-center",
                  )}
                >
                  {fresh}
                  <span className="glass pointer-events-none !absolute right-0 top-full z-50 mt-2 whitespace-nowrap !rounded-md px-2 py-1 text-[12px] font-normal text-fg-muted opacity-0 transition-opacity group-hover/badge:opacity-100">
                    новые дела
                  </span>
                </span>
              )}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={openTour}
          title={collapsed ? "Обучение" : undefined}
          className={cn(
            "group flex h-11 w-full items-center rounded-lg text-[15px] text-fg-muted transition-colors hover:bg-white/[0.04] hover:text-fg",
            collapsed ? "justify-center" : "gap-3 px-3",
          )}
        >
          <GraduationCap className="h-[19px] w-[19px] shrink-0 stroke-[1.75] text-fg-faint group-hover:text-fg-muted" />
          {!collapsed && <span className="truncate">Обучение</span>}
        </button>
      </nav>

      {mobile && (
        <div className="space-y-3 border-t border-line p-3">
          <ShellControls stacked />
        </div>
      )}

      <div className={cn("border-t border-line p-3", collapsed && "flex flex-col items-center")}>
        <div
          className={cn(
            "flex items-center rounded-lg",
            collapsed ? "justify-center py-1.5" : "gap-3 border border-line bg-surface-2 px-3 py-2.5",
          )}
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber/10 text-[14px] font-semibold text-amber"
            title="Следователь · демо"
          >
            С
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-[14px] font-medium text-fg">Следователь · демо</div>
              <div className="num truncate text-[12.5px] text-fg-faint">
                {health.data ? `данные до ${fmtDate(health.data.data_until)}` : "…"}
              </div>
            </div>
          )}
        </div>
        {!collapsed && <div className="px-1 pt-3 text-[12px] leading-snug text-fg-faint">Прототип для Комитета по конкуренции</div>}
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className={cn(
              "mt-2 flex h-9 items-center rounded-md text-[13.5px] text-fg-faint transition-colors hover:bg-white/[0.04] hover:text-fg",
              collapsed ? "w-10 justify-center" : "w-full gap-2 px-1",
            )}
            aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}
            title={collapsed ? "Развернуть меню" : "Свернуть меню"}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4 stroke-[1.75]" /> : <PanelLeftClose className="h-4 w-4 stroke-[1.75]" />}
            {!collapsed && "Свернуть"}
          </button>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── toolbar ───────────────────────── */

function Toolbar() {
  const { setDrawer } = useContext(ShellCtx);
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line/70 bg-paper/65 shadow-[0_1px_0_rgba(230,233,242,0.9),0_8px_24px_-16px_rgba(30,41,89,0.18)] backdrop-blur-[16px] backdrop-saturate-150">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => setDrawer(true)}
          aria-label="Открыть меню"
          className="-ml-1 rounded-md p-2 text-fg-muted hover:bg-white/[0.05] hover:text-fg lg:hidden"
        >
          <Menu className="h-[18px] w-[18px] stroke-[1.75]" />
        </button>
        <GlobalSearch className="min-w-0 flex-1 sm:max-w-[520px]" />
        <div className="ml-auto hidden items-center gap-3 md:flex">
          <ShellControls />
        </div>
      </div>
    </header>
  );
}

/** Period · mask · language. Inline in the toolbar; stacked in the mobile drawer. */
function ShellControls({ stacked }: { stacked?: boolean }) {
  const { t, lang, setLang, mask, setMask, period, setPeriod } = useSettings();
  return (
    <div className={cn("flex items-center gap-3", stacked && "flex-wrap")}>
      <PipelinePill />
      <label className="relative flex items-center">
        <span className="sr-only">Период</span>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period)}
          className="h-10 appearance-none rounded-lg border border-line-strong bg-paper pl-3 pr-8 text-[14px] text-fg transition-colors hover:border-white/25 focus:outline-none"
        >
          {PERIODS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <ChevronRight className="pointer-events-none absolute right-2.5 h-4 w-4 rotate-90 text-fg-faint" />
      </label>
      {USE_MOCKS && SHOW_DEBUG && (
        <span className="num rounded-md border border-line-strong px-2 py-1 text-[12.5px] text-fg-faint" title="NEXT_PUBLIC_USE_MOCKS: данные из web/mocks">
          {t("demo.mocks")}
        </span>
      )}
      <label className="flex cursor-pointer items-center gap-2 text-fg-faint" title={t("demo.maskHint")}>
        <span className="text-[14px]">{t("demo.mask")}</span>
        <Switch checked={mask} onCheckedChange={setMask} aria-label={t("demo.maskHint")} />
      </label>
      <div className="flex rounded-lg border border-line-strong p-0.5 text-[13.5px]">
        {(["ru", "uz"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            className={cn("num relative rounded-md px-2.5 py-1 transition-colors", lang === l ? "font-medium text-amber" : "text-fg-faint hover:text-fg")}
          >
            {lang === l && (
              <motion.span layoutId={stacked ? "lang-pill-m" : "lang-pill"} className="absolute inset-0 rounded-md bg-amber/10" transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} />
            )}
            <span className="relative">{l}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── breadcrumbs ───────────────────────── */

function Breadcrumbs() {
  const pathname = usePathname();
  const { mask } = useSettings();
  const seg = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const tenderId = seg[0] === "tenders" ? seg[1] : undefined;
  const companyKey = seg[0] === "companies" ? seg[1] : undefined;
  const tender = useQuery({ queryKey: ["tender", tenderId, mask], queryFn: () => api.tender(tenderId!), enabled: !!tenderId });
  const company = useQuery({ queryKey: ["company", companyKey, mask], queryFn: () => api.company(companyKey!), enabled: !!companyKey });

  const crumbs: { label: string; href?: string }[] = [{ label: "Рабочее место" }];
  const root: Record<string, string> = {
    alerts: "Лента",
    groups: "Группы",
    market: "Рынок",
    documents: "Документы",
    dossiers: "Досье",
    validation: "Проверка модели",
    model: "Модель",
    sources: "Источники данных",
  };
  if (tenderId) {
    crumbs.push({ label: "Лента", href: "/alerts" }, { label: `Дело ${caseNumber(tenderId, tender.data?.date)}` });
  } else if (companyKey) {
    const name = company.data ? (company.data.is_individual ? "Профиль скрыт" : company.data.name) : "Компания";
    crumbs.push({ label: "Группы", href: "/groups" }, { label: name });
  } else if (seg[0] === "groups" && seg[1]) {
    crumbs.push({ label: "Группы", href: "/groups" }, { label: `Группа ${seg[1].replace(/^g_?/i, "")}` });
  } else if (seg[0] && root[seg[0]]) {
    crumbs.push({ label: root[seg[0]] });
  }

  return (
    <nav aria-label="Навигационная цепочка" className="no-print mb-4 flex min-w-0 items-center gap-1.5 text-[14px] text-fg-faint">
      {crumbs.map((c, i) => (
        <span key={i} className="flex min-w-0 items-center gap-1">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-decor" />}
          {c.href ? (
            <Link href={c.href} className="truncate transition-colors hover:text-fg">
              {c.label}
            </Link>
          ) : (
            <span className={cn("truncate", i === crumbs.length - 1 && "text-fg-muted")}>{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
