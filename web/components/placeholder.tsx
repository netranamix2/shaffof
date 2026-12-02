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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <Card className="border-dashed p-6">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-amber" /> Экран в разработке
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {planned.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <div className="mt-4 text-xs text-muted-foreground">
          Источник данных: <code className="rounded bg-muted px-1.5 py-0.5">{endpoint}</code>
        </div>
        {children}
      </Card>
    </div>
  );
}
