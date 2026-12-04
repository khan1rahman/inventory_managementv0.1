"use client";

import React from "react";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "card" | "hero" | "shell";
  hoverable?: boolean;
}

export function GlassCard({
  variant = "card",
  hoverable = true,
  className = "",
  children,
  ...rest
}: GlassCardProps) {
  const base =
    variant === "hero"
      ? "glass-hero rounded-2xl"
      : variant === "shell"
        ? "glass-shell rounded-2xl"
        : `glass-card rounded-2xl ${hoverable ? "glass-card-hover" : ""}`;
  return (
    <div className={`${base} ${className}`} {...rest}>
      {children}
    </div>
  );
}
