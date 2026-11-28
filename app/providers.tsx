"use client";

import { MotionConfig } from "motion/react";

import { AuthProvider, type AuthUser } from "@/components/auth/auth-provider";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({
  initialUser = null,
  children,
}: {
  initialUser?: AuthUser | null;
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delay={350}>
          <AuthProvider initialUser={initialUser}>
            {children}
            <Toaster position="bottom-right" closeButton />
          </AuthProvider>
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
