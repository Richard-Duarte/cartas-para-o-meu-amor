import { PASTAS_ARTE, recusa } from "../../src/lib/robos.mjs";

/** Arte, sons e modelos só abrem dentro do nosso site: o navegador avisa quando quem pede é a página de outro. */
export default (pedido: Request) => (pedido.headers.get("sec-fetch-site") === "cross-site" ? recusa() : undefined);

export const config = {
  path: PASTAS_ARTE.map((pasta) => `/${pasta}/*`),
  header: { "sec-fetch-site": "^cross-site$" },
  onError: "bypass",
};
