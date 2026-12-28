#!/usr/bin/env node
/**
 * Última conferência antes de a versão nova ir ao ar na Netlify (netlify.toml): o banco recebeu todas as migrações?
 * O migrate.mjs segue em frente quando não alcança o banco; aqui isso para o build e o site antigo continua no ar.
 * As outras variáveis só geram aviso: podem estar na Netlify só para a função, e aí o build não enxerga.
 */
import { readdir } from "node:fs/promises";
import pg from "pg";
import { serverlessDbUrl } from "../src/lib/db-url.ts";
import { pendingMigrations } from "./migration-plan.mjs";

const tem = (nome, letras = 1) => (process.env[nome]?.trim().length ?? 0) >= letras;
const para = (motivo) => {
  console.error(`[confere] PAREI A PUBLICAÇÃO: ${motivo}\n[confere] O site antigo continua no ar. Veja docs/publicacao.md.`);
  process.exit(1);
};

if (process.env.CONTEXT !== "production") {
  console.log("[confere] prévia: nada a conferir no banco.");
  process.exit(0);
}

const avisos = [
  ["BETTER_AUTH_URL", 1, "sem ela ninguém entra na conta"],
  ["BETTER_AUTH_SECRET", 1, "sem ela as pessoas saem da conta sozinhas"],
  ["ADMIN_PASSWORD", 10, "com menos de 10 letras não vale, e o /admin pode abrir só com o Google de ADMIN_EMAILS"],
  ["MERCADOPAGO_ACCESS_TOKEN", 1, "com PAYMENTS_MODE=mercadopago e sem ela, ninguém consegue pagar"],
  ["VITE_MERCADOPAGO_PUBLIC_KEY", 1, "sem ela o pagamento com cartão não abre"],
];
for (const [nome, letras, motivo] of avisos) {
  if (!tem(nome, letras)) console.warn(`[confere] aviso: o build não viu ${nome}: ${motivo}.`);
}

const modo = (process.env.PAYMENTS_MODE || "").trim().toLowerCase();
if (!modo && (process.env.MERCADOPAGO_ACCESS_TOKEN || "").trim()) para(`Há chave do Mercado Pago, mas falta PAYMENTS_MODE. Use "mercadopago" (cobra) ou "test" (não cobra).`);
else if (!modo) console.warn("[confere] ATENÇÃO: o build não viu PAYMENTS_MODE. Se ela não existir na Netlify, as cartas saem SEM COBRAR.");
else if (modo !== "mercadopago" && modo !== "test") para(`PAYMENTS_MODE tem um valor desconhecido. Use "mercadopago" (cobra) ou "test" (não cobra).`);

if (!tem("DATABASE_URL")) para("falta DATABASE_URL no build (na Netlify, a variável precisa valer também para Builds).");

const url = serverlessDbUrl(process.env.DATABASE_URL.trim());
const banco = new pg.Client({
  connectionString: url,
  connectionTimeoutMillis: 15_000,
  ssl: url.includes("supabase") ? { rejectUnauthorized: false } : undefined,
});
let feitas;
try {
  await banco.connect();
  feitas = (await banco.query("select name from _migrations")).rows.map((r) => r.name);
} catch (err) {
  para(`o banco não respondeu (${err?.code || err?.message || "erro"}). Espere um pouco e publique de novo.`);
} finally {
  await banco.end().catch(() => {});
}
const faltam = pendingMigrations(await readdir(new URL("../migrations", import.meta.url)), feitas).map((m) => m.name);
if (faltam.length) para(`faltou aplicar no banco: ${faltam.join(", ")}.`);
console.log(`[confere] banco em dia: ${feitas.length} migrações.`);
