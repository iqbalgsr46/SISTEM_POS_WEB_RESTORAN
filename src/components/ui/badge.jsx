import React from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, variant = "default", children, ...props }) {
  const variants = {
    default: "bg-elon-black text-white",
    red: "bg-elon-red text-white",
    orange: "bg-elon-orange text-white",
    yellow: "bg-elon-yellow text-elon-black border border-elon-black",
    outline: "bg-transparent border-2 border-elon-black text-elon-black",
    stamp: "border-2 border-dashed border-elon-black bg-white/90 text-elon-black font-black uppercase rotate-[-3deg]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-wide uppercase shadow-sm select-none",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
