import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths let the build work from any static host or subfolder.
  base: "./",
  plugins: [react()],
});
