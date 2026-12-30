<div align="center">

<img alt="Ordine" src="docs/assets/logo.svg" width="84" height="84" />

# Ordine（成序）

**定义一次，让 Agent 完成剩余的工作。**

开源、以 AI Agent 为核心的工作流编排工作台。<br/>
通过可视化 DAG 画布组合流水线，调度本地与远程编码 Agent 运行时，支持定时执行、单步重试，并将流水线一键封装为可复用应用。

[![CI](https://github.com/forge-town/ordine/actions/workflows/ci.yml/badge.svg)](https://github.com/forge-town/ordine/actions/workflows/ci.yml)
[![GitHub stars](https://img.shields.io/github/stars/forge-town/ordine?style=flat)](https://github.com/forge-town/ordine/stargazers)

[文档](https://docs.ordine.ai) · [贡献指南](CONTRIBUTING.md) · [安全政策](SECURITY.md)

**[English](README.md) | 简体中文**

</div>

> 🚧 Ordine 目前处于 **Preview 预览**阶段。API、数据模型与工作流在 Beta 前可能调整。

---

## 什么是 Ordine？

Ordine 是一款 **以 AI Agent 为第一公民的工作流编排工作台与执行引擎**。无需再维护散落的胶水脚本，也不必盯着终端一步步人工值守——你可以把输入对象、操作节点、条件分支与输出交付编排成可视化 DAG 流水线，直接调度本机（或远程 Ordine 节点）上已安装的各类 AI 编码 Agent 运行时来执行。

Ordine 同时提供原生桌面端应用（**Ordine**）、自托管 Web 应用、独立 API 与执行服务、CLI 以及 stdio MCP 服务，让开发者与 AI Agent 通过同一套执行引擎完成构建、触发、监控与故障恢复。

## 核心功能

- **可视化流水线画布与封装应用模式** — 通过类型化的 `Start`（手动 / HTTP Webhook 触发）、`Operation`、`Decision`、`Compound`、`File / Folder / GitHub Project / Prompt` 以及 `End`（本地产物 / HTTP 交付）节点编排工作流；发布后的流水线可一键切换为 **封装应用（Packaged App）** 模式，以更纯粹的表单与结果界面运行。
- **多运行时 Agent 调度** — 流水线的每个节点都可以直接绑定原版运行时，或绑定基于原版运行时定制系统提示词与行为的 **智能体（Agent）**，并支持为运行时配置独立环境变量。
- **实时运行追踪与单步重试** — 在侧边栏直接查看运行中与已完成的任务树、产物输出和每步状态，失败节点支持 **步骤级重试（Step-level Retry）**，无需重跑已完成的上游步骤。
- **定时任务与 Webhook 触发** — 侧边栏一级入口内置 **定时任务（Schedule）**，按计划自动调度流水线；也支持通过 **API 密钥** 与可选 Webhook Token 从外部系统触发流水线。
- **本地与远程工作区** — 支持多本地工作区切换，也可直接绑定远程 Ordine 节点（如 Tailscale 或局域网内的 Mac mini / 服务器），按所在节点自动发现可用运行时。
- **全局运行时额度状态栏与用量分析** — 底部状态栏以官方品牌图标实时展示本机各运行时的订阅额度与窗口状态；设置页内的 **用量（Usage）** 视图提供工作区维度的运行次数、耗时、去重 Token、缓存命中率以及按流水线/智能体的消耗统计。
- **能力与资源体系** — 在统一、清爽的设置工作区中集中管理 **操作库（Operations）**、**技能（Skills，支持目录导入）**、**对象（Objects）**、**组件（Components）**、**蒸馏（Distillations）**，以及开箱即用的内置 **连接器（Connectors）**（`GitHub`、`飞书`、`Linear`、`Notion`、`Figma`、`Google Drive`、`Slack`、`Webhook`）。
- **CLI 与 MCP 原生集成** — 内置 `ordine` 命令行工具与 stdio MCP 服务，支持一键接入 Codex CLI、Claude Code 与 OpenCode。

## 界面与功能结构

| 区域                    | 包含内容                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| **左侧主导航栏**        | 本地/远程工作区切换器、全局搜索、**定时任务**、**流水线**列表、运行中与已完成任务树      |
| **画布（Canvas）**      | DAG 可视化编辑器、节点属性与端口检查器、**封装应用**运行视图、全局 Agent 控制面板        |
| **设置 → 智能体**       | **运行时**（自动发现与环境变量配置）、**智能体**（基于运行时的自定义配置）、**用量**统计 |
| **设置 → 能力**         | **技能**（新建与目录导入）、**连接器**（内置第三方平台集成）                             |
| **设置 → 资源**         | **操作库**、**组件**、**对象**、**蒸馏**                                                 |
| **设置 → 工作区与执行** | **语言与外观**、**通知**、**默认项**、**自主权限**、**API 密钥**、**工作区**、**高级**   |
| **底部全局状态栏**      | 当前运行状态与可固定的本地运行时实时额度状态（带官方品牌图标）                           |

## 支持的 Agent 运行时

Ordine 会按当前本地或远程工作区环境自动探测可用运行时：

| 能力维度           | 支持列表                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| **流水线节点执行** | Claude Code、Codex、Pi Agent、OpenCode、Kimi Code、DeepSeek Harness、DeepSeek Reasonix、Hermes、OpenClaw、Kiro、Trae、Mistral Vibe |
| **额度与状态监测** | Claude Code、Codex、Kimi Code、ZCode、GitHub Copilot、Pi Agent、DeepSeek                                                           |
| **MCP 一键安装器** | Codex CLI（`codex`）、Claude Code（`claude`）、OpenCode（`opencode`）                                                              |

---

## 仓库结构

```text
apps/
  desktop-app/   # 原生 Tauri 桌面端应用（"Ordine"，内置服务端与 MCP sidecar）
  app/           # 自托管 Web 应用（TanStack Start / React / Vite）
  server/        # Hono API 与流水线执行服务
  cli/           # Ordine CLI 与 stdio MCP 服务（@ordine/cli）
  create/        # 一键本地启动脚手架（npm create @ordine）
  docs/          # VitePress 文档站点
packages/
  views/         # 共享页面、画布编辑器、设置工作区、底部状态栏
  ui/            # 共享 UI 基础组件与 Ordine 品牌标识（@repo/ui）
  pipeline-engine/  # DAG 流水线执行引擎
  agent/         # 各本地 Agent 运行时适配器与协议桥接
  agent-engine/  # 运行时无关的统一调度与可观测性层
  agent-control/ # 全局 Agent 控制与 MCP 工具目录
  services/      # 领域服务与执行服务
  models/        # Drizzle DAO 与查询层
  db-schema/     # 数据库 Schema 与迁移文件
  schemas/       # 共享 Zod 契约定义
```

---

## 快速开始

### 方式一 — 快速安装（推荐）

最快的本地体验方式，需要 Docker Desktop 提供 PostgreSQL 容器：

```sh
docker run -d --name ordine-postgres -p 127.0.0.1:5432:5432 \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=ordine \
  -v ordine-postgres-data:/var/lib/postgresql/data postgres:16-alpine
until docker exec ordine-postgres pg_isready -U postgres -d ordine >/dev/null 2>&1; do sleep 1; done
npm create @ordine -- --yes
```

这会在 `http://localhost:9430` 启动 Ordine，连接 Docker PostgreSQL，自动执行数据库迁移，并启用本地模式（单用户，无需登录）。

按 `Ctrl+C` 停止应用；数据库容器可另行执行 `docker stop ordine-postgres` 停止。

交互模式（自定义数据目录、端口等）：

```sh
npm create @ordine
```

### 方式二 — 从源码开发（Web + API 服务）

需要安装 [Bun](https://bun.sh)（版本见根 `package.json` 的 `packageManager`）及 Docker：

```sh
# 克隆仓库
git clone https://github.com/forge-town/ordine.git
cd ordine

# 安装依赖
bun install

# 创建环境变量文件
cp apps/app/.env.example apps/app/.env
cp apps/server/.env.example apps/server/.env
```

启动 PostgreSQL 并推送 Schema：

```sh
bun run db:up
cd apps/app && bun run db:push && cd ../..
```

启动开发环境：

```sh
bun run dev
```

| 服务     | 默认地址              |
| -------- | --------------------- |
| Web 应用 | http://localhost:9430 |
| API 服务 | http://localhost:9433 |

> **💡 Local Mode（自托管、单用户）：**
> 在 `apps/app/.env` 中设置 `ORDINE_LOCAL_MODE=true`，首次访问时自动创建本地用户并跳过登录页。
> ⚠️ 请勿在共享或生产环境中启用。

### 方式三 — 运行原生桌面端应用（`Ordine`）

除 Bun 外需配置 Rust 与 Tauri 开发环境：

```sh
bun run --cwd apps/desktop-app tauri:dev
```

桌面端会自动打包并托管内置服务端（默认端口 `19433`）与 MCP sidecar，WebView 开发服务运行在 `http://localhost:9431`。打包与原生测试说明见 [apps/desktop-app/README.md](apps/desktop-app/README.md)。

---

## CLI 与 MCP 集成

Ordine 提供用于操作流水线的 CLI（`ordine`）以及支持安全卸载与诊断的 stdio MCP 服务：

```sh
# 为编码 Agent 注册 Ordine MCP 服务
ordine mcp install codex
ordine mcp install claude
ordine mcp install opencode

# 检查注册状态与端到端协议连通性
ordine mcp status codex
ordine mcp doctor
```

MCP 默认以 **安全模式（safe mode）** 运行：允许只读查询，可逆写操作需加 `--allow-write`，不可逆删除需加 `--allow-irreversible` 或 `--policy yolo`。安装后请开启新的 Agent 会话以重新加载 `ordine.*` 工具列表。

也可以直接通过 CLI 查询与检查执行状态：

```sh
ordine execution readiness
ordine execution pipelines list
ordine execution jobs list
```

---

## 项目状态

Ordine 目前处于 Preview 阶段，API、数据模型和工作流在 Beta 前都可能调整。

## 贡献

Beta 发布前暂不接受外部贡献。当前策略见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 安全

当前还没有公开的安全报告受理流程。预览阶段策略见 [SECURITY.md](SECURITY.md)。

## 文档

访问[文档站点](https://docs.ordine.ai)查看指南、API 参考和技能库。

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=forge-town/ordine&type=Date)](https://star-history.com/#forge-town/ordine&Date)

## 许可证

MIT © 2026 Code Forge AI
