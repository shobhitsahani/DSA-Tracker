import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";

import { trackContents } from "@/content/tracks";
import { RoadmapError } from "@/lib/errors";
import { getOwnerId } from "@/lib/owner";
import { deriveTopicStatus, roadmapProgress } from "@/lib/progress";
import {
  activityKindSchema,
  topicStatusSchema,
  type Activity,
  type PhaseWithTopics,
  type ProgressFile,
  type RoadmapSnapshot,
  type Topic,
  type TopicStatus,
  type TrackSummary,
} from "@/types/roadmap";

const localTopicStateSchema = z.object({
  status: topicStatusSchema,
  notes: z.string(),
  updatedAt: z.string(),
});

const localActivitySchema = z.object({
  id: z.number().int(),
  kind: activityKindSchema,
  topicId: z.string().nullable(),
  subtopicId: z.string().nullable(),
  createdAt: z.string(),
});

const localOwnerStateSchema = z.object({
  topics: z.record(z.string(), localTopicStateSchema).default({}),
  subtopics: z.record(z.string(), z.boolean()).default({}),
  trackSettings: z
    .record(z.string(), z.object({ startDate: z.string().nullable(), updatedAt: z.string() }))
    .default({}),
  activity: z.array(localActivitySchema).default([]),
  nextActivityId: z.number().int().positive().default(1),
});

const localRoadmapStoreSchema = z.object({
  owners: z.record(z.string(), localOwnerStateSchema).default({}),
});

type LocalOwnerState = z.infer<typeof localOwnerStateSchema>;
type LocalRoadmapStore = z.infer<typeof localRoadmapStoreSchema>;

function getRoadmapStorePath(): string {
  return (
    process.env.ROADMAP_STORE_PATH?.trim() || join(process.cwd(), ".data", "roadmap-store.json")
  );
}

const queues = new Map<string, Promise<unknown>>();

function enqueue<T>(storePath: string, task: () => Promise<T>): Promise<T> {
  const prev = queues.get(storePath) ?? Promise.resolve();
  const next = prev.then(task, task);
  queues.set(
    storePath,
    next.then(
      () => undefined,
      () => undefined,
    ),
  );
  return next;
}

async function readStore(storePath: string): Promise<LocalRoadmapStore> {
  try {
    const raw = await readFile(storePath, "utf8");
    const parsed = localRoadmapStoreSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
    return { owners: {} };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return { owners: {} };
    }
    throw error;
  }
}

