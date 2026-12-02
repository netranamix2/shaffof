import * as React from "react";
import { cn } from "@/lib/utils";

/** Floating glass panel — only for layers that float above the page (sticky panels, overlays). */
export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("glass text-card-foreground", className)} {...props} />;
}

/** A content section on the page: hairline on top, no box. */
export function Section({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return <section className={cn("border-t border-hairline pt-6", className)} {...props} />;
}

/** Sentence-case label for a block. */
export function Label({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("text-[13px] font-medium text-fg-faint", className)} {...props} />;
}
