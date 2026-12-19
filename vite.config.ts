import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

const isHostedPreviewContainer = Boolean(process.env["APPLET_ID"] || process.env["K_SERVICE"]);

export default defineConfig(({ command }) => {
  const useCloudflarePlugin = !(command === "serve" && isHostedPreviewContainer);

  return {
    build: {
      sourcemap: false,
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
      hmr: false,
    },
    optimizeDeps: {
      exclude: ["@jsquash/webp"],
    },
    plugins: [
      ...(useCloudflarePlugin ? [cloudflare({ viteEnvironment: { name: "ssr" } })] : []),
      tanstackStart({
        server: { entry: "server" },
        router: {
          codeSplittingOptions: {
            defaultBehavior: [],
            addHmr: false,
          },
        },
      }),
      react(),
      tailwindcss(),
      tsconfigPaths(),
    ],
  };
});
