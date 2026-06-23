import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "success" | "warning" | "destructive" | "outline";
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        {
          default: "border-transparent bg-slate-900 text-white",
          secondary: "border-transparent bg-slate-100 text-slate-900",
          success: "border-transparent bg-emerald-100 text-emerald-800",
          warning: "border-transparent bg-amber-100 text-amber-800",
          destructive: "border-transparent bg-red-100 text-red-800",
          outline: "border-slate-200 text-slate-700",
        }[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge };
