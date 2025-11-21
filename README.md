# AI Code Tracker V2

AI 代码追踪工具 - 自动记录 AI 生成的代码

## 🌟 特性

- ✅ ** MCP 服务器**：插件激活时自动部署，无需手动操作
- ✅ **一键获取配置**：通过命令获取完整的 Cursor MCP 配置，复制到agent即可食用
- ✅ **智能存储**：自动记录 AI 生成的代码
- ✅ **文件监听**：监听项目文件变化
- ✅ **多项目支持**：支持多个项目独立存储数据

## 🚀 快速开始

### 1. 安装插件

在 VSCode/Cursor 中安装此插件。

### 2. 获取 MCP 配置

打开命令面板（`Cmd+Shift+P` 或 `Ctrl+Shift+P`），搜索：
```
AI Code Tracker: 显示 MCP 配置
```

配置内容已复制到剪贴板。

### 3. 配置 Cursor

将配置粘贴到 Cursor 的 MCP 配置文件中：

示例配置：
```json
{
  "mcpServers": {
    "ai-code-tracker": {
      "command": "node",
      "args": [
        "/path/to/mcp-server/index.js"
      ]
    }
  }
}
```

### 4. 重启 Cursor

配置完成后重启 Cursor，开始使用！

- 通过 stdio 与 Cursor 通信
- 实现 MCP 2024-11-05 协议
- 提供 `record_ai_code` 工具供 AI 调用

