import { pathToFileURL } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { registerDSAPrompts } from "@/mcp/prompts";
import { registerDSAResources } from "@/mcp/resources";
import {
  bootstrapMCPRuntime,
  redirectConsoleToStderr,
  registerShutdownHandlers,
  type RuntimeOptions,
} from "@/mcp/runtime";
import { registerAllDSATools } from "@/mcp/tools";

/**
 * Builds a fully registered DSA MCP server.
 *
 * In stdio mode the owner comes from `DSA_OWNER_ID`. In hosted mode the caller
 * passes `ownerId` resolved from a verified bearer token.
 */
export function createDSAMcpServer(opts: RuntimeOptions = {}): {
  server: McpServer;
  runtime: ReturnType<typeof bootstrapMCPRuntime>;
} {
  const runtime = bootstrapMCPRuntime(opts);
  const server = new McpServer({
    name: "dsa-tracker",
    version: "0.1.0",
  });

  const getDeps = () => ({
    clock: runtime.clock,
    config: runtime.config,
  });

  registerAllDSATools(server, getDeps);
  registerDSAResources(server, getDeps);
  registerDSAPrompts(server);

  return { server, runtime };
}

function isMainModule(): boolean {
  if (process.env.MCP_STDIO === "1") return true;
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return import.meta.url === pathToFileURL(entry).href;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  // Reserve stdout exclusively for MCP JSON-RPC frames.
  redirectConsoleToStderr();

  const { server } = createDSAMcpServer();
  const transport = new StdioServerTransport();

  registerShutdownHandlers(async () => {
    await server.close();
  });

  await server.connect(transport);
}

if (isMainModule()) {
  main().catch((error: unknown) => {
    console.error("[dsa-mcp-server] Fatal startup error:", error);
    process.exit(1);
  });
}
