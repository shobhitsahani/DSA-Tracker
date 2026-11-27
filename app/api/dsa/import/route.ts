import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { importDSABackup } from "@/lib/dsa/server";
import { dsaBackupFileSchema } from "@/types/dsa";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const backup = await readBody(request, dsaBackupFileSchema);
    return jsonOk(await importDSABackup(backup));
  });
}
