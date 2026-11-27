"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRightIcon, CpuIcon } from "lucide-react";

import { DSAVisualizer } from "@/components/dsa/visualizers";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { dsaCurriculum } from "@/content/dsa";
import type { DSAVisualizerId } from "@/content/dsa/schema";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";

function VisualizersHubContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const requested = searchParams.get("v") as DSAVisualizerId | null;

  const activePhase = useMemo(() => {
    if (requested) {
      const match = dsaCurriculum.phases.find((p) => p.visualizerId === requested);
      if (match) return match;
    }
    return dsaCurriculum.phases[0]!;
  }, [requested]);

  const selectVisualizer = (visualizerId: DSAVisualizerId) => {
    router.replace(`${pathname}?v=${visualizerId}`, { scroll: false });
  };

  const firstTopicId = activePhase.topics[0]?.id ?? activePhase.id;

  return (
    <div className="pt-8 md:pt-12">
      <header className="border-b border-hairline pb-8">
        <p className="font-mono text-micro tracking-[0.16em] text-track-accent uppercase">
          Interactive Labs / 19 Algorithm Visualizers
        </p>
        <h1 className="mt-3 font-display text-display-sm font-semibold tracking-[-0.035em] text-ink">
          Algorithm Visualizers Hub<span className="text-track-accent">.</span>
        </h1>
        <p className="mt-3 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
          Step-by-step interactive state visualizers for every phase from asymptotic complexity
          curves to tries, union-find, and 2D dynamic programming.
        </p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-1.5">
          <p className="mb-2 font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            Select Phase Visualizer
          </p>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
            {dsaCurriculum.phases.map((phase) => {
              const active = phase.visualizerId === activePhase.visualizerId;
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => selectVisualizer(phase.visualizerId)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-sm border px-3 py-2.5 text-left transition-colors",
                    active
                      ? "border-hairline-strong bg-raised text-ink"
                      : "border-hairline bg-panel text-ink-muted hover:text-ink",
                  )}
                >
                  <div className="min-w-0">
                    <p className="font-mono text-micro text-ink-subtle uppercase">
                      Phase {String(phase.order).padStart(2, "0")}
                    </p>
                    <p className="truncate font-sans text-caption font-medium text-ink">
                      {phase.title}
                    </p>
                  </div>
                  <CpuIcon
                    className={cn(
                      "size-3.5 shrink-0",
                      active ? "text-track-accent" : "text-ink-subtle",
                    )}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </aside>

        <section className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-sm border border-hairline bg-panel p-4 md:p-5">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant={phaseBadgeVariant(activePhase.order)}>
                  Phase {String(activePhase.order).padStart(2, "0")}
                </Badge>
                <span className="font-mono text-micro text-ink-subtle uppercase">
                  {activePhase.visualizerId}
                </span>
              </div>
              <h2 className="mt-2 font-display text-title-sm font-semibold text-ink">
                {activePhase.title}
              </h2>
              <p className="mt-1 text-caption text-ink-muted">{activePhase.subtitle}</p>
            </div>
            <Link
              href={`/dsa/topics/${firstTopicId}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <span>Open Lesson</span>
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          <DSAVisualizer
            key={activePhase.visualizerId}
            visualizerId={activePhase.visualizerId}
          />
        </section>
      </div>
    </div>
  );
}

export default function DSAVisualizersPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 font-mono text-micro text-ink-subtle uppercase">
          Loading visualizers...
        </div>
      }
    >
      <VisualizersHubContent />
    </Suspense>
  );
}
