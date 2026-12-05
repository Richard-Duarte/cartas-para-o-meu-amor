/**
 * Credenciais e URL do Mercado Pago que o checkout precisa de verdade.
 *
 * A chave pública NÃO pode depender só do valor que o Vite grava no JavaScript
 * no momento do build (`import.meta.env.VITE_MERCADOPAGO_PUBLIC_KEY`). Na Netlify
 * essa variável some do bundle se não estiver no escopo "Builds", e o Brick abre
 * direto em "pagamento indisponível" mesmo com o access token no servidor.
 * O servidor lê a chave em runtime e entrega ao Brick. A chave pública é pública
 * por desenho; o access token nunca é.
 */

const PUBLIC_KEY_RE =
  /^(APP_USR|TEST)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Access token de produção/teste: não pode ir para o navegador no lugar da chave pública. */
const ACCESS_TOKEN_RE = /-(?:[0-9a-f]{32})-\d+$/i;

/** Host da Vercel desligado (402 DEPLOYMENT_DISABLED). Webhook lá não chega no app. */
export const DEAD_MERCADOPAGO_WEBHOOK_HOSTS = ["cartas-para-o-meu-amor.vercel.app"] as const;

export function isMercadoPagoPublicKey(value: string | null | undefined): boolean {
  const v = (value ?? "").trim();
  if (!v || ACCESS_TOKEN_RE.test(v)) return false;
  return PUBLIC_KEY_RE.test(v);
}

/**
 * Escolhe a chave pública. Runtime (funções da Netlify) ganha do valor vazio
 * gravado no build — esse era o bug do Brick "indisponível".
 */
export function resolveMercadoPagoPublicKey(sources: {
  runtimePublic?: string | null;
  runtimeVite?: string | null;
  buildTime?: string | null;
}): string {
  for (const raw of [sources.runtimePublic, sources.runtimeVite, sources.buildTime]) {
    const v = (raw ?? "").trim();
    if (isMercadoPagoPublicKey(v)) return v;
  }
  return "";
}

function envValue(env: Record<string, string | undefined>, key: string): string {
  return (env[key] ?? "").trim();
}

/** Lê `MERCADOPAGO_PUBLIC_KEY` e, se faltar, `VITE_MERCADOPAGO_PUBLIC_KEY` (runtime). */
export function mercadoPagoPublicKey(
  env: Record<string, string | undefined> = process.env,
  buildTime = "",
): string {
  return resolveMercadoPagoPublicKey({
    runtimePublic: envValue(env, "MERCADOPAGO_PUBLIC_KEY"),
    runtimeVite: envValue(env, "VITE_MERCADOPAGO_PUBLIC_KEY"),
    buildTime,
  });
}

const PRODUCTION_SITE = "https://cartaparaomeuamor.com.br";

function webhookFallback(siteUrl: string): string {
  const site = siteUrl.replace(/\/+$/, "");
  try {
    const host = new URL(site).hostname;
    if ((DEAD_MERCADOPAGO_WEBHOOK_HOSTS as readonly string[]).includes(host)) {
      return `${PRODUCTION_SITE}/api/mercadopago/webhook`;
    }
  } catch {
    return `${PRODUCTION_SITE}/api/mercadopago/webhook`;
  }
  return `${site}/api/mercadopago/webhook`;
}

/**
 * URL que o Mercado Pago chama ao aprovar. Só https, e nunca o host antigo da Vercel
 * (esse deploy responde 402). `configured` = `MERCADOPAGO_NOTIFICATION_URL`. Vazio usa `siteUrl`.
 */
export function mercadoPagoNotificationUrl(opts: { configured?: string | null; siteUrl: string }): string {
  const fallback = webhookFallback(opts.siteUrl);
  const raw = (opts.configured ?? "").trim();
  if (!raw) return fallback;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return fallback;
    if ((DEAD_MERCADOPAGO_WEBHOOK_HOSTS as readonly string[]).includes(u.hostname)) return fallback;
    return u.toString();
  } catch {
    return fallback;
  }
}
