import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import { clsx } from "clsx";
const variants = cva(
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary:
          "bg-[#292923] text-white hover:bg-[#46463e] dark:bg-[#ebebe8] dark:text-[#141413] dark:hover:bg-[#d8d8d3]",
        outline:
          "border border-[#d6d3ca] bg-white text-[#181817] hover:bg-stone-100 dark:border-[#3c3c38] dark:bg-[#1c1c1b] dark:text-[#ebebe8] dark:hover:bg-[#252524]",
        stop: "bg-[#99433a] text-white hover:bg-[#7e382f] dark:bg-[#b54d42] dark:hover:bg-[#9c4036]",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);
export function Button({
  asChild,
  variant,
  className,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      data-slot="button"
      className={twMerge(clsx(variants({ variant }), className))}
      {...props}
    />
  );
}
