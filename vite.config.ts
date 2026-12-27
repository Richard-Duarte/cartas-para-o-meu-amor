import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
// @ts-expect-error JS plugin alongside the TS vite config
import { grokPwaPlugin } from "./scripts/grok-pwa-plugin.mjs";
// @ts-expect-error JS plugin alongside the TS vite config
import { appEnvPlugin } from "./scripts/app-env-plugin.mjs";
import { isMigrationFile } from "./scripts/migration-plan.mjs";
import { PADRAO_CDN, PASTAS_ARTE } from "./src/lib/robos.mjs";

const NA_NETLIFY = process.env.NITRO_PRESET === "netlify" || Boolean(process.env.NETLIFY);

/** Versão do build para o service worker (/sw.js?v=…): cada deploy troca os caches. */
const VERSAO =
  (process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMMIT_REF || "").slice(0, 10) ||
  process.env.VERCEL_DEPLOYMENT_ID ||
  `local-${Date.now().toString(36)}`;

/** Arte sem versão no nome: um dia no aparelho; depois disso usa a guardada e busca a nova por trás. */
const GUARDA_UM_DIA = "public, max-age=86400, stale-while-revalidate=604800";

/**
 * Cabeçalhos dos arquivos da CDN e das respostas da função (o nitro escreve os dois). Sem X-Frame-Options nem CSP:
 * a prévia do Grok abre o site dentro de um quadro, e pagamento, mapas e vídeo vêm de outros endereços.
 */
const CABECALHOS = {
  "/**": {
    headers: {
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "strict-transport-security": "max-age=31536000",
      // Microfone para o recado de voz; câmera nunca. O que não está na lista (som do YouTube, tela cheia) segue o padrão.
      "permissions-policy": "camera=(), microphone=(self), geolocation=(self)",
      // Mostra qual versão está no ar (scripts/confere-publicado.mjs).
      "x-versao": VERSAO,
    },
  },
  ...Object.fromEntries(["draco", "icons", "logos", "og", "pwa", "splash"].map((pasta) => [`/${pasta}/**`, { headers: { "cache-control": GUARDA_UM_DIA } }])),
  ...Object.fromEntries(
    PASTAS_ARTE.map((pasta) => [
      `/${pasta}/**`,
      {
        headers: {
          // /assets tem o conteúdo no nome do arquivo: o nitro já manda guardar para sempre.
          ...(pasta === "assets" ? {} : { "cache-control": GUARDA_UM_DIA }),
          "cross-origin-resource-policy": "same-site",
          "x-robots-tag": "noai, noimageai",
        },
      },
    ]),
  ),
};

/** The files `src/lib/db.ts` globs — same directory, same non-recursive scope. */
function hasGlobbedMigrations(root: string): boolean {
  try {
    return readdirSync(join(root, "migrations")).some(isMigrationFile);
  } catch {
    return false;
  }
}

/**
 * Finish PGLite bootstrap during dev-server setup (before traffic). Vite awaits
 * async `configureServer` hooks. Production: `src/lib/db` kicks `ensureDbReady`
 * on import.
 *
 * Vite awaiting the hook puts this on time-to-first-render, so an app with no
 * migrations — no schema to apply — skips it entirely rather than paying for a
 * PGLite instance it never queries.
 */
function pgliteBootstrapPlugin(): Plugin {
  return {
    name: "app-builder:pglite-bootstrap",
    apply: "serve",
    configureServer(server) {
      if (!hasGlobbedMigrations(server.config.root)) return;
      // Boot Postgres after the port is open. Awaiting it inside this hook
      // deadlocks Vite's module loader, so the preview never appears and the
      // database never finishes starting. The first query still waits on the
      // same ready promise.
      const boot = () => {
        void server
          .ssrLoadModule("/src/lib/db.ts")
          .then(async (mod) => {
            const ready = (mod as { ensureDbReady?: () => Promise<void> }).ensureDbReady;
            if (typeof ready === "function") await ready();
            console.log("[db] pronto");
          })
          .catch((err) => {
            console.error("[app-builder] DB bootstrap failed:", err);
          });
      };
      if (server.httpServer?.listening) boot();
      else server.httpServer?.once("listening", boot);
    },
  };
}

/**
 * O PGlite (17 MB) é o banco da prévia local. No navegador nunca roda, mas os arquivos dele iam para a pasta pública;
 * na função da Netlify também não: sem DATABASE_URL, o erro diz o que falta.
 */
function semPglitePlugin(): Plugin {
  const VAZIO = "\0sem-pglite";
  return {
    name: "cartas:sem-pglite",
    apply: "build",
    enforce: "pre",
    resolveId(id) {
      if (id === "@electric-sql/pglite" && (NA_NETLIFY || this.environment.name === "client")) return VAZIO;
    },
    load(id) {
      if (id === VAZIO) return `export class PGlite { constructor() { throw new Error("Falta DATABASE_URL: o site publicado precisa do Postgres."); } }`;
    },
  };
}

