# `__sites__` 文档站维护说明

本目录是 `@jswork/fullscreen` 的 Rspress v2 文档源，包含 MDX 页面、PWA 资源与全局组件。构建配置 `rspress.config.ts` 位于仓库根，通过 `root: __sites__` 指向本目录。

## 目录结构

```text
__sites__/
├── _meta.json                 # 侧边栏页面顺序与标题
├── _pwa-update.tsx            # Rspress 全局组件：注册 SW 并显示更新提示
├── index.mdx                  # 介绍（overview: true）
├── basic-usage.mdx            # 基础用法
├── api.mdx                    # API 与类型定义
├── migration.mdx              # 从 tsup/UMD 模板迁移的说明
├── README.md                  # 本维护说明（不纳入站点路由）
├── tsconfig.json              # 供编辑器解析 @jswork/fullscreen 路径别名
└── public/
    ├── manifest.webmanifest   # PWA manifest
    ├── sw.js                  # Service Worker（含 __BUILD_ID__ 占位符）
    ├── icon-192.png           # PWA 图标
    └── icon-512.png           # PWA 图标（含 maskable）
```

以 `_` 开头的文件（`_meta.json`、`_pwa-update.tsx`）由 Rspress 作为配置/组件加载，不会生成独立页面。

## 新增或修改页面

1. 在本目录创建 `*.mdx`，顶部写 frontmatter：

   ```mdx
   ---
   title: 页面标题
   description: 页面描述
   ---
   ```

2. 在 `_meta.json` 中加入条目，控制侧边栏顺序与展示名称：

   ```json
   { "type": "file", "name": "page-name", "label": "页面标题" }
   ```

3. 页面中使用 `@jswork/fullscreen` 代码示例时，别名已在 `rspress.config.ts` 的 `builderConfig.resolve.alias` 中指向 `../src`。

## PWA 与构建指纹

- `scripts/stamp.mjs` 在 `pnpm docs:build` 后运行，用 `@jswork/build-stamp` 计算 `doc_build/` 的构建哈希，替换 `sw.js` 中的 `'__BUILD_ID__'`。
- `sw.js` 刻意不调用 `skipWaiting()`：新 SW 安装后进入 waiting，由 `@jswork/react-pwa-promotion/native` 提示用户确认后发送 `SKIP_WAITING` 再激活并刷新。
- 修改 SW 缓存或静态资源后需重新构建，使构建指纹变化，从而触发更新提示。
- `__DOC_BASE__` 由 `rspress.config.ts` 注入，供 `_pwa-update.tsx` 计算 `swUrl` 与 `scope`。

## 本地与部署

```bash
pnpm docs:dev             # 本地开发预览
pnpm docs:build           # 构建到 doc_build/ 并写入 SW 指纹
DOC_BASE=/fullscreen/ pnpm docs:build   # 模拟 GitHub Pages 子路径构建
pnpm docs:preview         # 预览 doc_build/
```

`.github/workflows/deploy-docs.yml` 在推送到 `main` / `master` 时以 `DOC_BASE=/fullscreen/` 构建，并使用 GitHub Pages 官方 artifact 方案部署 `doc_build/`，不创建 `gh-pages` 分支。

## 同步约定

修改 `src/` 的公开 API 或行为时，需同步更新 `README.md`、`llms.txt` 与本目录的 MDX 页面，避免文档与产物不一致。
