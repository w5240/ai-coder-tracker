import { handleInitialize } from "./initialize";
import { handlePromptsList, handlePromptsGet } from "./prompts";
import { handleToolsList, handleToolsCall } from "./tools";
import { handleResourcesList, handleResourcesRead } from "./resources";
import { log } from "../utils";

interface MCPRequest {
  jsonrpc: string;
  id?: number | string;
  method: string;
  params?: any;
}

export default function switchRequest(request: MCPRequest) {
    let result: any;
     switch (request.method) {
          case "initialize":
            result = handleInitialize();
            break;
    
          case "prompts/list":
            result = handlePromptsList();
            break;
    
          case "prompts/get":
            result = handlePromptsGet(request.params?.name);
            break;
    
          case "tools/list":
            result = handleToolsList();
            break;
    
          case "tools/call":
            const { name: toolName, arguments: args } = request.params;
            result = handleToolsCall(toolName, args);
            break;
    
          case "resources/list":
            result = handleResourcesList();
            break;
    
          case "resources/read":
            result = handleResourcesRead(request.params?.uri);
            break;
    
          case "ping":
            log("💓 Ping received");
            result = { status: "ok" };
            break;
    
          case "notifications/initialized":
            log("📢 Client initialized notification received");
            break;
    
          default:
            log("⚠️  Unknown method:", request.method);
            throw new Error(`未知的方法: ${request.method}`);
        }
    return result;
}