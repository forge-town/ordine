---
name: ordine-control
description: Use the Ordine CLI to manage remote server profiles, inspect/pull/validate/push pipelines and operations, and inspect or execute authorized v2 runs.
---

# Ordine Control

Use the installed `ordine` CLI or, from the repository root, `bun apps/cli/src/index.ts`.

## Target and authorization

- Confirm the target server (`--remote <name>`, active profile via `ordine remote list`, or `ORDINE_API_URL`, default `http://localhost:19433`) before any write or run.
- Authentication supports saved remote profiles (`~/.ordine/cli-remotes.json`, `0600`), `ORDINE_API_KEY` / `ORDINE_API_KEY_FILE`, `ORDINE_AGENT_API_TOKEN` / `ORDINE_AGENT_API_TOKEN_FILE`, or desktop mode (`ORDINE_AUTH_MODE=desktop` with `ORDINE_DESKTOP_AUTH_TOKEN(_FILE)`). Never print or copy token values into arguments, files, logs, or responses.
- Use `ordine --json remote check` when establishing or diagnosing a connection.
- For authoring and pushing complete Pipeline Bundles from Codex / Antigravity, see `skills/ordine-pipeline/SKILL.md`.

## Commands

Place global options (`--json`, `--remote <name>`, `--api-url <url>`, `--web-url <url>`) before the subcommand:

```bash
# Remote profiles
bun apps/cli/src/index.ts --json remote list
bun apps/cli/src/index.ts --json remote check [name]

# Authoring and execution (pipeline run needs no version or revision flags)
bun apps/cli/src/index.ts --json operation list [--workspace default]
bun apps/cli/src/index.ts --json pipeline list [--workspace default]
bun apps/cli/src/index.ts --json pipeline get <pipeline-id>
bun apps/cli/src/index.ts pipeline pull <pipeline-id> --out ./bundle.json
bun apps/cli/src/index.ts --json pipeline validate ./bundle.json [--strict-operations]
bun apps/cli/src/index.ts --json pipeline push ./bundle.json [--dry-run] [--web-url <url>]
bun apps/cli/src/index.ts --json pipeline run <pipeline-id> [--web-url <url>]

# Job inspection
bun apps/cli/src/index.ts execution jobs list
bun apps/cli/src/index.ts execution jobs get <job-id>
bun apps/cli/src/index.ts execution jobs result <job-id>
bun apps/cli/src/index.ts execution jobs events <job-id>
```

Execute only when the user asked to run a pipeline or execution is part of authorized validation. The run command publishes the latest canvas snapshot and submits one request.

Only an enabled workspace-owner API key whose ID matches the target node’s `ORDINE_EXECUTION_DIRECT_API_KEY_ID` can skip pipeline approval. This setting takes a key ID, never a name or token. Other keys follow the normal approval policy. If the setting is unset, no key receives this exemption.

Only `accepted` returns a `jobId` and `jobUrl` (`/pipelines/jobs/<jobId>`, with `?remote=<name>` for a named remote). For `awaiting_approval`, ask the user to approve in the Ordine client, then check the same request with `ordine --json execution run-requests get <requestId>` on the same node. Never approve your own request or resubmit while waiting.
