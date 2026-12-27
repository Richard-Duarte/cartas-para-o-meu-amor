import { barrado, PADRAO_CDN, recusa } from "../../src/lib/robos.mjs";

/**
 * Robô de IA ou copiador declarado recebe 403 também nos arquivos da CDN (arte, modelos, código), que não passam
 * por src/start.ts. A CDN confere a condição `header` antes de chamar a função: visita de gente não gasta nada.
 */
export default (pedido: Request) => (barrado(new URL(pedido.url).pathname, pedido.headers.get("user-agent")) ? recusa() : undefined);

export const config = {
  path: "/*",
  excludedPath: ["/api/*", "/robots.txt"],
  header: { "user-agent": PADRAO_CDN },
  onError: "bypass",
};
