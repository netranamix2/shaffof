import * as React from "react";
import { cn } from "@/lib/utils";

export const fieldClass =
  "flex h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-fg backdrop-blur-md transition-colors placeholder:text-fg-faint hover:border-white/20 focus-visible:border-amber/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/20";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(fieldClass, "num", className)} {...props} />,
);
Input.displayName = "Input";
