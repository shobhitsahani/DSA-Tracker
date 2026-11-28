import { z } from "zod";

import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { updateDSALessonProgress } from "@/lib/dsa/server";

const updateLessonSchema = z.object({
  phaseOrder: z.number().int().min(0).max(18),
  action: z.enum(["visit", "toggle_section", "set_completed", "update_notes"]),
  sectionId: z.string().min(1).optional(),
  completed: z.boolean().optional(),
  notes: z.string().max(20_000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const ownerId = await requireOwnerId();
    const { id } = await context.params;
    const body = await readBody(request, updateLessonSchema);
    return jsonOk(await updateDSALessonProgress(id, body, ownerId));
  });
}
