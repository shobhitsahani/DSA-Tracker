"use client";

import { useState } from "react";
import { LogInIcon, LogOutIcon } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";

export function AuthHeaderControls() {
  const { isAuthenticated, user, openAuthModal, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  if (isAuthenticated && user) {
    return (
      <div className="flex items-center gap-2">
        <span
          data-testid="auth-user-email"
          title={user.email}
          className="hidden max-w-44 truncate rounded-sm border border-hairline bg-panel px-2.5 py-1 font-mono text-micro text-ink-muted sm:inline-block"
        >
          {user.email}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="auth-sign-out-button"
          disabled={signingOut}
          onClick={() => {
            setSigningOut(true);
            void logout().finally(() => setSigningOut(false));
          }}
        >
          <LogOutIcon data-icon="inline-start" aria-hidden="true" />
          <span className="hidden sm:inline">Sign Out</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span
        data-testid="guest-view-pill"
        className="hidden items-center rounded-sm border border-hairline bg-panel px-2.5 py-1 font-mono text-micro tracking-[0.06em] text-ink-muted xl:inline-flex"
      >
        Guest View · Sign in to track progress
      </span>
      <span
        data-testid="guest-view-pill-compact"
        className="inline-flex items-center rounded-sm border border-hairline bg-panel px-2 py-1 font-mono text-micro tracking-[0.06em] text-ink-muted xl:hidden"
      >
        Guest View
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="auth-sign-in-button"
        onClick={openAuthModal}
      >
        <LogInIcon data-icon="inline-start" aria-hidden="true" />
        <span>Sign In</span>
      </Button>
    </div>
  );
}
