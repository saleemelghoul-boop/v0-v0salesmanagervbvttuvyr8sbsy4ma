"use client"

import type * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"

function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer h-5 w-5 shrink-0 rounded-[4px] border-2 border-yellow-400 bg-background shadow-sm transition-all duration-200",
        "data-[state=checked]:bg-yellow-400 data-[state=checked]:border-yellow-500 data-[state=checked]:text-yellow-900",
        "dark:data-[state=checked]:bg-yellow-400 dark:data-[state=checked]:border-yellow-500 dark:data-[state=checked]:text-yellow-900",
        "hover:border-yellow-500 dark:hover:border-yellow-500",
        "focus-visible:ring-2 focus-visible:ring-yellow-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="flex items-center justify-center font-bold"
      >
        <CheckIcon className="h-4 w-4 stroke-[3]" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
