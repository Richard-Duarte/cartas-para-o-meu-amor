/**
 * YouTube pelo servidor: confere o vídeo (oEmbed, sem chave) e, quando o site tem `YOUTUBE_API_KEY`, procura
 * pelo nome. Nada é baixado: daqui saem só título, canal e capa.
 */
import { createServerFn } from "@tanstack/react-start";
import { capaDoYouTube, type RecusaYouTube } from "@/lib/youtube";

export type VideoAchado = { id: string; titulo: string; canal: string; capa: string };
export type Conferido = { ok: true; video: VideoAchado } | { ok: false; motivo: RecusaYouTube };
export type Busca = { ok: true; videos: VideoAchado[] } | { ok: false };

const espera = (ms: number) => ({ signal: AbortSignal.timeout(ms), headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; site)" } });

/** Respostas guardadas por pouco tempo na memória do servidor, para não repetir o mesmo pedido. */
function guarda<T>(minutos: number, max: number) {
  const m = new Map<string, { v: T; ate: number }>();
  return {
    le: (k: string) => {
      const x = m.get(k);
      return x && x.ate > Date.now() ? x.v : undefined;
    },
    poe: (k: string, v: T) => {
      if (m.size >= max) m.delete(m.keys().next().value as string);
      m.set(k, { v, ate: Date.now() + minutos * 60_000 });
      return v;
    },
  };
}
const conferidos = guarda<Conferido>(60, 500);
const buscas = guarda<Busca>(60, 300);

/** A busca do YouTube tem cota por dia: este servidor não faz mais do que 20 por minuto. */
let janela = { desde: 0, n: 0 };
function cabeMaisUma() {
  if (Date.now() - janela.desde > 60_000) janela = { desde: Date.now(), n: 0 };
  return ++janela.n <= 20;
}

/** O YouTube manda o título com `&amp;` e parecidos. */
const semCodigo = (t: string) =>
  t.replace(/&(amp|lt|gt|quot|#39);/g, (_, c: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[c] ?? "");

export const conferirYouTube = createServerFn({ method: "POST" })
  .validator((id: string) => {
    if (!/^[\w-]{11}$/.test(String(id))) throw new Error("Link inválido");
    return String(id);
  })
  .handler(async ({ data: id }): Promise<Conferido> => {
    const ja = conferidos.le(id);
    if (ja) return ja;
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, espera(6000));
      if (r.status === 401 || r.status === 403) return conferidos.poe(id, { ok: false, motivo: "bloqueado" });
      if (r.status === 400 || r.status === 404) return conferidos.poe(id, { ok: false, motivo: "sumiu" });
      if (!r.ok) return { ok: false, motivo: "rede" };
      const v = (await r.json()) as { title?: string; author_name?: string };
      return conferidos.poe(id, {
        ok: true,
        video: { id, titulo: String(v.title ?? "Música do YouTube").slice(0, 120), canal: String(v.author_name ?? "").slice(0, 80), capa: capaDoYouTube(id) },
      });
    } catch {
      return { ok: false, motivo: "rede" };
    }
  });

/** Sem a chave, a busca nem aparece na tela. */
export const temBuscaYouTube = createServerFn({ method: "GET" }).handler(async () => {
  const { env } = await import("@/lib/env.server");
  return Boolean(env("YOUTUBE_API_KEY"));
});

export const buscarYouTube = createServerFn({ method: "POST" })
  .validator((q: string) => String(q).replace(/\s+/g, " ").trim().slice(0, 80))
  .handler(async ({ data: q }): Promise<Busca> => {
    const { env } = await import("@/lib/env.server");
    const chave = env("YOUTUBE_API_KEY");
    if (!chave || q.length < 2) return { ok: false };
    const nome = q.toLowerCase();
    const ja = buscas.le(nome);
    if (ja) return ja;
    if (!cabeMaisUma()) return { ok: false };
    try {
      const p = new URLSearchParams({ part: "snippet", type: "video", videoEmbeddable: "true", videoSyndicated: "true", maxResults: "8", regionCode: "BR", relevanceLanguage: "pt", safeSearch: "moderate", q });
      const base = espera(6000);
      const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`, { ...base, headers: { ...base.headers, "x-goog-api-key": chave } });
      if (!r.ok) {
        console.warn("[youtube] busca", r.status);
        return { ok: false };
      }
      const j = (await r.json()) as { items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string } }[] };
      const videos = (j.items ?? []).flatMap((i) => {
        const id = i.id?.videoId ?? "";
        return /^[\w-]{11}$/.test(id) ? [{ id, titulo: semCodigo(i.snippet?.title ?? "").slice(0, 120), canal: semCodigo(i.snippet?.channelTitle ?? "").slice(0, 80), capa: capaDoYouTube(id) }] : [];
      });
      return buscas.poe(nome, { ok: true, videos });
    } catch {
      return { ok: false };
    }
  });
