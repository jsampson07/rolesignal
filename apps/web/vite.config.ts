import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/search": "http://localhost:4000",
      "/companies": "http://localhost:4000",
      "/saved-searches": "http://localhost:4000",
      "/ingestion": "http://localhost:4000",
      "/source-discoveries": "http://localhost:4000",
      "/auth": "http://localhost:4000",
      "/applied-jobs": "http://localhost:4000",
    },
  },
});
