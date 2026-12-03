"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Filter as a chip: "Регион: Все ▾" → popover list. Active (non-empty) chips are highlighted. */
export function ChipSelect({
  label,
  value,
  options,
  onChange,
  allLabel = "Все",
  align = "left",
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  allLabel?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const current = options.find((o) => o.value === value);
  const on = value !== "";
  const all = [{ value: "", label: allLabel }, ...options];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          "inline-flex h-9 max-w-[260px] items-center gap-1.5 rounded-full border px-3.5 text-[14.5px] transition-colors",
          on ? "border-white/25 bg-white/[0.08] text-fg" : "border-line-strong text-fg-muted hover:border-white/25 hover:text-fg",
        )}
      >
        <span className="text-fg-faint">{label}:</span>
        <span className="truncate">{current?.label ?? allLabel}</span>
        <ChevronDown className="h-3 w-3 shrink-0 stroke-[2] text-fg-faint" />
      </button>
      {open && (
        <div
          className={cn(
            "glass !absolute top-full z-50 mt-1.5 max-h-72 min-w-[220px] overflow-auto !rounded-xl p-1.5",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {all.map((o) => (
            <button
              key={o.value || "__all"}
              type="button"
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[15px] text-fg-muted hover:bg-white/[0.06] hover:text-fg"
            >
              <Check className={cn("h-3.5 w-3.5 shrink-0", o.value === value ? "text-fg" : "text-transparent")} />
              <span className="truncate">{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
