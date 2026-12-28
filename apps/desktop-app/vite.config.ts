import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [
    tanstackRouter({ routesDirectory: "./src/routes", autoCodeSplitting: true }),
    tailwindcss(),
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const dependency = id.split("/node_modules/").at(-1);
          if (!dependency || !id.includes("/node_modules/")) return;
          if (/^(react|react-dom|scheduler|react-is)\//.test(dependency)) return "framework";
          if (/^(@tanstack|@refinedev|@trpc|@remix-run)\//.test(dependency)) return "data";
          if (/^(framer-motion|motion|motion-dom|motion-utils|@animate-ui)\//.test(dependency))
            return "motion";
          if (/^(@base-ui|@floating-ui|@radix-ui|react-hook-form|@hookform)\//.test(dependency))
            return "controls";
          if (/^(zod)\//.test(dependency)) return "validation";
          if (
            /^(react-markdown|remark-[^/]+|micromark[^/]*|mdast-[^/]+|unified|hast-[^/]+|unist-[^/]+)\//.test(
              dependency,
            )
          )
            return "markdown";
          if (/^(i18next|react-i18next|i18next-browser-languagedetector)\//.test(dependency))
            return "locales";
        },
      },
    },
  },
  clearScreen: false,
  server: {
    port: 9431,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 9432 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
