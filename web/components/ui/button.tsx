import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]",
  {
    variants: {
      variant: {
        default: "bg-white/[0.09] text-fg ring-1 ring-white/15 hover:bg-white/[0.13]",
        accent:
          "bg-gradient-to-b from-[#FBBF24] to-[#F59E0B] text-[#1A1205] shadow-[0_0_0_1px_rgba(245,158,11,0.6),0_8px_32px_-6px_rgba(245,158,11,0.55)] hover:shadow-[0_0_0_1px_rgba(251,191,36,0.9),0_10px_44px_-4px_rgba(245,158,11,0.75)] hover:brightness-105",
        glass:
          "border border-white/10 bg-white/[0.05] text-fg backdrop-blur-xl hover:border-amber/40 hover:bg-white/[0.08] hover:shadow-[0_0_28px_-6px_rgba(245,158,11,0.45)]",
        outline: "border border-white/10 bg-white/[0.03] text-fg hover:border-white/20 hover:bg-white/[0.07]",
        ghost: "text-fg-muted hover:bg-white/[0.06] hover:text-fg",
        link: "text-amber underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-8 rounded-lg px-3 text-xs",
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
