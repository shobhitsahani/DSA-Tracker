import { z } from "zod";

import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { logDSARevisionAttempt } from "@/lib/dsa/server";
import { revisionOutcomeSchema } from "@/types/dsa";

const createRevisionSchema = z.object({
  problemId: z.number().int().min(1).max(180),
  outcome: revisionOutcomeSchema,
  durationMinutes: z.number().int().nonnegative().default(5),
  confidenceScore: z.number().int().min(1).max(5).default(3),
  notes: z.string().max(10_000).optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    const ownerId = await requireOwnerId();
    const body = await readBody(request, createRevisionSchema);
    return jsonOk(await logDSARevisionAttempt(body, ownerId));
  });
}
