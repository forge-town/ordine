<div align="center">

<img alt="Ordine" src="docs/assets/logo.svg" width="84" height="84" />

# Ordine

**Define once. Let your agents handle the rest.**

The open-source, AI-Agent-first workflow orchestration workbench.<br/>
Compose visual DAG pipelines, dispatch across local and remote coding-agent runtimes, schedule recurring runs, and package workflows into reusable apps.

[![CI](https://github.com/forge-town/ordine/actions/workflows/ci.yml/badge.svg)](https://github.com/forge-town/ordine/actions/workflows/ci.yml)
[![GitHub stars](https://img.shields.io/github/stars/forge-town/ordine?style=flat)](https://github.com/forge-town/ordine/stargazers)

[Documentation](https://docs.ordine.ai) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

**English | [简体中文](README.zh-CN.md)**

</div>

> 🚧 Ordine is currently in **Preview**. APIs, data models, and workflows may change before beta.

---

## What is Ordine?

Ordine is an **AI-Agent-first workflow orchestration workbench and execution engine**. Instead of babysitting ad-hoc terminal runs or fragile glue scripts, you compose typed inputs, operations, decisions, and outputs into visual DAG pipelines — then dispatch each step directly to the coding and AI agent runtimes already installed on your machine (or on a remote Ordine node).

Ordine ships as a native desktop app (**Ordine**), a self-hosted web app, a standalone API & execution server, a CLI, and a stdio MCP server so both humans and coding agents can build, trigger, inspect, and recover pipelines through one unified execution engine.

## Core Features

- **Visual Pipeline Canvas & Packaged App Mode** — Author DAG workflows with typed `Start` (manual or HTTP webhook), `Operation`, `Decision`, `Compound`, `File / Folder / GitHub Project / Prompt`, and `End` (local artifact or HTTP delivery) nodes. Flip any published pipeline into **Packaged App** mode to run it with a focused input-and-result interface.
- **Multi-Runtime Agent Dispatch** — Bind each pipeline step to a vanilla local agent runtime or a custom **Agent** (custom system prompt & behavior layered over a base runtime), with per-runtime environment variable configuration.
- **Live Execution & Step-Level Retry** — Monitor active and completed runs directly in the sidebar, inspect step outputs and artifacts, and retry from a failed step without re-running completed upstream work.
- **Scheduled Routines & Webhook Triggers** — Manage recurring pipelines as a first-class **Schedule** view in the primary navigation, or trigger pipelines externally via HTTP webhooks protected by **API Keys** and optional webhook tokens.
- **Local & Remote Workspaces** — Switch between local workspaces or bind to remote Ordine nodes (for example, a Mac mini or Linux host over Tailscale or LAN) with automatic per-node runtime discovery.
- **Runtime Quota Status Bar & Usage Analytics** — Track real-time subscription/quota windows for local runtimes in the global bottom status bar, and review workspace-level **Usage** analytics (runs, duration, deduplicated tokens, cache hits, and per-pipeline / per-agent breakdowns).
- **Capabilities & Resource Libraries** — Organize reusable **Operations**, **Skills** (with directory import), **Objects**, **Components**, **Distillations**, and built-in **Connectors** (`GitHub`, `Feishu`, `Linear`, `Notion`, `Figma`, `Google Drive`, `Slack`, `Webhook`) inside a unified Settings workspace.
- **CLI & MCP Native** — Operate pipelines, inspect jobs, download artifacts, and register Ordine as an MCP server for Codex CLI, Claude Code, and OpenCode.

## Navigation & Workspace Map

| Area                               | What lives there                                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Primary Sidebar**                | Workspace Switcher (local & remote), Command Search, **Schedule**, **Pipelines**, Running & Completed Jobs tree |
| **Canvas**                         | Visual DAG editor, node properties & ports inspector, **Packaged App** runner, global Agent Control panel       |
| **Settings → Agents**              | **Runtimes** (auto-detected runtimes & env config), **Agents** (custom runtime overlays), **Usage** analytics   |
| **Settings → Capabilities**        | **Skills** (create & import), **Connectors** (built-in third-party platform integrations)                       |
| **Settings → Resources**           | **Operations**, **Components**, **Objects**, **Distillations**                                                  |
| **Settings → Workspace & Control** | **Language & Theme**, **Notifications**, **Defaults**, **Autonomy**, **API Keys**, **Workspace**, **Advanced**  |
| **Global Status Bar**              | Active execution status and pinned local runtime quota indicators with official brand icons                     |

## Supported Agent Runtimes

Ordine automatically discovers installed runtimes on the active local or remote workspace:

| Capability                  | Runtimes                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Pipeline Execution**      | Claude Code, Codex, Pi Agent, OpenCode, Kimi Code, DeepSeek Harness, DeepSeek Reasonix, Hermes, OpenClaw, Kiro, Trae, Mistral Vibe |
| **Quota & Status Tracking** | Claude Code, Codex, Kimi Code, ZCode, GitHub Copilot, Pi Agent, DeepSeek                                                           |
| **MCP Client Installers**   | Codex CLI (`codex`), Claude Code (`claude`), OpenCode (`opencode`)                                                                 |

---

## Repository Structure

```text
apps/
  desktop-app/   # Native Tauri desktop app ("Ordine", bundled server + MCP sidecars)
  app/           # Self-hosted Web UI (TanStack Start / React / Vite)
  server/        # Hono API & pipeline execution server
  cli/           # Ordine CLI & stdio MCP server (@ordine/cli)
  create/        # One-command local bootstrapper (npm create @ordine)
  docs/          # VitePress documentation site
packages/
  views/         # Shared pages, Canvas editor, Settings workspace, Status Bar
  ui/            # Shared UI primitives & Ordine brand mark (@repo/ui)
  pipeline-engine/  # DAG execution engine
  agent/         # Concrete local runtime adapters & protocol bridges
  agent-engine/  # Runtime-agnostic dispatch & observability
  agent-control/ # Global agent control & MCP tool catalog
  services/      # Domain & execution services
  models/        # Drizzle DAOs & queries
  db-schema/     # Database schema & migrations
  schemas/       # Shared Zod contracts
```

---

## Quick Start

### Option 1 — Quick install (recommended)

The fastest way to run Ordine locally. Docker Desktop is required for the PostgreSQL container:

```sh
docker run -d --name ordine-postgres -p 127.0.0.1:5432:5432 \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=ordine \
  -v ordine-postgres-data:/var/lib/postgresql/data postgres:16-alpine
until docker exec ordine-postgres pg_isready -U postgres -d ordine >/dev/null 2>&1; do sleep 1; done
npm create @ordine -- --yes
```

This starts Ordine at `http://localhost:9430` using the Docker PostgreSQL database, runs migrations automatically, and enables local mode (single-user, no login required).

To stop the app, press `Ctrl+C`. Stop the database separately with `docker stop ordine-postgres`.

For interactive mode (choose data directory, port, etc.):

```sh
npm create @ordine
```

### Option 2 — Develop from source (Web + API Server)

Requires [Bun](https://bun.sh) (see `packageManager` in `package.json`) and Docker for PostgreSQL:

```sh
# Clone the repository
git clone https://github.com/forge-town/ordine.git
cd ordine

# Install dependencies
bun install

# Create env files
cp apps/app/.env.example apps/app/.env
cp apps/server/.env.example apps/server/.env
```

Start PostgreSQL and push the schema:

```sh
bun run db:up
cd apps/app && bun run db:push && cd ../..
```

Start the development servers:

```sh
bun run dev
```

| Service    | Default URL           |
| ---------- | --------------------- |
| Web app    | http://localhost:9430 |
| API server | http://localhost:9433 |

> **💡 Local Mode (self-hosted, single-user):**
> Set `ORDINE_LOCAL_MODE=true` in `apps/app/.env` to skip the login page and auto-create a local user on first visit.
> ⚠️ Do **not** enable in shared or production environments.

### Option 3 — Run the Native Desktop App (`Ordine`)

Requires Rust + Tauri prerequisites in addition to Bun:

```sh
bun run --cwd apps/desktop-app tauri:dev
```

The desktop app bundles its own supervised server sidecar (default port `19433`) and MCP sidecar, with WebView dev server on `http://localhost:9431`. See [apps/desktop-app/README.md](apps/desktop-app/README.md) for packaging and native testing details.

---

## CLI & MCP Integration

Ordine includes a CLI (`ordine`) for pipeline execution and a stdio MCP server with deletion-safe installers for coding agents:

```sh
# Register Ordine MCP in your coding agent
ordine mcp install codex
ordine mcp install claude
ordine mcp install opencode

# Verify registration and end-to-end protocol health
ordine mcp status codex
ordine mcp doctor
```

By default, MCP runs in **safe mode**: reads are enabled, reversible writes require `--allow-write`, and irreversible deletes require `--allow-irreversible` or `--policy yolo`. Open a fresh agent session after installing so the client reloads the `ordine.*` tool list.

You can also inspect and drive pipeline executions directly from the terminal:

```sh
ordine execution readiness
ordine execution pipelines list
ordine execution jobs list
```

---

## Project Status

Ordine is in preview. APIs, data models, and workflows may change before beta.

## Contributing

External contributions are paused until the beta release. See [CONTRIBUTING.md](CONTRIBUTING.md) for the current policy.

## Security

Ordine does not have a public security intake process yet. See [SECURITY.md](SECURITY.md) for the current preview-stage policy.

## Documentation

Visit the [documentation site](https://docs.ordine.ai) for guides, API reference, and the skill library.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=forge-town/ordine&type=Date)](https://star-history.com/#forge-town/ordine&Date)

## License

MIT © 2026 Code Forge AI
