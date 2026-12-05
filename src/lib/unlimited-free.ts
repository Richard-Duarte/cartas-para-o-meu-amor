/**
 * Envios ilimitados gratuitos.
 *
 * A decisão de verdade é a coluna `profiles.unlimited_free`, que só o admin muda.
 * Estas funções puras dizem: quem já nasce com a coluna ligada, e o que o checkout
 * grava quando ela está ligada. Ligar de novo no login apagaria o "desativar" do painel,
 * então conta que já existe respeita o valor guardado.
 */

/** Contas do dono. A migração 0016 liga as que já existem; conta nova nasce ligada. */
export const DEFAULT_UNLIMITED_EMAILS = [
  "richard.duarte.silva@gmail.com",
  "contato.cartaparaomeuamor@gmail.com",
] as const;

const DEFAULT_UNLIMITED_NAMES = ["richard duarte", "richard.duarte.silva"] as const;

export const UNLIMITED_SEND_METHOD = "ilimitado";

/** Postgres às vezes devolve o boolean como true, "t" ou "true". */
export function isUnlimitedFlag(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

function normEmail(email: string | null | undefined) {
  return (email ?? "").trim().toLowerCase();
}

function normName(name: string | null | undefined) {
  return (name ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Dono (e-mail ou nome exato). Não é a permissão em si: só o valor inicial da coluna. */
export function isDefaultUnlimitedAccount(email?: string | null, name?: string | null): boolean {
  const e = normEmail(email);
  if ((DEFAULT_UNLIMITED_EMAILS as readonly string[]).includes(e)) return true;
  const n = normName(name);
  return (DEFAULT_UNLIMITED_NAMES as readonly string[]).includes(n);
}

/**
 * Conta nova das do dono nasce ligada. Conta que já existe fica como o admin deixou
 * (inclusive desligada).
 */
export function unlimitedFreeForProfile(opts: {
  exists: boolean;
  stored: boolean;
  email?: string | null;
  name?: string | null;
}): boolean {
  if (opts.exists) return opts.stored;
  return isDefaultUnlimitedAccount(opts.email, opts.name);
}

export type SendPayload = {
  paidBrl: number;
  method: string;
  couponCode?: string;
  affiliateCode?: string;
  useCredit?: boolean;
};

/** O que o servidor grava num envio ilimitado: sem cobrança, sem cupom, sem comissão. */
export function unlimitedSendPayload<T extends SendPayload>(data: T): T {
  return {
    ...data,
    paidBrl: 0,
    method: UNLIMITED_SEND_METHOD,
    couponCode: undefined,
    affiliateCode: undefined,
    useCredit: false,
  };
}

/**
 * Valor que o Mercado Pago cobraria. Ilimitado zera mesmo se a conta também for
 * "pagador de teste" (esse caminho cobrava R$ 1,00).
 */
export function amountDueBrl(opts: { computedTotal: number; unlimitedFree: boolean; testPayer: boolean }): number {
  if (opts.unlimitedFree) return 0;
  if (opts.testPayer) return 1;
  const n = Math.round((Number(opts.computedTotal) || 0) * 100) / 100;
  return n > 0 ? n : 0;
}

/** Com o Mercado Pago ligado, só passa sem pagar quem está em R$ 0 (ilimitado, cupom, crédito) ou no bypass. */
export function paymentRequired(opts: {
  mode: "test" | "mercadopago";
  amountDue: number;
  bypass: boolean;
}): boolean {
  if (opts.mode !== "mercadopago") return false;
  if (opts.amountDue <= 0) return false;
  if (opts.bypass) return false;
  return true;
}
