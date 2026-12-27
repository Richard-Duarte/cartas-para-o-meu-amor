import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { barrado, recusa } from "@/lib/robos.mjs";

/**
 * Porta de entrada das páginas: robô de IA ou copiador declarado recebe 403 (os arquivos da CDN são guardados em
 * netlify/edge-functions). Quem finge ser um navegador passa: nenhum site consegue impedir isso por completo.
 * Só vale no site publicado: a prévia de desenvolvimento usa curl.
 */
const guarda = createMiddleware().server(async ({ next, request, pathname }) => {
  if (import.meta.env.PROD && barrado(pathname, request.headers.get("user-agent"))) throw recusa();
  const r = await next();
  const privada = /^\/(acompanhar|responder|conta|admin|pagar)(\/|$)/.test(pathname) && !pathname.startsWith("/acompanhar/demo");
  try {
    r.response.headers.set("x-robots-tag", privada ? "noindex, nofollow, noai, noimageai" : "noai, noimageai");
    r.response.headers.set("tdm-reservation", "1");
    // Página e dado vêm sempre frescos do servidor; só é guardada a resposta que pede isso ela mesma.
    if (!r.response.headers.has("cache-control")) r.response.headers.set("cache-control", "private, no-cache");
  } catch {
    /* resposta com cabeçalhos imutáveis: segue sem eles */
  }
  return r;
});

// O filtro contra pedidos forjados é o padrão do TanStack Start; ao declarar o start, precisa vir junto.
const csrf = createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" });

export const startInstance = createStart(() => ({ requestMiddleware: [guarda, csrf] }));
