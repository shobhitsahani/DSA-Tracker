import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { DSAShell } from "@/components/dsa/dsa-shell";
import { FirstPaintSkeleton } from "@/components/skeletons/first-paint";
import { getSession } from "@/lib/auth/session";
import { getDSASnapshot } from "@/lib/dsa/server";
import { getRoadmapSnapshot } from "@/lib/roadmap-server";
import { DSAStoreProvider } from "@/store/dsa-store";
import { RoadmapStoreProvider } from "@/store/roadmap-store";

export const metadata: Metadata = {
  title: {
    default: "DSA Roadmap",
    template: "%s — DSA Roadmap",
  },
  description:
    "19-phase Data Structures & Algorithms field manual with 180 curated problems, interactive visualizers, and spaced repetition.",
};

async function DSALayoutBoundary({ children }: { children: ReactNode }) {
  const [snapshot, session, roadmap] = await Promise.all([
    getDSASnapshot(),
    getSession(),
    getRoadmapSnapshot("dsa"),
  ]);

  return (
    <RoadmapStoreProvider initialSnapshot={roadmap} isAuthenticated={session !== null}>
      <DSAStoreProvider initialSnapshot={snapshot} isAuthenticated={session !== null}>
        <DSAShell trackSummaries={roadmap.tracks}>{children}</DSAShell>
      </DSAStoreProvider>
    </RoadmapStoreProvider>
  );
}

export default function DSALayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<FirstPaintSkeleton />}>
      <DSALayoutBoundary>{children}</DSALayoutBoundary>
    </Suspense>
  );
}
