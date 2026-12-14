/**
 * Coluna `orders.is_test`. O arquivo não se chama `*.server.ts`: o shop entra no
 * grafo do navegador e o TanStack barra import estático de `*.server.*`.
 */
import type { getSql } from "@/lib/db";

type Sql = Awaited<ReturnType<typeof getSql>>;

export async function ensureOrderTestFlag(sql: Sql) {
  await sql`alter table orders add column if not exists is_test boolean not null default false`;
}
