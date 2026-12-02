import { PageShell } from "@/components/page-shell";
import { Card } from "@/components/ui/card";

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
    <PageShell className="space-y-8">
      <div>
        <div className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.2em] text-fg-faint">
          <span className="h-1.5 w-1.5 rounded-full bg-fg-faint" /> Экран в разработке
        </div>
        <h1 className="text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">{title}</h1>
        {subtitle && <p className="num mt-3 text-fg-muted">{subtitle}</p>}
      </div>
      <Card className="max-w-3xl p-6 sm:p-8">
        <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-fg-muted">Что здесь будет</div>
        <ul className="mt-5 space-y-3">
          {planned.map((p, i) => (
            <li key={p} className="flex items-baseline gap-4 text-[15px]">
              <span className="num text-[12px] text-amber">0{i + 1}</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <div className="mt-7 border-t border-white/[0.07] pt-5 text-[12px] text-fg-faint">
          Источник данных: <code className="num rounded-md bg-white/[0.05] px-2 py-0.5 text-fg-muted">{endpoint}</code>
        </div>
        {children}
      </Card>
    </PageShell>
  );
}
