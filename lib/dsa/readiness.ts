import type { DSACurriculum, DSAProblem } from "@/content/dsa/schema";
import {
  clampPercent,
  getProblemProgress,
  isIndependentSolve,
  isProblemSolved,
} from "@/lib/dsa/progress";
import type { DSASnapshot } from "@/types/dsa";

export type DSACategoryDefinition = {
  id: string;
  label: string;
  phaseOrders: number[];
};

export const DSA_READINESS_CATEGORIES: ReadonlyArray<DSACategoryDefinition> = [
  { id: "arrays-hashing", label: "Arrays & Hashing", phaseOrders: [1] },
  { id: "two-pointers-window", label: "Two Pointers & Sliding Window", phaseOrders: [2, 3] },
  { id: "prefix-binary-search", label: "Prefix Sum & Binary Search", phaseOrders: [4, 5] },
  { id: "sorting-intervals", label: "Sorting & Intervals", phaseOrders: [6] },
  { id: "stacks-queues", label: "Monotonic Stack & Queues", phaseOrders: [7] },
  { id: "linked-lists", label: "Linked Lists", phaseOrders: [8] },
  { id: "trees-bst", label: "Binary Trees & BST", phaseOrders: [9, 10] },
  { id: "heaps", label: "Heaps & Priority Queues", phaseOrders: [11] },
  { id: "backtracking", label: "Backtracking & Recursion", phaseOrders: [12] },
  { id: "graphs-traversal", label: "Graphs (BFS & DFS)", phaseOrders: [13] },
  { id: "graphs-topo-uf", label: "Topological Sort & Union-Find", phaseOrders: [14] },
  { id: "greedy-dp", label: "Greedy & Dynamic Programming", phaseOrders: [15, 16, 17] },
  { id: "tries-bits-paths", label: "Tries, Bits & Shortest Paths", phaseOrders: [18] },
];

export type DSACategoryReadiness = {
  id: string;
  label: string;
  totalProblems: number;
  solvedProblems: number;
  independentProblems: number;
  score: number;
  isWeak: boolean;
};

export type DSAInterviewMilestone = {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
  progressPercent: number;
};

export type DSAReadinessBreakdown = {
  independentSolveScore: number;
  revisionSuccessScore: number;
  topicCoverageScore: number;
  difficultyBalanceScore: number;
  mockPerformanceScore: number;
};

export type DSAReadinessReport = {
  overallScore: number;
  band: "early" | "building" | "interview_ready" | "strong";
  categories: DSACategoryReadiness[];
  weakAreas: DSACategoryReadiness[];
  milestones: DSAInterviewMilestone[];
  breakdown: DSAReadinessBreakdown;
};

function scoreCategory(
  category: DSACategoryDefinition,
  problems: ReadonlyArray<DSAProblem>,
  snapshot: DSASnapshot,
): DSACategoryReadiness {
  const phaseSet = new Set(category.phaseOrders);
  const catProblems = problems.filter((p) => phaseSet.has(p.phaseOrder));
  let solvedProblems = 0;
  let independentProblems = 0;
  let weightedPoints = 0;

  for (const problem of catProblems) {
    const progress = getProblemProgress(snapshot, problem.id);
    if (progress.status === "mastered") {
      solvedProblems += 1;
      independentProblems += 1;
      weightedPoints += 1.0;
    } else if (progress.status === "solved_clean") {
      solvedProblems += 1;
      independentProblems += 1;
      weightedPoints += 0.9;
    } else if (progress.status === "solved_with_help") {
      solvedProblems += 1;
      weightedPoints += 0.45;
    } else if (progress.status === "attempted") {
      weightedPoints += 0.1;
    }
  }

  const totalProblems = catProblems.length;
  const score = totalProblems > 0 ? clampPercent((weightedPoints / totalProblems) * 100) : 0;

  return {
    id: category.id,
    label: category.label,
    totalProblems,
    solvedProblems,
    independentProblems,
    score,
    isWeak: totalProblems > 0 && score < 50,
  };
}

