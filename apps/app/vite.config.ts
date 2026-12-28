import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const IS_STORYBOOK = process.argv[1]?.includes("storybook");

export default defineConfig({
  plugins: [
    {
      name: "md-text-import",
      transform(_, id) {
        const filePath = resolve(id.split("?")[0] ?? id);
        if (!filePath.endsWith(".md") || !existsSync(filePath)) {
          return;
        }

        const realFilePath = realpathSync(filePath);

        return {
          code: `export default ${JSON.stringify(readFileSync(realFilePath, "utf8"))}`,
          moduleType: "js",
        };
      },
    },
    ...(!IS_STORYBOOK ? [nitro()] : []),
    tailwindcss(),
    ...(!IS_STORYBOOK ? [tanstackStart({ router: { routeFileIgnorePattern: "\\.test\\." } })] : []),
    viteReact(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    strictPort: true,
  },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            strictExecutionOrder: true,
            codeSplitting: {
              includeDependenciesRecursively: false,
              groups: [
                { name: "framework", test: /node_modules\/(react|react-dom|scheduler|react-is)\// },
                { name: "data", test: /node_modules\/(@tanstack|@refinedev|@trpc|@remix-run)\// },
                {
                  name: "motion",
                  test: /node_modules\/(framer-motion|motion|motion-dom|motion-utils|@animate-ui)\//,
                },
                {
                  name: "controls",
                  test: /node_modules\/(@base-ui|@floating-ui|@radix-ui|react-hook-form|@hookform)\//,
                },
                { name: "validation", test: /node_modules\/(zod)\// },
                {
                  name: "markdown",
                  test: /node_modules\/(react-markdown|remark-[^/]+|micromark[^/]*|mdast-[^/]+|unified|hast-[^/]+|unist-[^/]+)\//,
                },
                {
                  name: "locales",
                  test: /node_modules\/(i18next|react-i18next|i18next-browser-languagedetector)\//,
                },
              ],
            },
          },
        },
      },
    },
  },
  build: {
    target: "esnext",
  },
});
