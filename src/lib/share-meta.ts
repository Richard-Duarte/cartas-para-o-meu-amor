/**
 * Prévia de link (Open Graph + Twitter/X). O domínio vem de `site-url.ts`
 * (https://cartaparaomeuamor.com.br; trocar via VITE_SITE_URL).
 */
import { SITE_URL } from "./site-url";

export const SITE_ORIGIN = SITE_URL;

export const SITE_NAME = "Carta para o meu amor";
export const SITE_TAGLINE = "O correio mais lento. O recado mais certo.";
export const SITE_DESCRIPTION =
  "O correio mais lento. O recado mais certo. Escreva uma carta, escolha um mensageiro e acompanhe a entrega no mapa.";

/** Arquivo versionado: troque o nome (v3, v4…) quando mudar a imagem. */
export const SHARE_IMAGE_PATH = "/og/og-cartas-v2.jpg";

export function absoluteUrl(path: string): string {
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export function shareMeta({
  title = SITE_NAME,
  description = SITE_DESCRIPTION,
  path = "/",
}: { title?: string; description?: string; path?: string } = {}) {
  const image = absoluteUrl(SHARE_IMAGE_PATH);
  return [
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:locale", content: "pt_BR" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: absoluteUrl(path) },
    { property: "og:image", content: image },
    { property: "og:image:secure_url", content: image },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    {
      property: "og:image:alt",
      content: `${SITE_NAME}: envelope com coração e os mensageiros (pombo, cavalo, tartaruga, cegonha, cisne, burrinho, gato e cachorro). ${SITE_TAGLINE}`,
    },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: `${SITE_NAME}. ${SITE_TAGLINE}` },
  ];
}

/** Prévia aprovada para o link de acompanhamento de uma carta (/acompanhar/<id>). */
export const TRACKING_SHARE_TITLE = "Tem uma carta a caminho de você 💌";
export const TRACKING_SHARE_DESCRIPTION = "Toque para acompanhar a viagem dela até chegar.";

/** Head da página /acompanhar/<id>: genérico, sem nada da carta (nem nomes, nem texto). */
export function trackingShareHead(letterId: string) {
  const path = `/acompanhar/${encodeURIComponent(letterId)}`;
  return {
    meta: [
      { title: TRACKING_SHARE_TITLE },
      { name: "description", content: TRACKING_SHARE_DESCRIPTION },
      ...shareMeta({ title: TRACKING_SHARE_TITLE, description: TRACKING_SHARE_DESCRIPTION, path }),
    ],
    links: [{ rel: "canonical", href: absoluteUrl(path) }],
  };
}
