import { handleRoute, jsonOk } from "@/lib/api";
import { resetDSAProgress } from "@/lib/dsa/server";

export async function POST() {
  return handleRoute(async () => jsonOk(await resetDSAProgress()));
}
