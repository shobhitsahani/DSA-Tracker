import { handleRoute, jsonOk } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { resetDSAProgress } from "@/lib/dsa/server";

export async function POST() {
  return handleRoute(async () => {
    const ownerId = await requireOwnerId();
    return jsonOk(await resetDSAProgress(ownerId));
  });
}
