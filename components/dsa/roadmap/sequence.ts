import type { DSACurriculum, DSAPhase, DSAProblem, DSATopic } from "@/content/dsa/schema";
import {
  calculatePhaseProgress,
  calculateTopicProgress,
  isLessonCompleted,
  type DSAPhaseProgressSummary,
  type DSATopicProgressSummary,
} from "@/lib/dsa/progress";
import type { DSASnapshot } from "@/types/dsa";

export type TopicSequenceState = "completed" | "current" | "next" | "upcoming";

export type TopicSequenceEntry = {
  topic: DSATopic;
  phase: DSAPhase;
  state: TopicSequenceState;
  progress: DSATopicProgressSummary;
  lessonCompleted: boolean;
  prerequisites: string[];
};

export type RoadmapSequenceModel = {
  entriesByTopicId: Map<string, TopicSequenceEntry>;
  phaseSummaries: Map<string, DSAPhaseProgressSummary>;
  currentEntry: TopicSequenceEntry | null;
  nextEntry: TopicSequenceEntry | null;
};

export function buildRoadmapSequence(
  curriculum: DSACurriculum,
  snapshot: DSASnapshot,
): RoadmapSequenceModel {
  const phaseSummaries = new Map<string, DSAPhaseProgressSummary>();
  const rawEntries: Array<Omit<TopicSequenceEntry, "state">> = [];

  for (const phase of curriculum.phases) {
    phaseSummaries.set(
      phase.id,
      calculatePhaseProgress(phase, curriculum.problems, snapshot),
    );
    const lessonCompleted = isLessonCompleted(snapshot, phase.lesson.id);

    for (const topic of phase.topics) {
      const progress = calculateTopicProgress(topic, phase, curriculum.problems, snapshot);
      rawEntries.push({
        topic,
        phase,
        progress,
        lessonCompleted,
        prerequisites: phase.lesson.sections.prerequisites,
      });
    }
  }

  let foundCurrent = false;
  let foundNext = false;
  let currentEntry: TopicSequenceEntry | null = null;
  let nextEntry: TopicSequenceEntry | null = null;
  const entriesByTopicId = new Map<string, TopicSequenceEntry>();

  for (const raw of rawEntries) {
    const isCompleted =
      raw.lessonCompleted &&
      (raw.progress.problemsTotal === 0 ||
        raw.progress.problemsSolved >= raw.progress.problemsTotal);

    let state: TopicSequenceState;
    if (isCompleted) {
      state = "completed";
    } else if (!foundCurrent) {
      state = "current";
      foundCurrent = true;
    } else if (!foundNext) {
      state = "next";
      foundNext = true;
    } else {
      state = "upcoming";
    }

    const entry: TopicSequenceEntry = { ...raw, state };
    entriesByTopicId.set(raw.topic.id, entry);
    if (state === "current") currentEntry = entry;
    if (state === "next") nextEntry = entry;
  }

  return {
    entriesByTopicId,
    phaseSummaries,
    currentEntry,
    nextEntry,
  };
}

export function sequenceBadgeLabel(state: TopicSequenceState): string {
  switch (state) {
    case "completed":
      return "Completed";
    case "current":
      return "Current";
    case "next":
      return "Next";
    case "upcoming":
      return "Upcoming";
  }
}

export function getPhaseProblems(
  phase: DSAPhase,
  problemsById: Map<number, DSAProblem>,
): DSAProblem[] {
  return phase.problemIds
    .map((id) => problemsById.get(id))
    .filter((problem): problem is DSAProblem => Boolean(problem));
}
