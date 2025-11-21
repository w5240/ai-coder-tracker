import * as vscode from "vscode";
import { store } from "./store";
import { fileListener } from "./listener";
import { mcpManager } from "./mcp/manager";
import { similarityComputer } from "./compute";
import { getGlobPatterns, shouldTrackFile, CONFIG } from "./config";
import { userConfigManager } from "./userConfig";

// const saveInitFile = async () => {
//   // 获取 glob 模式
//   const { include, exclude } = getGlobPatterns();
//   console.log("文件过滤模式 - Include:", include);
//   console.log("文件过滤模式 - Exclude:", exclude);

//   // 获取当前项目所有符合条件的文件
//   const initFiles = await vscode.workspace.findFiles(include, exclude);

//   console.log(`找到 ${initFiles.length} 个需要追踪的文件`);

//   const fileInfos: Array<{ path: string; content: string }> = [];
//   for (const fileUri of initFiles) {
//     try {
//       // 双重检查：使用 shouldTrackFile 再次验证
//       if (!shouldTrackFile(fileUri.fsPath)) {
//         continue;
//       }

//       const content = await vscode.workspace.fs.readFile(fileUri);
//       const textContent = Buffer.from(content).toString("utf-8");

//       // 检查文件大小
//       if (content.byteLength > CONFIG.maxFileSize) {
//         console.warn(
//           `文件过大，跳过: ${fileUri.fsPath} (${content.byteLength} bytes)`
//         );
//         continue;
//       }

//       fileInfos.push({
//         path: fileUri.fsPath,
//         content: textContent,
//       });
//     } catch (error) {
//       console.warn(`无法读取文件 ${fileUri.fsPath}:`, error);
//     }
//   }

//   // 批量存入 store
//   console.log(`准备存入 ${fileInfos.length} 个文件到 store`);
//   await store.addInitFiles(fileInfos);
//   console.log("Store 初始化完成，当前项目:", store.getCurrentProject());
// };

/**
 * 插件激活时调用
 */
export async function activate(context: vscode.ExtensionContext) {
  console.log('插件"ai-code-tracker-v2"已经被激活！');

  // 初始化 Store
  await store.initialize(context);

  // firstRender 是否是第一次渲染（不检查用户名）
  const computeCommit = async (firstRender?: boolean): Promise<boolean> => {
    const userName = userConfigManager.getUserName();
    if (!firstRender && !userName) {
      vscode.window.showWarningMessage(
        "⚠️ 尚未配置用户名，请配置以便追踪代码提交者"
      );
    }
    if (!userName) return false;
    const r = await similarityComputer.compute();
    console.log("返回结果", r);
    if (r) {
      await store.clearAll();
      // if (!firstRender) await saveInitFile();
      return true;
    }
    return false;
  };

  await computeCommit(true);
  // await saveInitFile(); // 移除全量扫描，改为懒加载
  // 启动文件监听器
  fileListener.startListening(context);
  console.log("文件监听器已启动");

  // 初始化并部署 MCP 服务器
  try {
    await mcpManager.initialize(context);
    const mcpStatus = mcpManager.getStatus();
  } catch (error) {
    console.error("MCP 服务器部署失败:", error);
    vscode.window.showErrorMessage(`MCP 服务器部署失败: ${error}`);
  }

  // 注册命令 - 显示 MCP 配置
  const showMCPConfigCmd = vscode.commands.registerCommand(
    "ai-code-tracker-v2.showMCPConfig",
    async () => {
      await mcpManager.showConfigDialog();
    }
  );

  // 注册命令 - 提交数据
  const commitDataCmd = vscode.commands.registerCommand(
    "ai-code-tracker-v2.commit",
    async () => {
      await store.reload();
      const isCommit = await computeCommit();
      vscode.window.showWarningMessage(isCommit ? "已提交" : "提交失败");
      // const currentProject = store.getCurrentProject();
      // const mcpStatus = mcpManager.getStatus();

      // console.log("当前项目路径:", currentProject);
      // console.log("当前项目数据:", store.getProjectData());
      // console.log("监听器状态:", fileListener.getListeningStatus());
      // console.log("MCP 状态:", mcpStatus);

      // // 环境标识
      // const envIcon = mcpStatus.environment === "development" ? "🔧" : "📦";
      // const envText =
      //   mcpStatus.environment === "development" ? "开发环境" : "生产环境";

      // // 显示状态信息
      // const statusMessage = [
      //   "✅ AI Code Tracker 运行正常",
      //   "",
      //   `📁 当前项目: ${currentProject || "未打开项目"}`,
      //   `${envIcon} 运行环境: ${envText}`,
      //   `🔧 MCP 服务器: ${mcpStatus.deployed ? "已部署" : "未部署"}`,
      //   `📂 部署位置: ${mcpStatus.deployLocation}`,
      //   `📍 文件路径: ${mcpStatus.filePath || "未知"}`,
      //   `✨ 文件存在: ${mcpStatus.exists ? "是" : "否"}`,
      // ].join("\n");

      // const action = await vscode.window.showInformationMessage(
      //   statusMessage,
      //   "查看 MCP 配置",
      //   "关闭"
      // );

      // if (action === "查看 MCP 配置") {
      //   vscode.commands.executeCommand("ai-code-tracker-v2.showMCPConfig");
      // }
    }
  );

  // 注册命令 - 配置用户名
  const configureUserNameCmd = vscode.commands.registerCommand(
    "ai-code-tracker-v2.configureUserName",
    async () => {
      await userConfigManager.configureUserNameByCommand();
    }
  );

  // 监听配置变更
  // const configChangeListener = userConfigManager.onConfigChange((e) => {
  //   if (e.affectsConfiguration("aiTracker.userName")) {
  //     const newUserName = userConfigManager.getUserName();
  //     console.log("用户名配置已更新:", newUserName);
  //   }
  // });

  setInterval(async () => {
    computeCommit();
    // similarityComputer.compute(store.getCurrentProject(), false);
  }, 1000 * 60 * 60 * 1 * 0.2); // 2小时自动提交一次

  // 检查用户名配置
  const userName = userConfigManager.getUserName();
  if (!userName) {
    vscode.window
      .showWarningMessage(
        "⚠️ 尚未配置用户名，建议配置以便追踪代码提交者",
        "立即配置",
        "稍后配置"
      )
      .then((action) => {
        if (action === "立即配置") {
          vscode.commands.executeCommand(
            "ai-code-tracker-v2.configureUserName"
          );
        }
      });
  } else {
    console.log("当前用户名:", userName);
  }

  context.subscriptions.push(
    showMCPConfigCmd,
    commitDataCmd,
    configureUserNameCmd
    // configChangeListener
  );
  vscode.window.showInformationMessage('✅ AI Code Tracker V2 已激活！');

}

/**
 * 插件停用时调用
 */
export function deactivate() {
  // 停止文件监听器
  fileListener.stopListening();
  console.log('插件"ai-code-tracker-v2"已停用');
}
