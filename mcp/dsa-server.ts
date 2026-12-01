import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { registerDSAPrompts } from "@/mcp/prompts";
import { registerDSAResources } from "@/mcp/resources";
import {
  bootstrapMCPRuntime,
  redirectConsoleToStderr,
  registerShutdownHandlers,
} from "@/mcp/runtime";
import { registerAllDSATools } from "@/mcp/tools";

// Ensure stdout is reserved exclusively for MCP JSON-RPC frames.
redirectConsoleToStderr();

export function createDSAMcpServer(): {
  server: McpServer;
  runtime: ReturnType<typeof bootstrapMCPRuntime>;
} {
  const runtime = bootstrapMCPRuntime();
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

async function main(): Promise<void> {
  const { server } = createDSAMcpServer();
  const transport = new StdioServerTransport();

  registerShutdownHandlers(async () => {
    await server.close();
  });

  await server.connect(transport);
}

main().catch((error: unknown) => {
  console.error("[dsa-mcp-server] Fatal startup error:", error);
  process.exit(1);
});
