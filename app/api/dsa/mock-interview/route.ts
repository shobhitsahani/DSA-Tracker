import { z } from "zod";

import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { completeDSAMockInterview, createDSAMockInterview } from "@/lib/dsa/server";
import { mockInterviewResultSchema } from "@/types/dsa";

const mockInterviewActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    durationMinutes: z.number().int().positive(),
    problemIds: z.array(z.number().int().min(1).max(180)).min(1),
    notes: z.string().max(20_000).optional(),
  }),
  z.object({
    action: z.literal("complete"),
    sessionId: z.string().min(1),
    results: z.array(mockInterviewResultSchema),
    notes: z.string().max(20_000).optional(),
  }),
]);

export async function POST(request: Request) {
  return handleRoute(async () => {
    const body = await readBody(request, mockInterviewActionSchema);
    if (body.action === "start") {
      return jsonOk(
        await createDSAMockInterview({
          durationMinutes: body.durationMinutes,
          problemIds: body.problemIds,
          notes: body.notes,
        }),
      );
    }
    return jsonOk(
      await completeDSAMockInterview(body.sessionId, {
        results: body.results,
        notes: body.notes,
      }),
    );
  });
}
