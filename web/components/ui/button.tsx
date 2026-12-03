import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[14px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]",
  {
    variants: {
      variant: {
        default: "bg-paper text-fg ring-1 ring-line-strong shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:bg-surface-2",
        accent: "bg-amber text-on-accent shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:bg-[#1E40AF]",
        light: "bg-paper text-fg ring-1 ring-line-strong hover:bg-surface-2",
        outline: "border border-line-strong bg-paper text-fg hover:border-white/30 hover:bg-surface-2",
        ghost: "text-fg-muted hover:bg-white/[0.05] hover:text-fg",
        link: "text-fg underline underline-offset-4 decoration-white/30 hover:decoration-white",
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
