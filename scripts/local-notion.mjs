import { loadEnv } from "vite";
import { createHandler } from "../supabase/functions/_shared/server.ts";

export function localNotion() {
  let config;
  return {
    name: "navi-local-notion",
    apply: "serve",
    config(_, { mode }) {
      const env = loadEnv(mode, process.cwd(), "");
      if (!env.NOTION_TOKEN || !env.NOTION_DATA_SOURCE_ID) return;
      config = env;
      return {
        define: { "import.meta.env.PUBLIC_LOCAL_NOTION": JSON.stringify("1") },
      };
    },
    configureServer(server) {
      if (!config) return;
      const buckets = new Map();
      const admit = (_, route) => {
        const now = Date.now();
        let hits = buckets.get(route);
        if (!hits || now - hits.start >= 60000) {
          hits = { start: now, count: 0 };
          buckets.set(route, hits);
        }
        return ++hits.count <= (route === "sites" ? 30 : 4);
      };
      server.middlewares.use("/__navi", async (req, res) => {
        const route = req.url.slice(1),
          host = req.headers.host || "",
          origin = "http://" + host;
        if (
          !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
          !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
            req.socket.remoteAddress,
          ) ||
          !["sites", "submit", "feedback"].includes(route) ||
          (req.headers.origin && req.headers.origin !== origin) ||
          (req.method !== "GET" && !req.headers.origin)
        ) {
          res.writeHead(403).end();
          return;
        }
        try {
          const headers = new Headers({ origin });
          const init = { method: req.method, headers };
          if (req.method === "POST") {
            const chunks = [];
            let bytes = 0;
            for await (const chunk of req) {
              bytes += chunk.length;
              if (bytes > 3200000) {
                res.writeHead(413).end();
                return;
              }
              chunks.push(chunk);
            }
            init.body = Buffer.concat(chunks);
            headers.set("content-type", req.headers["content-type"] || "");
            headers.set("content-length", String(bytes));
          }
          const handle = createHandler(
            (key) => (key === "SITE_ORIGIN" ? origin : config[key] || ""),
            admit,
          );
          const response = await handle(route)(
            new Request(origin + "/__navi/" + route, init),
          );
          res
            .writeHead(response.status, Object.fromEntries(response.headers))
            .end(await response.text());
        } catch {
          res.writeHead(502).end();
        }
      });
    },
  };
}
