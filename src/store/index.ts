import * as vscode from 'vscode';
import * as path from 'path';
import { DatabaseManager } from './database-sqlite3';

/**
 * 文件信息接口
 */
export interface FileInfo {
    path: string;
    content: string;
}

/**
 * 变更文件信息接口
 */
export interface ChangedFileInfo {
    path: string;
}

/**
 * 项目数据接口
 */
export interface ProjectData {
    initFiles: FileInfo[];
    aiCodes: string[];
    changedFiles: ChangedFileInfo[];
}


/**
 * AI Tracker 数据存储管理类 (SQLite驱动)
 */
export class Store {
    private static instance: Store;
    private context: vscode.ExtensionContext | null = null;
    private dbManager: DatabaseManager | null = null;

    private constructor() {}

    /**
     * 获取Store单例
     */
    public static getInstance(): Store {
        if (!Store.instance) {
            Store.instance = new Store();
        }
        return Store.instance;
    }

    /**
     * 初始化Store
     * @param context VS Code 扩展上下文
     */
    public async initialize(context: vscode.ExtensionContext): Promise<void> {
        this.context = context;
        
        // 初始化数据库管理器
        this.dbManager = new DatabaseManager(context);
    }

    /**
     * 获取当前项目路径（每次动态获取最新值）
     */
    public getCurrentProjectPath(): string {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            return workspaceFolders[0].uri.fsPath;
        }
        return '';
    }

    /**
     * 获取数据库管理器
     */
    private getDBManager(): DatabaseManager {
        if (!this.dbManager) {
            throw new Error('数据库管理器未初始化');
        }
        return this.dbManager;
    }


    // ==================== InitFiles 操作方法 ====================

    /**
     * 添加初始文件
     */
    public async addInitFile(file: FileInfo, projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        dbManager.addOrUpdateInitFile(targetPath, file.path, file.content);
    }

    /**
     * 批量添加初始文件
     */
    public async addInitFiles(files: FileInfo[], projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        const fileData = files.map(f => ({ path: f.path, content: f.content }));
        dbManager.addOrUpdateInitFiles(targetPath, fileData);
    }

    /**
     * 删除初始文件
     */
    public async removeInitFile(filePath: string, projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        const success = dbManager.removeInitFile(targetPath, filePath);
        if (!success) {
            throw new Error(`文件不存在: ${filePath}`);
        }
    }

    /**
     * 更新初始文件
     */
    public async updateInitFile(file: FileInfo, projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        // 检查文件是否存在
        const existing = await dbManager.getInitFile(targetPath, file.path);
        if (!existing) {
            throw new Error(`文件不存在: ${file.path}`);
        }
        
        dbManager.addOrUpdateInitFile(targetPath, file.path, file.content);
    }

    /**
     * 获取初始文件列表
     */
    public async getInitFiles(projectPath?: string): Promise<FileInfo[]> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        const records = await dbManager.getInitFiles(targetPath);
        return records.map(record => ({
            path: record.file_path,
            content: record.content
        }));
    }

    /**
     * 清空初始文件列表
     */
    public async clearInitFiles(projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        dbManager.clearInitFiles(targetPath);
    }

    // ==================== AiCodes 操作方法 ====================

    /**
     * 获取AI代码
     */
    public async getAiCodes(projectPath?: string): Promise<string[]> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        return await dbManager.getAiCodes(targetPath);
    }

    /**
     * 清空AI代码
     */
    public async clearAiCodes(projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        dbManager.clearAiCodes(targetPath);
    }

    /**
     * 设置AI代码（仅供其他程序调用）
     */
    public async setAiCodes(codes: string, projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        const codesArray = typeof codes === 'string' ? [codes] : codes;
        dbManager.setAiCodes(targetPath, codesArray);
    }

    /**
     * 追加AI代码（仅供其他程序调用）
     */
    public async appendAiCodes(codes: string, projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        const codesArray = typeof codes === 'string' ? [codes] : codes;
        dbManager.appendAiCodes(targetPath, codesArray);
    }

    // ==================== ChangedFiles 操作方法 ====================

    /**
     * 添加变更文件
     */
    public async addChangedFile(file: ChangedFileInfo, projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        dbManager.addChangedFile({
            project_path: targetPath,
            file_path: file.path,
            created_at: new Date().toISOString()
        });
    }

    /**
     * 批量添加变更文件
     */
    public async addChangedFiles(files: ChangedFileInfo[], projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        const filePaths = files.map(f => f.path);
        dbManager.addChangedFiles(targetPath, filePaths);
    }

    /**
     * 删除变更文件
     */
    public async removeChangedFile(filePath: string, projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        const success = dbManager.removeChangedFile(targetPath, filePath);
        if (!success) {
            throw new Error(`文件不存在: ${filePath}`);
        }
    }

    /**
     * 更新变更文件
     */
    public async updateChangedFile(file: ChangedFileInfo, projectPath?: string): Promise<void> {
        // 对于变更文件，更新实际上就是确保文件存在
        await this.addChangedFile(file, projectPath);
    }

    /**
     * 获取变更文件列表
     */
    public async getChangedFiles(projectPath?: string): Promise<ChangedFileInfo[]> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        const records = await dbManager.getChangedFiles(targetPath);
        return records.map(record => ({
            path: record.file_path
        }));
    }

    /**
     * 清空变更文件列表
     */
    public async clearChangedFiles(projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        dbManager.clearChangedFiles(targetPath);
    }

    // ==================== 项目级操作方法 ====================

    /**
     * 获取项目数据
     */
    public async getProjectData(projectPath?: string): Promise<ProjectData | null> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        try {
            const [initFiles, changedFiles, aiCodes] = await Promise.all([
                this.getInitFiles(targetPath),
                this.getChangedFiles(targetPath),
                dbManager.getAiCodes(targetPath)
            ]);
            
            return {
                initFiles,
                changedFiles,
                aiCodes
            };
        } catch (error) {
            console.error('获取项目数据失败:', error);
            return null;
        }
    }

    /**
     * 设置项目数据
     */
    public async setProjectData(projectData: ProjectData, projectPath?: string): Promise<void> {
        const targetPath = projectPath || this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        // 清空现有数据
        dbManager.clearInitFiles(targetPath);
        dbManager.clearChangedFiles(targetPath);
        
        // 设置新数据
        if (projectData.initFiles && projectData.initFiles.length > 0) {
            await this.addInitFiles(projectData.initFiles, targetPath);
        }
        
        if (projectData.changedFiles && projectData.changedFiles.length > 0) {
            await this.addChangedFiles(projectData.changedFiles, targetPath);
        }
        
        if (projectData.aiCodes && projectData.aiCodes.length > 0) {
            dbManager.setAiCodes(targetPath, projectData.aiCodes);
        }
    }

    /**
     * 删除项目数据
     */
    public async removeProjectData(projectPath: string): Promise<void> {
        const dbManager = this.getDBManager();
        dbManager.removeProjectData(projectPath);
    }

    /**
     * 获取所有项目路径
     */
    public async getAllProjectPaths(): Promise<string[]> {
        const dbManager = this.getDBManager();
        return await dbManager.getAllProjectPaths();
    }

    /**
     * 获取当前活动项目路径（每次动态获取最新值）
     */
    public getCurrentProject(): string {
        return this.getCurrentProjectPath();
    }

    /**
     * 获取所有数据（调试用）
     */
    public async getAllData(): Promise<{ [projectPath: string]: ProjectData }> {
        const dbManager = this.getDBManager();
        const allProjects = await dbManager.getAllProjectPaths();
        const result: { [projectPath: string]: ProjectData } = {};
        
        for (const projectPath of allProjects) {
            const projectData = await this.getProjectData(projectPath);
            if (projectData) {
                result[projectPath] = projectData;
            }
        }
        
        return result;
    }

    /**
     * 手动重新加载数据（SQLite不需要显式重新加载）
     */
    public async reload(): Promise<void> {
        // SQLite数据库不需要显式重新加载，每次查询都是最新数据
        console.log('SQLite数据库无需重新加载，数据总是最新');
    }

    /**
     * 手动保存数据（SQLite自动保存）
     */
    public async save(): Promise<void> {
        // SQLite数据库自动保存，不需要显式保存
        console.log('SQLite数据库自动保存，无需手动保存');
    }

    /**
     * 清除当前项目目录下所有数据
     */
    public async clearAll(): Promise<void> {
        const currentProjectPath = this.getCurrentProjectPath();
        const dbManager = this.getDBManager();
        
        dbManager.clearProjectData(currentProjectPath);
        console.log('当前项目数据已清空');
    }

    /**
     * 获取数据库统计信息
     */
    public async getStats(projectPath?: string): Promise<{
        initFilesCount: number;
        changedFilesCount: number;
        hasAiCodes: boolean;
        totalProjects: number;
    }> {
        const dbManager = this.getDBManager();
        const stats = await dbManager.getStats();
        
        return {
            initFilesCount: stats.initFiles || 0,
            changedFilesCount: stats.changedFiles || 0,
            hasAiCodes: (stats.aiCodes || 0) > 0,
            totalProjects: stats.projects || 0
        };
    }

    /**
     * 关闭数据库连接
     */
    public close(): void {
        if (this.dbManager) {
            this.dbManager.close();
            this.dbManager = null;
        }
    }

    /**
     * 获取数据库文件路径（调试用）
     */
    public getDbPath(): string {
        const dbManager = this.getDBManager();
        return dbManager.getDbPath();
    }

    /**
     * 备份数据库
     */
    public async backup(backupPath?: string): Promise<string> {
        const dbManager = this.getDBManager();
        
        if (!backupPath) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            backupPath = path.join(
                path.dirname(dbManager.getDbPath()),
                `ai-tracker-backup-${timestamp}.db`
            );
        }
        
        dbManager.backup(backupPath);
        return backupPath;
    }
}

// 导出单例实例
export const store = Store.getInstance();
