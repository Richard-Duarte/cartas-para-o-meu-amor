import { quando } from "@/lib/quando";
import { type Address } from "./address";
import { type DesignId } from "./designs";
import {
  demoDurationMs,
  estimateDelivery,
  getCity,
  getMessenger,
  type Geo,
  type MessengerId,
} from "./messengers";
import { limparMontagem, limparSom, type Montagem, type Som } from "./midia";
import { bodyBlock, headingBlock, pagesPlainText, type LetterPage } from "./pages";
import { publicOrigin } from "./site-url";

export type LetterKind = "text" | "drawing";

export type Letter = {
  /** Ainda viajando: o servidor não manda o texto antes da hora. */
  sealed?: boolean;
  id: string;
  fromName: string;
  toName: string;
  body: string;
  kind?: LetterKind;
  drawingDataUrl?: string;
  designId?: DesignId;
  messengerId: MessengerId;
  fromCityId: string;
  toCityId: string;
  pages?: LetterPage[];
  fromAddress?: Address;
  toAddress?: Address;
  fromGeo?: Geo;
  toGeo?: Geo;
  paidBrl?: number;
  paidMethod?: string;
  couponCode?: string;
  affiliateCode?: string;
  anonymous?: boolean;
  scheduled?: boolean;
  departAt?: number;
  arriveAt?: number;
  recipientPhone?: string;
  recipientEmail?: string;
  senderPhone?: string;
  notice?: "instant" | "queued" | "sent" | "unconfigured";
  linkSent?: boolean;
  startedAt: number;
  demoDurationMs: number;
  senderUserId?: string;
  recipientUserId?: string | null;
  /** Sem endereço: viagem de 2h pelo céu (voa) ou pelo campo (terra), sem mapa. */
  addressless?: boolean;
  replyToLetterId?: string | null;
  threadId?: string | null;
  /** Só para quem enviou: quando alguém (que não é quem enviou) abriu o link pela 1ª vez. */
  linkViewedAt?: number | null;
  linkViewCount?: number;
  /** Escolhas de quem escreveu: é isto que o mensageiro carrega e entrega. */
  envelopeId?: string;
  sealId?: string;
  /** Efeito de abertura (a folha chega em branco e se constrói). */
  effectId?: string;
  /** Música que toca com a carta aberta. */
  music?: Som | null;
  /** Vídeo de fotos anexado. */
  montage?: Montagem | null;
};

export type LetterRecord = {
  id: string;
  user_id: string;
  recipient_user_id: string | null;
  from_name: string;
  to_name: string;
  pages_json: string;
  sealed?: boolean;
  template_id: string;
  messenger_id: string;
  from_address_json: string;
  to_address_json: string;
  from_geo_json: string;
  to_geo_json: string;
  paid_brl: number;
  coupon_code: string | null;
  affiliate_code: string | null;
  anonymous?: boolean | null;
  scheduled?: boolean | null;
  depart_at?: string | null;
  arrive_at?: string | null;
  recipient_phone?: string | null;
  recipient_email?: string | null;
  sender_phone?: string | null;
  started_at: string;
  demo_duration_ms: number;
  addressless?: boolean | null;
  reply_to_letter_id?: string | null;
  thread_id?: string | null;
  link_viewed_at?: string | null;
  link_view_count?: number | null;
  envelope_id?: string | null;
  seal_id?: string | null;
  effect_id?: string | null;
  music_json?: string | null;
  montage_json?: string | null;
};

const KEY = "cartas-para-o-meu-amor:letters:v1";

function readAll(): Letter[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Letter[]) : [];
  } catch {
    return [];
  }
}

