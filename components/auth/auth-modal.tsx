"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2Icon, Loader2Icon, MailIcon, RotateCwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SECONDS = 30;

function getSafeNextPath(): string {
  if (typeof window === "undefined") return "/dsa";
  const url = new URL(window.location.href);
  if (url.pathname === "/welcome/back") return "/dsa";
  url.searchParams.delete("authError");
  const search = url.searchParams.toString();
  return `${url.pathname}${search ? `?${search}` : ""}`;
}

export function AuthModal({ open, onOpenChange }: AuthModalProps) {
  const [step, setStep] = useState<"email" | "sent">("email");
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
      setStep("email");
      setSubmitting(false);
    }
    onOpenChange(nextOpen);
  }

  async function requestMagicLink(targetEmail: string): Promise<boolean> {
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/request-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          next: getSafeNextPath(),
        }),
      });

      let payload: { error?: string | { message?: string } } | null = null;
      try {
        payload = (await response.json()) as { error?: string | { message?: string } };
      } catch {
        payload = null;
      }

      if (response.status === 429) {
        const msg =
          typeof payload?.error === "string"
            ? payload.error
            : (payload?.error?.message ??
              "Too many magic link requests. Please wait a few minutes and try again.");
        setError(msg);
        return false;
      }

      if (!response.ok) {
        const msg =
          typeof payload?.error === "string"
            ? payload.error
            : (payload?.error?.message ?? "Could not send magic link. Please try again.");
        setError(msg);
        return false;
      }

      setSubmittedEmail(targetEmail);
      setStep("sent");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      return true;
    } catch {
      setError("Network error while sending magic link. Please try again.");
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your email address.");
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }
    await requestMagicLink(trimmed);
  }

  async function handleResend() {
    if (cooldown > 0 || submitting || !submittedEmail) return;
    await requestMagicLink(submittedEmail);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent data-testid="auth-modal" className="sm:max-w-md">
        {step === "email" ? (
          <>
            <DialogHeader>
              <p className="font-mono text-micro tracking-[0.12em] text-phase-1 uppercase">
                Magic link sign-in
              </p>
              <DialogTitle>Sign in to track your progress</DialogTitle>
              <DialogDescription>
                Enter your email to receive a one-time sign-in link. Your progress stays
                synced across Backend, AI Engineer, and DSA.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="auth-email-input">Email address</Label>
                <Input
                  id="auth-email-input"
                  data-testid="auth-email-input"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  aria-invalid={error ? true : undefined}
                  disabled={submitting}
                />
                {error && (
                  <p
                    role="alert"
                    data-testid="auth-modal-error"
                    className="font-sans text-caption text-danger"
                  >
                    {error}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                data-testid="auth-send-link-button"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2Icon className="animate-spin" aria-hidden="true" />
                    Sending Magic Link...
                  </>
                ) : (
                  <>
                    <MailIcon aria-hidden="true" />
                    Send Magic Link
                  </>
                )}
              </Button>
            </form>
          </>
        ) : (
          <>
            <DialogHeader>
              <p className="font-mono text-micro tracking-[0.12em] text-phase-1 uppercase">
                Link sent
              </p>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2Icon className="size-5 text-phase-1" aria-hidden="true" />
                Check your email
              </DialogTitle>
              <DialogDescription>
                We sent a one-time magic link to{" "}
                <span className="font-medium text-ink" data-testid="auth-sent-email">
                  {submittedEmail}
                </span>
                . Click the link in that email to finish signing in.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 pt-1">
              {error && (
                <p
                  role="alert"
                  data-testid="auth-modal-error"
                  className="font-sans text-caption text-danger"
                >
                  {error}
                </p>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  data-testid="auth-resend-button"
                  className="flex-1"
                  disabled={cooldown > 0 || submitting}
                  onClick={() => void handleResend()}
                >
                  <RotateCwIcon aria-hidden="true" />
                  {cooldown > 0 ? `Resend link (${cooldown}s)` : "Resend link"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="flex-1"
                  disabled={submitting}
                  onClick={() => {
                    setStep("email");
                    setError(null);
                  }}
                >
                  Use different email
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
