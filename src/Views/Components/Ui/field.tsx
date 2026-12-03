import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/Views/Lib/Cn/cn";

export function FieldGroup({ className, ...props }: ComponentProps<"div">)
{
  return <div className={cn("flex w-full flex-col gap-4", className)} {...props} />;
}

export function Field({
  className,
  invalid = false,
  ...props
}: ComponentProps<"div"> & { readonly invalid?: boolean })
{
  return (
    <div
      role="group"
      data-invalid={invalid || undefined}
      className={cn("flex w-full flex-col gap-1.5", invalid && "text-destructive", className)}
      {...props}
    />
  );
}

export function FieldLabel({ className, ...props }: ComponentProps<"label">)
{
  return <label className={cn("text-sm leading-none font-medium select-none", className)} {...props} />;
}

export function FieldDescription({ className, ...props }: ComponentProps<"p">)
{
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export function FieldError({
  className,
  children,
  ...props
}: ComponentProps<"p"> & { readonly children?: ReactNode })
{
  if (children === undefined || children === null || children === "") {
    return null;
  }

  return (
    <p role="alert" className={cn("text-sm text-destructive", className)} {...props}>
      {children}
    </p>
  );
}
