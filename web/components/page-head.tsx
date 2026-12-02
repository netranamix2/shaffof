import { cn } from "@/lib/utils";

/** Screen heading in the case-file style: a quiet sentence-case label, a serif title, an optional meta line. */
export function PageHead({
  label,
  title,
  meta,
  className,
}: {
  label?: React.ReactNode;
  title: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("max-w-[1000px]", className)}>
      {label && <div className="text-[14px] text-fg-faint">{label}</div>}
      <h1 className="serif mt-2 text-[44px] sm:text-[64px]">{title}</h1>
      {meta && <div className="mt-4 text-[15px] text-fg-muted">{meta}</div>}
    </header>
  );
}

/** Section inside a screen: hairline on top, serif heading, optional note on the right. */
export function Block({
  title,
  note,
  className,
  children,
  id,
}: {
  title: React.ReactNode;
  note?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={cn("scroll-mt-28 border-t border-hairline pt-5", className)}>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="serif text-[30px] sm:text-[34px]">{title}</h2>
        {note && <div className="text-[13px] text-fg-faint">{note}</div>}
      </div>
      {children}
    </section>
  );
}

/** A row of figures divided by hairlines (no cards). */
export function Figures({
  items,
  className,
}: {
  items: { label: React.ReactNode; value: React.ReactNode; note?: React.ReactNode; hot?: boolean }[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 border-y border-hairline sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))] sm:divide-x sm:divide-hairline",
        className,
      )}
    >
      {items.map((it, i) => (
        <div
          key={i}
          className={cn("py-5 sm:px-6 sm:first:pl-0", i % 2 ? "pl-4" : "pr-4", i < items.length - 2 && "border-b border-hairline sm:border-b-0")}
        >
          <dd className={cn("num text-[28px] leading-none tracking-[-0.03em] sm:text-[34px]", it.hot ? "text-amber" : "text-fg")}>
            {it.value}
          </dd>
          <dt className="mt-2 text-[14px] leading-snug text-fg-muted">{it.label}</dt>
          {it.note && <div className="num mt-1 text-[13px] text-fg-faint">{it.note}</div>}
        </div>
      ))}
    </dl>
  );
}

/** Shown instead of a zero when a metric has not been computed yet. */
export function Pending({ className }: { className?: string }) {
  return <span className={cn("font-sans text-[15px] tracking-normal text-fg-faint", className)}>ожидает расчёта</span>;
}
