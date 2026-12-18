import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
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
});
