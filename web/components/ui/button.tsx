import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-[14px] font-medium transition-[background-color,box-shadow,transform,color,border-color,filter] duration-200 active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.75]",
  {
    variants: {
      variant: {
        default: "bg-paper text-fg ring-1 ring-line shadow-[0_1px_2px_rgba(16,24,64,0.05)] hover:bg-surface-2 hover:shadow-[0_4px_12px_-4px_rgba(16,24,64,0.12)]",
        accent:
          "bg-accent-grad text-on-accent shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_6px_16px_-6px_rgba(59,91,253,0.55)] hover:brightness-[1.06] hover:shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_10px_24px_-8px_rgba(59,91,253,0.6)]",
        light: "bg-paper text-fg ring-1 ring-line hover:bg-surface-2",
        outline: "border border-line bg-paper/80 text-fg shadow-[0_1px_2px_rgba(16,24,64,0.04)] hover:border-amber/30 hover:bg-paper hover:shadow-[0_4px_12px_-4px_rgba(16,24,64,0.12)]",
        ghost: "text-fg-muted hover:bg-amber/[0.06] hover:text-fg",
        link: "text-amber underline underline-offset-4 decoration-amber/30 hover:decoration-amber",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-8 px-3 text-[13px]",
        lg: "h-12 px-6 text-[15px]",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
