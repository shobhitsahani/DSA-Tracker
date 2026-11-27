import { z } from "zod";

/**
 * Interactive visualizer identifiers aligned with the 19 DSA phases (0..18).
 */
export const dsaVisualizerIdSchema = z.enum([
  "complexity-curves",
  "array-hash",
  "two-pointers",
  "sliding-window",
  "prefix-sum",
  "binary-search",
  "sorting-intervals",
  "monotonic-stack",
  "linked-list",
  "binary-tree",
  "bst",
  "heap",
  "backtracking-tree",
  "graph-traversal",
  "union-find-topo",
  "greedy",
  "dp-1d",
  "dp-2d",
  "trie-bit-shortest-path",
]);

export type DSAVisualizerId = z.infer<typeof dsaVisualizerIdSchema>;

export const dsaDifficultySchema = z.enum(["Easy", "Medium", "Hard"]);
export type DSADifficulty = z.infer<typeof dsaDifficultySchema>;

export const dsaResourceKindSchema = z.enum([
  "leetcode",
  "python_docs",
  "cp_algorithms",
  "neetcode",
  "gfg",
  "mit_ocw",
  "article",
  "video",
]);
export type DSAResourceKind = z.infer<typeof dsaResourceKindSchema>;

export const dsaResourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  url: z.url(),
  kind: dsaResourceKindSchema,
  source: z.string().min(1).optional(),
});
export type DSAResource = z.infer<typeof dsaResourceSchema>;

export const dsaSubtopicSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  order: z.number().int().positive(),
  summary: z.string().min(1).optional(),
});
export type DSASubtopic = z.infer<typeof dsaSubtopicSchema>;

export const dsaTopicSchema = z.object({
  id: z.string().min(1),
  phaseId: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  order: z.number().int().positive(),
  subtopics: z.array(dsaSubtopicSchema).min(1),
  resources: z.array(dsaResourceSchema).default([]),
  estimatedMinutes: z.number().int().positive().optional(),
  visualizerId: dsaVisualizerIdSchema.optional(),
});
export type DSATopic = z.infer<typeof dsaTopicSchema>;

export const dsaLessonSectionsSchema = z.object({
  /** 1. High-level mental model and intuition. */
  overview: z.string().min(1),
  /** 2. Prior concepts required before starting. */
  prerequisites: z.array(z.string().min(1)),
  /** 3. Problem cues and signals that indicate this pattern. */
  whenToUse: z.array(z.string().min(1)).min(1),
  /** 4. Signals that indicate another pattern is needed. */
  whenNotToUse: z.array(z.string().min(1)).min(1),
  /** 5. Loop/state invariants that guarantee correctness. */
  coreInvariants: z.array(z.string().min(1)).min(1),
  /** 6. Step-by-step concrete dry-run walkthrough. */
  visualWalkthrough: z.string().min(1),
  /** 7. Idiomatic Python 3 reference template. */
  pythonTemplate: z.string().min(1),
  /** 8. Line-by-line annotations for the template. */
  templateAnnotations: z
    .array(
      z.object({
        line: z.string().min(1),
        explanation: z.string().min(1),
      }),
    )
    .min(1),
  /** 9. Time and space complexity breakdown. */
  complexityAnalysis: z.object({
    time: z.string().min(1),
    space: z.string().min(1),
    explanation: z.string().min(1),
  }),
  /** 10. Common variations of the core pattern. */
  variants: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().min(1),
        exampleProblemId: z.number().int().min(1).max(180).nullable().default(null),
      }),
    )
    .min(1),
  /** 11. Boundary inputs and tricky edge cases. */
  edgeCases: z.array(z.string().min(1)).min(1),
  /** 12. Frequent implementation bugs and their fixes. */
  commonMistakes: z
    .array(
      z.object({
        mistake: z.string().min(1),
        fix: z.string().min(1),
      }),
    )
    .min(1),
  /** 13. Communication and dry-run tips for interviews. */
  interviewTips: z.array(z.string().min(1)).min(1),
  /** 14. How the lesson connects to the phase's practice problems. */
  practiceBridge: z.string().min(1),
  /** 15. Concise cheat-sheet takeaways. */
  summaryTakeaways: z.array(z.string().min(1)).min(1),
});
export type DSALessonSections = z.infer<typeof dsaLessonSectionsSchema>;

