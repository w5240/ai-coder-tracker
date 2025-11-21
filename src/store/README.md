# AI Code Tracker SQLite 存储系统

## 概述

AI Code Tracker 使用 SQLite 数据库存储，提供高性能、数据完整性和强大的查询能力。

## 数据库结构

### 1. init_files 表
存储项目的初始文件信息：
- `id`: 主键，自增
- `project_path`: 项目路径
- `file_path`: 文件路径
- `content`: 文件内容
- `created_at`: 创建时间
- `updated_at`: 更新时间

### 2. changed_files 表
存储项目的变更文件信息：
- `id`: 主键，自增
- `project_path`: 项目路径
- `file_path`: 文件路径
- `created_at`: 创建时间

### 3. ai_codes 表
存储项目的AI代码信息：
- `id`: 主键，自增
- `project_path`: 项目路径（唯一）
- `content`: AI代码内容
- `created_at`: 创建时间
- `updated_at`: 更新时间

## 核心特性

### 1. 高性能查询
- 使用索引优化查询性能
- 支持复杂查询和统计
- 事务支持确保数据一致性

### 2. 数据完整性
- 外键约束和唯一性约束
- 自动触发器更新时间戳
- 防止重复数据

## 使用方法

### 基本操作

```typescript
import { store } from './store';

// 初始化（在扩展激活时调用）
await store.initialize(context);

// 添加初始文件
await store.addInitFile({
    path: '/path/to/file.js',
    content: 'console.log("hello");'
});

// 获取初始文件列表
const initFiles = store.getInitFiles();

// 添加变更文件
await store.addChangedFile({
    path: '/path/to/changed-file.js'
});

// 获取变更文件列表
const changedFiles = store.getChangedFiles();

// 设置AI代码
await store.setAiCodes('// AI generated code');

// 获取AI代码
const aiCodes = await store.getAiCodes();
```

### 项目级操作

```typescript
// 获取项目数据
const projectData = store.getProjectData();

// 设置项目数据
await store.setProjectData({
    initFiles: [...],
    changedFiles: [...],
    aiCodes: '// AI code'
});

// 清空当前项目数据
await store.clearAll();
```

### 数据库管理

```typescript
// 获取统计信息
const stats = store.getStats();

// 备份数据库
const backupPath = await store.backup();

// 获取数据库文件路径
const dbPath = store.getDbPath();

// 关闭数据库连接（在扩展停用时调用）
store.close();
```

## 性能优化

### 1. 批量操作
```typescript
// 批量添加初始文件（推荐）
await store.addInitFiles([
    { path: 'file1.js', content: '...' },
    { path: 'file2.js', content: '...' }
]);

// 批量添加变更文件
await store.addChangedFiles([
    { path: 'file1.js' },
    { path: 'file2.js' }
]);
```

### 2. 索引使用
数据库已自动创建索引，查询时会自动使用：
- `project_path` 字段上的索引
- 唯一约束自动创建的索引

### 3. 内存使用
- SQLite 使用页面缓存，内存使用可控
- 大文件内容存储在数据库中，不会全部加载到内存
- 查询结果按需加载

## 故障排除

### 1. 数据库文件损坏
```typescript
// 验证数据库完整性
const validation = await DataMigration.validateDatabase(context);

// 如果有问题，从备份恢复
const backupPath = await store.backup();
```

### 2. 迁移失败
- 检查旧文件权限
- 确保有足够磁盘空间
- 查看控制台错误信息

### 3. 性能问题
- 使用批量操作而不是单个操作
- 避免频繁的小事务
- 定期清理重复数据

## 数据库位置

数据库文件存储在 VSCode 全局存储目录中：
- **macOS**: `~/Library/Application Support/Code/User/globalStorage/extension-id/ai-tracker.db`
- **Windows**: `%APPDATA%/Code/User/globalStorage/extension-id/ai-tracker.db`
- **Linux**: `~/.config/Code/User/globalStorage/extension-id/ai-tracker.db`

## API 兼容性

- 提供简洁的 API 接口
- 支持导出为 JSON 格式

## 注意事项

1. **依赖安装**: 确保安装了 `better-sqlite3` 和相关类型定义
2. **数据备份**: 建议定期备份数据库文件
3. **并发访问**: SQLite 支持多读一写的并发访问
4. **文件大小**: 大文件内容会占用数据库空间，注意磁盘使用
5. **扩展卸载**: 数据库文件不会自动删除，需要手动清理

## 安装指南

1. 确保安装了 `better-sqlite3` 依赖：`pnpm install`
2. 重新启动 VSCode
3. 系统会自动创建新的 SQLite 数据库

SQLite 存储系统提供了卓越的性能和稳定性。
