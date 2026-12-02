import { cn } from "@/lib/utils";

/** Content container for workstation views (inside the app shell). */
export function PageShell({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1680px]", className)}>{children}</div>;
}
