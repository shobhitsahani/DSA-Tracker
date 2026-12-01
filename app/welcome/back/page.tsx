import type { Metadata } from "next";
import { WelcomeBackClient } from "@/components/auth/welcome-back-client";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify Sign-In · Backend Roadmap",
  robots: { index: false, follow: false },
};

export default async function WelcomeBackPage() {
  const session = await getSession();
  return <WelcomeBackClient alreadyAuthenticated={Boolean(session)} />;
}
