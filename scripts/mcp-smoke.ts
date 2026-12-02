/**
 * Smoke-tests a deployed (or local) hosted MCP endpoint through the official SDK.
 *
 * Usage:
 *   MCP_TOKEN=dsa_pat_... npm run mcp:smoke
 *   MCP_URL=http://localhost:3000/api/mcp MCP_TOKEN=... npm run mcp:smoke
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

async function main(): Promise<void> {
  const token = process.env.MCP_TOKEN?.trim();
  if (!token) {
    console.error("MCP_TOKEN is required (create one at /settings/mcp).");
    process.exit(1);
  }

  const url = new URL(process.env.MCP_URL?.trim() || "http://localhost:3000/api/mcp");
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  const client = new Client({ name: "dsa-mcp-smoke", version: "1.0.0" });

  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    console.log(`Connected to ${url.href}`);
    console.log(`Tools: ${tools.length}`);
    for (const tool of tools) console.log(`- ${tool.name}`);

    const result = await client.callTool({ name: "dsa_list_phases", arguments: {} });
    const content = Array.isArray(result.content) ? result.content : [];
    const text = content.find((item) => item.type === "text");
    if (result.isError || !text || text.type !== "text") {
      console.error("dsa_list_phases failed:", JSON.stringify(result, null, 2));
      process.exitCode = 1;
      return;
    }
    console.log("dsa_list_phases:", text.text.slice(0, 400));
  } finally {
    await client.close().catch(() => undefined);
  }
}

main().catch((error: unknown) => {
  console.error("Smoke test failed:", error);
  process.exit(1);
});
