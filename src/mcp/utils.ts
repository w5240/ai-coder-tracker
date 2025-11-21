import * as fs from 'fs';
import * as path from 'path';

const LOG_FILE = path.join(__dirname, '..', 'mcp.log');

// 日志函数：输出到 stderr，不干扰 JSON-RPC 通信
export function log(...args: any[]): void {
  const timestamp = new Date().toISOString();
  const prefix = "[AI Code Tracker MCP]";

  // Console log for stderr
  console.error(prefix, timestamp, ...args);

  // File log
  try {
    const message = args.map(arg =>
      arg instanceof Error ? `${arg.message}\n${arg.stack}` :
        typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
    ).join(' ');

    const logLine = `[${timestamp}] ${message}\n`;
    fs.appendFileSync(LOG_FILE, logLine);
  } catch (err) {
    // Ignore logging errors
  }
}
