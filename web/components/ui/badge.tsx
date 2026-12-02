import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("num inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium", {
  variants: {
    variant: {
      default: "bg-white/10 text-fg",
      outline: "border border-white/15 text-fg-muted",
      amber: "bg-amber/15 text-amber ring-1 ring-amber/30",
      muted: "bg-white/[0.05] text-fg-muted",
    },
  },
  defaultVariants: { variant: "default" },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
