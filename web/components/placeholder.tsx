import { PageShell } from "@/components/page-shell";

/** Stub screen: title + what will be here (docs/04_Hoji_data_front.md, part 4). */
export function Placeholder({
  title,
  subtitle,
  endpoint,
  planned,
  children,
}: {
  title: string;
  subtitle?: string;
  endpoint: string;
  planned: string[];
  children?: React.ReactNode;
}) {
  return (
    <PageShell>
      <div className="text-[14px] text-fg-faint">Экран в разработке</div>
      <h1 className="serif mt-3 text-[44px] sm:text-[64px]">{title}</h1>
      {subtitle && <p className="num mt-3 text-[15px] text-fg-muted">{subtitle}</p>}
      <div className="mt-12 max-w-3xl">
        <div className="text-[14px] text-fg-faint">Что здесь будет</div>
        <ol className="mt-3 border-t border-hairline">
          {planned.map((p, i) => (
            <li key={p} className="flex items-baseline gap-5 border-b border-hairline py-3.5 text-[16px]">
              <span className="num text-[13px] text-fg-faint">0{i + 1}</span>
              <span>{p}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 text-[13px] text-fg-faint">
          Источник данных: <code className="num text-fg-muted">{endpoint}</code>
        </div>
        {children}
      </div>
    </PageShell>
  );
}
