import { getExtra, parseExtraPrices, realEffect, type ExtraPrices } from "@/lib/envelopes";
import { createServerFn } from "@tanstack/react-start";
import { ANONYMOUS_MODE } from "@/lib/anonymous-mode";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { PUBLIC_TRACKING } from "@/lib/public-tracking";
import { getSql } from "@/lib/db";
import { roundBrl } from "@/lib/coupon-rules";
import { paymentsMode } from "@/lib/payments-mode";
import {
  ANONYMOUS_FEE_BRL,
  approachNoticeAt,
  cleanEmail,
  formatArrival,
  planArrival,
  SCHEDULE_FEE_BRL,
  whatsAppNumber,
} from "@/lib/delivery";
import { limparMontagem, limparSom } from "@/lib/midia";
import { letterSealed } from "@/lib/sigilo";
import { requireAdminSession } from "@/lib/server/admin-auth";
import { attributionSchema } from "@/lib/attribution-schema";
import { saveAttribution } from "@/lib/server/attribution";
import { ensureNoticeTables, recordAnonymousView } from "@/lib/server/notifications";

/* Moderação (só servidor): import dinâmico para não entrar no pacote do navegador. */
const assertNotBlocked = async (...a: Parameters<typeof import("@/lib/server/moderation.server").assertNotBlocked>) =>
  (await import("@/lib/server/moderation.server")).assertNotBlocked(...a);
const senderBlocked = async (...a: Parameters<typeof import("@/lib/server/moderation.server").senderBlocked>) =>
  (await import("@/lib/server/moderation.server")).senderBlocked(...a);
const hiddenLetterIds = async (...a: Parameters<typeof import("@/lib/server/moderation.server").hiddenLetterIds>) =>
  (await import("@/lib/server/moderation.server")).hiddenLetterIds(...a);
import {
  dispatchDueNotices,
  dispatchLetterNotice,
  safeOrigin,
  type NoticeState,
} from "@/lib/server/notices";
import { haversineKm, type Geo } from "@/lib/messengers";
import { essencia } from "@/lib/mesmo-pedido";
import { enderecoCompleto, temConteudo, type LetterPage } from "@/lib/pages";
import {
  COUPON_MESSAGES,
  normalizeCouponCode,
  SECOND_SEND_CODE,
  SECOND_SEND_RULE,
  secondSendMessage,
  secondSendState,
} from "@/lib/coupon-rules";

function code6() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function ensureProfile(
  sql: Awaited<ReturnType<typeof getSql>>,
  userId: string,
  email?: string | null,
  name?: string | null,
) {
  const existing = await sql<{ user_id: string }>`
    select user_id from profiles where user_id = ${userId}
  `;
  if (existing.length) return;
  await sql`
    insert into profiles (user_id, display_name, email, affiliate_code)
    values (${userId}, ${name ?? ""}, ${email ?? ""}, ${`AMOR${code6()}`})
  `;
}

export const pingVisit = createServerFn({ method: "POST" })
  // O código da carta não entra na contagem de visitas.
  .validator((path: string) => path.slice(0, 180).replace(/^\/acompanhar\/(?!demo\/?$)[^/]+/, "/acompanhar/:id"))
  .handler(async ({ data: path }) => {
    const sql = await getSql();
    await sql`insert into visits (path) values (${path})`;
    try {
      await ensureDeliveryColumns(sql);
      await dispatchDueNotices();
    } catch {
      /* o aviso tenta de novo na próxima visita */
    }
    return { ok: true };
  });

export const listCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await getSql();
  const templates = await sql<{
    id: string;
    name: string;
    tagline: string;
    src: string;
    font_family: string;
    ink: string;
    paid: boolean;
    price_brl: number;
    sort_order: number;
  }>`select * from templates order by sort_order, name`;
  const messengers = await sql<{
    id: string;
    name: string;
    tagline: string;
    flavor: string;
    speed_kmh: number;
    price_brl: number;
    photo_src: string;
    preview_src: string;
    map_src: string;
    arrive_src: string;
    token: string;
    sort_order: number;
  }>`select * from messengers_catalog order by sort_order, name`;
  let anonymousFee = ANONYMOUS_FEE_BRL;
  let scheduleFee = SCHEDULE_FEE_BRL;
  let extraPrices: ExtraPrices = {};
  try {
    const feeRows = await sql<{ key: string; value: string }>`
      select key, value from app_settings where key in ('anonymous_fee', 'schedule_fee', 'extras_precos')
    `;
    for (const r of feeRows) {
      if (r.key === "extras_precos") {
        extraPrices = parseExtraPrices(r.value);
        continue;
      }
      const parsed = Number(r.value);
      if (!Number.isFinite(parsed) || parsed < 0) continue;
      if (r.key === "anonymous_fee") anonymousFee = parsed;
      if (r.key === "schedule_fee") scheduleFee = parsed;
    }
  } catch {
    /* setting table still applying */
  }
  return {
    templates: templates.map((t) => ({ ...t, price_brl: Number(t.price_brl) || 0 })),
    messengers: messengers.map((m) => ({ ...m, price_brl: Number(m.price_brl) || 0 })),
    anonymousFee,
    scheduleFee,
    extraPrices,
  };
});

