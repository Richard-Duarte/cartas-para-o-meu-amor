export type MessengerId = string;

export type ArrivalFx =
  | "land-flap"
  | "rear-up"
  | "bow"
  | "nest-drop"
  | "glide-fold"
  | "stretch-yawn"
  | "touchdown"
  | "cat-pounce"
  | "dog-zoomies";

export type Messenger = {
  id: MessengerId;
  name: string;
  tagline: string;
  flavor: string;
  speedKmh: number;
  basePriceBrl: number;
  token: string;
  arrival: ArrivalFx;
  arrivalCopy: string;
  etaHint: string;
  photoSrc?: string;
  previewSrc?: string;
  mapSrc?: string;
  arriveSrc?: string;
  /** Como viaja: "ar" (voa) ou "terra" (anda). Muda o vocabulário dos endereços. */
  mode?: TravelMode;
};

export type TravelMode = "ar" | "terra";

export const MESSENGERS: Messenger[] = [
  {
    id: "plane",
    mode: "ar",
    name: "Avião",
    tagline: "Cruzeiro direto.",
    flavor: "A carta atravessa o céu em linha quase reta.",
    speedKmh: 850,
    basePriceBrl: 19.9,
    token: "plane",
    arrival: "touchdown",
    arrivalCopy: "Pouso suave. A carta desembarca.",
    etaHint: "minutos a horas",
  },
  {
    id: "pigeon",
    mode: "ar",
    name: "Pombo-correio",
    tagline: "O clássico alado.",
    flavor: "Rápido, fiel, um pouco dramático no pouso.",
    speedKmh: 80,
    basePriceBrl: 6.9,
    token: "pigeon",
    arrival: "land-flap",
    arrivalCopy: "O pombo bate as asas e pousa no parapeito.",
    etaHint: "horas",
  },
  {
    id: "stork",
    mode: "ar",
    name: "Cegonha",
    tagline: "Leva com cuidado.",
    flavor: "Voo alto e cerimonioso. Entrega como um presente.",
    speedKmh: 45,
    basePriceBrl: 12.9,
    token: "stork",
    arrival: "nest-drop",
    arrivalCopy: "A cegonha desce e deixa a carta no ninho.",
    etaHint: "meio dia",
  },
  {
    id: "swan",
    mode: "ar",
    name: "Cisne",
    tagline: "Elegante demais.",
    flavor: "Desliza como se o mapa fosse um lago.",
    speedKmh: 63,
    basePriceBrl: 14.9,
    token: "swan",
    arrival: "glide-fold",
    arrivalCopy: "O cisne recolhe as asas e a carta flutua até você.",
    etaHint: "horas",
  },
  {
    id: "horse",
    mode: "terra",
    name: "Cavalo",
    tagline: "Galope constante.",
    flavor: "Estrada, poeira dourada, chegada altiva.",
    speedKmh: 20,
    basePriceBrl: 9.9,
    token: "horse",
    arrival: "rear-up",
    arrivalCopy: "O cavalo empina e a carta cai da algibeira.",
    etaHint: "1–3 dias",
  },
  {
    id: "dog",
    mode: "terra",
    name: "Valentino",
    tagline: "Pequeno, peludo, apressado.",
    flavor: "Leva a carta na boca e o rabo não para um segundo.",
    speedKmh: 5,
    basePriceBrl: 8.9,
    token: "dog",
    arrival: "dog-zoomies",
    arrivalCopy: "O Valentino passa do ponto, derrapa, gira atrás do rabo e só então entrega.",
    etaHint: "alguns dias",
  },
  {
    id: "cat",
    mode: "terra",
    name: "Gato frajola",
    tagline: "Vem quando quer. E veio.",
    flavor: "Pisa macio, com a carta nas costas e o sino no pescoço.",
    speedKmh: 4,
    basePriceBrl: 7.9,
    token: "cat",
    arrival: "cat-pounce",
    arrivalCopy: "O gato se abaixa, rebola e salta até você.",
    etaHint: "alguns dias",
  },
  {
    id: "donkey",
    mode: "terra",
    name: "Jegue",
    tagline: "Devagar e teimoso.",
    flavor: "Não tem pressa. A espera faz parte da carta.",
    speedKmh: 6,
    basePriceBrl: 5.9,
    token: "donkey",
    arrival: "bow",
    arrivalCopy: "O jegue para, abaixa a cabeça e a carta escorrega.",
    etaHint: "vários dias",
  },
  {
    id: "turtle",
    mode: "terra",
    name: "Tartaruga",
    tagline: "A mais lenta. A mais lembrada.",
    flavor: "Quem escolhe a tartaruga quer que a saudade dure.",
    speedKmh: 0.3,
    basePriceBrl: 4.9,
    token: "turtle",
    arrival: "stretch-yawn",
    arrivalCopy: "A tartaruga chega, estica o pescoço, entrega sem pressa.",
    etaHint: "semanas ou meses",
  },
];