export function calculateDSAReadiness(
  curriculum: DSACurriculum,
  snapshot: DSASnapshot,
): DSAReadinessReport {
  const problems = curriculum.problems;
  const categories = DSA_READINESS_CATEGORIES.map((cat) =>
    scoreCategory(cat, problems, snapshot),
  );

  // 1. Independent solve score (0..100, weight 35%)
  let independentCount = 0;
  let helpedCount = 0;
  const mediumHardProblems = problems.filter((p) => p.difficulty !== "Easy");
  let mediumHardIndependent = 0;

  for (const p of problems) {
    const prog = getProblemProgress(snapshot, p.id);
    if (isIndependentSolve(prog.status)) {
      independentCount += 1;
      if (p.difficulty !== "Easy") mediumHardIndependent += 1;
    } else if (isProblemSolved(prog.status)) {
      helpedCount += 1;
    }
  }

  const independentRatio =
    problems.length > 0 ? (independentCount + helpedCount * 0.35) / problems.length : 0;
  const independentSolveScore = clampPercent(independentRatio * 100);

  // 2. Revision success score (0..100, weight 20%)
  const revisions = snapshot.revisionAttempts;
  let revisionSuccessScore = 0;
  if (revisions.length > 0) {
    const revPoints = revisions.reduce((sum, rev) => {
      if (rev.outcome === "easy") return sum + 1.0;
      if (rev.outcome === "good") return sum + 0.85;
      if (rev.outcome === "hard") return sum + 0.5;
      return sum + 0.1;
    }, 0);
    revisionSuccessScore = clampPercent((revPoints / revisions.length) * 100);
  }

  // 3. Topic coverage score across 13 categories (0..100, weight 20%)
  const activeCategories = categories.filter((c) => c.totalProblems > 0);
  const coveredCategories = activeCategories.filter((c) => c.solvedProblems > 0).length;
  const topicCoverageScore =
    activeCategories.length > 0
      ? clampPercent((coveredCategories / activeCategories.length) * 100)
      : 0;

  // 4. Difficulty balance score (0..100, weight 15%) — rewards Medium + Hard independent solves
  const difficultyBalanceScore =
    mediumHardProblems.length > 0
      ? clampPercent((mediumHardIndependent / mediumHardProblems.length) * 100)
      : 0;

  // 5. Mock interview performance score (0..100, weight 10%)
  const completedMocks = snapshot.mockInterviews.filter(
    (m) => m.completedAt !== null && m.overallScore !== null,
  );
  const mockPerformanceScore =
    completedMocks.length > 0
      ? clampPercent(
          completedMocks.reduce((sum, m) => sum + (m.overallScore ?? 0), 0) /
            completedMocks.length,
        )
      : 0;

  const overallScore = clampPercent(
    independentSolveScore * 0.35 +
      revisionSuccessScore * 0.2 +
      topicCoverageScore * 0.2 +
      difficultyBalanceScore * 0.15 +
      mockPerformanceScore * 0.1,
  );

  const band: DSAReadinessReport["band"] =
    overallScore >= 80
      ? "strong"
      : overallScore >= 60
        ? "interview_ready"
        : overallScore >= 30
          ? "building"
          : "early";

  const weakAreas = [...categories]
    .filter((c) => c.isWeak)
    .sort((a, b) => a.score - b.score);

  const lessonPhase0Completed =
    curriculum.phases[0] && snapshot.lessons[curriculum.phases[0].lesson.id]?.completed === true;
  const coreLinearSolved = categories
    .filter((c) => ["arrays-hashing", "two-pointers-window", "prefix-binary-search"].includes(c.id))
    .reduce((s, c) => s + c.independentProblems, 0);
  const treesHeapsSolved = categories
    .filter((c) => ["trees-bst", "heaps"].includes(c.id))
    .reduce((s, c) => s + c.independentProblems, 0);
  const graphsSolved = categories
    .filter((c) => ["graphs-traversal", "graphs-topo-uf", "backtracking"].includes(c.id))
    .reduce((s, c) => s + c.independentProblems, 0);
  const dpTriesSolved = categories
    .filter((c) => ["greedy-dp", "tries-bits-paths"].includes(c.id))
    .reduce((s, c) => s + c.independentProblems, 0);

  const milestones: DSAInterviewMilestone[] = [
    {
      id: "complexity-foundations",
      title: "Complexity & Foundations",
      description: "Complete Phase 0 complexity lesson and solve 5 foundational problems.",
      achieved: Boolean(lessonPhase0Completed) && independentCount >= 5,
      progressPercent: clampPercent(
        ((lessonPhase0Completed ? 50 : 0) + Math.min(5, independentCount) * 10),
      ),
    },
    {
      id: "linear-patterns",
      title: "Linear Pattern Fluency",
      description: "Solve 20 Arrays, Two Pointers, Window, and Binary Search problems cleanly.",
      achieved: coreLinearSolved >= 20,
      progressPercent: clampPercent((coreLinearSolved / 20) * 100),
    },
    {
      id: "spaced-repetition-habit",
      title: "Spaced Repetition Discipline",
      description: "Complete 10 spaced-repetition reviews with >= 70% recall score.",
      achieved: revisions.length >= 10 && revisionSuccessScore >= 70,
      progressPercent: clampPercent((Math.min(10, revisions.length) / 10) * 100),
    },
    {
      id: "trees-heaps-fluency",
      title: "Trees & Heaps Mastery",
      description: "Solve 15 Binary Tree, BST, and Heap problems independently.",
      achieved: treesHeapsSolved >= 15,
      progressPercent: clampPercent((treesHeapsSolved / 15) * 100),
    },
    {
      id: "graphs-backtracking-fluency",
      title: "Graphs & Backtracking",
      description: "Solve 15 Graph and Backtracking problems independently.",
      achieved: graphsSolved >= 15,
      progressPercent: clampPercent((graphsSolved / 15) * 100),
    },
    {
      id: "dp-advanced-fluency",
      title: "DP & Advanced Patterns",
      description: "Solve 15 Greedy, Dynamic Programming, Trie, or Shortest Path problems cleanly.",
      achieved: dpTriesSolved >= 15,
      progressPercent: clampPercent((dpTriesSolved / 15) * 100),
    },
    {
      id: "mock-interview-ready",
      title: "Mock Interview Ready",
      description: "Complete at least 3 timed mock interviews with >= 70% average score.",
      achieved: completedMocks.length >= 3 && mockPerformanceScore >= 70,
      progressPercent: clampPercent((Math.min(3, completedMocks.length) / 3) * 100),
    },
  ];

  return {
    overallScore,
    band,
    categories,
    weakAreas,
    milestones,
    breakdown: {
      independentSolveScore,
      revisionSuccessScore,
      topicCoverageScore,
      difficultyBalanceScore,
      mockPerformanceScore,
    },
  };
}
