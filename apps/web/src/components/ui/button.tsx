import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding font-mono text-[11px] tracking-[0.08em] whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-0 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:opacity-90",
        outline: "border-[var(--border-visible)] bg-transparent text-foreground hover:border-foreground",
        secondary: "border-[var(--border-visible)] bg-transparent text-foreground hover:border-foreground",
        ghost: "rounded-none border-transparent bg-transparent text-muted-foreground hover:text-foreground",
        destructive: "border-[var(--accent)] bg-transparent text-[var(--accent)] hover:opacity-90",
        link: "rounded-none border-0 p-0 text-[var(--interactive)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 gap-1.5 px-6",
        xs: "h-8 gap-1 px-3 text-[10px]",
        sm: "h-10 gap-1.5 px-4",
        lg: "h-12 gap-2 px-8",
        icon: "size-11",
        "icon-xs": "size-8",
        "icon-sm": "size-10",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
