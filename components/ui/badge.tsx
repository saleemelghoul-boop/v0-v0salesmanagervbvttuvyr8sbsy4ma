import type * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-lg border-2 px-3 py-1 text-xs font-bold w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1.5 [&>svg]:pointer-events-none transition-all overflow-hidden shadow-sm",
  {
    variants: {
      variant: {
        default: "border-primary/30 bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary: "border-secondary/30 bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90",
        destructive:
          "border-destructive/30 bg-destructive text-white [a&]:hover:bg-destructive/90 dark:bg-destructive/70",
        outline: "border-border text-foreground [a&]:hover:bg-secondary/50 [a&]:hover:text-foreground bg-secondary/30",
        success:
          "border-green-200 bg-green-100 text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span"

  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
