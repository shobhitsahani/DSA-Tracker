import type { Metadata } from "next";

import { McpSettingsScreen } from "@/components/mcp/mcp-settings-screen";

export const metadata: Metadata = {
  title: "MCP & Agents",
  description: "Connect Claude, Cursor, VS Code, or OpenCode to your DSA progress.",
};

export default function McpSettingsPage() {
  return <McpSettingsScreen />;
}
