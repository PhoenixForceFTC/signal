import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths let the build work from any static host or subfolder.
  base: "./",
  plugins: [react()],
  build: {
    rollupOptions: {
      // Studio, and SIGNAL Lab as its own page so research code never loads with the editor.
      input: { studio: "index.html", lab: "lab.html" },
    },
  },
});
