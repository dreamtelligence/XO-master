import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  build: {
    outDir: "dist/client",
  },
  optimizeDeps: {
    include: ["react", "react-dom/client"],
  },
  server: {
    host: "127.0.0.1",
    port: 8780,
    strictPort: true,
    watch: { ignored: ["**/evidence/**", "**/.runtime/**", "**/*.py", "**/README.md", "**/design-qa.md", "**/tests/**"] },
    proxy: { "/api/live": { target: "ws://127.0.0.1:8782", ws: true }, "/api": { target: "http://127.0.0.1:8781" } },
    allowedHosts: ["terminal.local"],
    warmup: {
      clientFiles: ["./src/main.jsx"],
    },
  },
  plugins: [react()],
});