export const geocodeAddress = createServerFn({ method: "POST" })
  .validator(
    z.object({
      street: z.string(),
      number: z.string(),
      city: z.string(),
      state: z.string(),
      neighborhood: z.string().optional(),
      cep: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    // Endereço fora do Brasil (ex.: "AU", "Austrália"): não força "Brasil" nem countrycodes=br.
    const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
    const st = String(data.state || "").trim().toUpperCase();
    const br = !st || UFS.includes(st) || /BRASIL|BRAZIL/.test(st);
    const country = br ? "Brasil" : "";
    const queries = [
      [data.street, data.number, data.neighborhood, data.cep, data.city, data.state, "Brasil"],
      [data.street, data.number, data.city, data.state, "Brasil"],
      [data.street, data.city, data.state, "Brasil"],
      [data.cep, data.city, data.state, "Brasil"],
      [data.city, data.state, "Brasil"],
    ]
      .map((parts) => parts.map((p) => (p === "Brasil" ? country : p === "s/n" ? "" : p)))
      .map((parts) => parts.map((p) => String(p || "").trim()).filter(Boolean).join(", "))
      .filter((q, i, all) => q.length > 3 && all.indexOf(q) === i);

    for (const q of queries) {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1${br ? "&countrycodes=br" : ""}&q=${encodeURIComponent(q)}`;
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "carta-para-o-meu-amor/1.0" },
        });
        if (!res.ok) continue;
        const json = (await res.json()) as { lat: string; lon: string }[];
        if (!json[0]) continue;
        const lat = Number(json[0].lat);
        const lng = Number(json[0].lon);
        if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
      } catch {
        /* tenta a próxima consulta */
      }
    }
    return { lat: -23.55, lng: -46.63 };
  });

type Sql = Awaited<ReturnType<typeof getSql>>;

type CouponRow = { id: string; code: string; percent: number; amount_brl: number; active: boolean; rule: string | null };

export type ResolvedCoupon =
  | { ok: true; code: string; percent: number; amountBrl: number; rule: string | null }
  | { ok: false; message: string; ruleBlocked: boolean };

async function findCoupon(sql: Sql, code: string): Promise<CouponRow | null> {
  try {
    const rows = await sql<CouponRow>`
      select id, code, percent, amount_brl, active, rule from coupons where upper(code) = ${code} limit 1
    `;
    return rows[0] ?? null;
  } catch {
    // Banco sem a coluna `rule` (migração 0014 ainda não aplicada): cupons comuns seguem valendo.
    const rows = await sql<Omit<CouponRow, "rule">>`
      select id, code, percent, amount_brl, active from coupons where upper(code) = ${code} limit 1
    `;
    return rows[0] ? { ...rows[0], rule: null } : null;
  }
}

/**
 * AMOR (2º envio grátis): conta já enviou ao menos 1 carta e nunca usou o cupom.
 * `exceptLetterId`: a própria carta (idempotência do placeLetter / webhook).
 */
export async function secondSendStatus(sql: Sql, userId: string, exceptLetterId?: string) {
  const sent = await sql<{ n: number }>`
    select count(*)::int as n from letters where user_id = ${userId} and id <> ${exceptLetterId ?? ""}
  `;
  const used = await sql<{ n: number }>`
    select count(*)::int as n from coupon_redemptions
    where code = ${SECOND_SEND_CODE} and user_id = ${userId} and letter_id <> ${exceptLetterId ?? ""}
  `;
  return secondSendState({ sentLetters: sent[0]?.n ?? 0, alreadyRedeemed: (used[0]?.n ?? 0) > 0 });
}

/** Valida o cupom NO SERVIDOR (regras inclusas). O navegador só mostra o resultado. */
export async function resolveCoupon(
  sql: Sql,
  userId: string | null,
  rawCode: string,
  exceptLetterId?: string,
): Promise<ResolvedCoupon> {
  const code = normalizeCouponCode(rawCode);
  if (!code) return { ok: false, message: COUPON_MESSAGES.invalid, ruleBlocked: false };
  const row = await findCoupon(sql, code);
  if (!row || !row.active) return { ok: false, message: COUPON_MESSAGES.invalid, ruleBlocked: false };
  if (row.rule === SECOND_SEND_RULE) {
    if (!userId) return { ok: false, message: COUPON_MESSAGES.login, ruleBlocked: true };
    const state = await secondSendStatus(sql, userId, exceptLetterId);
    if (state !== "ok") return { ok: false, message: secondSendMessage(state), ruleBlocked: true };
  }
  return {
    ok: true,
    code: row.code.toUpperCase(),
    percent: Number(row.percent) || 0,
    amountBrl: Number(row.amount_brl) || 0,
    rule: row.rule ?? null,
  };
}

export const applyCoupon = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((code: string) => normalizeCouponCode(String(code ?? "")).slice(0, 40))
  .handler(async ({ context, data: code }) => {
    const sql = await getSql();
    const r = await resolveCoupon(sql, context.userId, code);
    if (!r.ok) return { ok: false as const, message: r.message };
    return { ok: true as const, code: r.code, percent: r.percent, amountBrl: r.amountBrl, rule: r.rule };
  });

/** Para o lembrete pós-envio: a conta ainda pode usar o AMOR? (só leitura) */
export const secondSendPromo = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    try {
      return { state: await secondSendStatus(sql, context.userId) };
    } catch {
      return { state: "first-send" as const };
    }
  });

export const myProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const authUser = await sql<{ name: string; email: string }>`
      select name, email from "user" where id = ${context.userId} limit 1
    `;
    await ensureProfile(sql, context.userId, authUser[0]?.email, authUser[0]?.name);
    const admins = await sql<{ n: number }>`select count(*)::int as n from profiles where is_admin = true`;
    if ((admins[0]?.n ?? 0) === 0) {
      await sql`update profiles set is_admin = true where user_id = ${context.userId}`;
    }
    const rows = await sql<{
      user_id: string;
      display_name: string | null;
      email: string | null;
      is_admin: boolean;
      affiliate_code: string | null;
      credit_brl: number;
      payable_brl: number;
    }>`select user_id, display_name, email, is_admin, affiliate_code, credit_brl, payable_brl from profiles where user_id = ${context.userId}`;
    return rows[0] ?? null;
  });

export const checkoutSchema = z.object({
      fromName: z.string(),
      toName: z.string(),
      pagesJson: z.string(),
      templateId: z.string(),
      messengerId: z.string(),
      fromAddressJson: z.string(),
      toAddressJson: z.string(),
      fromGeoJson: z.string(),
      toGeoJson: z.string(),
      paidBrl: z.number(),
      couponCode: z.string().optional(),
      affiliateCode: z.string().optional(),
      demoDurationMs: z.number(),
      method: z.string(),
      anonymous: z.boolean().optional(),
      scheduled: z.boolean().optional(),
      arriveOn: z.string().optional(),
      recipientPhone: z.string().optional(),
      recipientEmail: z.string().optional(),
      senderPhone: z.string().optional(),
      origin: z.string().optional(),
      /** Uma por tentativa de envio: repetir o mesmo pedido devolve a mesma carta. */
      sendKey: z.string().max(64).optional(),
      /** Resposta: o destino (endereço, conta e contato) vem do servidor, nunca do navegador. */
      replyToLetterId: z.string().max(16).optional(),
      /** Origem do anúncio (UTM/fbclid/ttclid). Opcional: clientes antigos não mandam. */
      attribution: attributionSchema,
      /** Só para conferir o valor no servidor (modo Mercado Pago). Opcionais: clientes antigos não mandam. */
      useCredit: z.boolean().optional(),
      cartScheduled: z.boolean().optional(),
      /** Envelope, selo e efeito de abertura (lib/envelopes.ts). O preço é do servidor. */
      envelopeId: z.string().max(24).optional(),
      sealId: z.string().max(24).optional(),
      effectId: z.string().max(24).optional(),
      /** Música da carta e vídeo de fotos (lib/midia). Conferidos e cobrados no servidor. */
      musicJson: z.string().max(2000).optional(),
      montageJson: z.string().max(12000).optional(),
    });
export type CheckoutInput = z.infer<typeof checkoutSchema>;

/**
 * Carta anônima nova só com o modo ligado (VITE_ANONYMOUS_MODE=on) E a Evolution
 * configurada (EVOLUTION_API_URL, EVOLUTION_API_KEY, EVOLUTION_INSTANCE). Resposta a
 * carta anônima já existente continua anônima.
 */
function anonymousAllowedOnServer() {
  const has = (k: string) => Boolean(String(process.env[k] ?? "").trim());
  return ANONYMOUS_MODE && has("EVOLUTION_API_URL") && has("EVOLUTION_API_KEY") && has("EVOLUTION_INSTANCE");
}

/** Nunca se cobra nem se envia folha em branco ou viagem sem endereço, venha de onde vier o pedido. */
function exigeCartaCompleta(data: CheckoutInput) {
  const le = <T,>(raw: string | undefined): T | null => {
    try {
      return JSON.parse(raw || "null") as T;
    } catch {
      return null;
    }
  };
  const pages = le<LetterPage[]>(data.pagesJson);
  if (!Array.isArray(pages) || !temConteudo(pages)) throw new Error("A carta está em branco. Escreva antes de enviar.");
  if (data.anonymous || data.replyToLetterId) return;
  if (!enderecoCompleto(le(data.fromAddressJson)) || !enderecoCompleto(le(data.toAddressJson))) throw new Error("Falta o endereço de saída ou de entrega.");
}

/** Confere, ANTES de cobrar, o que faria a carta ser recusada depois (resposta e data marcada). */
export async function precheckLetter(sql: Awaited<ReturnType<typeof getSql>>, userId: string, data: CheckoutInput) {
  exigeCartaCompleta(data);
  await ensureReplyColumns(sql);
  const anonymous = Boolean(data.anonymous);
  if (anonymous && !data.replyToLetterId && !anonymousAllowedOnServer()) {
    throw new Error("A carta anônima chega em breve. Por enquanto, envie com o seu nome.");
  }
  // Foto ou áudio que não subiu: avisa antes de cobrar, para a carta nunca chegar pela metade.
  await (await import("@/lib/server/midia.server")).conferirMidias(sql, userId, data);
  let fromGeoJson = data.fromGeoJson;
  let toGeoJson = data.toGeoJson;
  if (data.replyToLetterId) {
    const parent = await replyParent(sql, data.replyToLetterId, userId);
    if (!parent) throw new Error("Só quem recebeu a carta pode responder.");
    if (parent.anonymous && !anonymous) throw new Error("Resposta a uma carta anônima é sempre anônima.");
    if (!anonymous) {
      fromGeoJson = parent.to_geo_json;
      toGeoJson = parent.from_geo_json;
    }
  }
  if (anonymous || !data.scheduled) return;
  const plan = planArrival({
    messengerId: data.messengerId,
    from: parseGeo(fromGeoJson) ?? { lat: -23.55, lng: -46.63 },
    to: parseGeo(toGeoJson) ?? { lat: -22.9, lng: -43.17 },
    arriveOn: data.arriveOn || null,
    addressless: false,
  });
  // Agendamento pago nunca trava: se o horário não dá, a carta chega no mais cedo possível.
  void plan;
}

/**
 * Cria a carta (e o pedido) já paga. Usada pelo checkout de teste e, no modo Mercado Pago, só depois
 * do pagamento aprovado. Com `letterId` é idempotente: a 2ª chamada devolve a mesma carta sem repetir
 * pedido, cupom, comissão ou eventos.
 */
export async function placeLetter(
  sql: Awaited<ReturnType<typeof getSql>>,
  userId: string,
  data: CheckoutInput,
  opts: { letterId?: string } = {},
) {
  await ensureProfile(sql, userId);
  await ensureDeliveryColumns(sql);
  await ensureLetterInbox(sql);
  await ensureReplyColumns(sql);
  const id = opts.letterId ?? crypto.randomUUID().slice(0, 8);
  const anonymous = Boolean(data.anonymous);
  let toName = data.toName;
  let fromAddressJson = data.fromAddressJson;
  let fromGeoJson = data.fromGeoJson;
  let toAddressJson = data.toAddressJson;
  let toGeoJson = data.toGeoJson;
  let replyTo: string | null = null;
  let threadId: string | null = null;
  let recipientUserId: string | null = null;
  let recipientEmail: string | null = null;
  let recipientPhone: string | null = null;
  if (data.replyToLetterId) {
    const parent = await replyParent(sql, data.replyToLetterId, userId);
    if (!parent) throw new Error("Só quem recebeu a carta pode responder.");
    replyTo = parent.id;
    threadId = parent.thread_id || parent.id;
    recipientUserId = parent.user_id;
    recipientEmail = parent.sender_email;
    recipientPhone = parent.sender_phone;
    // Regra: anônima ⇔ sem endereço. Resposta a carta anônima é sempre anônima.
    if (parent.anonymous && !anonymous) throw new Error("Resposta a uma carta anônima é sempre anônima.");
    toName = parent.anonymous ? "Alguém especial" : parent.from_name;
    if (anonymous) {
      toAddressJson = "{}";
      toGeoJson = "";
    } else {
      // Resposta com nome: endereços invertidos da carta original, sempre no servidor.
      // origem da resposta = destino da original (quem responde); destino = origem da original.
      fromAddressJson = parent.to_address_json || "{}";
      fromGeoJson = parseGeo(parent.to_geo_json) ? parent.to_geo_json : "";
      toAddressJson = parent.from_address_json || "{}";
      toGeoJson = parseGeo(parent.from_geo_json) ? parent.from_geo_json : "";
    }
  }
  // Anônima nunca guarda endereço nem coordenada (de origem ou destino) e chega em 2h.
  const addressless = anonymous;
  if (addressless) {
    fromAddressJson = "{}";
    fromGeoJson = "";
    toAddressJson = "{}";
    toGeoJson = "";
  }
  const from = parseGeo(fromGeoJson) ?? { lat: -23.55, lng: -46.63 };
  const to = parseGeo(toGeoJson) ?? { lat: -22.9, lng: -43.17 };
  const plan = planArrival({
    messengerId: data.messengerId,
    from,
    to,
    arriveOn: data.scheduled && !addressless ? data.arriveOn || null : null,
    addressless,
  });
  await sql`alter table profiles add column if not exists phone text`;
  const authUser = await sql<{ email: string }>`
    select email from "user" where id = ${userId} limit 1
  `;
  const profile = await sql<{ phone: string | null }>`
    select phone from profiles where user_id = ${userId} limit 1
  `;
  const senderEmail = cleanEmail(authUser[0]?.email ?? "") ?? "";
  const senderPhone = whatsAppNumber(profile[0]?.phone ?? "") ?? "";
  const origin = safeOrigin(data.origin);
  // Cupom: sempre conferido aqui (vale para teste, Mercado Pago e webhook). AMOR = 1x por conta,
  // gravado ANTES da carta (o índice único code+user_id segura dois envios ao mesmo tempo).
  let couponCode: string | null = data.couponCode ? normalizeCouponCode(data.couponCode) : null;
  let affiliateCode = data.affiliateCode;
  let redeemed = false;
  if (couponCode) {
    const c = await resolveCoupon(sql, userId, couponCode, id);
    if (!c.ok) {
      if (c.ruleBlocked) throw new Error(c.message);
      couponCode = null; // cupom comum inválido/desligado: segue como antes (sem desconto)
    } else {
      if (c.rule === SECOND_SEND_RULE) affiliateCode = undefined; // envio grátis: sem comissão
      const red = await sql<{ id: string }>`
        insert into coupon_redemptions (id, code, kind, user_id, letter_id)
        values (${`c-${id}`}, ${c.code}, 'coupon', ${userId}, ${id})
        on conflict do nothing
        returning id
      `;
      if (!red.length) {
        const mine = await sql<{ n: number }>`
          select count(*)::int as n from coupon_redemptions where code = ${c.code} and letter_id = ${id}
        `;
        if (!mine[0]?.n && c.rule === SECOND_SEND_RULE) throw new Error(COUPON_MESSAGES.used);
      } else redeemed = true;
    }
  }
  const music = limparSom(data.musicJson);
  const montage = limparMontagem(data.montageJson);
  let inserted: { id: string }[];
  try {
    inserted = await sql<{ id: string }>`
    insert into letters (
      id, user_id, from_name, to_name, pages_json, template_id, messenger_id,
      from_address_json, to_address_json, from_geo_json, to_geo_json,
      paid_brl, coupon_code, affiliate_code, demo_duration_ms,
      anonymous, scheduled, recipient_phone, recipient_email, sender_phone, sender_email,
      share_origin, depart_at, arrive_at, recipient_user_id, reply_to_letter_id, thread_id,
      envelope_id, seal_id, effect_id, music_json, montage_json
    ) values (
      ${id}, ${userId}, ${data.fromName}, ${toName}, ${data.pagesJson},
      ${data.templateId}, ${data.messengerId}, ${fromAddressJson}, ${toAddressJson},
      ${fromGeoJson}, ${toGeoJson}, ${roundBrl(data.paidBrl)}, ${couponCode},
      ${affiliateCode ?? null}, ${data.demoDurationMs},
      ${anonymous}, ${Boolean(data.scheduled) && !addressless}, ${recipientPhone}, ${recipientEmail},
      ${senderPhone || null}, ${senderEmail || null}, ${origin},
      ${plan.departAt.toISOString()}, ${plan.arriveAt.toISOString()},
      ${recipientUserId}, ${replyTo}, ${threadId},
      ${getExtra("envelope", data.envelopeId).id}, ${getExtra("selo", data.sealId).id}, ${realEffect(data.effectId) ?? null},
      ${music ? JSON.stringify(music) : null}, ${montage ? JSON.stringify(montage) : null}
    )
    on conflict (id) do nothing
    returning id
  `;
  } catch (err) {
    // A carta não nasceu: devolve o cupom (para a pessoa poder tentar de novo).
    if (redeemed) await sql`delete from coupon_redemptions where id = ${`c-${id}`}`.catch(() => undefined);
    throw err;
  }
  if (!inserted.length) {
    // Já criada (ex.: webhook e consulta de status chegando juntos): devolve a mesma, sem repetir efeitos.
    const row = await sql<{ to_name: string; depart_at: string; arrive_at: string }>`
      select to_name, depart_at, arrive_at from letters where id = ${id} limit 1
    `;
    return {
      id,
      repeated: true,
      linkSent: false,
      notice: (plan.instant ? "instant" : "queued") as NoticeState,
      addressless,
      toName: row[0]?.to_name ?? toName,
      arriveAt: row[0] ? new Date(row[0].arrive_at).getTime() : plan.arriveAt.getTime(),
      departAt: row[0] ? new Date(row[0].depart_at).getTime() : plan.departAt.getTime(),
    };
  }
  await (await import("@/lib/server/midia.server")).prenderMidias(sql, userId, id, data);
  if (replyTo && recipientUserId) {
    try {
      await ensureNoticeTables(sql);
      await sql`
        insert into notifications (id, user_id, kind, title, body, href, letter_id)
        values (
          ${`letter-${id}`}, ${recipientUserId}, 'letter',
          ${"Chegou uma resposta para a sua carta"},
          ${anonymous ? "Alguém respondeu sem mostrar o nome." : `${data.fromName.slice(0, 60)} respondeu.`},
          ${`/acompanhar/${id}`}, ${id}
        )
        on conflict (id) do nothing
      `;
    } catch {
      /* o aviso é extra; a carta já foi */
    }
  }
  await sql`
    insert into orders (id, user_id, letter_id, total_brl, method)
    values (${crypto.randomUUID().slice(0, 10)}, ${userId}, ${id}, ${roundBrl(data.paidBrl)}, ${data.method})
  `;
  // Anúncios: atribuição (tabela separada); nunca derruba o checkout. O Purchase server-side sai
  // só do pagamento real aprovado (src/lib/server/payments.ts → finalizeIntent).
  await saveAttribution(sql, id, userId, data.attribution);
  if (couponCode) {
    await sql`update coupons set uses = uses + 1 where upper(code) = ${couponCode}`;
  }
  // Comissão só de venda cobrada de verdade: teste e carta que saiu de graça não geram saldo para sacar.
  if (affiliateCode && data.paidBrl > 0 && paymentsMode() === "mercadopago") {
    const ref = await sql<{ user_id: string }>`
      select user_id from profiles where affiliate_code = ${affiliateCode} limit 1
    `;
    if (ref[0] && ref[0].user_id !== userId) {
      await sql`
        insert into coupon_redemptions (id, code, kind, user_id, letter_id)
        values (${`r-${id}`}, ${affiliateCode}, 'referral', ${userId}, ${id})
        on conflict do nothing
      `.catch(() => undefined);
      const setting = await sql<{ value: string }>`
        select value from app_settings where key = 'affiliate_percent' limit 1
      `;
      const percent = Number(setting[0]?.value ?? 10);
      const commission = Math.max(1, Math.round(data.paidBrl * (percent / 100)));
      const credit = Math.max(2, Math.round(data.paidBrl * 0.1));
      await sql`
        update profiles
        set credit_brl = credit_brl + ${credit}, payable_brl = payable_brl + ${commission}
        where user_id = ${ref[0].user_id}
      `;
      await sql`
        insert into affiliate_events (id, referrer_user_id, buyer_user_id, letter_id, credit_brl, commission_brl)
        values (${crypto.randomUUID().slice(0, 10)}, ${ref[0].user_id}, ${userId}, ${id}, ${credit}, ${commission})
      `;
    }
  }
  const linkSent = false;
  let notice: NoticeState = plan.instant ? "instant" : "queued";
  if (!plan.instant) {
    const at = approachNoticeAt(new Date(), plan.departAt, plan.arriveAt);
    if (at) {
      await sql`update letters set notice_at = ${at.toISOString()} where id = ${id}`;
      if (at.getTime() <= Date.now()) notice = await dispatchLetterNotice(id);
    }
  }
  return { id, repeated: false, linkSent, notice, addressless, toName, arriveAt: plan.arriveAt.getTime(), departAt: plan.departAt.getTime() };
}

/** Gasta o crédito ANTES de criar a carta (dois envios juntos não usam o mesmo) e devolve se ela não nascer. */
async function withCredit<T extends { repeated: boolean }>(sql: Awaited<ReturnType<typeof getSql>>, userId: string, creditBrl: number, place: () => Promise<T>): Promise<T> {
  const spend = Math.ceil(creditBrl); // o saldo é em reais inteiros
  if (spend <= 0) return place();
  const took = await sql<{ user_id: string }>`
    update profiles set credit_brl = credit_brl - ${spend}
    where user_id = ${userId} and credit_brl >= ${spend} returning user_id
  `;
  if (!took.length) throw new Error("O seu crédito mudou. Atualize a página e confira o total.");
  const giveBack = () => sql`update profiles set credit_brl = credit_brl + ${spend} where user_id = ${userId}`.catch(() => undefined);
  try {
    const r = await place();
    if (r.repeated) await giveBack(); // a carta já tinha saído (e gastado o crédito) na 1ª tentativa
    return r;
  } catch (err) {
    await giveBack();
    throw err;
  }
}

export const checkoutLetter = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(checkoutSchema)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await assertNotBlocked(sql, context.userId);
    if (data.anonymous && !data.replyToLetterId && !anonymousAllowedOnServer()) {
      throw new Error("A carta anônima chega em breve. Por enquanto, envie com o seu nome.");
    }
    // Mesma pessoa, mesma tentativa, mesma carta = mesmo id: conexão que cai não vira carta em dobro.
    let letterId: string | undefined;
    if (data.sendKey) {
      const bytes = new TextEncoder().encode([context.userId, data.sendKey, essencia(data)].join("\n"));
      letterId = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].slice(0, 6).map((b) => b.toString(16).padStart(2, "0")).join("");
      const done = await sql<{ id: string }>`select id from letters where id = ${letterId} and user_id = ${context.userId} limit 1`;
      if (done.length) return placeLetter(sql, context.userId, data, { letterId });
    }
    exigeCartaCompleta(data);
    await (await import("@/lib/server/midia.server")).conferirMidias(sql, context.userId, data);
    if (paymentsMode() !== "test") {
      // Pagamento real ligado: este atalho só serve para carrinho que sai grátis (cupom/crédito).
      const { serverCartTotal } = await import("@/lib/server/payments.server");
      const { total, creditBrl } = await serverCartTotal(sql, context.userId, data);
      if (total > 0) {
        // Só as contas de PAYMENT_BYPASS_EMAILS (checado aqui, no servidor) enviam sem pagar.
        const { bypassAllowed } = await import("@/lib/server/payments.server");
        if (!(await bypassAllowed(sql, context.userId))) throw new Error("Pagamento necessário.");
        // Envio de teste: sem receita, sem comissão de afiliado e sem Purchase.
        return placeLetter(sql, context.userId, { ...data, paidBrl: 0, method: "bypass", affiliateCode: undefined }, { letterId });
      }
      return withCredit(sql, context.userId, creditBrl, () => placeLetter(sql, context.userId, { ...data, paidBrl: 0 }, { letterId }));
    }
    // Modo teste: o valor também é o do servidor (o navegador só sugere).
    const { serverCartTotal } = await import("@/lib/server/payments.server");
    const { total, creditBrl } = await serverCartTotal(sql, context.userId, data);
    return withCredit(sql, context.userId, creditBrl, () => placeLetter(sql, context.userId, { ...data, paidBrl: total }, { letterId }));
  });

export const adminDashboard = createServerFn({ method: "GET" })
  .handler(async () => {
    const sql = await requireAdminSession();
    const visits = await sql<{ n: number }>`select count(*)::int as n from visits`;
    const users = await sql<{ n: number }>`select count(*)::int as n from profiles`;
    const letters = await sql<{ n: number }>`select count(*)::int as n from letters`;
    const orders = await sql<{ n: number; total: number }>`
      select count(*)::int as n, coalesce(sum(total_brl), 0) as total from orders
    `;
    const recent = await sql<{ path: string; n: number }>`
      select path, count(*)::int as n from visits group by path order by n desc limit 6
    `;
    const pay = await sql<{ total: number }>`
      select coalesce(sum(payable_brl), 0)::int as total from profiles
    `;
    return {
      visits: visits[0]?.n ?? 0,
      users: users[0]?.n ?? 0,
      letters: letters[0]?.n ?? 0,
      purchases: orders[0]?.n ?? 0,
      revenue: orders[0]?.total ?? 0,
      affiliateDue: pay[0]?.total ?? 0,
      topPaths: recent,
    };
  });

export const adminUsers = createServerFn({ method: "GET" })
  .handler(async () => {
    const sql = await requireAdminSession();
    return sql<{
      user_id: string;
      display_name: string | null;
      email: string | null;
      is_admin: boolean;
      affiliate_code: string | null;
      credit_brl: number;
      letters: number;
    }>`
      select p.user_id, p.display_name, p.email, p.is_admin, p.affiliate_code, p.credit_brl,
        (select count(*)::int from letters l where l.user_id = p.user_id) as letters
      from profiles p
      order by p.created_at desc
    `;
  });

export const adminUserLetters = createServerFn({ method: "POST" })
  .validator((userId: string) => userId)
  .handler(async ({ data: userId }) => {
    await requireAdminSession();
    const sql = await getSql();
    return sql<{
      id: string;
      from_name: string;
      to_name: string;
      template_id: string;
      messenger_id: string;
      paid_brl: number;
      started_at: string;
    }>`
      select id, from_name, to_name, template_id, messenger_id, paid_brl, started_at::text
      from letters where user_id = ${userId} order by started_at desc
    `;
  });

export const saveTemplate = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string(),
      name: z.string(),
      tagline: z.string(),
      src: z.string(),
      fontFamily: z.string(),
      ink: z.enum(["dark", "light"]),
      paid: z.boolean(),
      priceBrl: z.number(),
      sortOrder: z.number(),
    }),
  )
  .handler(async ({ data }) => {
    const sql = await requireAdminSession();
    await sql`
      insert into templates (id, name, tagline, src, font_family, ink, paid, price_brl, sort_order)
      values (${data.id}, ${data.name}, ${data.tagline}, ${data.src}, ${data.fontFamily}, ${data.ink}, ${data.paid}, ${data.priceBrl}, ${data.sortOrder})
      on conflict (id) do update set
        name = excluded.name,
        tagline = excluded.tagline,
        src = excluded.src,
        font_family = excluded.font_family,
        ink = excluded.ink,
        paid = excluded.paid,
        price_brl = excluded.price_brl,
        sort_order = excluded.sort_order
    `;
    return { ok: true };
  });

export const saveMessenger = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string(),
      name: z.string(),
      tagline: z.string(),
      flavor: z.string(),
      speedKmh: z.number(),
      priceBrl: z.number(),
      photoSrc: z.string(),
      previewSrc: z.string(),
      mapSrc: z.string(),
      arriveSrc: z.string(),
      token: z.string(),
      sortOrder: z.number(),
    }),
  )
  .handler(async ({ data }) => {
    const sql = await requireAdminSession();
    await sql`
      insert into messengers_catalog (
        id, name, tagline, flavor, speed_kmh, price_brl, photo_src, preview_src, map_src, arrive_src, token, sort_order
      ) values (
        ${data.id}, ${data.name}, ${data.tagline}, ${data.flavor}, ${data.speedKmh}, ${data.priceBrl},
        ${data.photoSrc}, ${data.previewSrc}, ${data.mapSrc}, ${data.arriveSrc}, ${data.token}, ${data.sortOrder}
      )
      on conflict (id) do update set
        name = excluded.name,
        tagline = excluded.tagline,
        flavor = excluded.flavor,
        speed_kmh = excluded.speed_kmh,
        price_brl = excluded.price_brl,
        photo_src = excluded.photo_src,
        preview_src = excluded.preview_src,
        map_src = excluded.map_src,
        arrive_src = excluded.arrive_src,
        token = excluded.token,
        sort_order = excluded.sort_order
    `;
    return { ok: true };
  });

export const saveCoupon = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().optional(),
      code: z.string(),
      percent: z.number(),
      amountBrl: z.number(),
      active: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    const sql = await requireAdminSession();
    const id = data.id || data.code.toLowerCase();
    await sql`
      insert into coupons (id, code, percent, amount_brl, active)
      values (${id}, ${data.code.toUpperCase()}, ${data.percent}, ${data.amountBrl}, ${data.active})
      on conflict (id) do update set
        code = excluded.code,
        percent = excluded.percent,
        amount_brl = excluded.amount_brl,
        active = excluded.active
    `;
    return { ok: true };
  });

export const listCoupons = createServerFn({ method: "GET" })
  .handler(async () => {
    const sql = await requireAdminSession();
    // Contador = linhas em coupon_redemptions (só admin; lido aqui no servidor).
    return sql<{
      id: string;
      code: string;
      percent: number;
      amount_brl: number;
      active: boolean;
      uses: number;
      rule: string | null;
      redemptions: number;
      last_used_at: string | null;
    }>`
      select c.id, c.code, c.percent, c.amount_brl, c.active, c.uses, c.rule,
        coalesce(r.n, 0)::int as redemptions, r.last_at::text as last_used_at
      from coupons c
      left join (
        select code, count(*) as n, max(created_at) as last_at
        from coupon_redemptions where kind = 'coupon' group by code
      ) r on r.code = upper(c.code)
      order by c.created_at desc`;
  });

/** Códigos de indicação usados (mesma tabela de usos, kind = 'referral'). Só admin. */
export const listReferralUses = createServerFn({ method: "GET" })
  .handler(async () => {
    const sql = await requireAdminSession();
    return sql<{ code: string; owner: string | null; redemptions: number; last_used_at: string | null }>`
      select r.code, max(p.display_name) as owner, count(*)::int as redemptions, max(r.created_at)::text as last_used_at
      from coupon_redemptions r
      left join profiles p on p.affiliate_code = r.code
      where r.kind = 'referral'
      group by r.code
      order by redemptions desc, r.code
      limit 200`;
  });

export const listAffiliates = createServerFn({ method: "GET" })
  .handler(async () => {
    const sql = await requireAdminSession();
    return sql<{
      user_id: string;
      display_name: string | null;
      affiliate_code: string | null;
      credit_brl: number;
      payable_brl: number;
      events: number;
    }>`
      select p.user_id, p.display_name, p.affiliate_code, p.credit_brl, p.payable_brl,
        (select count(*)::int from affiliate_events e where e.referrer_user_id = p.user_id) as events
      from profiles p
      where p.affiliate_code is not null
      order by p.payable_brl desc, p.credit_brl desc
    `;
  });

export const MIN_PAYOUT_BRL = 50;

async function ensurePayouts(sql: Awaited<ReturnType<typeof getSql>>) {
  await sql`
    create table if not exists affiliate_payouts (
      id text primary key,
      user_id text not null,
      amount_brl integer not null,
      pix_key text not null,
      pix_kind text not null default 'aleatoria',
      status text not null default 'pending',
      created_at timestamptz not null default now(),
      paid_at timestamptz
    )
  `;
}

export const publicAffiliatePercent = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await getSql();
  const rows = await sql<{ value: string }>`select value from app_settings where key = 'affiliate_percent' limit 1`;
  return Number(rows[0]?.value ?? 10);
});

export const myPayouts = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await ensurePayouts(sql);
    return sql<{
      id: string;
      amount_brl: number;
      pix_key: string;
      pix_kind: string;
      status: string;
      created_at: string;
    }>`
      select id, amount_brl, pix_key, pix_kind, status, created_at::text
      from affiliate_payouts
      where user_id = ${context.userId}
      order by created_at desc
    `;
  });

export const requestPayout = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      pixKey: z.string().trim().min(5).max(120),
      pixKind: z.enum(["cpf", "cnpj", "email", "celular", "aleatoria"]),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await assertNotBlocked(sql, context.userId);
    await ensurePayouts(sql);
    const pending = await sql<{ id: string }>`
      select id from affiliate_payouts
      where user_id = ${context.userId} and status = 'pending'
      limit 1
    `;
    if (pending.length) {
      return { ok: false as const, error: "Você já tem um saque em andamento." };
    }
    const row = await sql<{ payable_brl: number }>`
      select payable_brl from profiles where user_id = ${context.userId} limit 1
    `;
    const amount = row[0]?.payable_brl ?? 0;
    if (amount < MIN_PAYOUT_BRL) {
      return { ok: false as const, error: `O saque fica disponível a partir de R$ ${MIN_PAYOUT_BRL}.` };
    }
    // Um comando só: dois pedidos juntos não sacam o mesmo saldo.
    const saque = await sql<{ amount_brl: number }>`
      with saldo as (
        select user_id, payable_brl from profiles
        where user_id = ${context.userId} and payable_brl >= ${MIN_PAYOUT_BRL} for update
      ), zerado as (
        update profiles p set payable_brl = 0 from saldo where p.user_id = saldo.user_id returning saldo.payable_brl
      )
      insert into affiliate_payouts (id, user_id, amount_brl, pix_key, pix_kind, status)
      select ${crypto.randomUUID()}, ${context.userId}, payable_brl, ${data.pixKey}, ${data.pixKind}, 'pending' from zerado
      returning amount_brl
    `;
    if (!saque.length) return { ok: false as const, error: "Você já tem um saque em andamento." };
    return { ok: true as const, amount: saque[0].amount_brl };
  });

export const listPayouts = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await requireAdminSession();
  await ensurePayouts(sql);
  return sql<{
    id: string;
    user_id: string;
    display_name: string | null;
    amount_brl: number;
    pix_key: string;
    pix_kind: string;
    status: string;
    created_at: string;
  }>`
    select p.id, p.user_id, pr.display_name, p.amount_brl, p.pix_key, p.pix_kind, p.status, p.created_at::text
    from affiliate_payouts p
    left join profiles pr on pr.user_id = p.user_id
    order by (p.status = 'pending') desc, p.created_at desc
  `;
});

export const markPayoutPaid = createServerFn({ method: "POST" })
  .validator(z.string())
  .handler(async ({ data: id }) => {
    const sql = await requireAdminSession();
    await ensurePayouts(sql);
    await sql`
      update affiliate_payouts set status = 'paid', paid_at = now()
      where id = ${id} and status = 'pending'
    `;
    return { ok: true };
  });

async function ensureLetterInbox(sql: Awaited<ReturnType<typeof getSql>>) {
  await sql`alter table letters add column if not exists recipient_user_id text`;
}

async function ensureDeliveryColumns(sql: Awaited<ReturnType<typeof getSql>>) {
  await sql`alter table letters add column if not exists anonymous boolean not null default false`;
  await sql`alter table letters add column if not exists recipient_phone text`;
  await sql`alter table letters add column if not exists recipient_email text`;
  await sql`alter table letters add column if not exists sender_phone text`;
  await sql`alter table letters add column if not exists sender_email text`;
  await sql`alter table letters add column if not exists share_origin text`;
  await sql`alter table letters add column if not exists scheduled boolean not null default false`;
  await sql`alter table letters add column if not exists depart_at timestamptz`;
  await sql`alter table letters add column if not exists arrive_at timestamptz`;
  await sql`alter table letters add column if not exists notice_at timestamptz`;
  await sql`alter table letters add column if not exists notice_sent_at timestamptz`;
  await sql`alter table letters add column if not exists notice_error text`;
  // Sinal "abriu pelo link": só quem NÃO enviou conta (ver recordLinkView).
  await sql`alter table letters add column if not exists link_viewed_at timestamptz`;
  await sql`alter table letters add column if not exists link_view_count integer not null default 0`;
  // O que o mensageiro entrega é o que foi escolhido (ver migrations/0017).
  await sql`alter table letters add column if not exists envelope_id text`;
  await sql`alter table letters add column if not exists seal_id text`;
  await sql`alter table letters add column if not exists effect_id text`;
  // Música e vídeo de fotos (ver migrations/0019).
  await sql`alter table letters add column if not exists music_json text`;
  await sql`alter table letters add column if not exists montage_json text`;
}

function parseGeo(raw: string): Geo | null {
  try {
    const geo = JSON.parse(raw) as Geo;
    if (typeof geo.lat !== "number" || typeof geo.lng !== "number" || Number.isNaN(geo.lat)) return null;
    return geo;
  } catch {
    return null;
  }
}

async function ensureReplyColumns(sql: Awaited<ReturnType<typeof getSql>>) {
  // Aditivo: mesmo conteúdo de migrations/0009_replies.sql (o PGLite/local cria na hora).
  await sql`alter table letters add column if not exists reply_to_letter_id text`;
  await sql`alter table letters add column if not exists thread_id text`;
}

type ParentRow = {
  id: string;
  user_id: string;
  from_name: string;
  anonymous: boolean | null;
  from_address_json: string;
  from_geo_json: string;
  to_address_json: string;
  to_geo_json: string;
  sender_email: string | null;
  sender_phone: string | null;
  thread_id: string | null;
};

/** A carta a responder, só se quem pede é quem recebeu. Fica no servidor. */
async function replyParent(sql: Awaited<ReturnType<typeof getSql>>, letterId: string, userId: string) {
  const rows = await sql<ParentRow & { recipient_user_id: string | null; arrive_at: string | null }>`
    select id, user_id, recipient_user_id, from_name, anonymous, from_address_json, from_geo_json,
      to_address_json, to_geo_json, sender_email, sender_phone, thread_id, arrive_at
    from letters where id = ${letterId} limit 1
  `;
  const row = rows[0];
  if (!row || row.recipient_user_id !== userId || row.user_id === userId) return null;
  // Ainda lacrada: responder revelaria a rua e o número antes da hora.
  if (letterSealed(row.arrive_at)) return null;
  // Carta de conta bloqueada está fora do ar: não dá para responder.
  if (await senderBlocked(sql, row.user_id)) return null;
  return row;
}

function ownAddress(raw: string) {
  try {
    const a = JSON.parse(raw || "{}") as Record<string, unknown> | null;
    if (!a || typeof a !== "object") return undefined;
    const pick = (k: string) => (typeof a[k] === "string" ? (a[k] as string).slice(0, 160) : "");
    return {
      cep: pick("cep"),
      street: pick("street"),
      number: pick("number"),
      complement: pick("complement"),
      neighborhood: pick("neighborhood"),
      city: pick("city"),
      state: pick("state"),
    };
  } catch {
    return undefined;
  }
}

/** Nível cidade (~11 km): serve para estimar a viagem e desenhar o mapa sem revelar o endereço. */
function coarseGeoJson(raw: string) {
  const g = parseGeo(raw);
  if (!g) return "";
  return JSON.stringify({ lat: Math.round(g.lat * 10) / 10, lng: Math.round(g.lng * 10) / 10 });
}

/**
 * Perto (mesma cidade), os dois pontos arredondados caem juntos e a viagem viraria "0 m". Aí o destino vai
 * para a distância verdadeira, numa direção sorteada pelo id: o mapa anda certo e o endereço segue protegido.
 */
function destinoAproximado(row: { id: string; from_geo_json: string; to_geo_json: string }) {
  const a = parseGeo(row.from_geo_json);
  const b = parseGeo(row.to_geo_json);
  const perto = coarseGeoJson(row.to_geo_json);
  if (!a || !b) return perto;
  const km = Math.max(0.5, Math.round(haversineKm(a, b) * 2) / 2); // de meio em meio km: não serve para achar a casa
  if (km > 60) return perto;
  const o = JSON.parse(coarseGeoJson(row.from_geo_json)) as Geo;
  const ang = ([...row.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7) * Math.PI) / 180;
  const lat = o.lat + (Math.cos(ang) * km) / 111.2;
  return JSON.stringify({ lat: +lat.toFixed(4), lng: +(o.lng + (Math.sin(ang) * km) / (111.2 * Math.cos((o.lat * Math.PI) / 180))).toFixed(4) });
}

function cityOnlyJson(raw: string) {
  try {
    const a = JSON.parse(raw) as { city?: string; state?: string } | null;
    if (!a || typeof a !== "object" || !a.city) return "{}";
    return JSON.stringify({
      cep: "",
      street: "",
      number: "",
      complement: "",
      neighborhood: "",
      city: String(a.city).slice(0, 80),
      state: String(a.state ?? "").slice(0, 4),
    });
  } catch {
    return "{}";
  }
}

export { letterSealed };

export type LetterRole = "sender" | "recipient" | "viewer";

/**
 * O que cada lado pode ver. Quem não é o remetente nunca recebe conta, telefone, e-mail,
 * endereço ou coordenada de quem enviou; anônima também esconde o nome. Sem endereço:
 * nenhuma coordenada sai do servidor.
 */
export function publicLetterRow(row: LetterRow, role: LetterRole, opts: { peek?: boolean } = {}): LetterRow & { addressless: boolean; sealed?: boolean } {
  const addressless = Boolean(row.anonymous) || !parseGeo(row.to_geo_json);
  const out: LetterRow & { addressless: boolean; sealed?: boolean } = { ...row, addressless };
  // Lacrada: até a hora da chegada o texto não sai do servidor (nem na aba Rede, nem na impressão).
  if (role !== "sender" && !opts.peek && letterSealed(row.arrive_at)) {
    out.pages_json = "[]";
    out.music_json = null;
    out.montage_json = null;
    out.sealed = true;
  }
  if (addressless) {
    out.from_geo_json = "";
    out.to_geo_json = "";
  }
  if (role === "sender") {
    // Resposta: o destino é o endereço da outra pessoa → só cidade e ponto aproximado.
    if (row.reply_to_letter_id) {
      out.to_address_json = addressless ? "{}" : cityOnlyJson(row.to_address_json);
      if (!addressless) out.to_geo_json = coarseGeoJson(row.to_geo_json);
    }
    out.recipient_user_id = row.recipient_user_id ? "recipient" : null;
    out.recipient_phone = null;
    out.recipient_email = null;
    return out;
  }
  // O sinal de visualização é só de quem enviou: quem recebe/visualiza nunca vê.
  out.link_viewed_at = null;
  out.link_view_count = null;
  out.user_id = "";
  out.sender_phone = null;
  out.paid_brl = 0;
  out.coupon_code = null;
  out.affiliate_code = null;
  if (row.anonymous) out.from_name = "";
  out.from_address_json = addressless ? "{}" : cityOnlyJson(row.from_address_json);
  if (!addressless) out.from_geo_json = coarseGeoJson(row.from_geo_json);
  if (role === "viewer") {
    out.recipient_user_id = row.recipient_user_id ? "recipient" : null;
    out.recipient_phone = null;
    out.recipient_email = null;
  }
  // Quem abre o link primeiro vira destinatário: até a chegada, nem essa pessoa vê a rua e o número.
  if (role === "viewer" || letterSealed(row.arrive_at)) {
    out.to_address_json = addressless ? "{}" : cityOnlyJson(row.to_address_json);
    if (!addressless) out.to_geo_json = destinoAproximado(row);
  }
  return out;
}

type LetterRow = {
  id: string;
  user_id: string;
  recipient_user_id: string | null;
  from_name: string;
  to_name: string;
  pages_json: string;
  template_id: string;
  messenger_id: string;
  from_address_json: string;
  to_address_json: string;
  from_geo_json: string;
  to_geo_json: string;
  paid_brl: number;
  coupon_code: string | null;
  affiliate_code: string | null;
  anonymous: boolean | null;
  scheduled: boolean | null;
  recipient_phone: string | null;
  recipient_email: string | null;
  sender_phone: string | null;
  depart_at: string | null;
  arrive_at: string | null;
  started_at: string;
  demo_duration_ms: number;
  reply_to_letter_id?: string | null;
  thread_id?: string | null;
  /** Primeira vez que alguém que não é quem enviou abriu o link (só vai para quem enviou). */
  link_viewed_at?: string | null;
  link_view_count?: number | null;
  envelope_id?: string | null;
  seal_id?: string | null;
  effect_id?: string | null;
  music_json?: string | null;
  montage_json?: string | null;
};

export const myMailbox = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await ensureLetterInbox(sql);
    await ensureDeliveryColumns(sql);
    await ensureReplyColumns(sql);
    const sent = await sql<LetterRow>`
      select id, user_id, recipient_user_id, from_name, to_name, pages_json, template_id, messenger_id,
        from_address_json, to_address_json, from_geo_json, to_geo_json, paid_brl, coupon_code,
        affiliate_code, anonymous, scheduled, recipient_phone, recipient_email, sender_phone,
        depart_at::text, arrive_at::text, started_at::text, demo_duration_ms,
        reply_to_letter_id, thread_id, link_viewed_at::text, link_view_count,
        envelope_id, seal_id, effect_id, music_json, montage_json
      from letters where user_id = ${context.userId}
      order by started_at desc
    `;
    const received = await sql<LetterRow>`
      select id, user_id, recipient_user_id, from_name, to_name, pages_json, template_id, messenger_id,
        from_address_json, to_address_json, from_geo_json, to_geo_json, paid_brl, coupon_code,
        affiliate_code, anonymous, scheduled, recipient_phone, recipient_email, sender_phone,
        depart_at::text, arrive_at::text, started_at::text, demo_duration_ms,
        reply_to_letter_id, thread_id, link_viewed_at::text, link_view_count,
        envelope_id, seal_id, effect_id, music_json, montage_json
      from letters where recipient_user_id = ${context.userId}
      order by started_at desc
    `;
    // Recebidas de uma conta bloqueada ficam fora do ar (voltam se a conta for desbloqueada).
    const hidden = await hiddenLetterIds(sql, received.filter((r) => r.user_id !== context.userId).map((r) => r.id));
    return {
      sent: sent.map((r) => publicLetterRow(r, "sender")),
      received: received.filter((r) => !hidden.has(r.id)).map((r) => publicLetterRow(r, r.user_id === context.userId ? "sender" : "recipient")),
    };
  });

export const openSharedLetter = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: string | { id: string; again?: boolean }) =>
    typeof input === "string"
      ? { id: input.slice(0, 16), again: false }
      : { id: String(input?.id ?? "").slice(0, 16), again: input?.again === true },
  )
  .handler(async ({ context, data: { id, again } }) => {
    const sql = await getSql();
    await ensureLetterInbox(sql);
    await ensureDeliveryColumns(sql);
    await ensureReplyColumns(sql);
    const rows = await sql<LetterRow>`
      select id, user_id, recipient_user_id, from_name, to_name, pages_json, template_id, messenger_id,
        from_address_json, to_address_json, from_geo_json, to_geo_json, paid_brl, coupon_code,
        affiliate_code, anonymous, scheduled, recipient_phone, recipient_email, sender_phone,
        depart_at::text, arrive_at::text, started_at::text, demo_duration_ms,
        reply_to_letter_id, thread_id, link_viewed_at::text, link_view_count,
        envelope_id, seal_id, effect_id, music_json, montage_json
      from letters where id = ${id} limit 1
    `;
    const row = rows[0];
    if (!row) return { letter: null as LetterRow | null, role: "none" as const };
    if (await senderBlocked(sql, row.user_id)) {
      return { letter: null as LetterRow | null, role: "none" as const, unavailable: true as const };
    }
    let role: "sender" | "recipient" | "viewer" = "viewer";
    if (row.user_id === context.userId) role = "sender";
    else if (row.recipient_user_id === context.userId) role = "recipient";
    else if (!row.recipient_user_id) {
      await sql`update letters set recipient_user_id = ${context.userId} where id = ${id} and recipient_user_id is null`;
      row.recipient_user_id = context.userId;
      role = "recipient";
    }
    if (role === "recipient" && row.user_id !== context.userId) {
      await sql`alter table profiles add column if not exists phone text`;
      const authUser = await sql<{ email: string }>`
        select email from "user" where id = ${context.userId} limit 1
      `;
      const profile = await sql<{ phone: string | null }>`
        select phone from profiles where user_id = ${context.userId} limit 1
      `;
      const email = cleanEmail(authUser[0]?.email ?? "");
      const phone = whatsAppNumber(profile[0]?.phone ?? "");
      if (email || phone) {
        await sql`
          update letters
          set recipient_email = coalesce(${email}, recipient_email),
              recipient_phone = coalesce(${phone}, recipient_phone)
          where id = ${id} and recipient_user_id = ${context.userId}
        `;
      }
    }
    if (role === "recipient" && row.anonymous && row.user_id !== context.userId) {
      try {
        await recordAnonymousView(id, row.user_id);
      } catch {
        /* a próxima abertura tenta de novo se viewed_at ficou vazio */
      }
    }
    if (role !== "sender" && !again) await recordLinkView(sql, row.id, row.user_id, context.userId);
    const tester = await isTestLogin(sql, context.userId);
    return { letter: publicLetterRow(row, role, { peek: tester }), role, tester };
  });

/**
 * "Login de teste" = conta que pode ver o botão "Simular chegada" e baixar a carta antes
 * de chegar. Vale para:
 *  - e-mails em PAYMENT_BYPASS_EMAILS com e-mail verificado ou login social (`bypassAllowed`);
 *  - admins de ADMIN_EMAILS logados com Google verificado e sem senha (`googleAdminUserId`).
 * Quem enviou e quem recebe pelo link (contas normais) não veem simulação.
 */
/**
 * Marca que a carta foi vista pelo link — nunca quando quem abriu é quem enviou:
 *  - logado: `viewerId` igual ao dono não conta (o SQL também exige user_id <> viewer);
 *  - sem login: o navegador avisa `mine` quando a carta foi enviada/acompanhada dali
 *    como remetente (localStorage), e aí não conta;
 *  - admins de ADMIN_EMAILS (Google) também não contam; o painel admin nem passa por aqui.
 * Avisa quem enviou na primeira vez (notificação "view-<id>", a mesma da anônima).
 */
async function recordLinkView(
  sql: Awaited<ReturnType<typeof getSql>>,
  letterId: string,
  senderId: string,
  viewerId: string | null,
) {
  try {
    if (viewerId && viewerId === senderId) return;
    if (viewerId) {
      const { googleAdminUserId } = await import("@/lib/server/admin-auth");
      if ((await googleAdminUserId(sql).catch(() => null)) === viewerId) return;
    }
    const rows = await sql<{ first: boolean; anonymous: boolean | null; to_name: string }>`
      update letters set
        link_view_count = coalesce(link_view_count, 0) + 1,
        link_viewed_at = coalesce(link_viewed_at, now())
      where id = ${letterId} and user_id = ${senderId} and user_id <> ${viewerId ?? ""}
      returning (link_view_count = 1) as first, anonymous, to_name
    `;
    const hit = rows[0];
    if (!hit?.first) return;
    await ensureNoticeTables(sql);
    await sql`
      insert into notifications (id, user_id, kind, title, body, href, letter_id)
      values (
        ${`view-${letterId}`},
        ${senderId},
        'view',
        ${hit.anonymous ? "Sua carta anônima foi vista" : "Sua carta foi vista 💌"},
        ${hit.anonymous ? "Quem recebeu entrou no site e abriu o link." : `${hit.to_name || "Quem recebeu"} abriu o link da sua carta.`},
        ${`/acompanhar/${letterId}`},
        ${letterId}
      )
      on conflict (id) do nothing
    `;
  } catch {
    /* o sinal é um extra: falhar aqui não pode impedir de abrir a carta */
  }
}

async function isTestLogin(sql: Awaited<ReturnType<typeof getSql>>, userId: string) {
  try {
    const { bypassAllowed } = await import("@/lib/server/payments.server");
    if (await bypassAllowed(sql, userId)) return true;
    const { googleAdminUserId } = await import("@/lib/server/admin-auth");
    return (await googleAdminUserId(sql)) === userId;
  } catch {
    return false;
  }
}

/**
 * Acompanhar sem login (fase de testes, `PUBLIC_TRACKING`): quem abre pelo link vê só a
 * visão de "quem visualiza". Não reivindica a carta como destinatário, não grava contato
 * nem marca "vista" sozinho: só conta como "abriu pelo link" quando o navegador não é de
 * quem enviou (`mine`). Com a chave desligada, recusa (volta a exigir login).
 */
export const openPublicLetter = createServerFn({ method: "POST" })
  .validator((input: string | { id: string; mine?: boolean; /** nova leitura da mesma visita: não conta outra vez */ again?: boolean }) =>
    typeof input === "string"
      ? { id: input.slice(0, 16), mine: false, again: false }
      : { id: String(input?.id ?? "").slice(0, 16), mine: input?.mine === true, again: input?.again === true },
  )
  .handler(async ({ data: { id, mine, again } }) => {
    if (!PUBLIC_TRACKING) throw new Error("Entre para acompanhar esta carta.");
    const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
    assertSameSiteRequest();
    const sql = await getSql();
    await ensureLetterInbox(sql);
    await ensureDeliveryColumns(sql);
    await ensureReplyColumns(sql);
    const rows = await sql<LetterRow>`
      select id, user_id, recipient_user_id, from_name, to_name, pages_json, template_id, messenger_id,
        from_address_json, to_address_json, from_geo_json, to_geo_json, paid_brl, coupon_code,
        affiliate_code, anonymous, scheduled, recipient_phone, recipient_email, sender_phone,
        depart_at::text, arrive_at::text, started_at::text, demo_duration_ms,
        reply_to_letter_id, thread_id, link_viewed_at::text, link_view_count,
        envelope_id, seal_id, effect_id, music_json, montage_json
      from letters where id = ${id} limit 1
    `;
    const row = rows[0];
    if (!row) return { letter: null as LetterRow | null, role: "none" as const };
    if (await senderBlocked(sql, row.user_id)) {
      return { letter: null as LetterRow | null, role: "none" as const, unavailable: true as const };
    }
    if (!mine && !again) await recordLinkView(sql, row.id, row.user_id, null);
    return { letter: publicLetterRow(row, "viewer"), role: "viewer" as const };
  });

/** Contexto para "Enviar resposta": só o que quem responde pode ver da outra pessoa. */
export const replyContext = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id.slice(0, 16))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await ensureLetterInbox(sql);
    await ensureDeliveryColumns(sql);
    await ensureReplyColumns(sql);
    const parent = await replyParent(sql, id, context.userId);
    if (!parent) return { ok: false as const };
    const anonymous = Boolean(parent.anonymous);
    const geo = anonymous ? null : parseGeo(parent.from_geo_json);
    let city = "";
    if (!anonymous) {
      try {
        city = String((JSON.parse(parent.from_address_json) as { city?: string })?.city ?? "");
      } catch {
        city = "";
      }
    }
    const approx = geo ? (JSON.parse(coarseGeoJson(parent.from_geo_json)) as Geo) : undefined;
    return {
      ok: true as const,
      letterId: parent.id,
      toLabel: anonymous ? "Alguém especial" : parent.from_name,
      /** Carta original anônima → a resposta é obrigatoriamente anônima. */
      anonymous,
      /** Origem da resposta = destino da carta original: é o endereço de quem responde. */
      fromAddress: anonymous ? undefined : ownAddress(parent.to_address_json),
      fromGeo: anonymous ? undefined : (parseGeo(parent.to_geo_json) ?? undefined),
      toCity: city,
      hasAddress: Boolean(geo),
      approxGeo: approx,
    };
  });

/** A conversa (cartas e respostas) que quem pede enviou ou recebeu. */
export const letterThread = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => id.slice(0, 16))
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await ensureLetterInbox(sql);
    await ensureDeliveryColumns(sql);
    await ensureReplyColumns(sql);
    const base = await sql<{ id: string; thread_id: string | null; user_id: string; recipient_user_id: string | null }>`
      select id, thread_id, user_id, recipient_user_id from letters where id = ${id} limit 1
    `;
    const row = base[0];
    if (!row || (row.user_id !== context.userId && row.recipient_user_id !== context.userId)) return [];
    if (await senderBlocked(sql, row.user_id)) return [];
    const root = row.thread_id || row.id;
    const items = await sql<{
      id: string;
      user_id: string;
      from_name: string;
      anonymous: boolean | null;
      started_at: string;
    }>`
      select id, user_id, from_name, anonymous, started_at::text
      from letters
      where (id = ${root} or thread_id = ${root})
        and (user_id = ${context.userId} or recipient_user_id = ${context.userId})
      order by started_at asc
      limit 60
    `;
    const hiddenItems = await hiddenLetterIds(sql, items.map((it) => it.id));
    return items.filter((it) => !hiddenItems.has(it.id)).map((it) => ({
      id: it.id,
      mine: it.user_id === context.userId,
      label: it.user_id === context.userId ? "Você" : it.anonymous ? "Alguém especial" : it.from_name,
      startedAt: it.started_at,
    }));
  });
