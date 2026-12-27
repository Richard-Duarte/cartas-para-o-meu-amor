/**
 * Fotos e áudios das cartas (só servidor). Quem abre o quê está em `podeVer`.
 * O conteúdo fica em `letter_media.bytes`; com `bytes` nulo, está no Netlify Blobs com o mesmo id (arquivo.server.ts).
 */
import { getSql } from "@/lib/db";
import { extrasDaCarta, idMidiaValido, LIMITES, limparMontagem, limparSom, midiasDaCarta, type MidiaUsada } from "@/lib/midia";
import type { LetterPage } from "@/lib/pages";
import { apagarArquivos, guardarArquivo, lerArquivo } from "@/lib/server/arquivo.server";
import { letterSealed } from "@/lib/sigilo";

type Sql = Awaited<ReturnType<typeof getSql>>;

/** Rascunho por pessoa: arquivos ainda sem carta. */
const MAX_SOLTOS = 90;
const DIAS_SOLTO = 3;

export async function ensureMediaTable(sql: Sql) {
  await sql`alter table letters add column if not exists music_json text`;
  await sql`alter table letters add column if not exists montage_json text`;
  await sql`
    create table if not exists letter_media (
      id text primary key, user_id text not null, letter_ids text[] not null default '{}',
      kind text not null, mime text not null, size integer not null, bytes bytea,
      created_at timestamptz not null default now()
    )
  `;
}

