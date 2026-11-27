import { handleRoute, jsonOk } from "@/lib/api";
import { getDSASnapshot } from "@/lib/dsa/server";

export async function GET() {
  return handleRoute(async () => jsonOk(await getDSASnapshot()));
}
