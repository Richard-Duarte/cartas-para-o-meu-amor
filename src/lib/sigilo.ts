// O que não pode vazar: a carta antes da hora e o endereço das páginas particulares.

import { quando } from "./quando.ts";
/** Ainda está viajando? Carta antiga, sem hora de chegada, conta como entregue. */
export function letterSealed(arriveAt: string | null | undefined, now = Date.now()) {
  const at = arriveAt ? quando(arriveAt).getTime() : NaN;
  return Number.isFinite(at) && now < at;
}

/**
 * O link de uma carta abre a carta: ele nunca pode ir para a Meta nem para o TikTok. Vale para a
 * página da carta e para as que levam o código dela no endereço (responder, entrar e voltar).
 */
export function privateUrl(path: string, search: string) {
  if (/^\/acompanhar\/(?!demo\/?$)[^/]+/.test(path)) return true;
  const q = new URLSearchParams(search);
  return q.has("responder") || [...q.values()].some((v) => /\/acompanhar\/|responder=/.test(v));
}
