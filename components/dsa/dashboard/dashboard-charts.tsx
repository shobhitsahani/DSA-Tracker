"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  XAxis,
  YAxis,
} from "recharts";

import { RulerMark } from "@/components/empty-states/line-art";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import {
  calculatePhaseProgress,
  calculateProblemProgress,
  calculateTopicProgress,
} from "@/lib/dsa/progress";
import { phaseColorVar } from "@/lib/phase-color";
import type { DSACurriculum } from "@/content/dsa/schema";
import type { DSASnapshot } from "@/types/dsa";

type DashboardChartsProps = {
  curriculum: DSACurriculum;
  snapshot: DSASnapshot;
};

const solvedTimeConfig = {
  cumulative: { label: "Cumulative solved", color: "var(--track-accent)" },
} satisfies ChartConfig;

const weeklyActivityConfig = {
  solved: { label: "Solved", color: "var(--phase-1)" },
  revisions: { label: "Revisions", color: "var(--phase-2)" },
  lessons: { label: "Lessons", color: "var(--phase-3)" },
} satisfies ChartConfig;

const difficultyConfig = {
  solved: { label: "Solved", color: "var(--phase-1)" },
  remaining: { label: "Remaining", color: "var(--border-strong)" },
} satisfies ChartConfig;

const phaseConfig = {
  percent: { label: "Completion %" },
} satisfies ChartConfig;

const topicConfig = {
  percent: { label: "Completion %", color: "var(--phase-2)" },
} satisfies ChartConfig;

const revisionPerfConfig = {
  count: { label: "Reviews" },
} satisfies ChartConfig;

const hoursConfig = {
  hours: { label: "Hours studied", color: "var(--phase-3)" },
} satisfies ChartConfig;

