import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

/** Skeleton shimmer instead of a spinner. */
export function Loading({ label = "Загрузка…", rows = 4 }: { label?: string; rows?: number }) {
  return (
    <div className="space-y-3 py-6" aria-label={label} role="status">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 animate-pulse rounded-xl bg-white/[0.04]"
          style={{ animationDelay: `${i * 120}ms`, opacity: 1 - i * 0.15 }}
        />
      ))}
    </div>
  );
}

export function ErrorBox({ error, className }: { error: unknown; className?: string }) {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm", className)}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.5] text-fg-muted" />
      <div>
        <div className="font-medium">Не удалось загрузить данные</div>
        <div className="text-fg-muted">{msg}</div>
      </div>
    </div>
  );
}
