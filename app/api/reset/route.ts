import { handleRoute, jsonOk, readTrackSlug } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { resetProgress } from "@/lib/roadmap-server";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const ownerId = await requireOwnerId();
    return jsonOk(await resetProgress(readTrackSlug(request), ownerId));
  });
}