function ChartEmpty({ label }: { label: string }) {
  return (
    <Empty className="min-h-[180px] border border-hairline bg-raised py-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <RulerMark className="size-8 text-ink-subtle" />
        </EmptyMedia>
        <EmptyTitle className="text-body">{label}</EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}

export function DSADashboardCharts({ curriculum, snapshot }: DashboardChartsProps) {
  const dailyEntries = Object.values(snapshot.dailyActivity).sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  // 1. Solved over time (cumulative)
  const solvedOverTime = dailyEntries.reduce<
    Array<{ date: string; cumulative: number; daily: number }>
  >((acc, entry) => {
    const prev = acc.at(-1)?.cumulative ?? 0;
    acc.push({
      date: entry.date.slice(5),
      cumulative: prev + entry.problemsSolved,
      daily: entry.problemsSolved,
    });
    return acc;
  }, []);

  // 2. Weekly activity (last 8 ISO weeks present or recent)
  const weeklyMap = new Map<
    string,
    { week: string; solved: number; revisions: number; lessons: number }
  >();
  for (const entry of dailyEntries) {
    const [y = 1970, m = 1, d = 1] = entry.date.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const monday = new Date(dt);
    monday.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
    const key = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
    const existing = weeklyMap.get(key) ?? {
      week: key.slice(5),
      solved: 0,
      revisions: 0,
      lessons: 0,
    };
    existing.solved += entry.problemsSolved;
    existing.revisions += entry.revisionsCompleted;
    existing.lessons += entry.lessonsCompleted;
    weeklyMap.set(key, existing);
  }
  const weeklyActivity = [...weeklyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([, v]) => v);

  // 3. Difficulty distribution
  const probSummary = calculateProblemProgress(curriculum.problems, snapshot);
  const difficultyData = (["Easy", "Medium", "Hard"] as const).map((diff) => ({
    difficulty: diff,
    solved: probSummary.byDifficulty[diff].solved,
    remaining: Math.max(
      0,
      probSummary.byDifficulty[diff].total - probSummary.byDifficulty[diff].solved,
    ),
  }));

  // 4. Phase completion (19 phases)
  const phaseData = curriculum.phases.map((phase) => ({
    phase: `P${String(phase.order).padStart(2, "0")}`,
    title: phase.title,
    percent: Math.round(
      calculatePhaseProgress(phase, curriculum.problems, snapshot).percent,
    ),
    fill: phaseColorVar(phase.order),
  }));
  const hasAnyPhaseProgress = phaseData.some((p) => p.percent > 0);

  // 5. Topic completion (aggregated across phases with problems, top 12)
  const topicData = curriculum.phases
    .flatMap((phase) =>
      phase.topics.map((topic) => {
        const summary = calculateTopicProgress(
          topic,
          phase,
          curriculum.problems,
          snapshot,
        );
        return {
          topic: topic.title.length > 18 ? `${topic.title.slice(0, 16)}…` : topic.title,
          percent: Math.round(summary.percent),
          solved: summary.problemsSolved,
        };
      }),
    )
    .filter((t) => t.solved > 0)
    .slice(0, 12);

  // 6. Revision performance
  const revisionCounts = { again: 0, hard: 0, good: 0, easy: 0 };
  for (const rev of snapshot.revisionAttempts) {
    revisionCounts[rev.outcome] += 1;
  }
  const revisionPerfData = [
    { outcome: "Again", count: revisionCounts.again, fill: "var(--phase-4)" },
    { outcome: "Hard", count: revisionCounts.hard, fill: "var(--phase-5)" },
    { outcome: "Good", count: revisionCounts.good, fill: "var(--phase-2)" },
    { outcome: "Easy", count: revisionCounts.easy, fill: "var(--phase-1)" },
  ];

  // 7. Learning hours (last 14 active entries)
  const learningHoursData = dailyEntries.slice(-14).map((entry) => ({
    date: entry.date.slice(5),
    hours: Math.round((entry.minutesStudied / 60) * 100) / 100,
  }));

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2">
      <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5">
        <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
          Solved over time
        </h3>
        <div className="mt-4">
          {solvedOverTime.length === 0 ? (
            <ChartEmpty label="Solve problems to plot cumulative progress." />
          ) : (
            <ChartContainer config={solvedTimeConfig} className="h-[220px] w-full">
              <AreaChart data={solvedOverTime}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke="var(--track-accent)"
                  fill="color-mix(in oklch, var(--track-accent) 22%, transparent)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          )}
        </div>
      </div>

      <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5">
        <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
          Weekly activity
        </h3>
        <div className="mt-4">
          {weeklyActivity.length === 0 ? (
            <ChartEmpty label="No weekly activity logged yet." />
          ) : (
            <ChartContainer config={weeklyActivityConfig} className="h-[220px] w-full">
              <BarChart data={weeklyActivity}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="week" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="solved"
                  stackId="a"
                  fill="var(--phase-1)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="revisions"
                  stackId="a"
                  fill="var(--phase-2)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="lessons"
                  stackId="a"
                  fill="var(--phase-3)"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          )}
        </div>
      </div>

      <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5">
        <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
          Difficulty distribution
        </h3>
        <div className="mt-4">
          <ChartContainer config={difficultyConfig} className="h-[220px] w-full">
            <BarChart data={difficultyData}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="difficulty" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} width={32} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="solved" stackId="d" fill="var(--phase-1)" />
              <Bar
                dataKey="remaining"
                stackId="d"
                fill="var(--border-strong)"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        </div>
      </div>

      <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5">
        <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
          Learning hours
        </h3>
        <div className="mt-4">
          {learningHoursData.length === 0 ? (
            <ChartEmpty label="Study minutes appear as you log attempts & reviews." />
          ) : (
            <ChartContainer config={hoursConfig} className="h-[220px] w-full">
              <BarChart data={learningHoursData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="hours" fill="var(--phase-3)" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ChartContainer>
          )}
        </div>
      </div>

      <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5 lg:col-span-2">
        <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
          Phase completion (19 phases)
        </h3>
        <div className="mt-4">
          {!hasAnyPhaseProgress ? (
            <ChartEmpty label="Complete lessons or problems to light up phase bars." />
          ) : (
            <ChartContainer config={phaseConfig} className="h-[230px] w-full">
              <BarChart data={phaseData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="phase" tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="percent" radius={[2, 2, 0, 0]}>
                  {phaseData.map((entry) => (
                    <Cell key={entry.phase} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </div>
      </div>

      <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5">
        <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
          Topic completion
        </h3>
        <div className="mt-4">
          {topicData.length === 0 ? (
            <ChartEmpty label="Solved topics will rank here." />
          ) : (
            <ChartContainer config={topicConfig} className="h-[220px] w-full">
              <BarChart data={topicData} layout="vertical">
                <CartesianGrid horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  dataKey="topic"
                  type="category"
                  width={120}
                  tickLine={false}
                  axisLine={false}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="percent" fill="var(--phase-2)" radius={[0, 2, 2, 0]} />
              </BarChart>
            </ChartContainer>
          )}
        </div>
      </div>

      <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5">
        <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
          Revision performance
        </h3>
        <div className="mt-4">
          {snapshot.revisionAttempts.length === 0 ? (
            <ChartEmpty label="Complete spaced-repetition reviews to see recall breakdown." />
          ) : (
            <ChartContainer config={revisionPerfConfig} className="h-[220px] w-full">
              <BarChart data={revisionPerfData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="outcome" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                  {revisionPerfData.map((entry) => (
                    <Cell key={entry.outcome} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </div>
      </div>
    </div>
  );
}
