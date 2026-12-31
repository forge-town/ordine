---
name: ordine-pipeline
description: Author, validate, pull, and push Ordine Pipelines and Operations from external coding agents (Codex, Antigravity, Claude Code) to a remote Ordine server (such as a Mac mini via Relay) and return a direct preview URL. Use when the user wants to build or edit an Ordine pipeline in their coding agent and upload it to a remote Ordine runner without running a local Ordine server.
---

# Ordine Pipeline (Remote Authoring & Push)

Build Ordine Pipelines locally in Codex, Antigravity, or Claude Code, validate them offline against Ordine's exact schemas, push them to a remote Ordine server (for example a Mac mini exposed via Relay), and hand the user a direct Canvas preview URL.

## Prerequisites

Use the installed `ordine` CLI (or `bun apps/cli/src/index.ts` inside the Ordine repository).

### 1. Connect to a Remote Ordine Server

Save a remote node once (API key is stored locally at `~/.ordine/cli-remotes.json` with `0600` permissions and never printed unmasked):

```bash
export ORDINE_API_KEY="ord_..."
ordine remote add hellomac-mini \
  --url https://relay.ordine.ai/nodes/hellomac-mini \
  --api-key-env ORDINE_API_KEY \
  --workspace default \
  --web-url http://localhost:9431 \
  --use
```

Verify connectivity and authentication before pushing:

```bash
ordine --json remote check
```

To target a non-default remote for a single command without switching the active remote, pass `--remote <name>` (or set `ORDINE_API_URL` + `ORDINE_API_KEY`).

**Security rules:**

- Never echo, log, commit, or paste raw API keys into bundle files, prompts, or chat replies.
- Only trigger execution when the user explicitly asks to run the pipeline.

## Workflow

### Step 1: Inspect Existing Remote Resources

Check what pipelines and operations already exist on the target server so you reuse or update IDs cleanly instead of duplicating:

```bash
ordine --json pipeline list
ordine --json operation list
```

To edit an existing pipeline locally with all its referenced operations, pull a portable **Pipeline Bundle**:

```bash
ordine pipeline pull <pipeline-id> --out ./pipeline-bundle.json
```

### Step 2: Author a Portable Pipeline Bundle

Write a single JSON file (`schemaVersion: 1`) containing `operations` and `pipeline`. See [references/bundle-schema.md](references/bundle-schema.md) for the exact node/executor contract and [references/example-bundle.json](references/example-bundle.json) for a complete runnable template.

Core authoring principles:

- **Design by data dependency (DAG)**: chain steps sequentially only when downstream truly consumes upstream; branch in parallel when independent.
- **Keep `node.type === node.data.nodeType`**: every node must match its `data.nodeType`.
- **Use managed artifact or HTTP delivery on Output nodes**: set `storage: "artifact"` (or `"http"`) on `output-local-path` nodes for headless/remote runners; `end` marks completion only and does not perform I/O.
- **Preserve full content fidelity**: every operation only receives direct upstream outputs; final polish/export operations must emit the complete deliverable, not a summary.
- **Use clean left-to-right coordinates**: increment `position.x` by ~320 per DAG layer and offset parallel branches in `position.y` by ~200.

### Step 3: Validate Offline Before Touching the Server

Always run offline validation first and fix every `error` before pushing:

```bash
ordine --json pipeline validate ./pipeline-bundle.json --strict-operations
```

If the pipeline intentionally references operations that already live on the remote server, omit `--strict-operations` and verify with `--dry-run`:

```bash
ordine --json pipeline push ./pipeline-bundle.json --dry-run
```

### Step 4: Push to the Remote Server & Preview

Push idempotently upserts every operation in `bundle.operations` (`PUT /api/operations`) and then upserts the pipeline (`PUT /api/pipelines`):

```bash
ordine --json pipeline push ./pipeline-bundle.json
```

Example JSON response:

```json
{
  "ok": true,
  "pipelineId": "pipeline-weekly-digest",
  "name": "Weekly Digest",
  "version": 1,
  "status": "draft",
  "workspaceId": "default",
  "operationsPushed": [{ "id": "op-summarize-notes", "name": "Summarize Notes" }],
  "previewUrl": "http://localhost:9431/canvas?id=pipeline-weekly-digest&remote=hellomac-mini"
}
```

### Step 5: Hand Off to the User

Return:

1. Target remote name / URL and workspace ID
2. Pushed `pipelineId`, `version`, and list of pushed `operations`
3. The clickable `previewUrl` (or open it in the side browser if the user asked to preview immediately) so the user can inspect the Canvas and trigger/approve execution on the remote node.

## Optional: Run a Pipeline

Only run when the user has authorized execution. This command publishes the latest canvas snapshot and submits one request without requiring version or revision flags:

```bash
ordine --json pipeline run <pipeline-id>
```

Only an enabled workspace-owner API key whose ID matches the target node’s `ORDINE_EXECUTION_DIRECT_API_KEY_ID` can skip pipeline approval. This setting takes a key ID, never a name or token. Other keys follow the normal approval policy. If the setting is unset, no key receives this exemption.

Only `accepted` returns a `jobId` and `jobUrl` (`/pipelines/jobs/<jobId>`, with `?remote=<name>` for a named remote). For `awaiting_approval`, ask the user to approve in the Ordine client, then check the same request with `ordine --json execution run-requests get <requestId>` on the same node. Never approve your own request or resubmit while waiting.
