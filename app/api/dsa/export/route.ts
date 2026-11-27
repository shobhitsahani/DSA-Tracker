import { handleRoute } from "@/lib/api";
import { exportDSABackup } from "@/lib/dsa/server";

export async function GET() {
  return handleRoute(async () => {
    const backup = await exportDSABackup();
    const date = new Date().toISOString().slice(0, 10);
    return new Response(JSON.stringify(backup, null, 2), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="dsa-tracker-backup-${date}.json"`,
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  });
}
