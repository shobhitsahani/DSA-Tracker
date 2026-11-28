"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { AuthModal } from "@/components/auth/auth-modal";

export type AuthUser = {
  userId: string;
  email: string;
};

export class AuthRequiredError extends Error {
  constructor() {
    super("Sign in required to save progress.");
    this.name = "AuthRequiredError";
  }
}

export function isAuthRequiredError(error: unknown): error is AuthRequiredError {
  return error instanceof AuthRequiredError;
}

type AuthContextValue = {
  isAuthenticated: boolean;
  user: AuthUser | null;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  logout: () => Promise<void>;
  requireAuth: () => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthErrorWatcher() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const shownForRef = useRef<string | null>(null);

  useEffect(() => {
    const authError = searchParams.get("authError");
    if (!authError) return;

    const key = `${pathname}?${searchParams.toString()}`;
    if (shownForRef.current !== key) {
      shownForRef.current = key;
      const message =
        authError === "invalid_or_expired"
          ? "Your sign-in link is invalid or has expired. Please request a new one."
          : "Sign-in could not be completed. Please request a new link.";
      toast.error(message, {
        id: "auth-error-toast",
        duration: Infinity,
      });
    }

    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("authError");
    const nextSearch = nextParams.toString();
    const cleanUrl = `${pathname}${nextSearch ? `?${nextSearch}` : ""}`;
    router.replace(cleanUrl, { scroll: false });
  }, [pathname, router, searchParams]);

  return null;
}

export function AuthProvider({
  initialUser,
  children,
}: {
  initialUser: AuthUser | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [prevInitialUser, setPrevInitialUser] = useState<AuthUser | null>(initialUser);
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [modalOpen, setModalOpen] = useState(false);

  if (prevInitialUser !== initialUser) {
    setPrevInitialUser(initialUser);
    setUser(initialUser);
  }

  const openAuthModal = useCallback(() => {
    setModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        toast.error("Could not sign out. Please try again.");
        return;
      }
      setUser(null);
      router.refresh();
      toast.success("Signed out.");
    } catch {
      toast.error("Network error while signing out.");
    }
  }, [router]);

  const isAuthenticated = user !== null;

  const requireAuth = useCallback(() => {
    if (isAuthenticated) return true;
    openAuthModal();
    return false;
  }, [isAuthenticated, openAuthModal]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated,
      user,
      openAuthModal,
      closeAuthModal,
      logout,
      requireAuth,
    }),
    [closeAuthModal, isAuthenticated, logout, openAuthModal, requireAuth, user],
  );

  return (
    <AuthContext.Provider value={value}>
      <Suspense fallback={null}>
        <AuthErrorWatcher />
      </Suspense>
      {children}
      <AuthModal open={modalOpen} onOpenChange={setModalOpen} />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
