import { z } from "zod";

import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { logDSAProblemAttempt } from "@/lib/dsa/server";
import { RoadmapError } from "@/lib/errors";

const createAttemptSchema = z.object({
  passedAllTests: z.boolean(),
  usedHint: z.boolean().default(false),
  durationMinutes: z.number().int().nonnegative().default(0),
  language: z.string().min(1).optional(),
  complexityNotes: z.string().max(2_000).optional(),
  notes: z.string().max(20_000).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const ownerId = await requireOwnerId();
    const { id } = await context.params;
    const problemId = Number(id);
    if (!Number.isInteger(problemId) || problemId < 1 || problemId > 180) {
      throw new RoadmapError("Invalid problem ID.", 400, "INVALID_PROBLEM_ID");
    }
    const body = await readBody(request, createAttemptSchema);
    return jsonOk(await logDSAProblemAttempt({ ...body, problemId }, ownerId));
  });
}
