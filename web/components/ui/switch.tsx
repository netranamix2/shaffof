"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}

export function Switch({ checked, onCheckedChange, className, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/50",
        checked
          ? "border-amber/60 bg-amber/25 shadow-[0_0_14px_-2px_rgba(245,158,11,0.6)]"
          : "border-white/15 bg-white/[0.06]",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "inline-block h-3.5 w-3.5 rounded-full transition-all duration-300",
          checked ? "translate-x-[18px] bg-amber" : "translate-x-[2px] bg-white/60",
        )}
      />
    </button>
  );
}
