/**
 * Modo de pagamento (só no servidor). `PAYMENTS_MODE=mercadopago` + `MERCADOPAGO_ACCESS_TOKEN` liga o
 * Mercado Pago. `test`, ou vazio e sem chave = modo de teste (nada é cobrado). Qualquer outro caso (chave faltando, nome errado,
 * chave presente sem o modo)
 * é "off": ninguém paga e nenhuma carta sai de graça por engano.
 */
export function paymentsMode(): "test" | "mercadopago" | "off" {
  const mode = (process.env.PAYMENTS_MODE || "").trim().toLowerCase();
  const token = (process.env.MERCADOPAGO_ACCESS_TOKEN || "").trim();
  if (mode === "test" || (!mode && !token)) return "test";
  return mode === "mercadopago" && token ? "mercadopago" : "off";
}

/** Contas que podem enviar sem pagar (teste do dono). `PAYMENT_BYPASS_EMAILS=a@x.com,b@y.com`. */
export function bypassEmails(): string[] {
  return (process.env.PAYMENT_BYPASS_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}
export function canBypassPayment(email: string | null | undefined) {
  const e = (email || "").trim().toLowerCase();
  return Boolean(e) && bypassEmails().includes(e);
}
