import { notFound } from "next/navigation";

import { TopicLessonView } from "@/components/dsa/topic-lesson-view";
import {
  dsaCurriculum,
  getDSAPhaseById,
  getDSATopicById,
  getDSATopicBySlug,
} from "@/content/dsa";

type TopicPageProps = {
  params: Promise<{ topicId: string }>;
};

export default async function DSATopicPage({ params }: TopicPageProps) {
  const { topicId } = await params;

  const directTopic = getDSATopicById(topicId) ?? getDSATopicBySlug(topicId);
  const fallbackPhase = !directTopic
    ? dsaCurriculum.phases.find(
        (phase) => phase.id === topicId || phase.lesson.id === topicId,
      ) ?? null
    : null;

  const topic = directTopic ?? fallbackPhase?.topics[0] ?? null;
  const phase = topic ? getDSAPhaseById(topic.phaseId) : null;

  if (!topic || !phase) {
    notFound();
  }

  return <TopicLessonView phase={phase} topic={topic} />;
}
