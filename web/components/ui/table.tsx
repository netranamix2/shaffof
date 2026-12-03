import * as React from "react";
import { cn } from "@/lib/utils";

/** Horizontally scrollable on narrow screens; never clipped. */
export function Table({ className, ...props }: React.HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="relative -mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 sm:mx-0 sm:w-full sm:px-0">
      <table className={cn("w-full min-w-[560px] border-separate border-spacing-0 text-[15px]", className)} {...props} />
    </div>
  );
}
export function TableHeader({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn(className)} {...props} />;
}
export function TableBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn(className)} {...props} />;
}
export function TableRow({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        "[&>td]:border-b [&>td]:border-line [&>td]:transition-colors [&>td]:duration-200 hover:[&>td]:bg-[#F5F7FD] [tbody>&:last-child>td]:border-b-0",
        className,
      )}
      {...props}
    />
  );
}
export function TableHead({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "h-12 border-b border-line-strong px-4 text-left align-middle text-[13px] font-medium uppercase tracking-[0.04em] text-fg-faint first:pl-0 sm:first:pl-1",
        className,
      )}
      {...props}
    />
  );
}
export function TableCell({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("h-16 px-4 py-3 align-middle first:pl-0 sm:first:pl-1", className)} {...props} />;
}
