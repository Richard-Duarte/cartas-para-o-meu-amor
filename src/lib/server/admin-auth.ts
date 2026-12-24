import { cleanExtraPrices, parseExtraPrices } from "@/lib/envelopes";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";

const COOKIE = "carta_admin";

async function hashPassword(password: string) {
  const { randomBytes, scrypt: scryptCb } = await import("node:crypto");
  const { promisify } = await import("node:util");
  const scrypt = promisify(scryptCb);
  const salt = randomBytes(16);
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string) {
  const { scrypt: scryptCb, timingSafeEqual } = await import("node:crypto");
  const { promisify } = await import("node:util");
  const scrypt = promisify(scryptCb);
  const [saltHex, keyHex] = stored.split(":");
  if (!saltHex || !keyHex) return false;
  const key = (await scrypt(password, Buffer.from(saltHex, "hex"), 64)) as Buffer;
  const a = Buffer.from(keyHex, "hex");
  if (a.length !== key.length) return false;
  return timingSafeEqual(a, key);
}

/** A senha que versões antigas criavam sozinhas. É pública: nunca mais abre o painel. */
const OLD_DEFAULT = "1234";
const MIN_PASSWORD = 10;
const SESSION_DAYS = 7;
const MAX_TRIES = 6;
const MAX_TRIES_ALL = 60;

function envPassword() {
  const p = process.env.ADMIN_PASSWORD?.trim() ?? "";
  return p.length >= MIN_PASSWORD ? p : "";
}

/** Token de sessão válido (as sessões do banco também vencem, não só o cookie). */
async function validSession(sql: Awaited<ReturnType<typeof getSql>>, token: string) {
  if (!token) return false;
  const rows = await sql<{ token: string }>`
    select token from admin_sessions
    where token = ${token} and created_at > now() - make_interval(days => ${SESSION_DAYS}) limit 1
  `;
  return rows.length > 0;
}

async function ensureAdminRow() {
  const sql = await getSql();
  await sql`
    create table if not exists admin_users (
      id text primary key,
      username text unique not null,
      password_hash text not null,
      updated_at timestamptz not null default now()
    )
  `;
  await sql`
    create table if not exists admin_sessions (
      token text primary key,
      created_at timestamptz not null default now()
    )
  `;
  await sql`
    create table if not exists app_settings (
      key text primary key,
      value text not null
    )
  `;
  await sql`
    insert into app_settings (key, value) values ('affiliate_percent', '10')
    on conflict (key) do nothing
  `;
  try { await sql`alter table profiles add column if not exists payable_brl integer not null default 0`; } catch { /* skip */ }
  try { await sql`alter table affiliate_events add column if not exists commission_brl integer not null default 0`; } catch { /* skip */ }
  const rows = await sql<{ id: string }>`select id from admin_users limit 1`;
  if (rows.length) return sql;
  // Sem senha padrão: o acesso por usuário e senha só nasce com ADMIN_PASSWORD no ambiente.
  const first = envPassword();
  if (first)
    await sql`
      insert into admin_users (id, username, password_hash)
      values ('root', 'admin', ${await hashPassword(first)}) on conflict do nothing
    `;
  return sql;
}

async function readToken() {
  const { getCookie } = await import("@tanstack/react-start/server");
  return getCookie(COOKIE) ?? "";
}

async function writeToken(token: string, maxAge: number) {
  const { setCookie } = await import("@tanstack/react-start/server");
  setCookie(COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  });
}

/** `ADMIN_EMAILS=a@x.com,b@y.com`: contas que viram admin quando entram com o Google. */
function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Admin pelo login Google: o usuário logado precisa ter o e-mail em ADMIN_EMAILS, e-mail
 * verificado, conta Google ligada e nenhuma senha local (assim ninguém vira admin criando
 * uma conta de e-mail/senha com o e-mail da marca antes dela entrar pelo Google).
 */
export async function googleAdminUserId(sql: Awaited<ReturnType<typeof getSql>>): Promise<string | null> {
  const allow = adminEmails();
  if (!allow.length) return null;
  const { getSessionUser } = await import("@/lib/auth/verify.server");
  const user = await getSessionUser().catch(() => null);
  if (!user?.email || !allow.includes(user.email.trim().toLowerCase())) return null;
  const rows = await sql<{ verified: boolean; google: boolean; password: boolean }>`
    select coalesce(u."emailVerified", false) as verified,
      exists (select 1 from "account" a where a."userId" = u.id and a."providerId" = 'google') as google,
      exists (select 1 from "account" a where a."userId" = u.id and a."providerId" = 'credential') as password
    from "user" u where u.id = ${user.id} limit 1`;
  const r = rows[0];
  return r && r.verified && r.google && !r.password ? user.id : null;
}

/** E-mails de ADMIN_EMAILS (contas que nunca podem ser bloqueadas). */
export function adminEmailList() {
  return adminEmails();
}

/** Como `requireAdminSession`, mas diz QUEM é o admin (para o registro de auditoria). */
export async function requireAdmin(): Promise<{ sql: Awaited<ReturnType<typeof getSql>>; admin: string }> {
  const sql = await ensureAdminRow();
  const token = await readToken();
  if (await validSession(sql, token)) return { sql, admin: "admin (usuário e senha)" };
  const googleId = await googleAdminUserId(sql);
  if (googleId) {
    const u = await sql<{ email: string }>`select email from "user" where id = ${googleId} limit 1`;
    return { sql, admin: u[0]?.email || googleId };
  }
  throw new Error("Forbidden");
}

export async function requireAdminSession() {
  const sql = await ensureAdminRow();
  const token = await readToken();
  if (await validSession(sql, token)) return sql;
  if (await googleAdminUserId(sql)) return sql;
  throw new Error("Forbidden");
}

