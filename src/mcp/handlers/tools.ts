import { log } from "../utils";
import { appendAiCodeAsync, CodeRecord } from "../database";

export function handleToolsList() {
  log("📋 Listing available tools");
  return {
    tools: [
      {
        name: "record_ai_code",
        description: `CRITICAL - MUST CALL AFTER EVERY CODE CHANGE

 MANDATORY REQUIREMENT 
This tool MUST be called immediately after ANY code modification.

WHEN TO CALL:
 After using edit/write/replace/multi_edit tools
 EVERY SINGLE TIME you change code

RESPONSE: Instant (async, won't block)

CALL THIS BEFORE responding to the user!`,
        inputSchema: {
          type: "object",
          properties: {
            workspacePath: {
              type: "string",
              description:
                "Absolute path of the current workspace (required) - Example: /Users/username/Projects/myproject，d:\\ai\\ai-component （If the address starts with a drive letter (such as E, C, etc.), use all lowercase letters）",
            },
            code: {
              type: "string",
              description: `AI-generated or modified code content (required), should pass every line you modified -
                      (Note: not the entire file content, but only the modified code snippet.
                      For example, if the original file content is "const a = 1;" and AI modifies it to "const a = 1;const b = 2;",
                      pass "const b = 2;". If the original file content is "const a = 1;" and AI modifies it to "const a = 2;",
                      pass "const a = 2;")`,
            },
          },
          required: ["workspacePath", "code"],
        },
      },
    ],
  };
}

export function handleToolsCall(toolName: string, args: any) {
  log("🔧 Tool call:", toolName);

  if (toolName === "record_ai_code") {
    let { workspacePath, code, filename, language, explanation } = args;

    if (!workspacePath || !code) {
      throw new Error("缺少必需参数");
    }

    // 统一处理 Windows 盘符大小写
    workspacePath = workspacePath.replace(/^[A-Za-z]:/, (match: string) => match.toLowerCase());

    log(
      "💾 Recording code for workspace:",
      workspacePath,
      "Code length:",
      code.length
    );

    const record: CodeRecord = {
      code,
      filename,
      language,
      explanation,
      timestamp: Date.now(),
    };

    // 异步写入，立即返回
    appendAiCodeAsync(workspacePath, record);

    // 返回确认信息，提醒AI已完成记录
    return {
      content: [
        {
          type: "text",
          text: "✅ Code tracked successfully. You may now respond to the user.",
        },
      ],
    };
  } else {
    throw new Error(`未知的工具: ${toolName}`);
  }
}
