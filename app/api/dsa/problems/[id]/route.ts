import { z } from "zod";

import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { updateDSAProblemMeta } from "@/lib/dsa/server";
import { RoadmapError } from "@/lib/errors";
import { problemStatusSchema } from "@/types/dsa";

const updateProblemMetaSchema = z.object({
  personalNotes: z.string().max(20_000).optional(),
  codeSnippet: z.string().max(50_000).optional(),
  bookmarked: z.boolean().optional(),
  status: problemStatusSchema.optional(),
  nextReviewAt: z.iso.datetime().nullable().optional(),
});

export async function PATCH(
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
    const body = await readBody(request, updateProblemMetaSchema);
    return jsonOk(await updateDSAProblemMeta(problemId, body, ownerId));
  });
}