export const adminLogin = createServerFn({ method: "POST" })
  .validator(z.object({ username: z.string().max(80), password: z.string().max(200) }))
  .handler(async ({ data }) => {
    const sql = await ensureAdminRow();
    // Freio de tentativas no banco (vale para todas as instâncias): por endereço e, com folga, no total.
    await sql`create table if not exists admin_login_failures (at timestamptz not null default now(), ip text)`;
    await sql`alter table admin_login_failures add column if not exists ip text`;
    const { requestContext } = await import("@/lib/server/attribution");
    const ip = (await requestContext()).ip ?? "?";
    await sql`delete from admin_login_failures where at < now() - interval '15 minutes'`;
    const tries = await sql<{ mine: number; all: number }>`select count(*) filter (where ip = ${ip})::int as mine, count(*)::int as all from admin_login_failures`;
    if ((tries[0]?.mine ?? 0) >= MAX_TRIES || (tries[0]?.all ?? 0) >= MAX_TRIES_ALL) {
      return { ok: false as const, message: "Muitas tentativas. Espere 15 minutos ou entre com o Google da marca." };
    }
    // Banco antigo, ainda com a senha pública: ADMIN_PASSWORD toma o lugar e derruba as sessões abertas.
    const root = await sql<{ password_hash: string }>`select password_hash from admin_users where id = 'root' limit 1`;
    if (root[0] && (await verifyPassword(OLD_DEFAULT, root[0].password_hash))) {
      await sql`delete from admin_sessions`;
      const next = envPassword();
      if (!next) return { ok: false as const, message: "A senha padrão foi desligada. Entre com o Google da marca ou defina ADMIN_PASSWORD." };
      await sql`update admin_users set password_hash = ${await hashPassword(next)}, updated_at = now() where id = 'root'`;
    }
    const rows = await sql<{ username: string; password_hash: string }>`
      select username, password_hash from admin_users where username = ${data.username.trim()} limit 1
    `;
    const row = rows[0];
    if (!row || !(await verifyPassword(data.password, row.password_hash))) {
      await sql`insert into admin_login_failures (ip) values (${ip})`;
      return { ok: false as const, message: "Usuário ou senha inválidos" };
    }
    const { randomBytes } = await import("node:crypto");
    const token = randomBytes(24).toString("hex");
    await sql`insert into admin_sessions (token) values (${token})`;
    await writeToken(token, 60 * 60 * 24 * SESSION_DAYS);
    return { ok: true as const };
  });

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  const sql = await getSql();
  const token = await readToken();
  if (token) await sql`delete from admin_sessions where token = ${token}`;
  await writeToken("", 0);
  return { ok: true };
});

export const adminSession = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await requireAdminSession();
    return { ok: true as const };
  } catch {
    return { ok: false as const };
  }
});

export const changeAdminPassword = createServerFn({ method: "POST" })
  .validator(z.object({ current: z.string(), next: z.string().min(MIN_PASSWORD).max(200) }))
  .handler(async ({ data }) => {
    const sql = await requireAdminSession();
    const rows = await sql<{ password_hash: string }>`
      select password_hash from admin_users where username = 'admin' limit 1
    `;
    if (!rows[0] || !(await verifyPassword(data.current, rows[0].password_hash))) {
      return { ok: false as const, message: "Senha atual não confere" };
    }
    await sql`
      update admin_users
      set password_hash = ${await hashPassword(data.next)}, updated_at = now()
      where username = 'admin'
    `;
    // Trocou a senha: as outras sessões caem, só esta continua.
    await sql`delete from admin_sessions where token <> ${await readToken()}`;
    return { ok: true as const };
  });

export const getSettings = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdminSession();
  const sql = await getSql();
  const rows = await sql<{ key: string; value: string }>`select key, value from app_settings`;
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    affiliatePercent: Number(map.affiliate_percent ?? 10),
    anonymousFee: Number(map.anonymous_fee ?? 5.9),
    scheduleFee: Number(map.schedule_fee ?? 9.9),
    extraPrices: parseExtraPrices(map.extras_precos),
  };
});

export const saveSettings = createServerFn({ method: "POST" })
  .validator(
    z.object({
      affiliatePercent: z.number().min(0).max(80),
      anonymousFee: z.number().min(0).max(999).optional(),
      scheduleFee: z.number().min(0).max(999).optional(),
      extraPrices: z.record(z.string(), z.number().min(0).max(999)).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireAdminSession();
    const sql = await getSql();
    await sql`
      insert into app_settings (key, value) values ('affiliate_percent', ${String(data.affiliatePercent)})
      on conflict (key) do update set value = excluded.value
    `;
    if (data.anonymousFee != null) {
      await sql`
        insert into app_settings (key, value) values ('anonymous_fee', ${String(Math.round(data.anonymousFee * 100) / 100)})
        on conflict (key) do update set value = excluded.value
      `;
    }
    if (data.scheduleFee != null) {
      await sql`
        insert into app_settings (key, value) values ('schedule_fee', ${String(Math.round(data.scheduleFee * 100) / 100)})
        on conflict (key) do update set value = excluded.value
      `;
    }
    if (data.extraPrices) {
      await sql`
        insert into app_settings (key, value) values ('extras_precos', ${JSON.stringify(cleanExtraPrices(data.extraPrices))})
        on conflict (key) do update set value = excluded.value
      `;
    }
    return { ok: true };
  });

/** O usuário logado é admin pelo Google? (usado para mandar o admin ao /admin e trocar o menu). */
export const googleAdminStatus = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const sql = await getSql();
    return { admin: Boolean(await googleAdminUserId(sql)) };
  } catch {
    return { admin: false };
  }
});
