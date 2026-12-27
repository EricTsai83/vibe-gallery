import { wgslVitePlugin } from "vgpu/client";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [wgslVitePlugin(), react(), tailwindcss()],
});
