/**
 * AI Code Tracker 配置文件
 * 定义需要监听和跟踪的文件类型
 */

/**
 * 需要监听的文件后缀列表
 * 根据项目特性筛选需要追踪的代码文件
 */
export const TRACKED_FILE_EXTENSIONS = [
  // JavaScript/TypeScript 系列
  '.js',      // JavaScript 文件
  '.jsx',     // React JSX 文件
  '.ts',      // TypeScript 文件
  '.tsx',     // TypeScript React 文件
  '.mjs',     // ES Module JavaScript
  '.cjs',     // CommonJS JavaScript
  
  // Vue 框架
  '.vue',     // Vue 单文件组件
  
  // 样式文件
  '.css',     // CSS 样式
  '.less',    // Less 预处理器
  '.scss',    // Sass 预处理器
  '.sass',    // Sass 预处理器（缩进语法）
  
  // 标记语言
  '.html',    // HTML 文件
  '.htm',     // HTML 文件（旧格式）
  
  // 配置文件
  '.json',    // JSON 配置文件
  '.yaml',    // YAML 配置文件
  '.yml',     // YAML 配置文件
  
  // 文档文件
  '.md',      // Markdown 文档
  '.mdx',     // MDX 文档（Markdown + JSX）
  
  // 其他常见代码文件
  '.prisma',  // Prisma Schema
  '.graphql', // GraphQL Schema
  '.gql',     // GraphQL Query
  
  // Python（如果项目中有）
  '.py',      // Python 文件
  
  // Shell 脚本
  '.sh',      // Shell 脚本
  '.bash',    // Bash 脚本
];

/**
 * 排除的文件模式
 * 这些文件即使后缀匹配也不会被追踪
 */
export const EXCLUDED_PATTERNS = [
  '**/node_modules/**',     // 依赖包目录
  '**/dist/**',             // 打包输出目录
  '**/out/**',              // 编译输出目录
  '**/build/**',            // 构建输出目录
  '**/.next/**',            // Next.js 构建目录
  '**/.nuxt/**',            // Nuxt.js 构建目录
  '**/coverage/**',         // 测试覆盖率报告
  '**/.git/**',             // Git 目录
  '**/.vscode/**',          // VSCode 配置（可选）
  '**/.idea/**',            // JetBrains IDE 配置
  '**/temp/**',             // 临时目录
  '**/tmp/**',              // 临时目录
  '**/*.min.js',            // 压缩后的 JS 文件
  '**/*.min.css',           // 压缩后的 CSS 文件
  '**/*.map',               // Source Map 文件
  '**/.DS_Store',           // macOS 系统文件
  '**/package-lock.json',   // 锁定文件（可选）
  '**/yarn.lock',           // 锁定文件（可选）
  '**/pnpm-lock.yaml',      // 锁定文件（可选）
];

/**
 * 排除的特定文件名
 */
export const EXCLUDED_FILENAMES = [
  '.DS_Store',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'tsconfig.tsbuildinfo',
];

/**
 * 配置选项
 */
export const CONFIG = {
  // 是否追踪配置文件的变更
  trackConfigFiles: true,
  
  // 是否追踪文档文件的变更
  trackDocFiles: true,
  
  // 是否追踪样式文件的变更
  trackStyleFiles: true,
  
  // 最大文件大小（字节），超过此大小的文件不追踪
  maxFileSize: 1024 * 1024 * 10, // 10MB
  
  // 是否显示追踪通知
  showTrackingNotifications: false,
};

/**
 * 检查文件是否应该被追踪
 * @param filePath 文件路径
 * @returns 是否应该追踪
 */
export function shouldTrackFile(filePath: string): boolean {
  const fileName = filePath.split('/').pop() || '';
  
  // 检查是否在排除的文件名列表中
  if (EXCLUDED_FILENAMES.includes(fileName)) {
    return false;
  }
  
  // 检查是否匹配排除模式
  for (const pattern of EXCLUDED_PATTERNS) {
    const regex = new RegExp(pattern.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*'));
    if (regex.test(filePath)) {
      return false;
    }
  }
  
  // 检查文件后缀
  const hasTrackedExtension = TRACKED_FILE_EXTENSIONS.some(ext => 
    filePath.toLowerCase().endsWith(ext)
  );
  
  if (!hasTrackedExtension) {
    return false;
  }
  
  // 根据配置检查特定类型文件
  if (!CONFIG.trackConfigFiles) {
    const configExts = ['.json', '.yaml', '.yml'];
    if (configExts.some(ext => filePath.toLowerCase().endsWith(ext))) {
      return false;
    }
  }
  
  if (!CONFIG.trackDocFiles) {
    const docExts = ['.md', '.mdx'];
    if (docExts.some(ext => filePath.toLowerCase().endsWith(ext))) {
      return false;
    }
  }
  
  if (!CONFIG.trackStyleFiles) {
    const styleExts = ['.css', '.less', '.scss', '.sass'];
    if (styleExts.some(ext => filePath.toLowerCase().endsWith(ext))) {
      return false;
    }
  }
  
  return true;
}

/**
 * 获取用于 vscode.workspace.findFiles 的 glob 模式
 * @returns include 和 exclude 模式
 */
export function getGlobPatterns(): { include: string; exclude: string } {
  // 构建 include 模式
  const includePatterns = TRACKED_FILE_EXTENSIONS.map(ext => `**/*${ext}`);
  const include = `{${includePatterns.join(',')}}`;
  
  // 构建 exclude 模式
  const exclude = `{${EXCLUDED_PATTERNS.join(',')}}`;
  
  return { include, exclude };
}