function writeAll(letters: Letter[]) {
  localStorage.setItem(KEY, JSON.stringify(letters));
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function letterFromRecord(row: LetterRecord): Letter {
  const pages = parseJson<LetterPage[]>(row.pages_json, []);
  return {
    id: row.id,
    fromName: row.from_name,
    toName: row.to_name,
    body: row.sealed ? "Esta carta ainda está viajando." : pagesPlainText(pages) || "…",
    sealed: Boolean(row.sealed),
    pages,
    designId: (row.template_id as DesignId) || "classico",
    messengerId: row.messenger_id,
    fromCityId: "sp",
    toCityId: "rj",
    fromAddress: parseJson(row.from_address_json, undefined),
    toAddress: parseJson(row.to_address_json, undefined),
    fromGeo: parseJson(row.from_geo_json, undefined),
    toGeo: parseJson(row.to_geo_json, undefined),
    paidBrl: row.paid_brl,
    couponCode: row.coupon_code ?? undefined,
    affiliateCode: row.affiliate_code ?? undefined,
    anonymous: Boolean(row.anonymous),
    scheduled: Boolean(row.scheduled),
    departAt: row.depart_at ? quando(row.depart_at).getTime() : undefined,
    arriveAt: row.arrive_at ? quando(row.arrive_at).getTime() : undefined,
    recipientPhone: row.recipient_phone ?? undefined,
    recipientEmail: row.recipient_email ?? undefined,
    senderPhone: row.sender_phone ?? undefined,
    startedAt: quando(row.started_at).getTime() || Date.now(),
    demoDurationMs: row.demo_duration_ms || 20000,
    senderUserId: row.user_id || undefined,
    recipientUserId: row.recipient_user_id,
    addressless: Boolean(row.addressless ?? row.anonymous),
    replyToLetterId: row.reply_to_letter_id ?? null,
    linkViewedAt: row.link_viewed_at ? quando(row.link_viewed_at).getTime() : null,
    linkViewCount: row.link_view_count ?? 0,
    threadId: row.thread_id ?? null,
    envelopeId: row.envelope_id ?? undefined,
    sealId: row.seal_id ?? undefined,
    effectId: row.effect_id ?? undefined,
    music: limparSom(row.music_json),
    montage: limparMontagem(row.montage_json),
  };
}

export function saveLetter(input: Omit<Letter, "id" | "startedAt" | "demoDurationMs"> & { id?: string }) {
  const messenger = getMessenger(input.messengerId);
  const letter: Letter = {
    ...input,
    id: input.id ?? crypto.randomUUID().slice(0, 8),
    startedAt: Date.now(),
    demoDurationMs: demoDurationMs(messenger.speedKmh),
  };
  rememberLetter(letter);
  markSentHere(letter.id);
  return letter;
}

export function rememberLetter(letter: Letter) {
  writeAll([letter, ...readAll().filter((l) => l.id !== letter.id)].slice(0, 40));
  return letter;
}

/** Tira a carta do cache deste aparelho (ex.: carta que saiu do ar). */
export function forgetLetter(id: string) {
  if (typeof window === "undefined") return;
  try {
    writeAll(readAll().filter((l) => l.id !== id));
  } catch {
    /* sem storage */
  }
}

export function getLetter(id: string) {
  return readAll().find((l) => l.id === id);
}

export function letterProgress(letter: Letter, now = Date.now()) {
  const from = letter.fromGeo ?? getCity(letter.fromCityId).geo;
  const to = letter.toGeo ?? getCity(letter.toCityId).geo;
  const real = estimateDelivery({
    messengerId: letter.messengerId,
    from,
    to,
  });
  const departAt = letter.departAt ?? letter.startedAt;
  const arriveAt = letter.arriveAt ?? letter.startedAt + (letter.addressless ? 2 * 60 * 60 * 1000 : real.durationMs);
  const hasClock = letter.arriveAt != null && letter.departAt != null;
  const progress = hasClock
    ? now <= departAt
      ? 0
      : (now - departAt) / Math.max(1, arriveAt - departAt)
    : (now - letter.startedAt) / letter.demoDurationMs;
  const clamped = Math.min(1, Math.max(0, progress));
  return {
    ...real,
    progress: clamped,
    arrived: clamped >= 1,
    remainingDemoMs: Math.max(0, letter.demoDurationMs - (now - letter.startedAt)),
    departAt,
    arriveAt,
    waiting: hasClock && now < departAt,
  };
}

export function shownFromName(
  letter: Pick<Letter, "fromName" | "anonymous">,
  viewer: "sender" | "public",
) {
  if (!letter.anonymous) return letter.fromName;
  return viewer === "sender" ? "Você, sem nome" : "Alguém especial";
}

/** Demonstração: cada mensageiro mostra um envelope, um selo e uma abertura diferentes. */
const DEMO_LOOK: Record<string, [envelope: string, seal: string, effect: string, paper: string]> = {
  pigeon: ["aereo", "pomba", "tinta", "classico"],
  horse: ["kraft", "chave", "maquina", "cafe"],
  donkey: ["cordel", "flor", "dobradura", "cordel"],
  stork: ["perola", "infinito", "petalas", "votos"],
  swan: ["renda", "rosa", "aquarela", "aquarela"],
  turtle: ["jardim", "flor", "borboletas", "ipe"],
  plane: ["noite", "lua", "estrelas", "vagalumes"],
  cat: ["veludo", "patinha", "vela", "frajola"],
  dog: ["rosa", "laco", "borboletas", "girassol"],
};
const DEMO_TEXT = "Hoje passei em frente àquela padaria e senti o cheiro do pão que você sempre comprava.\n\nParei um minuto na calçada, só para lembrar da sua risada.\n\nGuarda um domingo para mim? Eu levo o café.";
function demoPages(): LetterPage[] {
  return [
    {
      id: "demo",
      blocks: [
        { ...headingBlock(), id: "oi", text: "Meu amor,", x: 14, y: 15, size: 30 },
        { ...bodyBlock(), id: "corpo", text: DEMO_TEXT, x: 14, y: 27, w: 72, h: 46, size: 18, fit: false, align: "left" },
      ],
    },
  ];
}
type DemoLook = { envelopeId?: string; sealId?: string; effectId?: string; designId?: string };

export function seedDemoLetter(opts?: { delivered?: boolean; messengerId?: string; look?: DemoLook }): Letter {
  const messengerId = getMessenger(opts?.messengerId || "pigeon").id;
  const [envelopeId, sealId, effectId, designId] = DEMO_LOOK[messengerId] ?? [];
  const look = { envelopeId, sealId, effectId, designId: designId ?? "classico", body: DEMO_TEXT, pages: demoPages(), ...opts?.look };
  if (!opts?.delivered) {
    const existing = readAll().find((l) => l.id === "demo");
    if (existing && !letterProgress(existing).arrived && existing.messengerId === messengerId) {
      // Mantém o progresso da demo, mas atualiza o pin para o endereço exato.
      existing.fromGeo = { lat: -23.5614961, lng: -46.6559677 };
      existing.toGeo = { lat: -22.9670132, lng: -43.1791849 };
      existing.fromAddress = existing.fromAddress ?? {
        cep: "01310-100",
        street: "Avenida Paulista",
        number: "1578",
        complement: "",
        neighborhood: "Bela Vista",
        city: "São Paulo",
        state: "SP",
      };
      existing.toAddress = existing.toAddress ?? {
        cep: "22021-001",
        street: "Avenida Atlântica",
        number: "1702",
        complement: "",
        neighborhood: "Copacabana",
        city: "Rio de Janeiro",
        state: "RJ",
      };
      Object.assign(existing, look);
      writeAll([existing, ...readAll().filter((l) => l.id !== "demo")]);
      return existing;
    }
  }
  const now = Date.now();
  const delivered = Boolean(opts?.delivered);
  const messenger = getMessenger(messengerId);
  const letter: Letter = {
    id: "demo",
    fromName: "Você",
    toName: "Meu amor",
    messengerId,
    fromCityId: "sp",
    toCityId: "rj",
    fromAddress: {
      cep: "01310-100",
      street: "Avenida Paulista",
      number: "1578",
      complement: "",
      neighborhood: "Bela Vista",
      city: "São Paulo",
      state: "SP",
    },
    toAddress: {
      cep: "22021-001",
      street: "Avenida Atlântica",
      number: "1702",
      complement: "",
      neighborhood: "Copacabana",
      city: "Rio de Janeiro",
      state: "RJ",
    },
    fromGeo: { lat: -23.5614961, lng: -46.6559677 },
    toGeo: { lat: -22.9670132, lng: -43.1791849 },
    paidBrl: messenger.basePriceBrl,
    startedAt: delivered ? now - 120_000 : now - 8000,
    departAt: delivered ? now - 120_000 : undefined,
    arriveAt: delivered ? now - 4000 : undefined,
    demoDurationMs: demoDurationMs(messenger.speedKmh),
    ...look,
  };
  writeAll([letter, ...readAll().filter((l) => l.id !== "demo")]);
  return letter;
}

export function shareUrl(letterId: string) {
  if (typeof window === "undefined") return `/acompanhar/${letterId}`;
  return `${publicOrigin(window.location.origin)}/acompanhar/${letterId}`;
}

const SENT_KEY = "cartas-para-o-meu-amor:sent-here:v1";

/**
 * Cartas enviadas (ou acompanhadas como remetente) neste navegador. Quem enviou e abre o
 * próprio link sem login não marca "visualizou pelo link".
 */
export function markSentHere(id: string) {
  if (typeof window === "undefined" || !id || id === "demo") return;
  try {
    const ids = new Set<string>(JSON.parse(localStorage.getItem(SENT_KEY) || "[]"));
    if (ids.has(id)) return;
    ids.add(id);
    localStorage.setItem(SENT_KEY, JSON.stringify([...ids].slice(-500)));
  } catch {
    /* sem storage: segue */
  }
}

/** Já enviou alguma carta neste navegador? (o tutorial só começa sozinho para quem não enviou) */
export function hasSentHere() {
  if (typeof window === "undefined") return true;
  try {
    return JSON.parse(localStorage.getItem(SENT_KEY) || "[]").length > 0;
  } catch {
    return false;
  }
}

export function sentHere(id: string) {
  if (typeof window === "undefined") return false;
  try {
    return (JSON.parse(localStorage.getItem(SENT_KEY) || "[]") as string[]).includes(id);
  } catch {
    return false;
  }
}
