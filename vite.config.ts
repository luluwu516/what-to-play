import { defineConfig, loadEnv, type Connect } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";
import { handleBgg } from "./src/lib/bgg-core";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const token = env.BGG_API_TOKEN;

  // In dev, mirror what the Netlify functions do for prod: serve
  // /api/bgg/search and /api/bgg/thing locally so the browser code can
  // call the same URLs in both environments.
  const bggDevProxy = {
    name: "bgg-dev-proxy",
    configureServer(server: { middlewares: Connect.Server }) {
      for (const kind of ["search", "thing"] as const) {
        server.middlewares.use(`/api/bgg/${kind}`, async (req, res) => {
          const params = new URL(req.url ?? "", "http://x").searchParams;
          const { status, body } = await handleBgg(kind, params, token);
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        });
      }
    },
  };

  return {
    plugins: [
      react(),
      tailwindcss(),
      bggDevProxy,
      // App-shell offline support. The collection lives in IndexedDB and works
      // fully offline; this precaches the HTML/JS/CSS so the app opens with no
      // network. BGG lookups are the one online-only feature and degrade to
      // manual entry when offline.
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: "auto",
        // We already ship a hand-written public/site.webmanifest linked from
        // index.html — don't let the plugin generate a second, conflicting one.
        manifest: false,
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
          // Offline SPA navigations fall back to the cached index.html, except
          // BGG proxy calls. Those aren't precached either, so they always hit
          // the network.
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/api\//],
          // The Fredoka font comes from Google; keep a copy so it still
          // renders offline.
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.origin === "https://fonts.googleapis.com" ||
                url.origin === "https://fonts.gstatic.com",
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts",
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
