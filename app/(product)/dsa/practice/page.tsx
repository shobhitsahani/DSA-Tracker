import { Suspense } from "react";

import { PracticeScreen } from "@/components/dsa/practice/practice-screen";

export default function DSAPracticePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 font-mono text-micro text-ink-subtle uppercase">
          Loading practice tracker...
        </div>
      }
    >
      <PracticeScreen />
    </Suspense>
  );
}
