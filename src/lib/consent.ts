/**
 * Escolha de cookies (LGPD). Nada de anúncio ou medição roda antes de um "Aceitar" explícito,
 * e a escolha pode ser trocada a qualquer momento em "Preferências de cookies" (rodapé).
 */
import { useSyncExternalStore } from "react";

/** Suba a versão quando mudar a finalidade ou entrar um parceiro novo: a pergunta volta. */
export const CONSENT_VERSION = 1;
const KEY = "cartas-consentimento";
const VALIDADE_MS = 365 * 24 * 60 * 60 * 1000;

export type Consent = { v: number; ads: boolean; at: string };

const listeners = new Set<() => void>();
let current: Consent | null | undefined;
let open = false;

function load(): Consent | null {
  try {
    const c = JSON.parse(window.localStorage.getItem(KEY) || "null") as Consent | null;
    if (!c || c.v !== CONSENT_VERSION || typeof c.ads !== "boolean") return null;
    const idade = Date.now() - Date.parse(c.at);
    return idade >= 0 && idade < VALIDADE_MS ? c : null;
  } catch {
    return null;
  }
}

export function readConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  if (current === undefined) current = load();
  return current;
}

/** Só verdadeiro com um "sim" guardado. Sem resposta = não. */
export function adsAllowed() {
  return readConsent()?.ads === true;
}

const emit = () => listeners.forEach((fn) => fn());

export function saveConsent(ads: boolean) {
  current = { v: CONSENT_VERSION, ads, at: new Date().toISOString() };
  open = false;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* sem storage: vale só nesta visita */
  }
  emit();
}

export function openConsent() {
  open = true;
  emit();
}
export function closeConsent() {
  open = false;
  emit();
}

export function onConsentChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

type View = "hidden" | "ask" | "prefs";
const view = (): View => (open ? "prefs" : readConsent() ? "hidden" : "ask");
/** No servidor e na hidratação fica escondido; aparece logo depois. */
export function useConsentView(): View {
  return useSyncExternalStore(onConsentChange, view, () => "hidden");
}
