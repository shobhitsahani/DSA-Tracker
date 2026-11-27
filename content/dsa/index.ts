import { dsaPhases0To6, dsaProblems1To60 } from "./phases-0-to-6";
import { dsaPhases7To12, dsaProblems61To120 } from "./phases-7-to-12";
import { dsaPhases13To18, dsaProblems121To180 } from "./phases-13-to-18";
import {
  dsaCurriculumSchema,
  type DSACurriculum,
  type DSALesson,
  type DSAPhase,
  type DSAProblem,
  type DSATopic,
} from "./schema";

export const dsaCurriculum: DSACurriculum = dsaCurriculumSchema.parse({
  version: 1,
  phases: [...dsaPhases0To6, ...dsaPhases7To12, ...dsaPhases13To18],
  problems: [...dsaProblems1To60, ...dsaProblems61To120, ...dsaProblems121To180],
});

function slugifyTopicTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const dsaPhaseById = new Map<string, DSAPhase>(
  dsaCurriculum.phases.map((phase) => [phase.id, phase]),
);

export const dsaLessonById = new Map<string, DSALesson>(
  dsaCurriculum.phases.map((phase) => [phase.lesson.id, phase.lesson]),
);

const allTopics: DSATopic[] = dsaCurriculum.phases.flatMap((phase) => phase.topics);

export const dsaTopicById = new Map<string, DSATopic>(
  allTopics.map((topic) => [topic.id, topic]),
);

export const dsaTopicBySlug = new Map<string, DSATopic>(
  allTopics.flatMap((topic) => [
    [slugifyTopicTitle(topic.title), topic] as const,
    [topic.id, topic] as const,
  ]),
);

export const dsaProblemById = new Map<number, DSAProblem>(
  dsaCurriculum.problems.map((problem) => [problem.id, problem]),
);

export const dsaProblemBySlug = new Map<string, DSAProblem>(
  dsaCurriculum.problems.map((problem) => [problem.slug, problem]),
);

export function getDSAPhaseById(id: string): DSAPhase | null {
  return dsaPhaseById.get(id) ?? null;
}

export function getDSALessonById(id: string): DSALesson | null {
  return dsaLessonById.get(id) ?? null;
}

export function getDSATopicById(id: string): DSATopic | null {
  return dsaTopicById.get(id) ?? null;
}

export function getDSATopicBySlug(slug: string): DSATopic | null {
  return dsaTopicBySlug.get(slug) ?? null;
}

export function getDSAProblemById(id: number): DSAProblem | null {
  return dsaProblemById.get(id) ?? null;
}

export function getDSAProblemBySlug(slug: string): DSAProblem | null {
  return dsaProblemBySlug.get(slug) ?? null;
}

export * from "./schema";
