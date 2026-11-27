import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { updateDSAStudyGoals } from "@/lib/dsa/server";
import { studyGoalSettingsSchema } from "@/types/dsa";

const patchStudyGoalsSchema = studyGoalSettingsSchema.partial();

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const body = await readBody(request, patchStudyGoalsSchema);
    return jsonOk(await updateDSAStudyGoals(body));
  });
}
