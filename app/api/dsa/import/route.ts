import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { importDSABackup } from "@/lib/dsa/server";
import { dsaBackupFileSchema } from "@/types/dsa";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const ownerId = await requireOwnerId();
    const backup = await readBody(request, dsaBackupFileSchema);
    return jsonOk(await importDSABackup(backup, ownerId));
  });
}