/**
 * Velocidade MÁXIMA de cada animal, só para exibir ("até 95 km/h"). A viagem usa `speedKmh`,
 * o ritmo de locomoção que o animal sustenta; carta sem endereço segue em 2h.
 * Números e fontes: docs/velocidades.md.
 */
export const MAX_SPEED_KMH: Record<string, number> = {
  plane: 900,
  pigeon: 95,
  stork: 80,
  swan: 88,
  horse: 70,
  donkey: 40,
  dog: 32,
  cat: 48,
  turtle: 1,
};

/** "até 95 km/h" (mensageiro sem número pesquisado usa a velocidade do catálogo). */
export function maxSpeedLabel(id: MessengerId) {
  const m = getMessenger(id);
  const v = MAX_SPEED_KMH[m.id] ?? MAX_SPEED_KMH[m.token] ?? m.speedKmh;
  return `até ${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km/h`;
}

export function getMessenger(id: MessengerId) {
  const key = String(id || "").trim();
  return (
    MESSENGERS.find((m) => m.id === key || m.token === key) ??
    MESSENGERS.find((m) => m.id === "pigeon") ??
    MESSENGERS[0]
  );
}

/** GLB / som / gait do mensageiro (token do catálogo, não o id). */
export function messengerModelId(id: MessengerId) {
  const m = getMessenger(id);
  return m.token || m.id;
}

export function replaceMessengers(rows: Messenger[]) {
  if (!rows.length) return;
  MESSENGERS.splice(0, MESSENGERS.length, ...rows);
}

export type Geo = { lat: number; lng: number };

export const CITIES: { id: string; name: string; geo: Geo }[] = [
  { id: "sp", name: "São Paulo", geo: { lat: -23.55, lng: -46.63 } },
  { id: "rj", name: "Rio de Janeiro", geo: { lat: -22.9, lng: -43.17 } },
  { id: "bh", name: "Belo Horizonte", geo: { lat: -19.92, lng: -43.94 } },
  { id: "rec", name: "Recife", geo: { lat: -8.05, lng: -34.88 } },
  { id: "cwb", name: "Curitiba", geo: { lat: -25.43, lng: -49.27 } },
  { id: "lis", name: "Lisboa", geo: { lat: 38.72, lng: -9.14 } },
  { id: "par", name: "Paris", geo: { lat: 48.86, lng: 2.35 } },
];

export function getCity(id: string) {
  return CITIES.find((c) => c.id === id) ?? CITIES[0];
}

export function haversineKm(a: Geo, b: Geo) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s1)));
}

export function estimateDelivery(opts: {
  messengerId: MessengerId;
  from: Geo;
  to: Geo;
}) {
  const m = getMessenger(opts.messengerId);
  const km = Math.max(1, haversineKm(opts.from, opts.to));
  const hours = km / m.speedKmh;
  return { km, hours, durationMs: hours * 60 * 60 * 1000 };
}

