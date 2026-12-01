import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { Clock, MCPRuntimeConfig } from "@/mcp/runtime";
import { registerCoreTools } from "@/mcp/tools-core";
import { registerRevisionAnalyticsTools } from "@/mcp/tools-revision-analytics";
import { registerWorkflowTools } from "@/mcp/tools-workflow";

export interface MCPToolDeps {
  clock: Clock;
  config: MCPRuntimeConfig;
  ownerId?: string;
}

/**
 * Registers all 19 DSA Tracker MCP tools (core, revision/analytics, and workflow).
 */
export function registerAllDSATools(server: McpServer, getDeps: () => MCPToolDeps): void {
  registerCoreTools(server, getDeps);
  registerRevisionAnalyticsTools(server, getDeps);
  registerWorkflowTools(server, getDeps);
}
