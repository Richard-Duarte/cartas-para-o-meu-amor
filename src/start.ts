import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { ehCopiador } from "@/lib/robos.mjs";

/**
 * Porta de entrada das páginas: robô de IA ou copiador declarado recebe 403.
 * /api fica de fora (Mercado Pago, cron e login entram por lá). Quem finge ser um navegador passa: nenhum site
 * consegue impedir isso por completo. Só vale no site publicado: a prévia de desenvolvimento usa curl.
 */
const guarda = createMiddleware().server(async ({ next, request, pathname }) => {
  if (import.meta.env.PROD && !/^\/(api\/|robots\.txt$)/.test(pathname) && ehCopiador(request.headers.get("user-agent"))) {
    throw new Response("Cópia automática não autorizada. Veja /termos.", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  const r = await next();
  const privada = /^\/(acompanhar|responder|conta|admin|pagar)(\/|$)/.test(pathname) && !pathname.startsWith("/acompanhar/demo");
  try {
    r.response.headers.set("x-robots-tag", privada ? "noindex, nofollow, noai, noimageai" : "noai, noimageai");
    r.response.headers.set("tdm-reservation", "1");
  } catch {
    /* resposta com cabeçalhos imutáveis: segue sem eles */
  }
  return r;
});

// O filtro contra pedidos forjados é o padrão do TanStack Start; ao declarar o start, precisa vir junto.
const csrf = createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" });

export const startInstance = createStart(() => ({ requestMiddleware: [guarda, csrf] }));
