/**
 * Envelopes, selos, efeitos de abertura e o que vai junto com a carta (música, vídeo de fotos,
 * carrossel): nomes e preços. O desenho em 3D fica em components/delivery/envelope3d.js (mesmos ids).
 * Preço mostrado = preço cobrado: o servidor usa esta mesma lista mais os ajustes
 * gravados em app_settings.extras_precos (painel), nunca o valor que vem do navegador.
 */
export type EnvelopeId = string;
export type SealId = string;

export type Extra = { id: string; name: string; tagline: string; priceBrl: number };

export const ENVELOPES: Extra[] = [
  { id: "classico", name: "Creme", tagline: "Papel de algodão, dobra à mão.", priceBrl: 0 },
  { id: "rosa", name: "Blush", tagline: "Rosa-claro, forro de corações.", priceBrl: 0 },
  { id: "kraft", name: "Kraft", tagline: "Papel pardo com cruz de barbante.", priceBrl: 1.9 },
  { id: "aereo", name: "Par avion", tagline: "Faixas vermelhas e azuis de correio aéreo.", priceBrl: 1.9 },
  { id: "jardim", name: "Botânico", tagline: "Ramos por fora, floresta no forro.", priceBrl: 2.9 },
  { id: "noite", name: "Noite", tagline: "Azul profundo com estrelas em dourado.", priceBrl: 2.9 },
  { id: "cordel", name: "Xilogravura", tagline: "Sol, mandacaru e tinta preta.", priceBrl: 2.9 },
  { id: "azulejo", name: "Azulejo", tagline: "Azul e branco de fachada antiga.", priceBrl: 3.9 },
  { id: "renda", name: "Renda", tagline: "Aba em bicos de renda branca.", priceBrl: 3.9 },
  { id: "veludo", name: "Veludo", tagline: "Vinho aveludado com filete dourado.", priceBrl: 4.9 },
  { id: "perola", name: "Madrepérola", tagline: "Muda de cor conforme a luz.", priceBrl: 4.9 },
];

export const SEALS: Extra[] = [
  { id: "coracao", name: "Coração", tagline: "Cera vermelha, o de sempre.", priceBrl: 0 },
  { id: "infinito", name: "Infinito", tagline: "Cera rosada para quem não conta o tempo.", priceBrl: 1.9 },
  { id: "patinha", name: "Patinha", tagline: "Cera caramelo com pegada de bicho.", priceBrl: 1.9 },
  { id: "rosa", name: "Rosa", tagline: "Uma rosa aberta em cera bordô.", priceBrl: 2.9 },
  { id: "lua", name: "Lua", tagline: "Cera azul, lua e estrelas em ouro.", priceBrl: 2.9 },
  { id: "pomba", name: "Pomba", tagline: "Cera pérola com a pomba do correio.", priceBrl: 2.9 },
  { id: "chave", name: "Chave", tagline: "Bronze envelhecido, segredo guardado.", priceBrl: 2.9 },
  { id: "inicial", name: "Inicial", tagline: "A primeira letra de quem recebe, em ouro.", priceBrl: 3.9 },
  { id: "laco", name: "Laço de cetim", tagline: "Um laço que se desfaz ao abrir.", priceBrl: 3.9 },
  { id: "flor", name: "Flor seca", tagline: "Margaridinha presa com barbante.", priceBrl: 3.9 },
];

export const EFFECTS: Extra[] = [
  { id: "nenhum", name: "Sem efeito", tagline: "A carta já sai escrita do envelope.", priceBrl: 0 },
  { id: "maquina", name: "Máquina de escrever", tagline: "Letra por letra, com o som das teclas.", priceBrl: 2.9 },
  { id: "tinta", name: "Tinta viva", tagline: "Uma pena escreve cada linha na hora.", priceBrl: 3.9 },
  { id: "aquarela", name: "Aquarela", tagline: "Manchas de tinta se espalham e viram palavras.", priceBrl: 3.9 },
  { id: "dobradura", name: "Dobradura", tagline: "O papel se desdobra em partes e revela o recado.", priceBrl: 3.9 },
  { id: "estrelas", name: "Pó de estrelas", tagline: "Um rastro dourado acende as palavras.", priceBrl: 4.9 },
  { id: "petalas", name: "Chuva de pétalas", tagline: "As pétalas caem e deixam a carta no lugar.", priceBrl: 4.9 },
  { id: "vela", name: "Luz de vela", tagline: "O calor da chama faz a tinta aparecer.", priceBrl: 4.9 },
  { id: "borboletas", name: "Borboletas", tagline: "Um bando pousa, e onde pousa nasce uma palavra.", priceBrl: 5.9 },
];

