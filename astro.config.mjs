import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwind from "@tailwindcss/vite";
import { localNotion } from "./scripts/local-notion.mjs";
import { loadEnv } from "vite";
const env = loadEnv(
  process.env.NODE_ENV || "production",
  process.cwd(),
  "PUBLIC_",
);
const url = new URL(env.PUBLIC_SITE_URL || "http://localhost:4321/");
export default defineConfig({
  site: url.origin,
  base: url.pathname,
  integrations: [react()],
  vite: { plugins: [tailwind(), localNotion()] },
});
