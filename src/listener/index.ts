import * as vscode from 'vscode';
import { store } from '../store';
import { shouldTrackFile, CONFIG } from '../config';

/**
 * 文件监听器类
 * 负责监听文件的保存事件并记录到store中
 */
export class FileListener {
    private static instance: FileListener;
    private disposables: vscode.Disposable[] = [];
    private isListening: boolean = false;

    private constructor() { }

    /**
     * 获取FileListener单例
     */
    public static getInstance(): FileListener {
        if (!FileListener.instance) {
            FileListener.instance = new FileListener();
        }
        return FileListener.instance;
    }

    /**
     * 开始监听文件保存事件
     * @param context VS Code 扩展上下文，用于自动管理资源释放
     */
    public startListening(context?: vscode.ExtensionContext): void {
        if (this.isListening) {
            console.log('文件监听器已在运行中');
            return;
        }

        // 监听文件即将保存事件 (Lazy Snapshot)
        const willSaveDisposable = vscode.workspace.onWillSaveTextDocument(async (event) => {
            try {
                const document = event.document;
                const filePath = document.uri.fsPath;

                // 检查文件是否应该被追踪
                if (!shouldTrackFile(filePath)) {
                    return;
                }

                // 检查文件是否属于当前工作区
                const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
                if (!workspaceFolder) {
                    return;
                }

                // 读取磁盘上的文件内容（这是修改前的内容）
                // 注意：这里必须使用 fs 读取磁盘文件，而不是 document.getText()，因为 document 已经是修改后的内存状态
                const fs = require('fs');
                if (fs.existsSync(filePath)) {
                    const originalContent = fs.readFileSync(filePath, 'utf-8');

                    // 尝试存入 init_files
                    // 由于我们改用了 INSERT OR IGNORE，如果文件已存在（即已经存过快照），这里会被忽略
                    await store.addInitFile({
                        path: filePath,
                        content: originalContent
                    });
                    // console.log('尝试保存初始快照:', filePath);
                }
            } catch (error) {
                console.error('保存初始快照失败:', error);
            }
        });

        // 监听文档保存事件
        const saveDisposable = vscode.workspace.onDidSaveTextDocument(async (document) => {
            try {
                const filePath = document.uri.fsPath;

                // 检查文件是否应该被追踪
                if (!shouldTrackFile(filePath)) {
                    console.log('文件不在追踪范围内，已忽略:', filePath);
                    return;
                }

                console.log('检测到文件保存:', filePath);

                // 检查文件是否属于当前工作区
                const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
                if (!workspaceFolder) {
                    console.log('文件不属于当前工作区，已忽略:', filePath);
                    return;
                }

                // 将保存的文件添加到changedFiles
                await store.addChangedFile({ path: filePath });
                console.log('文件已记录到changedFiles:', filePath);

                // 可选：显示通知（可以根据需要配置是否开启）
                if (CONFIG.showTrackingNotifications) {
                    const fileName = filePath.split('/').pop() || filePath;
                    vscode.window.showInformationMessage(`文件已追踪: ${fileName}`);
                }
            } catch (error) {
                console.error('记录文件变更失败:', error);
                vscode.window.showErrorMessage(`记录文件变更失败: ${error}`);
            }
        });

        this.disposables.push(willSaveDisposable);
        this.disposables.push(saveDisposable);

        // 如果提供了context，将disposable添加到context中自动管理
        if (context) {
            context.subscriptions.push(willSaveDisposable);
            context.subscriptions.push(saveDisposable);
        }

        this.isListening = true;
        console.log('文件监听器已启动');
    }

    /**
     * 停止监听文件保存事件
     */
    public stopListening(): void {
        if (!this.isListening) {
            console.log('文件监听器未在运行');
            return;
        }

        // 释放所有监听器
        this.disposables.forEach(disposable => disposable.dispose());
        this.disposables = [];

        this.isListening = false;
        console.log('文件监听器已停止');
    }

    /**
     * 检查监听器是否正在运行
     */
    public getListeningStatus(): boolean {
        return this.isListening;
    }

    /**
     * 重启监听器
     * @param context VS Code 扩展上下文
     */
    public restart(context?: vscode.ExtensionContext): void {
        this.stopListening();
        this.startListening(context);
        console.log('文件监听器已重启');
    }
}

// 导出单例实例
export const fileListener = FileListener.getInstance();
