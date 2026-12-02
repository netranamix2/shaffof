import { cn } from "@/lib/utils";

/** Content container for app screens (clears the floating top bar). */
export function PageShell({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1320px] px-4 pb-24 pt-36 sm:px-6 sm:pt-28 lg:px-8", className)}>{children}</div>;
}
