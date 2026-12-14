/**
 * Tema de Natal — um único interruptor.
 *
 * Ligado sozinho de 14/12/2026 00:00 até 06/01/2027 23:59:59 (horário de Brasília),
 * cobrindo a campanha que começa em 16/12/2026 e desligando depois do Dia de Reis.
 *
 * Para apagar antes disso:
 * - mude `CHRISTMAS_THEME_MODE` para `"off"`, ou
 * - defina `VITE_CHRISTMAS_THEME=off` no build (a variável do ambiente ganha).
 *
 * `"on"` força o tema fora da janela (só para revisar). Sem a variável, vale a data.
 * Não espalhe checagens de data pelo resto do app: use `isChristmasTheme()`.
 */

export const CHRISTMAS_THEME_START = "2026-12-14T00:00:00.000-03:00";
export const CHRISTMAS_THEME_END = "2027-01-06T23:59:59.999-03:00";

/** `auto` segue a janela. `"off"` apaga tudo. `"on"` liga mesmo fora da data. */
export const CHRISTMAS_THEME_MODE: "auto" | "on" | "off" = "auto";

export type ChristmasOverride = "on" | "off" | null;

/**
 * A carta pode ter dia e hora marcados, mas só dentro da viagem que o mensageiro
 * realmente faz — não é uma agenda livre até 24 ou 25/12. O texto não promete
 * chegada nesses dias.
 */
export const CHRISTMAS_COPY = {
  headline: "Neste Natal, dê uma carta que fica pra sempre",
  detail: "Escreva agora. Se quiser, escolha o dia e a hora em que ela chega.",
  coupon: "O cupom AMOR deixa o segundo envio grátis.",
  cta: "Criar uma carta",
} as const;

export function christmasOverrideFrom(raw: string | undefined | null): ChristmasOverride {
  if (raw === "on" || raw === "off") return raw;
  return null;
}

function envOverride(): ChristmasOverride {
  const env = import.meta.env as Record<string, string | boolean | undefined> | undefined;
  const raw = env?.VITE_CHRISTMAS_THEME;
  return christmasOverrideFrom(typeof raw === "string" ? raw : undefined);
}

/** Tema visível neste instante. `override` existe para teste; em produção vem do modo e da env. */
export function isChristmasTheme(now: Date = new Date(), override: ChristmasOverride = resolveChristmasOverride()): boolean {
  if (override === "on") return true;
  if (override === "off") return false;
  const t = now.getTime();
  return t >= Date.parse(CHRISTMAS_THEME_START) && t <= Date.parse(CHRISTMAS_THEME_END);
}

export function resolveChristmasOverride(): ChristmasOverride {
  return envOverride() ?? christmasOverrideFrom(CHRISTMAS_THEME_MODE === "auto" ? null : CHRISTMAS_THEME_MODE);
}

/** Classe no <html>. Vazia quando o tema está desligado. */
export function christmasHtmlClass(now: Date = new Date(), override: ChristmasOverride = resolveChristmasOverride()) {
  return isChristmasTheme(now, override) ? "theme-christmas" : "";
}
