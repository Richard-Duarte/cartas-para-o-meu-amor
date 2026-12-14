/**
 * O que conta como venda de verdade (painel e anúncio).
 * Grátis, teste e bypass nunca entram. O event_id do Purchase fica aqui para o pixel
 * e a Conversions API usarem a mesma string.
 */

export function purchaseEventId(letterId: string) {
  return `purchase-${letterId}`;
}

export function isTrueFlag(value: unknown) {
  return value === true || value === "t" || value === "true" || value === 1;
}

/** Pagamento de teste de R$ 1,00 em 31/10/2026 (Brasília). */
export const TEST_PAYMENT_DAY = "2026-10-31";
export const TEST_PAYMENT_BRL = 1;

const FREE_METHODS = new Set(["bypass", "ilimitado"]);

export function brtDay(iso: string) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  return new Date(t - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

export function isOct31TestPayment(totalBrl: number, createdAt: string | null | undefined) {
  if (!createdAt) return false;
  if (Math.abs(totalBrl - TEST_PAYMENT_BRL) > 0.001) return false;
  return brtDay(createdAt) === TEST_PAYMENT_DAY;
}

/** Receita do painel: só pedido com valor, que não seja grátis, bypass, ilimitado nem teste. */
export function orderCountsAsSale(order: {
  totalBrl: number | string | null | undefined;
  method?: string | null;
  isTest?: unknown;
  createdAt?: string | null;
}) {
  if (isTrueFlag(order.isTest)) return false;
  const method = (order.method ?? "").trim().toLowerCase();
  if (FREE_METHODS.has(method)) return false;
  const total = Number(order.totalBrl ?? 0);
  if (!(total > 0)) return false;
  if (isOct31TestPayment(total, order.createdAt)) return false;
  return true;
}

/**
 * Meta Purchase (pixel e CAPI): pagamento Mercado Pago aprovado, valor > 0,
 * conta que não é teste/bypass. event_id continua `purchase-<id da carta>`.
 */
export function qualifiesForMetaPurchase(opts: {
  mode: "test" | "mercadopago";
  status: string;
  amountBrl: number;
  testAccount: boolean;
}) {
  if (opts.mode !== "mercadopago") return false;
  if (opts.status !== "approved") return false;
  if (!(opts.amountBrl > 0)) return false;
  if (opts.testAccount) return false;
  return true;
}

/** InitiateCheckout e AddPaymentInfo. Cupom/crédito de conta real ainda pode disparar. */
export function shouldTrackCheckout(opts: { unlimitedFree: boolean; testAccount: boolean }) {
  return !opts.unlimitedFree && !opts.testAccount;
}
