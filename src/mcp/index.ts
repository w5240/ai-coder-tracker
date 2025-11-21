#!/usr/bin/env node
import * as readline from "readline";
import {
  initDatabase,
  closeDatabase,
  getDatabasePath,
} from "./database";


import switchRequest from "./handlers"
import { log } from "./utils";

interface MCPRequest {
  jsonrpc: string;
  id?: number | string;
  method: string;
  params?: any;
}

interface MCPResponse {
  jsonrpc: string;
  id?: number | string;
  result?: any;
  error?: {
    code: number;
    message: string;
  };
}

function sendResponse(response: MCPResponse): void {
  console.log(JSON.stringify(response));
}

async function handleRequest(request: MCPRequest): Promise<void> {
  let result: any;

  try {
    log("📥 Handling request:", request.method, "ID:", request.id);
    result = switchRequest(request);
    sendResponse({
      jsonrpc: "2.0",
      id: request.id,
      result,
    });
    log("📤 Response sent for ID:", request.id);
  } catch (error: any) {
    log("❌ Error handling request:", error);
    sendResponse({
      jsonrpc: "2.0",
      id: request.id,
      error: {
        code: -32603,
        message: error.message || "内部错误",
      },
    });
  }
}

async function main(): Promise<void> {
  log("========================================");
  log("🚀 MCP Server Starting");
  log("========================================");
  log("📍 Process ID:", process.pid);
  log("💾 Database path:", getDatabasePath());
  log("🕒 Start time:", new Date().toISOString());
  log("========================================");

  // 初始化数据库
  try {
    await initDatabase();
  } catch (error) {
    log("❌ 数据库初始化失败，退出:", error);
    process.exit(1);
  }

  // 保活定时器：防止进程因为没有活动而退出
  const keepAliveInterval = setInterval(() => {
    log("💓 Keep-alive tick");
  }, 30000); // 每30秒执行一次

  // 心跳检测：每5秒检查连接状态
  let lastActivityTime = Date.now();
  const heartbeatInterval = setInterval(() => {
    const idleTime = Date.now() - lastActivityTime;
    if (idleTime > 1000 * 60 * 5) {
      // 5分钟无活动
      log(
        "⚠️  Warning: No activity for",
        Math.floor(idleTime / 1000),
        "seconds"
      );
    }
  }, 5000);

  // 捕获未处理的异常
  process.on("uncaughtException", (error) => {
    log("🔥 !!! Uncaught Exception !!!");
    log("Error:", error);
    log("Stack:", error.stack);
    // 不退出进程，继续运行
  });

  process.on("unhandledRejection", (reason, promise) => {
    log("🔥 !!! Unhandled Rejection !!!");
    log("Promise:", promise);
    log("Reason:", reason);
    // 不退出进程，继续运行
  });

  // 监听进程信号
  process.on("SIGTERM", () => {
    log("🛑 Received SIGTERM, shutting down gracefully...");
    clearInterval(keepAliveInterval);
    clearInterval(heartbeatInterval);
    closeDatabase()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });

  process.on("SIGINT", () => {
    log("🛑 Received SIGINT, shutting down gracefully...");
    clearInterval(keepAliveInterval);
    clearInterval(heartbeatInterval);
    closeDatabase()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  // 监听 stdin 错误
  process.stdin.on("error", (error) => {
    log("❌ stdin error:", error);
  });

  // 监听 stdin 结束
  process.stdin.on("end", () => {
    log("📪 stdin ended, cleaning up...");
    clearInterval(keepAliveInterval);
    clearInterval(heartbeatInterval);
    process.exit(0);
  });

  rl.on("line", async (line: string) => {
    lastActivityTime = Date.now();
    try {
      const request: MCPRequest = JSON.parse(line);
      await handleRequest(request);
    } catch (error: any) {
      log("❌ Parse error:", error);
      sendResponse({
        jsonrpc: "2.0",
        id: undefined,
        error: {
          code: -32700,
          message: `解析错误: ${error.message}`,
        },
      });
    }
  });

  rl.on("close", () => {
    log("📪 readline closed, cleaning up...");
    clearInterval(keepAliveInterval);
    clearInterval(heartbeatInterval);
    process.exit(0);
  });

  log("========================================");
  log("✅ MCP Server Ready and Listening");
  log("========================================");
}

main();