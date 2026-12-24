import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Built into dist/, which the server serves (site/service.blood): `/` answers dist/index.html, hashed files sit under
// /assets/, and public/ (icons, the manifest, the share-target service worker) lands at the root as is.
// `pnpm dev` proxies the API, raw text (/{name}/raw) and the server-hosted images to the running
// server named in PASTE_DEVELOPMENT_API_URL. There is no default, so nobody writes to a live site by accident.
const developmentApiUrl = process.env.PASTE_DEVELOPMENT_API_URL

export default defineConfig(({ command }) => {
  if (command === "serve" && !developmentApiUrl)
    throw new Error("Set PASTE_DEVELOPMENT_API_URL to the address of a server you run yourself.")
  return {
    base: "/",
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
    build: { outDir: "dist", emptyOutDir: true },
    server: developmentApiUrl
      ? {
          proxy: {
            "/api": developmentApiUrl,
            "^/[0-9a-f]{32}\\..*": developmentApiUrl,
            "^/[^/]+/raw$": developmentApiUrl,
          },
        }
      : {},
  }
})
