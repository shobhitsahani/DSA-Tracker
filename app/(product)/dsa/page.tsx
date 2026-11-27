import { Suspense } from "react";

import { DSARoadmapScreen } from "@/components/dsa/roadmap/dsa-roadmap-screen";
import { FirstPaintSkeleton } from "@/components/skeletons/first-paint";

export default function DSAPage() {
  return (
    <Suspense fallback={<FirstPaintSkeleton />}>
      <DSARoadmapScreen />
    </Suspense>
  );
}
