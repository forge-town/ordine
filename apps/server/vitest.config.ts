import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    {
      name: "md-text-import",
      transform(_, id) {
        if (id.endsWith(".md")) {
          return `export default ${JSON.stringify(readFileSync(id, "utf8"))}`;
        }
      },
    },
  ],
  resolve: {
    alias: {
      "@ordine/cli/mcp-manager": fileURLToPath(
        new URL("../cli/src/mcp/manager.ts", import.meta.url),
      ),
    },
  },
  test: {
    globals: false,
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
