import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths let the build work from any static host or subfolder.
  base: "./",
  plugins: [react()],
  build: {
    rollupOptions: {
      // The homepage at the root, Start (first-visit set-up) and Studio in their own folders, and
      // SIGNAL Lab as its own page so research code never loads with the editor.
      input: { home: "index.html", start: "start/index.html", studio: "studio/index.html", lab: "lab.html" },
    },
  },
});