/** Preview-only compressed duration so journeys are watchable. */
export function demoDurationMs(speedKmh: number) {
  const fastest = 850;
  const slowest = 0.3;
  const t = Math.log(fastest / speedKmh) / Math.log(fastest / slowest);
  return Math.round((12 + t * 68) * 1000);
}

/** "25 min", "4 h 30", "3 dias": curto, como se fala. */
export function formatEta(hours: number) {
  const min = Math.max(1, Math.round(hours * 60));
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, "0")}` : ""}`;
  const d = Math.round(hours / 24);
  return `${d} ${d === 1 ? "dia" : "dias"}`;
}

export const MESSENGER_CYCLE: MessengerId[] = MESSENGERS.map((m) => m.id);

/** Foto padrão antiga (fundo branco); vira a versão recortada, sem fundo. */
const LEGACY_PHOTO = /^\/messengers\/previews\/([a-z]+)\.jpg$/;

/** Foto do mensageiro sem fundo (PNG/WebP com transparência), para assentar no creme dos cartões. */
export function messengerPhoto(id: MessengerId) {
  const m = MESSENGERS.find((x) => x.id === id);
  const src = m?.photoSrc;
  if (!src || LEGACY_PHOTO.test(src)) return `/messengers/cutout/${id}.webp`;
  // Foto enviada pelo admin: usa como veio.
  return src;
}

/** Retrato da vitrine "Escolha quem leva": a arte original de cada mensageiro. Foto enviada pelo admin continua valendo. */
export function messengerPortrait(id: MessengerId) {
  const src = MESSENGERS.find((x) => x.id === id)?.photoSrc;
  return !src || LEGACY_PHOTO.test(src) ? `/messengers/retrato/${id}.webp` : src;
}

/** Capa do vídeo de prévia: o primeiro quadro original, que tem o mesmo fundo do vídeo. */
export function messengerPoster(id: MessengerId) {
  const m = MESSENGERS.find((x) => x.id === id);
  return m?.photoSrc || `/messengers/previews/${id}.jpg`;
}

export function messengerPreview(id: MessengerId) {
  const m = MESSENGERS.find((x) => x.id === id);
  return m?.previewSrc || `/messengers/previews/${id}.mp4`;
}

export function messengerGif(id: MessengerId) {
  return `/messengers/${id}.gif`;
}

export function messengerArrivalGif(id: MessengerId) {
  const m = MESSENGERS.find((x) => x.id === id);
  return m?.arriveSrc || `/messengers/${id}-arrive.webp`;
}

export const FLIES: Record<string, boolean> = {
  pigeon: true,
  stork: true,
  swan: true,
  plane: true,
  horse: false,
  donkey: false,
  dog: false,
  cat: false,
  turtle: false,
};

/** Voa ou anda? Usa o campo do mensageiro; sem ele (catálogo antigo), a tabela FLIES. */
export function messengerMode(id: MessengerId): TravelMode {
  const m = MESSENGERS.find((x) => x.id === id);
  if (m?.mode) return m.mode;
  return FLIES[id] === false ? "terra" : "ar";
}

export type AddressWording = {
  heading: string;
  to: { label: string; hint: string };
  from: { label: string; hint: string };
};

/** Textos dos endereços conforme o mensageiro: quem voa pousa; quem anda entrega. */
export function addressWording(id: MessengerId): AddressWording {
  if (messengerMode(id) === "terra") {
    return {
      heading: "Onde entrega. De onde sai.",
      to: { label: "Onde entrega", hint: "Onde a carta é entregue" },
      from: { label: "De onde sai", hint: "De onde o mensageiro parte" },
    };
  }
  return {
    heading: "Onde pousa. De onde sai.",
    to: { label: "Destino", hint: "Onde a carta chega" },
    from: { label: "Origem", hint: "De onde o mensageiro sai" },
  };
}