async function writeStore(storePath: string, store: LocalRoadmapStore): Promise<void> {
  await mkdir(dirname(storePath), { recursive: true });
  const tempPath = `${storePath}.tmp-${process.pid}-${randomUUID()}`;
  try {
    await writeFile(tempPath, JSON.stringify(store, null, 2), "utf8");
    await rename(tempPath, storePath);
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

function getOwnerState(store: LocalRoadmapStore, ownerId: string): LocalOwnerState {
  return (
    store.owners[ownerId] ?? {
      topics: {},
      subtopics: {},
      trackSettings: {},
      activity: [],
      nextActivityId: 1,
    }
  );
}

function buildSnapshotFromLocal(
  ownerState: LocalOwnerState,
  trackSlug: string,
): RoadmapSnapshot {
  const sortedTracks = [...trackContents].sort((a, b) => a.order - b.order);
  const track = sortedTracks.find((item) => item.slug === trackSlug);
  if (!track) {
    throw new RoadmapError(`Unknown track "${trackSlug}".`, 404, "TRACK_NOT_FOUND");
  }

  const allTopics = sortedTracks.flatMap((t) => t.phases.flatMap((p) => p.topics));

  const derivedStatus = new Map<string, TopicStatus>();
  for (const topic of allTopics) {
    if (topic.linkedTopicId) continue;
    if (topic.subtopics.length > 0) {
      derivedStatus.set(
        topic.id,
        deriveTopicStatus(
          topic.subtopics.map((sub) => ({ done: ownerState.subtopics[sub.id] ?? false })),
        ),
      );
    } else {
      derivedStatus.set(topic.id, ownerState.topics[topic.id]?.status ?? "not_started");
    }
  }

  const resolvedStatus = new Map<string, TopicStatus>();
  const mirrored = new Set<string>();
  for (const topic of allTopics) {
    if (!topic.linkedTopicId) {
      resolvedStatus.set(topic.id, derivedStatus.get(topic.id) ?? "not_started");
      continue;
    }
    const override = ownerState.topics[topic.id];
    if (override && override.status !== "not_started") {
      resolvedStatus.set(topic.id, override.status);
      continue;
    }
    mirrored.add(topic.id);
    resolvedStatus.set(topic.id, derivedStatus.get(topic.linkedTopicId) ?? "not_started");
  }

  const buildPhases = (targetTrackId: string): PhaseWithTopics[] => {
    const targetTrack = sortedTracks.find((t) => t.id === targetTrackId);
    if (!targetTrack) return [];
    return [...targetTrack.phases]
      .sort((a, b) => a.order - b.order)
      .map((phase) => ({
        id: phase.id,
        trackId: targetTrack.id,
        title: phase.title,
        subtitle: phase.subtitle,
        tip: phase.tip,
        order: phase.order,
        topics: [...phase.topics]
          .sort((a, b) => a.order - b.order)
          .map<Topic>((topic) => ({
            id: topic.id,
            phaseId: phase.id,
            title: topic.title,
            summary: topic.summary,
            durationWeeks: topic.durationWeeks,
            order: topic.order,
            tip: topic.tip,
            outcome: topic.outcome,
            flow: topic.flow,
            estimated: topic.estimated,
            linkedTopicId: topic.linkedTopicId,
            honestyNote: topic.honestyNote,
            status: resolvedStatus.get(topic.id) ?? "not_started",
            notes: ownerState.topics[topic.id]?.notes ?? "",
            mirrored: mirrored.has(topic.id),
            subtopics: [...topic.subtopics]
              .sort((a, b) => a.order - b.order)
              .map((sub) => ({
                id: sub.id,
                topicId: topic.id,
                title: sub.title,
                done: ownerState.subtopics[sub.id] ?? false,
                order: sub.order,
              })),
            resources: topic.resources.map((res) => ({
              id: res.id,
              topicId: topic.id,
              title: res.title,
              url: res.url,
            })),
          })),
      }));
  };

  const trackSummaries: TrackSummary[] = sortedTracks.map((item) => {
    const progress = roadmapProgress(buildPhases(item.id));
    return {
      id: item.id,
      slug: item.slug,
      title: item.title,
      identityHue: item.identityHue,
      percent: progress.percent,
      completedWeeks: progress.completedWeeks,
      totalWeeks: progress.totalWeeks,
      completedTopics: progress.completedTopics,
      totalTopics: progress.totalTopics,
    };
  });

  const phasesForTrack = buildPhases(track.id);
  const topicIdsInTrack = new Set(
    phasesForTrack.flatMap((phase) => phase.topics.map((topic) => topic.id)),
  );
  const trackSettingsRow = ownerState.trackSettings[track.id];

  const trackActivity: Activity[] = [...ownerState.activity]
    .filter((entry) => entry.topicId !== null && topicIdsInTrack.has(entry.topicId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    track: {
      id: track.id,
      slug: track.slug,
      title: track.title,
      subtitle: track.subtitle,
      summary: track.summary,
      footer: track.footer,
      order: track.order,
      identityHue: track.identityHue,
      sourceTitle: track.sourceTitle,
      sourceUrl: track.sourceUrl,
    },
    tracks: trackSummaries,
    phases: phasesForTrack,
    settings: {
      trackId: track.id,
      startDate: trackSettingsRow?.startDate ?? null,
      updatedAt: trackSettingsRow?.updatedAt ?? new Date().toISOString(),
    },
    activity: trackActivity,
  };
}

function findTopicContext(topicId: string) {
  for (const track of trackContents) {
    for (const phase of track.phases) {
      const topic = phase.topics.find((t) => t.id === topicId);
      if (topic) return { track, phase, topic };
    }
  }
  return null;
}

function findSubtopicContext(subtopicId: string) {
  for (const track of trackContents) {
    for (const phase of track.phases) {
      for (const topic of phase.topics) {
        const subtopic = topic.subtopics.find((s) => s.id === subtopicId);
        if (subtopic) return { track, phase, topic, subtopic };
      }
    }
  }
  return null;
}

export async function getLocalRoadmapSnapshot(trackSlug = "backend"): Promise<RoadmapSnapshot> {
  const storePath = getRoadmapStorePath();
  const ownerId = getOwnerId();
  return enqueue(storePath, async () => {
    const store = await readStore(storePath);
    return buildSnapshotFromLocal(getOwnerState(store, ownerId), trackSlug);
  });
}

export async function setLocalSubtopicDone(subtopicId: string, done: boolean) {
  const ctx = findSubtopicContext(subtopicId);
  if (!ctx) {
    throw new RoadmapError("Subtopic not found.", 404, "NOT_FOUND");
  }
  const storePath = getRoadmapStorePath();
  const ownerId = getOwnerId();

  return enqueue(storePath, async () => {
    const store = await readStore(storePath);
    const ownerState = getOwnerState(store, ownerId);

    const previousStatus = deriveTopicStatus(
      ctx.topic.subtopics.map((s) => ({ done: ownerState.subtopics[s.id] ?? false })),
    );
    ownerState.subtopics[subtopicId] = done;
    const nextStatus = deriveTopicStatus(
      ctx.topic.subtopics.map((s) => ({ done: ownerState.subtopics[s.id] ?? false })),
    );

    const nowIso = new Date().toISOString();
    const existingTopic = ownerState.topics[ctx.topic.id];
    ownerState.topics[ctx.topic.id] = {
      status: nextStatus,
      notes: existingTopic?.notes ?? "",
      updatedAt: nowIso,
    };

    ownerState.activity.push({
      id: ownerState.nextActivityId++,
      kind: done ? "subtopic_checked" : "subtopic_unchecked",
      topicId: ctx.topic.id,
      subtopicId: ctx.subtopic.id,
      createdAt: nowIso,
    });

    if (nextStatus === "done" && previousStatus !== "done") {
      ownerState.activity.push({
        id: ownerState.nextActivityId++,
        kind: "topic_completed",
        topicId: ctx.topic.id,
        subtopicId: null,
        createdAt: nowIso,
      });
    } else if (nextStatus !== "done" && previousStatus === "done") {
      ownerState.activity.push({
        id: ownerState.nextActivityId++,
        kind: "topic_reopened",
        topicId: ctx.topic.id,
        subtopicId: null,
        createdAt: nowIso,
      });
    }

    store.owners[ownerId] = ownerState;
    await writeStore(storePath, store);
    return buildSnapshotFromLocal(ownerState, ctx.track.slug);
  });
}

export async function updateLocalTopicState(
  topicId: string,
  input: { notes?: string; status?: TopicStatus; clearOverride?: boolean },
) {
  const ctx = findTopicContext(topicId);
  if (!ctx) {
    throw new RoadmapError("Topic not found.", 404, "NOT_FOUND");
  }
  const storePath = getRoadmapStorePath();
  const ownerId = getOwnerId();

  return enqueue(storePath, async () => {
    const store = await readStore(storePath);
    const ownerState = getOwnerState(store, ownerId);
    const existing = ownerState.topics[topicId];
    const nextStatus = input.clearOverride
      ? "not_started"
      : (input.status ?? existing?.status ?? "not_started");

    ownerState.topics[topicId] = {
      status: nextStatus,
      notes: input.notes !== undefined ? input.notes : (existing?.notes ?? ""),
      updatedAt: new Date().toISOString(),
    };

    store.owners[ownerId] = ownerState;
    await writeStore(storePath, store);
    return buildSnapshotFromLocal(ownerState, ctx.track.slug);
  });
}

export async function setLocalStartDate(trackSlug: string, startDate: string | null) {
  const track = trackContents.find((t) => t.slug === trackSlug);
  if (!track) {
    throw new RoadmapError(`Unknown track "${trackSlug}".`, 404, "TRACK_NOT_FOUND");
  }
  const storePath = getRoadmapStorePath();
  const ownerId = getOwnerId();

  return enqueue(storePath, async () => {
    const store = await readStore(storePath);
    const ownerState = getOwnerState(store, ownerId);
    ownerState.trackSettings[track.id] = {
      startDate,
      updatedAt: new Date().toISOString(),
    };
    store.owners[ownerId] = ownerState;
    await writeStore(storePath, store);
    return buildSnapshotFromLocal(ownerState, track.slug);
  });
}

export async function resetLocalProgress(trackSlug: string) {
  const track = trackContents.find((t) => t.slug === trackSlug);
  if (!track) {
    throw new RoadmapError(`Unknown track "${trackSlug}".`, 404, "TRACK_NOT_FOUND");
  }
  const storePath = getRoadmapStorePath();
  const ownerId = getOwnerId();

  const topicIds = new Set(track.phases.flatMap((p) => p.topics.map((t) => t.id)));
  const subtopicIds = new Set(
    track.phases.flatMap((p) => p.topics.flatMap((t) => t.subtopics.map((s) => s.id))),
  );

  return enqueue(storePath, async () => {
    const store = await readStore(storePath);
    const ownerState = getOwnerState(store, ownerId);

    for (const id of topicIds) delete ownerState.topics[id];
    for (const id of subtopicIds) delete ownerState.subtopics[id];
    ownerState.activity = ownerState.activity.filter(
      (entry) => entry.topicId === null || !topicIds.has(entry.topicId),
    );
    ownerState.trackSettings[track.id] = {
      startDate: null,
      updatedAt: new Date().toISOString(),
    };

    store.owners[ownerId] = ownerState;
    await writeStore(storePath, store);
    return buildSnapshotFromLocal(ownerState, track.slug);
  });
}

export async function importLocalProgress(file: ProgressFile["data"]) {
  const track = trackContents.find((t) => t.slug === file.trackSlug);
  if (!track) {
    throw new RoadmapError(`Unknown track "${file.trackSlug}".`, 404, "TRACK_NOT_FOUND");
  }

  const allTopics = track.phases.flatMap((p) => p.topics);
  const knownTopicIds = new Set(allTopics.map((t) => t.id));
  const knownSubtopicIds = new Set(allTopics.flatMap((t) => t.subtopics.map((s) => s.id)));
  const importedTopicIds = new Set(file.topics.map((t) => t.id));
  const importedSubtopicIds = new Set(file.subtopics.map((s) => s.id));

  if (
    importedTopicIds.size !== file.topics.length ||
    [...importedTopicIds].some((id) => !knownTopicIds.has(id))
  ) {
    throw new RoadmapError(
      "The import does not match this track's topic list.",
      400,
      "INVALID_IMPORT",
    );
  }

  if (
    importedSubtopicIds.size !== file.subtopics.length ||
    [...importedSubtopicIds].some((id) => !knownSubtopicIds.has(id))
  ) {
    throw new RoadmapError(
      "The import does not match this track's subtopic list.",
      400,
      "INVALID_IMPORT",
    );
  }

  const storePath = getRoadmapStorePath();
  const ownerId = getOwnerId();

  return enqueue(storePath, async () => {
    const store = await readStore(storePath);
    const ownerState = getOwnerState(store, ownerId);
    const nowIso = new Date().toISOString();

    for (const sub of file.subtopics) {
      ownerState.subtopics[sub.id] = sub.done;
    }

    const topicBySubtopic = new Map<string, string>();
    for (const topic of allTopics) {
      for (const sub of topic.subtopics) {
        topicBySubtopic.set(sub.id, topic.id);
      }
    }

    const doneByTopic = new Map<string, boolean[]>();
    for (const topic of allTopics) doneByTopic.set(topic.id, []);
    for (const sub of file.subtopics) {
      const tid = topicBySubtopic.get(sub.id);
      if (tid) doneByTopic.get(tid)?.push(sub.done);
    }

    for (const topic of file.topics) {
      const states = doneByTopic.get(topic.id) ?? [];
      const status =
        states.length > 0
          ? deriveTopicStatus(states.map((done) => ({ done })))
          : topic.status;
      ownerState.topics[topic.id] = {
        status,
        notes: topic.notes,
        updatedAt: nowIso,
      };
    }

    ownerState.activity = ownerState.activity.filter(
      (entry) => entry.topicId === null || !knownTopicIds.has(entry.topicId),
    );
    for (const entry of file.activity) {
      ownerState.activity.push({
        id: ownerState.nextActivityId++,
        kind: entry.kind,
        topicId: entry.topicId,
        subtopicId: entry.subtopicId,
        createdAt: entry.createdAt,
      });
    }

    ownerState.trackSettings[track.id] = {
      startDate: file.startDate,
      updatedAt: nowIso,
    };

    store.owners[ownerId] = ownerState;
    await writeStore(storePath, store);
    return buildSnapshotFromLocal(ownerState, track.slug);
  });
}
