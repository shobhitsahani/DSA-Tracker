import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const TSX_CLI = join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
const SERVER_ENTRY = join(process.cwd(), "mcp", "dsa-server.ts");

function buildChildEnv(storePath: string): Record<string, string> & NodeJS.ProcessEnv {
  const env: Record<string, string> & NodeJS.ProcessEnv = {
    NODE_ENV: process.env.NODE_ENV ?? "test",
  };
  for (const [key, val] of Object.entries(process.env)) {
    if (typeof val === "string" && key !== "DATABASE_URL") {
      env[key] = val;
    }
  }
  env.DSA_STORE_PATH = storePath;
  env.DATABASE_URL = "";
  return env;
}

describe("DSA Tracker MCP Server (Stdio JSON-RPC)", () => {
  let tempDir: string;
  let storePath: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "dsa-mcp-stdio-"));
    storePath = join(tempDir, "dsa-store.json");
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("initializes, lists 19 tools, and executes dsa_list_phases over StdioClientTransport", async () => {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [TSX_CLI, SERVER_ENTRY],
      env: buildChildEnv(storePath),
      stderr: "pipe",
    });

    const client = new Client({
      name: "dsa-mcp-stdio-test",
      version: "0.1.0",
    });

    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      expect(tools).toHaveLength(19);

      const res = await client.callTool({
        name: "dsa_list_phases",
        arguments: {},
      });
      expect((res as { isError?: boolean }).isError).not.toBe(true);
      const structured = (res as { structuredContent?: { overall?: { total?: number } } })
        .structuredContent;
      expect(structured?.overall?.total).toBe(180);
    } finally {
      await client.close();
    }
  }, 20_000);

  it("emits strictly valid JSON-RPC frames on stdout with zero non-protocol output", async () => {
    const child = spawn(process.execPath, [TSX_CLI, SERVER_ENTRY], {
      env: buildChildEnv(storePath),
      stdio: ["pipe", "pipe", "pipe"],
    });

    const stdoutChunks: string[] = [];
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdoutChunks.push(chunk);
    });

    const initReq = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "raw-stdio-check", version: "0.1.0" },
      },
    });
    const initializedNotif = JSON.stringify({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    });
    const listReq = JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
    });

    child.stdin.write(`${initReq}\n${initializedNotif}\n${listReq}\n`);

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        child.kill();
        reject(new Error("Timed out waiting for JSON-RPC response on stdout"));
      }, 15_000);

      child.stdout.on("data", () => {
        const combined = stdoutChunks.join("");
        const lines = combined
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length >= 2) {
          clearTimeout(timeout);
          child.stdin.end();
          resolve();
        }
      });

      child.on("error", (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    await new Promise<void>((resolve) => {
      child.once("exit", () => resolve());
      setTimeout(() => {
        child.kill();
        resolve();
      }, 2000);
    });

    const rawLines = stdoutChunks
      .join("")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    expect(rawLines.length).toBeGreaterThanOrEqual(2);
    for (const line of rawLines) {
      const parsed = JSON.parse(line) as { jsonrpc?: string; id?: number };
      expect(parsed.jsonrpc).toBe("2.0");
    }
  }, 20_000);
});
