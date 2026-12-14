/**
 * Verificação de domínio da Meta. Fica no <head> de todas as páginas, o ano todo.
 * Não depende do tema de Natal.
 */
export const FACEBOOK_DOMAIN_VERIFICATION = "rsqc5wld2w02l6hiwztzfoupk1545j";

export function facebookDomainVerificationMeta() {
  return {
    name: "facebook-domain-verification",
    content: FACEBOOK_DOMAIN_VERIFICATION,
  } as const;
}
