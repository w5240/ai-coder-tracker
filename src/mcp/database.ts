import * as path from "path";
import * as sqlite3 from "sqlite3";

export interface CodeRecord {
  code: string;
  filename?: string;
  language?: string;
  explanation?: string;
  timestamp: number;
}

// sqlite数据库文件统一存储在全局存储目录（与 MCP 服务器的上级目录）
// MCP 服务器部署在: globalStorageUri.fsPath/mcp-server/index.cjs
// 所以 __dirname 是: globalStorageUri.fsPath/mcp-server
// 数据库存储在: globalStorageUri.fsPath/ai-tracker.db
const DB_PATH = path.join(__dirname, "..", "ai-tracker.db");
let db: sqlite3.Database | null = null;

import { log } from "./utils";

// 初始化数据库
export function initDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        log("❌ 数据库连接失败:", err);
        reject(err);
        return;
      }
      log("✅ 数据库连接成功:", DB_PATH);

      // 配置忙碌超时 (3000ms)
      db?.configure("busyTimeout", 3000);

      // 开启 WAL 模式并创建表
      db?.run("PRAGMA journal_mode = WAL;", (err) => {
        if (err) {
          log("❌ 开启 WAL 模式失败:", err);
        } else {
          log("✅ WAL 模式已开启");
        }

        // 创建表 (与Store使用相同的ai_codes表结构)
        db!.run(`CREATE TABLE IF NOT EXISTS ai_codes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          project_path TEXT NOT NULL,
          content TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`, (err) => {
          if (err) {
            log("❌ 创建表失败:", err);
            reject(err);
          } else {
            log("✅ 数据库表创建完成");
            resolve();
          }
        });
      });
    });
  });
}

// 保存AI代码到数据库
export function saveAiCodeToDb(workspacePath: string, record: CodeRecord): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error("数据库未连接"));
      return;
    }

    const now = new Date().toISOString();

    // 使用事务确保原子性
    db.serialize(() => {
      db!.run("BEGIN IMMEDIATE", (err) => {
        if (err) {
          reject(err);
          return;
        }

        // 先查询是否存在相同 workspacePath 的记录
        db!.get(
          `SELECT id, content FROM ai_codes WHERE project_path = ? ORDER BY created_at DESC LIMIT 1`,
          [workspacePath],
          (err, row: any) => {
            if (err) {
              db!.run("ROLLBACK");
              reject(err);
              return;
            }

            if (row) {
              // 存在记录,追加代码
              const updatedContent = row.content + '\n' + record.code;
              db!.run(
                `UPDATE ai_codes SET content = ?, updated_at = ? WHERE id = ?`,
                [updatedContent, now, row.id],
                (updateErr) => {
                  if (updateErr) {
                    db!.run("ROLLBACK");
                    reject(updateErr);
                  } else {
                    db!.run("COMMIT", (commitErr) => {
                      if (commitErr) reject(commitErr);
                      else resolve();
                    });
                  }
                }
              );
            } else {
              // 不存在记录,创建新记录
              db!.run(
                `INSERT INTO ai_codes (project_path, content, created_at, updated_at) 
                 VALUES (?, ?, ?, ?)`,
                [workspacePath, record.code, now, now],
                (insertErr) => {
                  if (insertErr) {
                    db!.run("ROLLBACK");
                    reject(insertErr);
                  } else {
                    db!.run("COMMIT", (commitErr) => {
                      if (commitErr) reject(commitErr);
                      else resolve();
                    });
                  }
                }
              );
            }
          }
        );
      });
    });
  });
}

// 异步追加代码
export function appendAiCodeAsync(workspacePath: string, record: CodeRecord): void {
  // 异步写入，不阻塞返回
  setImmediate(async () => {
    try {
      await saveAiCodeToDb(workspacePath, record);
      log("✅ Successfully saved code to database for workspace:", workspacePath);
    } catch (error) {
      // 静默处理错误，不影响返回
      log("❌ Error saving code to database:", error);
    }
  });
}

// 关闭数据库连接
export function closeDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (db) {
      db.close((err) => {
        if (err) {
          log("❌ 关闭数据库失败:", err);
          reject(err);
        } else {
          log("✅ 数据库已关闭");
          db = null;
          resolve();
        }
      });
    } else {
      resolve();
    }
  });
}

// 获取数据库路径
export function getDatabasePath(): string {
  return DB_PATH;
}
