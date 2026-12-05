/**
 * Coluna `profiles.unlimited_free`. Só o painel admin escreve (ver admin-panel).
 * O checkout lê daqui. Falha de leitura não libera envio grátis.
 *
 * O arquivo não se chama `*.server.ts`: o shop entra no grafo do navegador e o
 * TanStack barra import estático de `*.server.*` nesse grafo.
 */
import type { getSql } from "@/lib/db";
import { isUnlimitedFlag } from "@/lib/unlimited-free";

type Sql = Awaited<ReturnType<typeof getSql>>;

export async function ensureUnlimitedFreeColumn(sql: Sql) {
  await sql`alter table profiles add column if not exists unlimited_free boolean not null default false`;
}

export async function userHasUnlimitedFree(sql: Sql, userId: string): Promise<boolean> {
  try {
    await ensureUnlimitedFreeColumn(sql);
    const rows = await sql<{ unlimited_free: boolean }>`
      select coalesce(unlimited_free, false) as unlimited_free
      from profiles where user_id = ${userId} limit 1
    `;
    return isUnlimitedFlag(rows[0]?.unlimited_free);
  } catch {
    return false;
  }
}