/**
 * Live-preview OAuth popup — handled HERE so the agent never has to create a
 * `/auth/popup` route (and cannot break it by scaffolding a React page that
 * paints the full app shell in the popup).
 *
 * `signIn` (client.ts) opens `/auth/popup?providerId=…` in a top-level window.
 * This middleware runs before TanStack Start, calls `handleAuthPopupRequest`,
 * and returns the 302 / completion HTML. Deployed apps do not use the popup
 * (full-page OAuth redirect), so `apply: "serve"` is enough.
 */
function authPopupPlugin(): Plugin {
  return {
    name: "app-builder:auth-popup",
    apply: "serve",
    configureServer(server) {
      // Register immediately (not in a returned post-hook) so we run BEFORE
      // TanStack Start / the SPA HTML fallback. A model-authored
      // `src/routes/auth/popup.tsx` React page must never win this path.
      server.middlewares.use(async (req, res, next) => {
        try {
          const rawUrl = req.url ?? "";
          const pathOnly = rawUrl.split("?", 1)[0] ?? "";
          if (pathOnly !== "/auth/popup") {
            next();
            return;
          }
          if ((req.method ?? "GET").toUpperCase() !== "GET") {
            res.statusCode = 405;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.end("Method Not Allowed");
            return;
          }

          const host = String(
            req.headers["x-forwarded-host"] ?? req.headers.host ?? "localhost:8080",
          );
          const proto = String(
            req.headers["x-forwarded-proto"] ??
              ((req.socket as { encrypted?: boolean } | undefined)?.encrypted ? "https" : "http"),
          );
          const requestHeaders = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (value === undefined) continue;
            if (Array.isArray(value)) {
              for (const v of value) requestHeaders.append(key, v);
            } else {
              requestHeaders.set(key, value);
            }
          }
          // Ensure Host is the public preview host so Better Auth's dynamic
          // baseURL / redirect_uri match the popup origin.
          if (!requestHeaders.has("host")) requestHeaders.set("host", host);

          const request = new Request(`${proto}://${host}${rawUrl}`, {
            method: "GET",
            headers: requestHeaders,
          });

          const mod = (await server.ssrLoadModule("/src/lib/auth/popup.server.ts")) as {
            handleAuthPopupRequest: (req: Request) => Promise<Response>;
          };
          const response = await mod.handleAuthPopupRequest(request);

          res.statusCode = response.status;
          // Preserve multiple Set-Cookie headers (OAuth state + session).
          const setCookies =
            typeof response.headers.getSetCookie === "function"
              ? response.headers.getSetCookie()
              : [];
          response.headers.forEach((value, key) => {
            if (key.toLowerCase() === "set-cookie") return;
            res.setHeader(key, value);
          });
          for (const cookie of setCookies) {
            res.appendHeader("set-cookie", cookie);
          }
          const body = Buffer.from(await response.arrayBuffer());
          res.end(body);
        } catch (err) {
          console.error("[app-builder] /auth/popup handler failed:", err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.end("auth popup failed");
          }
        }
      });
    },
  };
}

// `0.0.0.0:8080` is the live-preview contract — don't change host/port.
// The dev server starts once `src/router.tsx` and `src/routes/` exist — see
// AGENTS.md § "First scaffold".
export default defineConfig(({ command, isPreview }) => ({
  server: {
    host: "0.0.0.0",
    port: 8080,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 8081,
    strictPort: true,
  },
  resolve: { tsconfigPaths: true },
  define: { __APP_BUILD__: JSON.stringify(VERSAO) },
  optimizeDeps: { include: ["mediabunny", "@mediabunny/aac-encoder"] },
  plugins: [
    pgliteBootstrapPlugin(),
    semPglitePlugin(),
    // Before tanstackStart so /auth/popup never falls through to the SPA.
    authPopupPlugin(),
    // Dev-only /__app-env, read by scripts/check-auth-invariant.mjs.
    appEnvPlugin(),
    // PWA head + ?install=1 tutorial page; runs before Start/Nitro.
    grokPwaPlugin(),
    tailwindcss(),
    tanstackStart(),
    ...(command === "build" || isPreview
      ? [
          nitro({
            // Netlify sets NETLIFY (and we also set NITRO_PRESET=netlify in
            // netlify.toml). Anywhere else, including Vercel, keeps the
            // existing vercel preset so that build stays unchanged.
            preset: NA_NETLIFY ? "netlify" : "vercel",
            // Auto-registers server/middleware/* (the PWA install page +
            // manifest + head-tag middleware). Nitro v3 defaults serverDir to
            // false, so removing this silently unwires /?install=1 on deploys.
            serverDir: "./server",
            routeRules: CABECALHOS,
            // Arte, sons e modelos saem direto da CDN, sem passar pelo servidor: a tranca deles fica no roteador
            // (na Netlify, em netlify/edge-functions).
            vercel: {
              config: {
                version: 3,
                routes: [
                  { src: "/(?!api/|robots\\.txt$)(.*)", has: [{ type: "header", key: "user-agent", value: PADRAO_CDN }], status: 403 },
                  { src: `/(${PASTAS_ARTE.join("|")})/(.*)`, has: [{ type: "header", key: "sec-fetch-site", value: "cross-site" }], status: 403 },
                ],
              },
            },
          }),
        ]
      : []),
    viteReact(),
  ],
}));