/** Música que toca com a carta aberta. O preço é por fonte: o painel pode mudar um sem mexer nos outros. */
export const MUSICAS: Extra[] = [
  { id: "nenhuma", name: "Sem música", tagline: "A carta abre em silêncio.", priceBrl: 0 },
  { id: "trilha", name: "Trilha da casa", tagline: "Toca quando a carta abre.", priceBrl: 2 },
  { id: "youtube", name: "Música do YouTube", tagline: "Toca quando a carta abre.", priceBrl: 2 },
  { id: "audio", name: "Áudio seu", tagline: "Toca quando a carta abre.", priceBrl: 2 },
];

export const MONTAGENS: Extra[] = [
  { id: "nenhuma", name: "Sem vídeo", tagline: "Só a carta.", priceBrl: 0 },
  { id: "video", name: "Vídeo de fotos", tagline: "Montagem romântica com música, junto da carta.", priceBrl: 19.9 },
];

export const CARROSSEIS: Extra[] = [
  { id: "nenhum", name: "Sem carrossel", tagline: "Só o papel.", priceBrl: 0 },
  { id: "fotos", name: "Carrossel de fotos", tagline: "Fotos que trocam sozinhas na folha.", priceBrl: 0 },
];

/** O que se escolhe no estúdio 3D. */
export type StudioKind = "envelope" | "selo" | "efeito";
export type ExtraKind = StudioKind | "musica" | "montagem" | "carrossel";
const LISTS: Record<ExtraKind, Extra[]> = {
  envelope: ENVELOPES,
  selo: SEALS,
  efeito: EFFECTS,
  musica: MUSICAS,
  montagem: MONTAGENS,
  carrossel: CARROSSEIS,
};
export type ExtraPrices = Record<string, number>;

let overrides: ExtraPrices = {};
/** Ajustes do painel, no formato {"envelope:noite": 3.5}. */
export function setExtraPrices(prices: ExtraPrices | undefined) {
  overrides = cleanExtraPrices(prices);
}

export function cleanExtraPrices(raw: unknown): ExtraPrices {
  const out: ExtraPrices = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const [kind, id] = key.split(":");
    const n = Number(value);
    if (LISTS[kind as ExtraKind]?.some((x) => x.id === id) && Number.isFinite(n) && n >= 0 && n <= 999) {
      out[key] = Math.round(n * 100) / 100;
    }
  }
  return out;
}

/** Texto gravado em app_settings.extras_precos → preços válidos. */
export function parseExtraPrices(raw: string | null | undefined): ExtraPrices {
  try {
    return cleanExtraPrices(JSON.parse(raw || "{}"));
  } catch {
    return {};
  }
}

export function getExtra(kind: ExtraKind, id: string | null | undefined): Extra {
  return LISTS[kind].find((x) => x.id === id) ?? LISTS[kind][0];
}

export function extraPrice(kind: ExtraKind, id: string | null | undefined, prices: ExtraPrices = overrides) {
  const extra = getExtra(kind, id);
  return prices[`${kind}:${extra.id}`] ?? extra.priceBrl;
}

export type ExtrasChoice = {
  envelopeId?: string | null;
  sealId?: string | null;
  effectId?: string | null;
  /** O que está mesmo na carta (ver extrasDaCarta em lib/midia): id em MUSICAS, MONTAGENS e CARROSSEIS. */
  musicId?: string | null;
  montageId?: string | null;
  carouselId?: string | null;
};

export function extrasTotal(choice: ExtrasChoice, prices: ExtraPrices = overrides) {
  return (
    extraPrice("envelope", choice.envelopeId, prices) +
    extraPrice("selo", choice.sealId, prices) +
    extraPrice("efeito", choice.effectId, prices) +
    extraPrice("musica", choice.musicId, prices) +
    extraPrice("montagem", choice.montageId, prices) +
    extraPrice("carrossel", choice.carouselId, prices)
  );
}

/** Efeito pago escolhido? ("nenhum" e id desconhecido contam como sem efeito) */
export function realEffect(id: string | null | undefined) {
  const e = getExtra("efeito", id);
  return e.id === "nenhum" ? undefined : e.id;
}
