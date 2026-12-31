import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const bigButton = cva(
  "pop inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-3 border-foreground px-5 py-3 text-xl font-bold transition-transform outline-hidden focus-visible:ring-4 focus-visible:ring-ring active:translate-x-1 active:translate-y-1 active:shadow-none disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        accent: "bg-accent text-accent-foreground",
        plain: "bg-card text-card-foreground",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof bigButton>;

export function BigButton({ className, variant, type = "button", ...props }: Props) {
  return <button type={type} className={cn(bigButton({ variant }), className)} {...props} />;
}
