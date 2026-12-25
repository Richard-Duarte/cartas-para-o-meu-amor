/**
 * Fotos e áudios do rascunho ficam guardados neste aparelho (IndexedDB) até a carta sair. Depois do envio
 * a cópia daqui continua valendo para quem escreveu; quem recebe busca em /api/midia.
 */
import { useEffect, useState } from "react";
import { getBearerToken } from "@/lib/auth/client";
import { novoIdMidia } from "./midia";

type Ficha = { id: string; mime: string; dados: ArrayBuffer; em: number; /** quando e por qual conta já foi enviado */ enviado?: { conta: string; em: number } };

const memoria = new Map<string, Ficha>();
let banco: Promise<IDBDatabase | null> | undefined;

function abrir() {
  banco ??= new Promise((ok) => {
    try {
      const r = indexedDB.open("cartas-midia", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("arquivos", { keyPath: "id" });
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => ok(null);
    } catch {
      ok(null);
    }
  });
  return banco;
}

async function loja<T>(modo: IDBTransactionMode, faz: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await abrir();
  if (!db) return undefined;
  return new Promise((ok) => {
    try {
      const t = db.transaction("arquivos", modo);
      const r = faz(t.objectStore("arquivos"));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => ok(undefined);
    } catch {
      ok(undefined);
    }
  });
}

const ler = async (id: string) => memoria.get(id) ?? (await loja<Ficha | undefined>("readonly", (s) => s.get(id)));

/** Guarda um arquivo do rascunho e devolve o id dele. Navegador sem espaço: vale enquanto a aba estiver aberta. */
export async function guardarLocal(blob: Blob, id = novoIdMidia()): Promise<string> {
  const f: Ficha = { id, mime: blob.type, dados: await blob.arrayBuffer(), em: Date.now() };
  memoria.set(id, f);
  if ((await loja("readwrite", (s) => s.put(f))) !== undefined && f.dados.byteLength > 200_000) memoria.delete(id);
  return id;
}

export async function lerLocal(id: string): Promise<Blob | null> {
  const f = await ler(id);
  return f ? new Blob([f.dados], { type: f.mime }) : null;
}

export async function apagarLocal(ids: string[]) {
  for (const id of ids) {
    memoria.delete(id);
    soltarUrl(id);
    await loja("readwrite", (s) => s.delete(id));
  }
}

/** Limpeza: arquivos antigos que não estão no rascunho aberto. */
export async function limparLocal(emUso: string[], dias = 30) {
  const todas = (await loja<Ficha[]>("readonly", (s) => s.getAll())) ?? [];
  const limite = Date.now() - dias * 86_400_000;
  await apagarLocal(todas.filter((f) => f.em < limite && !emUso.includes(f.id)).map((f) => f.id));
}

export async function jaEnviado(id: string, conta: string) {
  const e = (await ler(id))?.enviado;
  return Boolean(e && e.conta === conta && Date.now() - e.em < 20 * 3_600_000);
}
export async function marcarEnviado(id: string, conta: string) {
  const f = await ler(id);
  if (!f) return;
  f.enviado = { conta, em: Date.now() };
  if (memoria.has(id)) memoria.set(id, f);
  await loja("readwrite", (s) => s.put(f));
}

const urls = new Map<string, Promise<string>>();
function soltarUrl(id: string) {
  void urls.get(id)?.then((u) => u.startsWith("blob:") && URL.revokeObjectURL(u));
  urls.delete(id);
}

/** Endereço para `<img>`, `<audio>` ou canvas: a cópia deste aparelho ou, sem ela, a do servidor. */
export function urlDaMidia(id: string): Promise<string> {
  let u = urls.get(id);
  if (!u) {
    u = (async () => {
      const local = await lerLocal(id);
      if (local) return URL.createObjectURL(local);
      const bearer = getBearerToken();
      if (!bearer) return `/api/midia/${id}`;
      // Prévia dentro de outro site: o cookie não vai na imagem, então o arquivo vem por aqui.
      const r = await fetch(`/api/midia/${id}`, { headers: { authorization: `Bearer ${bearer}` } });
      if (!r.ok) throw new Error("Arquivo não encontrado");
      return URL.createObjectURL(await r.blob());
    })();
    urls.set(id, u);
    u.catch(() => urls.delete(id));
  }
  return u;
}

/** Igual a `urlDaMidia`, para usar num componente. */
export function useMidia(id: string | undefined) {
  const [r, setR] = useState<{ id?: string; url?: string; falhou?: boolean }>({});
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    urlDaMidia(id).then(
      (url) => vivo && setR({ id, url }),
      () => vivo && setR({ id, falhou: true }),
    );
    return () => {
      vivo = false;
    };
  }, [id]);
  return r.id === id ? r : {};
}

async function abrirFoto(file: Blob): Promise<{ w: number; h: number; desenha: (g: CanvasRenderingContext2D, w: number, h: number) => void; fecha: () => void }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    // O próprio navegador já gira a foto pelo EXIF ao desenhar um <img>.
    await img.decode();
    return { w: img.naturalWidth, h: img.naturalHeight, desenha: (g, w, h) => g.drawImage(img, 0, 0, w, h), fecha: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/**
 * Foto da galeria → JPEG leve (lado maior `max`), sem os dados de local e aparelho que vêm na original.
 * `transparente`: recorte em PNG/WebP continua sem fundo.
 */
export async function prepararFoto(file: Blob, max = 1600, transparente = false): Promise<{ id: string; w: number; h: number }> {
  let foto: Awaited<ReturnType<typeof abrirFoto>>;
  try {
    foto = await abrirFoto(file);
  } catch {
    throw new Error("Não deu para abrir esta foto. Tente uma em JPG ou PNG.");
  }
  try {
    const tipos = transparente ? ["image/webp", "image/png"] : ["image/jpeg"];
    for (const [lado, q] of [[max, 0.82], [max, 0.7], [Math.round(max * 0.75), 0.7], [Math.round(max * 0.5), 0.7]] as const) {
      const k = Math.min(1, lado / Math.max(foto.w, foto.h));
      const w = Math.max(1, Math.round(foto.w * k));
      const h = Math.max(1, Math.round(foto.h * k));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      if (!g) break;
      if (!transparente) {
        g.fillStyle = "#fff";
        g.fillRect(0, 0, w, h);
      }
      g.imageSmoothingQuality = "high";
      foto.desenha(g, w, h);
      let blob: Blob | null = null;
      for (const tipo of tipos) {
        blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, tipo, q));
        // O Safari antigo não grava WebP e devolve PNG: vale do mesmo jeito.
        if (blob && blob.size <= 850 * 1024) break;
      }
      c.width = c.height = 0;
      if (blob && blob.size <= 850 * 1024) return { id: await guardarLocal(blob), w, h };
    }
  } finally {
    foto.fecha();
  }
  throw new Error("Não deu para preparar esta foto. Tente outra.");
}
