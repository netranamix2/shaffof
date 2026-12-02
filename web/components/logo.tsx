import { cn } from "@/lib/utils";

/** Tracer mark: a dotted trail leading to a dot. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-7 w-7", className)} aria-hidden="true">
      <path
        d="M3 27 C 8 24, 9 16, 15 15 S 22 10, 23 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="0.1 4"
        opacity="0.75"
      />
      <circle cx="25.5" cy="7" r="4" fill="#F59E0B" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-white">
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight">Tracer</span>
    </span>
  );
}
