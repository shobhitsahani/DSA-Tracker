"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ClockIcon,
  KeyRoundIcon,
  Loader2Icon,
  RotateCwIcon,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { BrandMark, Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";

type VerifyState = "loading" | "success" | "invalid" | "expired" | "missing" | "error";

type VerifyApiResponse = {
  success?: boolean;
  redirectTo?: string;
  error?: {
    code?: string;
    message?: string;
  };
};

const TOKEN_FORMAT_REGEX = /^[A-Za-z0-9_-]{32,128}$/;

function extractTokenFromHash(hash: string): string | null {
  if (!hash || !hash.startsWith("#")) return null;
  const params = new URLSearchParams(hash.slice(1));
  const raw = params.get("token")?.trim();
  return raw && raw.length > 0 ? raw : null;
}

export function WelcomeBackClient({
  alreadyAuthenticated,
}: {
  alreadyAuthenticated: boolean;
}) {
  const router = useRouter();
  const { openAuthModal } = useAuth();

  const [state, setState] = useState<VerifyState>(
    alreadyAuthenticated ? "success" : "loading",
  );
  const [redirectTarget, setRedirectTarget] = useState<string>("/dsa");

  const tokenRef = useRef<string | null>(null);
  const startedRef = useRef(false);

  const verifyToken = useCallback(
    async (rawToken: string) => {
      setState("loading");
      try {
        const res = await fetch("/api/auth/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: rawToken }),
        });

        let payload: VerifyApiResponse | null = null;
        try {
          payload = (await res.json()) as VerifyApiResponse;
        } catch {
          payload = null;
        }

        if (res.ok && payload?.success) {
          tokenRef.current = null;
          const next = payload.redirectTo || "/dsa";
          setRedirectTarget(next);
          setState("success");
          router.replace(next);
          router.refresh();
          return;
        }

        if (res.status >= 500 || res.status === 429) {
          setState("error");
          return;
        }

        tokenRef.current = null;
        if (payload?.error?.code === "EXPIRED_TOKEN") {
          setState("expired");
          return;
        }

        setState("invalid");
      } catch {
        setState("error");
      }
    },
    [router],
  );

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const extracted = extractTokenFromHash(window.location.hash);

    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }

    if (alreadyAuthenticated) {
      router.replace("/dsa");
      router.refresh();
      return;
    }

    queueMicrotask(() => {
      if (!extracted) {
        setState("missing");
        return;
      }

      if (!TOKEN_FORMAT_REGEX.test(extracted)) {
        setState("invalid");
        return;
      }

      tokenRef.current = extracted;
      void verifyToken(extracted);
    });
  }, [alreadyAuthenticated, router, verifyToken]);

  function handleRetry() {
    if (!tokenRef.current) {
      setState("missing");
      return;
    }
    void verifyToken(tokenRef.current);
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-12 text-ink">
      <div className="w-full max-w-md rounded-md border border-hairline bg-panel p-8 shadow-sm">
        <div className="mb-8 flex items-center gap-3">
          <BrandMark className="size-8" />
          <Wordmark />
        </div>

        {state === "loading" && (
          <div data-testid="welcome-back-loading" className="space-y-4">
            <div className="flex items-center gap-3">
              <Loader2Icon className="size-5 animate-spin text-accent" />
              <h1 className="font-display text-xl font-semibold tracking-tight text-ink">
                Verifying your sign-in link
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Please wait while we securely verify your access.
            </p>
          </div>
        )}

        {state === "success" && (
          <div data-testid="welcome-back-success" className="space-y-5">
            <div className="flex items-center gap-3">
              <CheckCircle2Icon className="size-5 text-accent" />
              <h1 className="font-display text-xl font-semibold tracking-tight text-ink">
                You&apos;re signed in.
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Your learning journey is ready.
            </p>
            <Link
              href={redirectTarget}
              className="inline-flex items-center gap-2 font-mono text-xs tracking-[0.08em] text-accent uppercase hover:underline"
            >
              Continue now
              <ArrowRightIcon className="size-3.5" />
            </Link>
          </div>
        )}

        {state === "invalid" && (
          <div data-testid="welcome-back-invalid" className="space-y-5">
            <div className="flex items-center gap-3">
              <AlertCircleIcon className="size-5 text-danger" />
              <h1 className="font-display text-xl font-semibold tracking-tight text-ink">
                This sign-in link is invalid.
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              The link may have expired or already been used.
            </p>
            <Button type="button" className="w-full" onClick={openAuthModal}>
              Request a new sign-in link
            </Button>
          </div>
        )}

        {state === "expired" && (
          <div data-testid="welcome-back-expired" className="space-y-5">
            <div className="flex items-center gap-3">
              <ClockIcon className="size-5 text-danger" />
              <h1 className="font-display text-xl font-semibold tracking-tight text-ink">
                Your sign-in link has expired.
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Magic links are valid for 10 minutes and can only be used once.
            </p>
            <Button type="button" className="w-full" onClick={openAuthModal}>
              Request another link
            </Button>
          </div>
        )}

        {state === "missing" && (
          <div data-testid="welcome-back-missing" className="space-y-5">
            <div className="flex items-center gap-3">
              <KeyRoundIcon className="size-5 text-ink-muted" />
              <h1 className="font-display text-xl font-semibold tracking-tight text-ink">
                No verification token found.
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Open the full sign-in link from your email or request a new one.
            </p>
            <div className="flex flex-col gap-2.5">
              <Button type="button" className="w-full" onClick={openAuthModal}>
                Return to sign in
              </Button>
              <Link
                href="/dsa"
                className="inline-flex justify-center py-1.5 font-mono text-xs tracking-[0.08em] text-ink-muted uppercase hover:text-ink"
              >
                Browse as guest
              </Link>
            </div>
          </div>
        )}

        {state === "error" && (
          <div data-testid="welcome-back-error" className="space-y-5">
            <div className="flex items-center gap-3">
              <AlertCircleIcon className="size-5 text-danger" />
              <h1 className="font-display text-xl font-semibold tracking-tight text-ink">
                We couldn&apos;t verify your sign-in.
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              A temporary network or server issue interrupted verification.
            </p>
            <div className="flex flex-col gap-2.5">
              <Button type="button" className="w-full" onClick={handleRetry}>
                <RotateCwIcon className="size-4" />
                Try again
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={openAuthModal}
              >
                Request a new sign-in link
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
