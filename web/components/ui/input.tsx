import * as React from "react";
import { cn } from "@/lib/utils";

export const fieldClass =
  "flex h-9 w-full rounded-lg border border-hairline-strong bg-transparent px-3 text-[14px] text-fg transition-colors placeholder:text-fg-faint hover:border-white/25 focus-visible:border-white/40 focus-visible:outline-none";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(fieldClass, "num", className)} {...props} />,
);
Input.displayName = "Input";
