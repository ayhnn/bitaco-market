import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart({
      server: { entry: "server" },
    }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
    {
      name: "exclude-onnxruntime-wasm-asset",
      generateBundle(_options, bundle) {
        // The admin-only runtime fetches this file on demand through the cached asset proxy.
        for (const [fileName, output] of Object.entries(bundle)) {
          if (
            output.type === "asset" &&
            fileName.includes("ort-wasm-simd-threaded") &&
            fileName.endsWith(".wasm")
          ) {
            delete bundle[fileName];
          }
        }
      },
    },
  ],
});
