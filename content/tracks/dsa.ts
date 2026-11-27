import { dsaCurriculum } from "@/content/dsa";
import { trackContentSchema, type TrackContent } from "@/content/schema";

export const dsaTrack: TrackContent = trackContentSchema.parse({
  id: "dsa",
  slug: "dsa",
  title: "DSA & Problem Solving",
  subtitle: "19-phase curriculum from Big-O to Graphs, DP, and 180 curated problems",
  summary:
    "A structured 19-phase Data Structures & Algorithms mastery track with 15-section interactive lessons, algorithm visualizers, Python 3 templates, and 180 curated LeetCode problems.",
  footer: "Master patterns and invariants — not isolated problem solutions.",
  order: 3,
  identityHue: 220,
  sourceTitle: null,
  sourceUrl: null,
  phases: dsaCurriculum.phases.map((phase) => ({
    id: phase.id,
    title: phase.title,
    subtitle: phase.subtitle,
    tip: phase.summary,
    order: phase.order + 1,
    topics: phase.topics.map((topic, index) => ({
      id: topic.id,
      title: topic.title,
      summary: topic.summary,
      durationWeeks: index === 0 ? phase.estimatedWeeks : 0,
      order: topic.order,
      tip: "",
      outcome: null,
      flow: null,
      estimated: true,
      linkedTopicId: null,
      honestyNote: null,
      subtopics: topic.subtopics.map((subtopic) => ({
        id: subtopic.id,
        title: subtopic.title,
        order: subtopic.order,
      })),
      resources: topic.resources.map((resource) => ({
        id: resource.id,
        title: resource.title,
        url: resource.url,
      })),
    })),
  })),
});
