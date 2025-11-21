import { log } from "../utils";

export function handleInitialize() {
  log("🚀 Server initializing...");
  return {
    protocolVersion: "2024-11-05",
    capabilities: { tools: {}, resources: {}, prompts: {} },
    serverInfo: { name: "ai-code-tracker-v2", version: "0.0.3" },
  };
}
