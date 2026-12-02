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
import type { McpScope } from "@/lib/mcp/scopes";
import { requiredScopeForTool } from "@/lib/mcp/scopes";
import { recordMcpAudit } from "@/lib/mcp/store";

export interface CreateDSAMcpServerOptions extends RuntimeOptions {
  /** Hosted mode: tools outside these scopes are rejected. */
  scopes?: readonly McpScope[];
  clientId?: string | null;
}

type RawToolCallback = (...args: never[]) => unknown;
type RawRegisterTool = (
  name: string,
  config: Record<string, unknown>,
  cb: RawToolCallback,
) => unknown;

/**
 * Wraps tool registration so hosted callers cannot invoke tools outside their
 * granted scopes, and every call lands in the audit log.
 */
function applyHostedGuards(
  server: McpServer,
  opts: { ownerId: string; clientId: string | null; scopes: readonly McpScope[] },
): void {
  const allowed = new Set<McpScope>(opts.scopes);
  const original = server.registerTool.bind(server) as unknown as RawRegisterTool;

  const guarded = ((
    name: string,
    config: Record<string, unknown>,
    cb: RawToolCallback,
  ) => {
    const wrapped: RawToolCallback = async (...args) => {
      const required = requiredScopeForTool(name);
      if (required && !allowed.has(required)) {
        throw new Error(`Scope "${required}" is required for ${name}.`);
      }

      const startedAt = Date.now();
      try {
        const result = await cb(...args);
        void recordMcpAudit({
          userId: opts.ownerId,
          clientId: opts.clientId,
          tool: name,
          ok: true,
          durationMs: Date.now() - startedAt,
        });
        return result;
      } catch (error) {
        void recordMcpAudit({
          userId: opts.ownerId,
          clientId: opts.clientId,
          tool: name,
          ok: false,
          durationMs: Date.now() - startedAt,
        });
        throw error;
      }
    };

    return original(name, config, wrapped);
  }) as unknown as typeof server.registerTool;

  server.registerTool = guarded;
}

/**
 * Builds a fully registered DSA MCP server.
 *
 * In stdio mode the owner comes from `DSA_OWNER_ID`. In hosted mode the caller
 * passes `ownerId` resolved from a verified bearer token.
 */
export function createDSAMcpServer(opts: CreateDSAMcpServerOptions = {}): {
  server: McpServer;
  runtime: ReturnType<typeof bootstrapMCPRuntime>;
} {
  const runtime = bootstrapMCPRuntime(opts);
  const server = new McpServer({
    name: "dsa-tracker",
    version: "0.1.0",
  });

  if (opts.scopes) {
    applyHostedGuards(server, {
      ownerId: runtime.config.ownerId,
      clientId: opts.clientId ?? null,
      scopes: opts.scopes,
    });
  }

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
