import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as sqlite3 from 'sqlite3';

/**
 * 数据库记录接口
 */
export interface InitFileRecord {
    id?: number;
    project_path: string;
    file_path: string;
    content: string;
    created_at: string;
    updated_at: string;
}

export interface ChangedFileRecord {
    id?: number;
    project_path: string;
    file_path: string;
    created_at: string;
}

export interface AiCodeRecord {
    id?: number;
    project_path: string;
    content: string;
    created_at: string;
    updated_at: string;
}

/**
 * SQLite数据库管理器 (使用sqlite3)
 */
export class DatabaseManager {
    private db: sqlite3.Database | null = null;
    private dbPath: string = '';

    constructor(private context: vscode.ExtensionContext) {
        this.initializeDatabase();
    }

    /**
     * 初始化数据库
     */
    private initializeDatabase(): void {
        try {
            // 设置数据库文件路径
            const globalStoragePath = this.context.globalStorageUri.fsPath;
            if (!fs.existsSync(globalStoragePath)) {
                fs.mkdirSync(globalStoragePath, { recursive: true });
            }
            this.dbPath = path.join(globalStoragePath, 'ai-tracker.db');

            // 创建数据库连接
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('数据库连接失败:', err);
                    return;
                }
                console.log('SQLite数据库连接成功:', this.dbPath);

                // 配置忙碌超时 (3000ms)
                this.db?.configure("busyTimeout", 3000);

                // 开启 WAL 模式
                this.db?.run("PRAGMA journal_mode = WAL;", (err) => {
                    if (err) {
                        console.error('开启 WAL 模式失败:', err);
                    } else {
                        console.log('WAL 模式已开启');
                    }
                    this.createTables();
                });
            });

        } catch (error) {
            console.error('数据库初始化失败:', error);
            throw error;
        }
    }

    /**
     * 创建数据库表
     */
    private createTables(): void {
        if (!this.db) return;

        const queries = [
            // 创建初始文件表
            `CREATE TABLE IF NOT EXISTS init_files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_path TEXT NOT NULL,
                file_path TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(project_path, file_path)
            )`,

            // 创建变更文件表
            `CREATE TABLE IF NOT EXISTS changed_files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_path TEXT NOT NULL,
                file_path TEXT NOT NULL,
                created_at TEXT NOT NULL
            )`,

            // 创建AI代码表
            `CREATE TABLE IF NOT EXISTS ai_codes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_path TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )`,

            // 创建索引
            'CREATE INDEX IF NOT EXISTS idx_init_files_project ON init_files(project_path)',
            'CREATE INDEX IF NOT EXISTS idx_changed_files_project ON changed_files(project_path)',
            'CREATE INDEX IF NOT EXISTS idx_ai_codes_project ON ai_codes(project_path)'
        ];

        queries.forEach(query => {
            this.db!.run(query, (err) => {
                if (err) {
                    console.error('创建表失败:', err);
                }
            });
        });

        console.log('数据库表创建完成');
    }

    /**
     * 异步执行SQL查询 - 简化版Promise封装
     */
    private runAsync(sql: string, params: any[] = []): Promise<any> {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('数据库未连接'));
                return;
            }

            this.db.run(sql, params, function (err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    }

    private getAsync(sql: string, params: any[] = []): Promise<any> {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('数据库未连接'));
                return;
            }

            this.db.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    private allAsync(sql: string, params: any[] = []): Promise<any[]> {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('数据库未连接'));
                return;
            }

            this.db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows || []);
            });
        });
    }

    /**
     * 添加初始文件
     */
    public async addInitFile(record: InitFileRecord): Promise<boolean> {
        try {
            await this.runAsync(
                `INSERT OR IGNORE INTO init_files 
                (project_path, file_path, content, created_at, updated_at) 
                VALUES (?, ?, ?, ?, ?)`,
                [record.project_path, record.file_path, record.content, record.created_at, record.updated_at]
            );
            return true;
        } catch (error) {
            console.error('添加初始文件失败:', error);
            return false;
        }
    }

    /**
     * 获取初始文件 (异步版本)
     */
    public async getInitFiles(projectPath: string): Promise<InitFileRecord[]> {
        try {
            const rows = await this.allAsync(
                'SELECT * FROM init_files WHERE project_path = ? ORDER BY file_path',
                [projectPath]
            );
            return rows as InitFileRecord[];
        } catch (error) {
            console.error('获取初始文件失败:', error);
            return [];
        }
    }


    /**
     * 删除初始文件
     */
    public async removeInitFile(projectPath: string, filePath: string): Promise<boolean> {
        try {
            const result = await this.runAsync(
                'DELETE FROM init_files WHERE project_path = ? AND file_path = ?',
                [projectPath, filePath]
            );
            return result.changes > 0;
        } catch (error) {
            console.error('删除初始文件失败:', error);
            return false;
        }
    }

    /**
     * 添加变更文件
     */
    public async addChangedFile(record: ChangedFileRecord): Promise<boolean> {
        try {
            // 开启事务
            await this.runAsync("BEGIN IMMEDIATE");

            // 先检查是否已存在相同的记录
            const existing = await this.getAsync(
                'SELECT id FROM changed_files WHERE project_path = ? AND file_path = ?',
                [record.project_path, record.file_path]
            );

            // 如果已存在，则不添加
            if (existing) {
                await this.runAsync("COMMIT");
                return true;
            }

            await this.runAsync(
                'INSERT INTO changed_files (project_path, file_path, created_at) VALUES (?, ?, ?)',
                [record.project_path, record.file_path, record.created_at]
            );

            await this.runAsync("COMMIT");
            return true;
        } catch (error) {
            console.error('添加变更文件失败:', error);
            try {
                await this.runAsync("ROLLBACK");
            } catch (e) {
                // 忽略回滚错误
            }
            return false;
        }
    }

    /**
     * 获取变更文件 (异步版本)
     */
    public async getChangedFiles(projectPath: string): Promise<ChangedFileRecord[]> {
        try {
            const rows = await this.allAsync(
                'SELECT * FROM changed_files WHERE project_path = ? ORDER BY created_at DESC',
                [projectPath]
            );
            return rows as ChangedFileRecord[];
        } catch (error) {
            console.error('获取变更文件失败:', error);
            return [];
        }
    }

    /**
     * 清空变更文件
     */
    public async clearChangedFiles(projectPath: string): Promise<boolean> {
        try {
            await this.runAsync('DELETE FROM changed_files WHERE project_path = ?', [projectPath]);
            return true;
        } catch (error) {
            console.error('清空变更文件失败:', error);
            return false;
        }
    }

    /**
     * 添加或更新AI代码
     */
    public async addOrUpdateAiCode(record: AiCodeRecord): Promise<boolean> {
        try {
            // 检查是否存在
            const existing = await this.getAsync(
                'SELECT id FROM ai_codes WHERE project_path = ?',
                [record.project_path]
            );

            if (existing) {
                // 更新
                await this.runAsync(
                    'UPDATE ai_codes SET content = ?, updated_at = ? WHERE project_path = ?',
                    [record.content, record.updated_at, record.project_path]
                );
            } else {
                // 插入
                await this.runAsync(
                    'INSERT INTO ai_codes (project_path, content, created_at, updated_at) VALUES (?, ?, ?, ?)',
                    [record.project_path, record.content, record.created_at, record.updated_at]
                );
            }

            return true;
        } catch (error) {
            console.error('添加AI代码失败:', error);
            return false;
        }
    }

    /**
     * 获取AI代码
     */
    public async getAiCode(projectPath: string): Promise<AiCodeRecord | null> {
        try {
            const row = await this.getAsync(
                'SELECT * FROM ai_codes WHERE project_path = ?',
                [projectPath]
            );
            return row as AiCodeRecord || null;
        } catch (error) {
            console.error('获取AI代码失败:', error);
            return null;
        }
    }

    /**
     * 获取所有项目路径 (异步版本)
     */
    public async getAllProjectPaths(): Promise<string[]> {
        try {
            const rows = await this.allAsync(
                'SELECT DISTINCT project_path FROM init_files',
                []
            );
            return rows.map((row: any) => row.project_path);
        } catch (error) {
            console.error('获取项目路径失败:', error);
            return [];
        }
    }

    /**
     * 关闭数据库
     */
    public close(): void {
        if (this.db) {
            this.db.close((err) => {
                if (err) {
                    console.error('关闭数据库失败:', err);
                } else {
                    console.log('数据库连接已关闭');
                }
            });
            this.db = null;
        }
    }

    /**
     * 获取数据库文件路径
     */
    public getDbPath(): string {
        return this.dbPath;
    }

    /**
     * 备份数据库
     */
    public backup(backupPath: string): void {
        if (fs.existsSync(this.dbPath)) {
            fs.copyFileSync(this.dbPath, backupPath);
        }
    }

    // ===== 兼容性方法 =====

    /**
     * 添加或更新初始文件
     */
    public addOrUpdateInitFile(projectPath: string, filePath: string, content: string): boolean {
        const now = new Date().toISOString();
        this.addInitFile({
            project_path: projectPath,
            file_path: filePath,
            content: content,
            created_at: now,
            updated_at: now
        }).catch(console.error);
        return true;
    }

    /**
     * 批量添加或更新初始文件
     */
    public addOrUpdateInitFiles(projectPath: string, files: Array<{ path: string, content: string }>): boolean {
        const now = new Date().toISOString();
        files.forEach(file => {
            this.addInitFile({
                project_path: projectPath,
                file_path: file.path,
                content: file.content,
                created_at: now,
                updated_at: now
            }).catch(console.error);
        });
        return true;
    }

    /**
     * 获取单个初始文件
     */
    public async getInitFile(projectPath: string, filePath: string): Promise<InitFileRecord | null> {
        try {
            const row = await this.getAsync(
                'SELECT * FROM init_files WHERE project_path = ? AND file_path = ?',
                [projectPath, filePath]
            );
            return row as InitFileRecord || null;
        } catch (error) {
            console.error('获取初始文件失败:', error);
            return null;
        }
    }

    /**
     * 清空初始文件
     */
    public clearInitFiles(projectPath: string): boolean {
        this.runAsync('DELETE FROM init_files WHERE project_path = ?', [projectPath])
            .catch(console.error);
        return true;
    }

    /**
     * 获取AI代码数组（异步版本）
     */
    public async getAiCodes(projectPath: string): Promise<string[]> {
        try {
            const aiCode = await this.getAiCode(projectPath);
            if (aiCode && aiCode.content) {
                try {
                    const parsed = JSON.parse(aiCode.content);
                    return Array.isArray(parsed) ? parsed : [aiCode.content];
                } catch {
                    return [aiCode.content];
                }
            }
            return [];
        } catch (error) {
            console.error('获取AI代码失败:', error);
            return [];
        }
    }

    /**
     * 清空AI代码
     */
    public clearAiCodes(projectPath: string): boolean {
        this.runAsync('DELETE FROM ai_codes WHERE project_path = ?', [projectPath])
            .catch(console.error);
        return true;
    }

    /**
     * 设置AI代码
     */
    public setAiCodes(projectPath: string, codes: string[]): boolean {
        const now = new Date().toISOString();
        this.addOrUpdateAiCode({
            project_path: projectPath,
            content: JSON.stringify(codes),
            created_at: now,
            updated_at: now
        }).catch(console.error);
        return true;
    }

    /**
     * 追加AI代码
     */
    public appendAiCodes(projectPath: string, codes: string[]): boolean {
        this.getAiCode(projectPath).then(existing => {
            const existingCodes = existing ? (JSON.parse(existing.content) || []) : [];
            const combined = [...existingCodes, ...codes];
            return this.setAiCodes(projectPath, combined);
        }).catch(console.error);
        return true;
    }

    /**
     * 批量添加变更文件
     */
    public addChangedFiles(projectPath: string, filePaths: string[]): boolean {
        const now = new Date().toISOString();
        filePaths.forEach(filePath => {
            this.addChangedFile({
                project_path: projectPath,
                file_path: filePath,
                created_at: now
            }).catch(console.error);
        });
        return true;
    }

    /**
     * 删除变更文件
     */
    public removeChangedFile(projectPath: string, filePath: string): boolean {
        this.runAsync(
            'DELETE FROM changed_files WHERE project_path = ? AND file_path = ?',
            [projectPath, filePath]
        ).catch(console.error);
        return true;
    }

    /**
     * 删除项目数据
     */
    public removeProjectData(projectPath: string): boolean {
        const queries = [
            'DELETE FROM init_files WHERE project_path = ?',
            'DELETE FROM changed_files WHERE project_path = ?',
            'DELETE FROM ai_codes WHERE project_path = ?'
        ];

        queries.forEach(query => {
            this.runAsync(query, [projectPath]).catch(console.error);
        });
        return true;
    }

    /**
     * 清空项目数据
     */
    public clearProjectData(projectPath: string): boolean {
        return this.removeProjectData(projectPath);
    }

    /**
     * 获取统计信息 (异步版本)
     */
    public async getStats(): Promise<any> {
        try {
            const [projectsResult, initFilesResult, changedFilesResult, aiCodesResult] = await Promise.all([
                this.allAsync('SELECT COUNT(DISTINCT project_path) as count FROM init_files'),
                this.allAsync('SELECT COUNT(*) as count FROM init_files'),
                this.allAsync('SELECT COUNT(*) as count FROM changed_files'),
                this.allAsync('SELECT COUNT(*) as count FROM ai_codes')
            ]);

            return {
                projects: projectsResult[0]?.count || 0,
                initFiles: initFilesResult[0]?.count || 0,
                changedFiles: changedFilesResult[0]?.count || 0,
                aiCodes: aiCodesResult[0]?.count || 0
            };
        } catch (error) {
            console.error('获取统计信息失败:', error);
            return {
                projects: 0,
                initFiles: 0,
                changedFiles: 0,
                aiCodes: 0
            };
        }
    }
}
