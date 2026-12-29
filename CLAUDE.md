# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目定位

`@jswork/fullscreen` 是一个已发布的 NPM 库：浏览器 Fullscreen API 的轻量、SSR 安全封装。仓库结构参照 `aric-tpls/typescript-rslib-library`（由 `@jswork/http-schema` 实践固化），仓库根即库本体，没有 workspace 子包。

## 常用命令

- `pnpm typecheck` — TypeScript 类型检查（覆盖 `src/` 与 `rspress.config.ts` / `__sites__`）
- `pnpm build` — rslib 构建（CJS + ESM + dts）
- `pnpm dev` — rslib watch 模式（增量构建）
- `pnpm test` — Bun 测试（不是 Jest/Vitest）
- `pnpm docs:dev` — 启动 Rspress v2 文档站
- `pnpm docs:build` — 构建文档站到 `doc_build/`，再由 `scripts/stamp.mjs` 写入 SW 构建指纹
- `pnpm release` — release-it 发布（版本号 → 构建 → GitHub Release；hooks 配置在 `.release-it.json`）

## 架构

源码两文件，职责分离：

- `src/index.ts` — `Fullscreen` 默认导出类：标准与 `webkit` / `moz` / `ms` 前缀方法探测、`isFullscreen` 状态同步、事件监听与 SSR 降级
- `src/types.ts` — 全部公开类型（`FullscreenRequestOptions`、`FullscreenCapableElement`、`FullscreenDocument`、`FullscreenChangeHandler`、`FullscreenListener`）

状态同步：模块加载时若存在 `document`，立即 `sync()` 并绑定一次内部 `fullscreenchange`（含前缀事件）监听；`request` / `exit` / `toggle` / `to` 调用前也会 `sync()`，避免外部改动导致状态陈旧。`Fullscreen.on` 返回的句柄仅移除用户 handler，内部同步监听保留。

构建配置（`rslib.config.ts`）：
- `lib` 拆成 esm / cjs 两项：`index.esm.js`、`index.cjs.js` 和 `index.d.ts`，含 sourcemap 和 banner（配置里由 package.json 生成，替代 `@jswork/tsup-banner`）
- `dts` 只开在 esm 项：两种格式共用同一批声明文件，两边都开就是并发写同一批文件
- **不覆写** `output.library.export: 'default'`：入口除 default 外还有 `export * from './types'`，覆写会让命名导出静默丢失。代价是 `require('pkg')` 需取 `.default`
- 无 UMD 构建（原 tsup 的 umd 分支已删除）

文档站与 PWA：
- `__sites__/README.md` 是文档站目录的维护说明（新增页面、PWA 与构建指纹、本地与部署流程），不作为站点页面发布（`route.exclude`）
- `rspress.config.ts` 在**仓库根**（Rspress CLI 默认发现），文档源（mdx / 静态资源 / PWA 组件）仍在 `__sites__/`，配置里用 `root: __sites__` 指过去
- 页面顺序由 `__sites__/_meta.json` 控制
- `__sites__/public/sw.js`、manifest、图标和 `__sites__/_pwa-update.tsx` 用于文档站 PWA
- SW 不调用 `skipWaiting()`；等待用户确认后由 `@jswork/react-pwa-promotion/native` 发送 `SKIP_WAITING`
- GitHub Actions 使用官方 Pages artifact 方案部署，`DOC_BASE=/fullscreen/`，不创建 `gh-pages` 分支

发布链路：`prepublishOnly` 先跑类型检查、构建和测试；release-it hooks 使用 **pnpm**，其中包含个人机器依赖（`t2k`、`cnpm sync`、GitHub proxy）——除非明确要求，否则保留它们。

## 约定

- 包管理器：**pnpm**，锁文件需要提交，CI 使用 `--frozen-lockfile`
- 测试：Bun test（从 `bun:test` 显式导入 `describe` / `it` / `expect`）
- 源码更新后：`README.md`、`llms.txt` 与 `__sites__/*.mdx` 必须同步更新（保持文档与实际导出/用法一致）
