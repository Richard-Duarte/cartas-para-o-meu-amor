/**
 * Links do YouTube: lê o código do vídeo em qualquer formato que a pessoa cole e explica, em português,
 * por que um vídeo não serve. Vale no navegador e no servidor (sem dependências).
 */
export type LinkYouTube = {
  id: string;
  /** Instante que veio no link (`&t=1m23s`), em segundos. */
  inicio: number;
};

/** "83", "83s", "1m23s", "1h2m3s" ou "1:23" em segundos. O que não der para ler vale 0. */
export function lerTempo(v: string | null | undefined): number {
  const t = String(v ?? "").trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  if (/^\d+(:\d{1,2}){1,2}$/.test(t)) return t.split(":").reduce((s, n) => s * 60 + Number(n), 0);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

/** Pedaços do texto que parecem endereço (o "Compartilhar" do celular manda o link no meio de uma frase). */
function enderecos(texto: string): URL[] {
  const achados: URL[] = [];
  for (const pedaco of texto.slice(0, 4000).split(/\s+/)) {
    const com = pedaco.search(/https?:\/\//i);
    const limpo = (com > 0 ? pedaco.slice(com) : pedaco).replace(/^[<("'“]+|[>)"'”.,;!]+$/g, "");
    if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#]|$)/i.test(limpo)) continue;
    try {
      achados.push(new URL(/^https?:/i.test(limpo) ? limpo : `https://${limpo}`));
    } catch {
      /* não era endereço */
    }
  }
  return achados;
}

const casa = (u: URL) => u.hostname.toLowerCase().replace(/^(www|m|music|gaming)\./, "");
const ehYouTube = (u: URL) => ["youtube.com", "youtube-nocookie.com", "youtu.be"].includes(casa(u));

function lerEndereco(u: URL): LinkYouTube | null {
  if (!ehYouTube(u)) return null;
  const [pasta = "", resto = ""] = u.pathname.split("/").filter(Boolean);
  // Link "attribution_link": o endereço de verdade vem dentro de outro.
  const dentro = pasta === "attribution_link" ? u.searchParams.get("u") : null;
  if (dentro?.startsWith("/")) return lerEndereco(new URL(dentro, "https://www.youtube.com"));
  const bruto = casa(u) === "youtu.be" ? pasta : ["shorts", "embed", "live", "v", "e"].includes(pasta) ? resto : (u.searchParams.get("v") ?? "");
  const id = /^([\w-]{11})(?![\w-])/.exec(bruto)?.[1];
  if (!id) return null;
  const q = u.searchParams;
  return { id, inicio: lerTempo(q.get("t") ?? q.get("start") ?? q.get("time_continue") ?? /[#&]t=([^&]+)/.exec(u.hash)?.[1]) };
}

/** Acha o vídeo no que a pessoa colou, com ou sem texto em volta. */
export function lerLinkYouTube(texto: string): LinkYouTube | null {
  for (const u of enderecos(texto)) {
    const achou = lerEndereco(u);
    if (achou) return achou;
  }
  return null;
}

/** Por que o texto colado não serve. Vazio: não é endereço (pode ser o nome de uma música). */
export function dicaDoLink(texto: string): string {
  const [u] = enderecos(texto);
  if (!u) return "";
  if (ehYouTube(u)) {
    if (u.pathname.startsWith("/playlist")) return "Este link é de uma lista. Abra só a música e copie o link dela.";
    if (/^\/(@|channel|c\/|user)/.test(u.pathname)) return "Este link é de um canal. Abra a música e copie o link dela.";
    return "Este link do YouTube veio incompleto. Copie de novo pelo botão Compartilhar.";
  }
  const outro = Object.entries({ spotify: "Spotify", deezer: "Deezer", "apple.com": "Apple Music", tiktok: "TikTok", instagram: "Instagram", soundcloud: "SoundCloud" }).find(([d]) => casa(u).includes(d));
  return outro ? `Este link é do ${outro[1]}. Aqui vale só link do YouTube.` : "Este link não é do YouTube.";
}

/** Página do vídeo no YouTube, já no trecho. */
export const paginaDoYouTube = (id: string, inicio = 0) => `https://www.youtube.com/watch?v=${id}${inicio >= 1 ? `&t=${Math.floor(inicio)}s` : ""}`;
export const capaDoYouTube = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** Por que o player recusou. Códigos: https://developers.google.com/youtube/iframe_api_reference#onError */
export type RecusaYouTube = "link" | "player" | "sumiu" | "bloqueado" | "site" | "rede";
export function recusaDoCodigo(codigo: number): RecusaYouTube {
  if (codigo === 2) return "link";
  if (codigo === 100) return "sumiu";
  if (codigo === 101 || codigo === 150) return "bloqueado";
  if (codigo === 153) return "site";
  return "player";
}

export const AVISO_YOUTUBE: Record<RecusaYouTube, string> = {
  link: "Este link não abriu. Confira se ele veio inteiro ou tente outro.",
  player: "O YouTube não conseguiu tocar este vídeo aqui. Tente outro link da mesma música.",
  sumiu: "Este vídeo é privado ou não existe mais. Tente outro link da mesma música.",
  bloqueado: "Quem publicou este vídeo não deixa tocar fora do YouTube. Tente outra versão da música: com letra, ao vivo ou de outro canal.",
  site: "O YouTube não reconheceu este site no seu navegador. Tente abrir em outro navegador.",
  rede: "O YouTube não respondeu. Confira a internet e tente de novo.",
};
