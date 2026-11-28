"use client";

import Link from "next/link";
import { useMemo } from "react";
import { CheckCircle2Icon, AlertTriangleIcon } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";

import { MockInterviewPanel } from "@/components/dsa/analytics/mock-interview-panel";
import { TickingNumber } from "@/components/ticking-number";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { dsaCurriculum } from "@/content/dsa";
import { calculateDSAReadiness, type DSAReadinessReport } from "@/lib/dsa/readiness";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";

const categoryConfig = {
  score: { label: "Readiness %" },
} satisfies ChartConfig;

const BAND_META: Record<
  DSAReadinessReport["band"],
  { label: string; variant: "default" | "phase-1" | "phase-2" | "phase-5" }
> = {
  early: { label: "Early stage", variant: "default" },
  building: { label: "Building foundation", variant: "phase-5" },
  interview_ready: { label: "Interview ready", variant: "phase-2" },
  strong: { label: "Strong readiness", variant: "phase-1" },
};

export function DSAAnalyticsScreen() {
  const snapshot = useDSAStore((state) => state.snapshot);

  const report = useMemo(
    () => calculateDSAReadiness(dsaCurriculum, snapshot),
    [snapshot],
  );

  const bandMeta = BAND_META[report.band];

  const categoryChartData = useMemo(
    () =>
      report.categories.map((cat) => ({
        name: cat.label.length > 20 ? `${cat.label.slice(0, 18)}…` : cat.label,
        score: Math.round(cat.score),
        fill: cat.isWeak ? "var(--phase-4)" : "var(--phase-1)",
      })),
    [report.categories],
  );

  const breakdownItems = [
    {
      label: "Independent solves (35%)",
      value: report.breakdown.independentSolveScore,
    },
    {
      label: "Revision recall (20%)",
      value: report.breakdown.revisionSuccessScore,
    },
    {
      label: "Topic coverage (20%)",
      value: report.breakdown.topicCoverageScore,
    },
    {
      label: "Medium/Hard balance (15%)",
      value: report.breakdown.difficultyBalanceScore,
    },
    {
      label: "Mock interviews (10%)",
      value: report.breakdown.mockPerformanceScore,
    },
  ];

  return (
    <div className="space-y-10 pt-6 md:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-8">
        <div>
          <p className="font-mono text-micro tracking-[0.16em] text-phase-1 uppercase">
            DSA / Readiness & mock interviews
          </p>
          <h1 className="mt-3 font-display text-display-sm leading-[0.98] font-semibold tracking-[-0.045em] text-ink md:text-display">
            Interview readiness<span className="text-phase-1">.</span>
          </h1>
          <p className="mt-4 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
            Weighted readiness across 13 DSA categories, 7 interview milestones, weak-area
            diagnostics, and timed mock interviews.
          </p>
        </div>
        <Badge variant={bandMeta.variant}>{bandMeta.label}</Badge>
      </header>

      <section className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="rounded-sm border border-hairline-strong bg-panel p-5">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Overall readiness
          </p>
          <p className="mt-3 font-mono text-display-sm font-semibold text-phase-1">
            <TickingNumber value={report.overallScore} decimals={0} suffix="%" />
          </p>
          <p className="mt-2 font-sans text-body text-ink-muted">
            {report.milestones.filter((m) => m.achieved).length} of{" "}
            {report.milestones.length} interview milestones achieved.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-sm border border-hairline bg-panel p-5 sm:grid-cols-5">
          {breakdownItems.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <p className="font-mono text-micro text-ink-subtle uppercase">
                {item.label}
              </p>
              <p className="font-mono text-title-sm font-medium text-ink">
                {Math.round(item.value)}%
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-xs bg-hairline">
                <div
                  className="h-full bg-phase-1"
                  style={{ width: `${Math.min(100, Math.round(item.value))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid min-w-0 gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5">
          <h2 className="font-mono text-caption tracking-[0.14em] text-ink uppercase">
            13-category readiness
          </h2>
          <div className="mt-4">
            <ChartContainer config={categoryConfig} className="h-[340px] w-full">
              <BarChart data={categoryChartData} layout="vertical">
                <CartesianGrid horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={150}
                  tickLine={false}
                  axisLine={false}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="score" radius={[0, 2, 2, 0]}>
                  {categoryChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          <div className="rounded-sm border border-hairline bg-panel p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-caption tracking-[0.14em] text-ink uppercase">
                Weak-area breakdown ({report.weakAreas.length})
              </h2>
              <Link
                href="/dsa/practice"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Practice weak areas
              </Link>
            </div>
            {report.weakAreas.length === 0 ? (
              <p className="mt-4 font-sans text-body text-phase-1">
                No weak areas below 50% — keep reinforcing via Revision.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-hairline">
                {report.weakAreas.slice(0, 6).map((area) => (
                  <li
                    key={area.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <AlertTriangleIcon
                        className="size-4 shrink-0 text-phase-4"
                        aria-hidden="true"
                      />
                      <span className="font-sans text-body text-ink">{area.label}</span>
                    </div>
                    <span className="font-mono text-micro text-ink-muted">
                      {area.solvedProblems}/{area.totalProblems} ·{" "}
                      {Math.round(area.score)}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-sm border border-hairline bg-panel p-5">
            <h2 className="font-mono text-caption tracking-[0.14em] text-ink uppercase">
              7 Interview milestones
            </h2>
            <ul className="mt-4 space-y-3">
              {report.milestones.map((milestone) => (
                <li
                  key={milestone.id}
                  className="rounded-sm border border-hairline bg-raised p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2Icon
                        className={cn(
                          "size-4 shrink-0",
                          milestone.achieved ? "text-phase-1" : "text-ink-subtle",
                        )}
                        aria-hidden="true"
                      />
                      <span className="font-sans text-body font-medium text-ink">
                        {milestone.title}
                      </span>
                    </div>
                    <Badge variant={milestone.achieved ? "phase-1" : "outline"}>
                      {Math.round(milestone.progressPercent)}%
                    </Badge>
                  </div>
                  <p className="mt-1 font-sans text-micro text-ink-muted">
                    {milestone.description}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <MockInterviewPanel />
    </div>
  );
}
