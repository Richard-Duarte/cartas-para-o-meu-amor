import { createFileRoute } from "@tanstack/react-router";

/** Uma foto ou um áudio da carta. PUT guarda (rascunho de quem está logado); GET entrega a quem pode ver. */
const nao = (status: number, erro: string) => Response.json({ ok: false, erro }, { status, headers: { "cache-control": "no-store" } });
const token = (r: Request) => /^Bearer (.+)$/.exec(r.headers.get("authorization") ?? "")?.[1];

export const Route = createFileRoute("/api/midia/$id")({
  server: {
    handlers: {
      PUT: async ({ request, params }) => {
        const [{ assertSameSiteRequest }, { requireUserId }, { getSql }, { guardarMidia }, { assertNotBlocked }, { LIMITES }] = await Promise.all([
          import("@/lib/auth/isolation.server"),
          import("@/lib/auth/verify.server"),
          import("@/lib/db"),
          import("@/lib/server/midia.server"),
          import("@/lib/server/moderation.server"),
          import("@/lib/midia"),
        ]);
        try {
          assertSameSiteRequest();
        } catch {
          return nao(403, "Pedido recusado.");
        }
        let userId: string;
        try {
          userId = await requireUserId(token(request));
        } catch {
          return nao(401, "Entre na sua conta para enviar.");
        }
        if (Number(request.headers.get("content-length") ?? 0) > LIMITES.audio) return nao(413, "O arquivo ficou grande demais.");
        try {
          const sql = await getSql();
          await assertNotBlocked(sql, userId);
          const r = await guardarMidia(sql, userId, params.id, new Uint8Array(await request.arrayBuffer()));
          return r.ok ? Response.json({ ok: true }, { headers: { "cache-control": "no-store" } }) : nao(r.status, r.erro);
        } catch (err) {
          console.error("[midia] guardar", err instanceof Error ? err.message.slice(0, 200) : "erro");
          return nao(500, "Não deu para guardar o arquivo agora. Tente de novo.");
        }
      },
      GET: async ({ request, params }) => {
        const [{ getSessionUser, authConfigured, DEV_USER_ID }, { getSql, dbSource }, { lerMidia }, { requireAdminSession }] = await Promise.all([
          import("@/lib/auth/verify.server"),
          import("@/lib/db"),
          import("@/lib/server/midia.server"),
          import("@/lib/server/admin-auth"),
        ]);
        try {
          const sql = await getSql();
          const user = await getSessionUser(token(request)).catch(() => null);
          const m = await lerMidia(sql, params.id, {
            userId: user?.id ?? (!authConfigured && dbSource === "pglite" ? DEV_USER_ID : null),
            admin: () => requireAdminSession().then(() => true, () => false),
          });
          if (!m) return nao(404, "Arquivo não encontrado.");
          return entregar(request, m);
        } catch (err) {
          console.error("[midia] ler", err instanceof Error ? err.message.slice(0, 200) : "erro");
          return nao(500, "Não deu para abrir o arquivo agora.");
        }
      },
    },
  },
});

/** O Safari só toca áudio de servidor que aceita pedaços (Range). */
function entregar(request: Request, m: { mime: string; bytes: Uint8Array }) {
  const total = m.bytes.length;
  const headers: Record<string, string> = {
    "content-type": m.mime,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=604800, immutable",
    "content-security-policy": "default-src 'none'; sandbox",
    "x-content-type-options": "nosniff",
    "content-disposition": "inline",
    "cross-origin-resource-policy": "same-origin",
  };
  const pede = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (pede && (pede[1] || pede[2])) {
    const de = pede[1] ? Number(pede[1]) : Math.max(0, total - Number(pede[2]));
    const ate = Math.min(total - 1, pede[1] && pede[2] ? Number(pede[2]) : total - 1);
    if (de > ate) return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}` } });
    return new Response(copia(m.bytes, de, ate + 1), { status: 206, headers: { ...headers, "content-range": `bytes ${de}-${ate}/${total}`, "content-length": String(ate + 1 - de) } });
  }
  return new Response(copia(m.bytes, 0, total), { headers: { ...headers, "content-length": String(total) } });
}
const copia = (b: Uint8Array, de: number, ate: number) => new Uint8Array(b.subarray(de, ate)) as Uint8Array<ArrayBuffer>;
