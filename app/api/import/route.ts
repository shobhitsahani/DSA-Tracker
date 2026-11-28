import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { importProgress } from "@/lib/roadmap-server";
import { progressFileSchema } from "@/types/roadmap";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const ownerId = await requireOwnerId();
    const file = await readBody(request, progressFileSchema);
    return jsonOk(await importProgress(file.data, ownerId));
  });
}
