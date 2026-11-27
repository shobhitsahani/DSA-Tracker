import { describe, expect, it } from "vitest";

import {
  dsaCurriculum,
  dsaCurriculumSchema,
  getDSALessonById,
  getDSAPhaseById,
  getDSAProblemById,
  getDSAProblemBySlug,
  getDSATopicById,
  getDSATopicBySlug,
} from "@/content/dsa";
import { getTrackContent, trackContents } from "@/content/tracks";
import { trackContentSchema } from "@/content/schema";
import { VISUALIZER_METADATA } from "@/lib/dsa/visualizers";

describe("DSA curriculum content", () => {
  it("validates the full 19-phase, 180-problem curriculum against dsaCurriculumSchema", () => {
    const parsed = dsaCurriculumSchema.safeParse(dsaCurriculum);
    expect(parsed.success).toBe(true);
    expect(dsaCurriculum.phases).toHaveLength(19);
    expect(dsaCurriculum.problems).toHaveLength(180);
  });

  it("orders phases 0 through 18 with unique IDs and valid helper lookups", () => {
    const orders = dsaCurriculum.phases.map((phase) => phase.order);
    expect(orders).toEqual(Array.from({ length: 19 }, (_, idx) => idx));

    const phaseIds = new Set(dsaCurriculum.phases.map((phase) => phase.id));
    expect(phaseIds.size).toBe(19);

    for (const phase of dsaCurriculum.phases) {
      expect(getDSAPhaseById(phase.id)).toBe(phase);
      expect(getDSALessonById(phase.lesson.id)).toBe(phase.lesson);
      expect(VISUALIZER_METADATA[phase.visualizerId]).toBeDefined();
      expect(VISUALIZER_METADATA[phase.lesson.visualizerId]).toBeDefined();
    }
  });

  it("contains exact 180 unique problems (1..180) with unique slugs and LeetCode URLs", () => {
    const ids = dsaCurriculum.problems.map((p) => p.id);
    expect(ids).toEqual(Array.from({ length: 180 }, (_, idx) => idx + 1));

    const slugs = new Set(dsaCurriculum.problems.map((p) => p.slug));
    const urls = new Set(dsaCurriculum.problems.map((p) => p.url));
    expect(slugs.size).toBe(180);
    expect(urls.size).toBe(180);

    for (const problem of dsaCurriculum.problems) {
      expect(problem.url.startsWith("https://leetcode.com/")).toBe(true);
      expect(getDSAProblemById(problem.id)).toBe(problem);
      expect(getDSAProblemBySlug(problem.slug)).toBe(problem);
      for (const relatedId of problem.relatedProblemIds) {
        expect(getDSAProblemById(relatedId)).not.toBeNull();
      }
    }

    expect(dsaCurriculum.phases[0]!.problemIds).toEqual([]);
    for (const phase of dsaCurriculum.phases.slice(1)) {
      expect(phase.problemIds).toHaveLength(10);
      for (const problemId of phase.problemIds) {
        const problem = getDSAProblemById(problemId);
        expect(problem).not.toBeNull();
        expect(problem!.phaseOrder).toBe(phase.order);
      }
    }
  });

  it("provides non-empty 15-section lessons and prerequisite/completion structure for every phase", () => {
    for (const phase of dsaCurriculum.phases) {
      const { sections } = phase.lesson;
      expect(Object.keys(sections)).toHaveLength(15);
      expect(sections.overview.trim().length).toBeGreaterThan(0);
      expect(Array.isArray(sections.prerequisites)).toBe(true);
      if (phase.order > 0) {
        expect(sections.prerequisites.length).toBeGreaterThan(0);
      }
      expect(sections.whenToUse.length).toBeGreaterThan(0);
      expect(sections.whenNotToUse.length).toBeGreaterThan(0);
      expect(sections.coreInvariants.length).toBeGreaterThan(0);
      expect(sections.visualWalkthrough.trim().length).toBeGreaterThan(0);
      expect(sections.pythonTemplate.trim().length).toBeGreaterThan(0);
      expect(sections.templateAnnotations.length).toBeGreaterThan(0);
      expect(sections.complexityAnalysis.time.trim().length).toBeGreaterThan(0);
      expect(sections.complexityAnalysis.space.trim().length).toBeGreaterThan(0);
      expect(sections.complexityAnalysis.explanation.trim().length).toBeGreaterThan(0);
      expect(sections.variants.length).toBeGreaterThan(0);
      expect(sections.edgeCases.length).toBeGreaterThan(0);
      expect(sections.commonMistakes.length).toBeGreaterThan(0);
      expect(sections.interviewTips.length).toBeGreaterThan(0);
      expect(sections.practiceBridge.trim().length).toBeGreaterThan(0);
      expect(sections.summaryTakeaways.length).toBeGreaterThan(0);

      expect(phase.topics.length).toBeGreaterThan(0);
      for (const topic of phase.topics) {
        expect(topic.phaseId).toBe(phase.id);
        expect(topic.subtopics.length).toBeGreaterThan(0);
        expect(getDSATopicById(topic.id)).toBe(topic);
        expect(getDSATopicBySlug(topic.id)).toBe(topic);
      }
    }
  });

  it("includes Phase 0 with 20 foundational subtopics and complexity comparison table", () => {
    const phase0 = getDSAPhaseById("phase-0");
    expect(phase0).not.toBeNull();
    if (!phase0) return;

    const subtopicCount = phase0.topics.reduce((acc, t) => acc + t.subtopics.length, 0);
    expect(subtopicCount).toBe(20);
    expect(phase0.lesson.sections.overview).toContain("Complexity Comparison Table");
    expect(phase0.lesson.sections.overview).toContain("O(1)");
    expect(phase0.lesson.sections.overview).toContain("O(log n)");
    expect(phase0.lesson.sections.overview).toContain("O(n log n)");
  });

  it("includes Kadane's Algorithm dedicated topic, lesson coverage, and visualizer", () => {
    const kadaneTopic = getDSATopicById("p4-topic-kadane");
    expect(kadaneTopic).not.toBeNull();
    if (!kadaneTopic) return;

    expect(kadaneTopic.title).toContain("Kadane");
    expect(kadaneTopic.visualizerId).toBe("greedy");
    expect(VISUALIZER_METADATA[kadaneTopic.visualizerId!].title).toContain("Kadane");

    const phase4 = getDSAPhaseById("phase-4");
    expect(phase4).not.toBeNull();
    expect(phase4!.lesson.title).toContain("Kadane");
    expect(phase4!.lesson.sections.overview).toContain("Kadane");
  });

  it("registers dsaTrack in content/tracks without breaking existing tracks", () => {
    const slugs = trackContents.map((t) => t.slug);
    expect(slugs).toContain("backend");
    expect(slugs).toContain("ai-engineer");
    expect(slugs).toContain("dsa");

    const dsa = getTrackContent("dsa");
    expect(dsa).not.toBeNull();
    expect(trackContentSchema.safeParse(dsa).success).toBe(true);
    expect(dsa!.phases).toHaveLength(19);
  });
});
