# Ordine Pipeline Bundle Schema Reference

A portable **Pipeline Bundle** (`schemaVersion: 1`) packages a `pipeline` together with the `operations` it references so it can be validated offline and pushed idempotently to any Ordine server.

```json
{
  "schemaVersion": 1,
  "operations": [
    /* Operation[] */
  ],
  "pipeline": {
    /* PipelineData */
  }
}
```

## Operation Object

| Field                 | Required | Notes                                                                     |
| --------------------- | -------- | ------------------------------------------------------------------------- |
| `id`                  | yes      | Stable slug, e.g. `op-lint-markdown`                                      |
| `name`                | yes      | Human-readable title                                                      |
| `description`         | no       | Defaults to `""`                                                          |
| `workspaceId`         | no       | Defaults to target workspace (`"default"`)                                |
| `acceptedObjectTypes` | no       | Subset of `["file", "folder", "github-project", "prompt"]`                |
| `config.executor`     | yes      | Either `script` or `agent` executor (see below)                           |
| `config.inputs`       | no       | Array of `{ id?, name, kind, required, accepts?, description? }`          |
| `config.outputs`      | no       | Array of `{ id?, name, contentType, delivery?, produces?, description? }` |

### Executor Types

1. **Script Executor** (deterministic JS/TS/Python/Shell):

   ```json
   {
     "type": "script",
     "language": "javascript",
     "outputMode": "text",
     "command": "const input = await Bun.stdin.text(); console.log(input.trim());"
   }
   ```

   - `language`: `"javascript" | "typescript" | "python" | "shell"` (or `"bash"`)
   - `outputMode`: `"text" | "json" | "manifest"`
   - `command`: non-empty script source or command

2. **Agent Executor** (LLM / CLI runtime):

   ```json
   {
     "type": "agent",
     "agentMode": "prompt",
     "prompt": "Review the input document and return a complete Markdown report."
   }
   ```

   - `agentMode`: `"prompt"` (requires non-empty `prompt`) or `"skill"` (requires `skillId`)
   - Optional: `agent` (runtime kind), `model`, `systemPrompt`, `allowedTools`

### Output Delivery

- `delivery: "inline"` — passes text/JSON inline to downstream nodes.
- `delivery: "artifact"` — registers an output file directly as a first-class Ordine artifact.
- `contentType`: `"markdown" | "json" | "text" | "html" | "code" | "binary"` (use `"markdown"`, `"json"`, `"text"`, or `"html"` for common deliverables).

## Pipeline Object

| Field           | Required | Notes                                                              |
| --------------- | -------- | ------------------------------------------------------------------ |
| `id`            | yes      | Stable slug, e.g. `pipeline-ppt-copy-check`                        |
| `name`          | yes      | Display name                                                       |
| `description`   | no       | Defaults to `""`                                                   |
| `sharedContext` | no       | Shared prompt context visible across operations                    |
| `tags`          | no       | String array, defaults to `[]`                                     |
| `status`        | no       | `"draft"` (default) or `"ready"`                                   |
| `timeoutMs`     | no       | `null` (default) or positive ms                                    |
| `nodes`         | yes      | Array of `PipelineNode`                                            |
| `edges`         | yes      | Array of `PipelineEdge` (must form a DAG, no self-loops or cycles) |

## Node Types (`node.type` MUST equal `node.data.nodeType`)

| `type` / `data.nodeType` | Purpose                     | Key `data` fields                                                                                                               |
| ------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `start`                  | Pipeline trigger            | `label`, `triggerType` (`"manual" \| "http" \| "schedule"`), `defaultPayload`, `payloadFormat` (`"text" \| "json"`)             |
| `prompt`                 | Static/default prompt input | `label`, `prompt`, `valueType` (`"text" \| "json"`)                                                                             |
| `file`                   | Single file input           | `label`, `filePath`                                                                                                             |
| `folder`                 | Directory input             | `label`, `folderPath`                                                                                                           |
| `operation`              | Execution step              | `label`, `operationId`, `operationName`, `status: "idle"`, optional `checkpoint`, `loopEnabled`, `maxLoopCount`, `gateCriteria` |
| `output-local-path`      | Deliverable sink            | `label`, `localPath` (`""` for managed artifact/HTTP), `storage` (`"artifact" \| "http"`), `outputFileName`                     |
| `end`                    | Lifecycle completion marker | `label` (no I/O)                                                                                                                |

## Edge Object

```json
{
  "id": "e-start-op",
  "source": "node-start",
  "target": "node-op-1"
}
```