/** O tipo sai do próprio arquivo, nunca do que o navegador diz. */
export function tipoDoArquivo(b: Uint8Array): { tipo: MidiaUsada["tipo"]; mime: string } | null {
  const txt = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (b.length < 16) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { tipo: "foto", mime: "image/jpeg" };
  if (b[0] === 0x89 && txt(1, 3) === "PNG") return { tipo: "foto", mime: "image/png" };
  if (txt(0, 4) === "RIFF" && txt(8, 4) === "WEBP") return { tipo: "foto", mime: "image/webp" };
  if (txt(0, 4) === "RIFF" && txt(8, 4) === "WAVE") return { tipo: "audio", mime: "audio/wav" };
  if (txt(4, 4) === "ftyp" && !/^(heic|heix|mif1|avif)/.test(txt(8, 4))) return { tipo: "audio", mime: "audio/mp4" };
  if (txt(0, 4) === "OggS") return { tipo: "audio", mime: "audio/ogg" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { tipo: "audio", mime: "audio/webm" };
  if (txt(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return { tipo: "audio", mime: "audio/mpeg" };
  return null;
}

export type ResultadoEnvio = { ok: true } | { ok: false; status: number; erro: string };

export async function guardarMidia(sql: Sql, userId: string, id: string, bytes: Uint8Array): Promise<ResultadoEnvio> {
  if (!idMidiaValido(id)) return { ok: false, status: 400, erro: "Arquivo sem nome." };
  const t = tipoDoArquivo(bytes);
  if (!t) return { ok: false, status: 415, erro: "Este arquivo não é foto nem áudio." };
  if (bytes.length > LIMITES[t.tipo]) return { ok: false, status: 413, erro: "O arquivo ficou grande demais." };
  await ensureMediaTable(sql);
  const mesmo = await sql<{ user_id: string }>`select user_id from letter_media where id = ${id} limit 1`;
  if (mesmo[0]) return mesmo[0].user_id === userId ? { ok: true } : { ok: false, status: 409, erro: "Envie o arquivo de novo." };
  const saiu = await sql<{ id: string; fora: boolean }>`
    delete from letter_media where letter_ids = '{}' and created_at < now() - ${`${DIAS_SOLTO} days`}::interval
    returning id, bytes is null as fora
  `;
  const soltos = await sql<{ n: number }>`select count(*)::int as n from letter_media where user_id = ${userId} and letter_ids = '{}'`;
  if ((soltos[0]?.n ?? 0) >= MAX_SOLTOS) {
    // Quem trocou muito de foto: sai o mais antigo do próprio rascunho.
    saiu.push(
      ...(await sql<{ id: string; fora: boolean }>`
        delete from letter_media where id in (
          select id from letter_media where user_id = ${userId} and letter_ids = '{}' order by created_at limit 30
        ) returning id, bytes is null as fora
      `),
    );
  }
  await apagarArquivos(saiu.filter((x) => x.fora).map((x) => x.id));
  // Primeiro o arquivo, depois a ficha: ficha sem `bytes` é promessa de que ele está no Blobs.
  const fora = await guardarArquivo(id, bytes);
  await sql`
    insert into letter_media (id, user_id, kind, mime, size, bytes)
    values (${id}, ${userId}, ${t.tipo}, ${t.mime}, ${bytes.length}, ${fora ? null : bytes})
    on conflict (id) do nothing
  `;
  return { ok: true };
}

/** Quais destes arquivos o servidor já tem (para não mandar duas vezes). */
export async function midiasGuardadas(sql: Sql, userId: string, ids: string[]) {
  if (!ids.length) return [];
  await ensureMediaTable(sql);
  const r = await sql<{ id: string }>`select id from letter_media where user_id = ${userId} and id = any(${ids})`;
  return r.map((x) => x.id);
}

function lerPaginas(raw: string): LetterPage[] {
  try {
    const p = JSON.parse(raw) as LetterPage[];
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
}

type Pedido = { pagesJson: string; musicJson?: string; montageJson?: string };
const conteudo = (d: Pedido) => ({ pages: lerPaginas(d.pagesJson), music: limparSom(d.musicJson), montage: limparMontagem(d.montageJson) });
export const midiasDoPedido = (d: Pedido) => midiasDaCarta(conteudo(d));
/** Música, vídeo e carrossel que entram na conta: saem do conteúdo da carta, não de um campo à parte. */
export const extrasDoPedido = (d: Pedido) => extrasDaCarta(conteudo(d));

/** Antes de cobrar: tudo o que a carta mostra já chegou? */
export async function conferirMidias(sql: Sql, userId: string, d: Pedido) {
  const usadas = midiasDoPedido(d);
  if (!usadas.length) return;
  const tem = new Set(await midiasGuardadas(sql, userId, usadas.map((m) => m.id)));
  if (usadas.some((m) => !tem.has(m.id))) throw new Error("Uma foto ou um áudio não terminou de subir. Tente de novo.");
}

/** Prende os arquivos à carta: a partir daqui eles não são mais apagados como rascunho. */
export async function prenderMidias(sql: Sql, userId: string, letterId: string, d: Pedido) {
  const ids = midiasDoPedido(d).map((m) => m.id);
  if (!ids.length) return;
  await ensureMediaTable(sql);
  await sql`
    update letter_media set letter_ids = array_append(letter_ids, ${letterId}::text)
    where user_id = ${userId} and id = any(${ids}) and not (${letterId}::text = any(letter_ids))
  `;
}

export type MidiaGuardada = { mime: string; bytes: Uint8Array };

/**
 * Entrega um arquivo a quem pode ver: quem enviou, a administração e, depois da chegada, quem abre a carta.
 * Antes da hora a resposta é "não existe", como no texto lacrado. Conta bloqueada: fora do ar.
 */
export async function lerMidia(sql: Sql, id: string, quem: { userId: string | null; admin: () => Promise<boolean> }): Promise<MidiaGuardada | null> {
  if (!idMidiaValido(id)) return null;
  await ensureMediaTable(sql);
  const linhas = await sql<{ user_id: string; mime: string; letter_ids: string[] }>`
    select user_id, mime, letter_ids from letter_media where id = ${id} limit 1
  `;
  const m = linhas[0];
  if (!m) return null;
  if (m.user_id !== quem.userId && !(await podeVer(sql, m)) && !(await quem.admin())) return null;
  const r = await sql<{ bytes: Uint8Array | null }>`select bytes from letter_media where id = ${id} limit 1`;
  const bytes = r[0]?.bytes ?? (await lerArquivo(id));
  return bytes ? { mime: m.mime, bytes } : null;
}

async function podeVer(sql: Sql, m: { user_id: string; letter_ids: string[] }) {
  if (!m.letter_ids.length) return false;
  const { senderBlocked } = await import("@/lib/server/moderation.server");
  const cartas = await sql<{ arrive_at: string | null }>`select arrive_at::text from letters where id = any(${m.letter_ids})`;
  return cartas.some((c) => !letterSealed(c.arrive_at)) && !(await senderBlocked(sql, m.user_id));
}
