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
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40",
        checked ? "border-white/30 bg-white/[0.16]" : "border-hairline-strong bg-transparent",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "inline-block h-3.5 w-3.5 rounded-full transition-transform duration-200",
          checked ? "translate-x-[18px] bg-fg" : "translate-x-[2px] bg-fg-faint",
        )}
      />
    </button>
  );
}
