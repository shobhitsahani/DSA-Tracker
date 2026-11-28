import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { updateDSAStudyGoals } from "@/lib/dsa/server";
import { studyGoalSettingsSchema } from "@/types/dsa";

const patchStudyGoalsSchema = studyGoalSettingsSchema.partial();

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const ownerId = await requireOwnerId();
    const body = await readBody(request, patchStudyGoalsSchema);
    return jsonOk(await updateDSAStudyGoals(body, ownerId));
  });
}