export const dsaLessonSchema = z.object({
  id: z.string().min(1),
  phaseId: z.string().min(1),
  title: z.string().min(1),
  visualizerId: dsaVisualizerIdSchema,
  estimatedMinutes: z.number().int().positive(),
  sections: dsaLessonSectionsSchema,
});
export type DSALesson = z.infer<typeof dsaLessonSchema>;

export const dsaProblemSchema = z.object({
  id: z.number().int().min(1).max(180),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Problem slug must be kebab-case."),
  title: z.string().min(1),
  phaseOrder: z.number().int().min(1).max(18),
  orderInPhase: z.number().int().min(1).max(10),
  url: z.url(),
  difficulty: dsaDifficultySchema,
  isPremium: z.boolean().default(false),
  pattern: z.string().min(1),
  subPattern: z.string().min(1).optional(),
  optimalTime: z.string().min(1),
  optimalSpace: z.string().min(1),
  hints: z.array(z.string().min(1)).default([]),
  keyInsight: z.string().min(1),
  approachSteps: z.array(z.string().min(1)).min(1),
  relatedProblemIds: z.array(z.number().int().min(1).max(180)).default([]),
  resources: z.array(dsaResourceSchema).default([]),
});
export type DSAProblem = z.infer<typeof dsaProblemSchema>;

export const dsaPhaseSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(0).max(18),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  summary: z.string().min(1),
  estimatedWeeks: z.number().int().nonnegative(),
  visualizerId: dsaVisualizerIdSchema,
  lesson: dsaLessonSchema,
  topics: z.array(dsaTopicSchema).min(1),
  problemIds: z.array(z.number().int().min(1).max(180)),
  resources: z.array(dsaResourceSchema).default([]),
});
export type DSAPhase = z.infer<typeof dsaPhaseSchema>;

export const dsaCurriculumSchema = z
  .object({
    version: z.literal(1),
    phases: z.array(dsaPhaseSchema).length(19),
    problems: z.array(dsaProblemSchema).length(180),
  })
  .superRefine((curriculum, ctx) => {
    const phaseOrders = new Set<number>();
    const phaseIds = new Set<string>();

    for (const [index, phase] of curriculum.phases.entries()) {
      if (phaseOrders.has(phase.order)) {
        ctx.addIssue({
          code: "custom",
          path: ["phases", index, "order"],
          message: `Duplicate phase order: ${phase.order}`,
        });
      }
      phaseOrders.add(phase.order);

      if (phaseIds.has(phase.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["phases", index, "id"],
          message: `Duplicate phase id: ${phase.id}`,
        });
      }
      phaseIds.add(phase.id);

      const expectedCount = phase.order === 0 ? 0 : 10;
      if (phase.problemIds.length !== expectedCount) {
        ctx.addIssue({
          code: "custom",
          path: ["phases", index, "problemIds"],
          message: `Phase ${phase.order} must reference ${expectedCount} problems.`,
        });
      }
    }

    const problemIds = new Set<number>();
    const problemSlugs = new Set<string>();
    const problemUrls = new Set<string>();

    for (const [index, problem] of curriculum.problems.entries()) {
      if (problemIds.has(problem.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["problems", index, "id"],
          message: `Duplicate problem id: ${problem.id}`,
        });
      }
      problemIds.add(problem.id);

      if (problemSlugs.has(problem.slug)) {
        ctx.addIssue({
          code: "custom",
          path: ["problems", index, "slug"],
          message: `Duplicate problem slug: ${problem.slug}`,
        });
      }
      problemSlugs.add(problem.slug);

      if (problemUrls.has(problem.url)) {
        ctx.addIssue({
          code: "custom",
          path: ["problems", index, "url"],
          message: `Duplicate problem url: ${problem.url}`,
        });
      }
      problemUrls.add(problem.url);
    }
  });

export type DSACurriculum = z.infer<typeof dsaCurriculumSchema>;
