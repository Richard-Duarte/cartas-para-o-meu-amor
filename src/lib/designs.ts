export type DesignId = string;

export type Design = {
  id: DesignId;
  name: string;
  tagline: string;
  src: string;
  tilt: number;
  paid: boolean;
  priceBrl: number;
  ink: "dark" | "light";
  fontFamily: string;
  /** Papel recém-chegado: ganha o selo "Novo" nas vitrines. */
  isNew?: boolean;
};

export const DESIGNS: Design[] = [
  {
    id: "classico",
    name: "Clássico",
    tagline: "Papel de carta, tinta de verdade.",
    src: "/designs/blank-classico.svg",
    tilt: -3.2,
    paid: false,
    priceBrl: 0,
    ink: "dark",
    fontFamily: "Fraunces, serif",
  },
  {
    id: "rosa",
    name: "Rosa",
    tagline: "Blush no envelope, peito apertado.",
    src: "/designs/blank-rosa.svg",
    tilt: 2.4,
    paid: false,
    priceBrl: 0,
    ink: "dark",
    fontFamily: "Cormorant Garamond, serif",
  },
  {
    id: "polaroid",
    name: "Polaroid",
    tagline: "Cabe no bolso. Cabe na memória.",
    src: "/designs/blank-polaroid.svg",
    tilt: -2.8,
    paid: false,
    priceBrl: 0,
    ink: "dark",
    fontFamily: "Caveat, cursive",
  },
  {
    id: "noite",
    name: "Noite",
    tagline: "Para o que só se diz no escuro.",
    src: "/designs/blank-noite.svg",
    tilt: -1.6,
    paid: true,
    priceBrl: 2.9,
    ink: "light",
    fontFamily: "Fraunces, serif",
  },
  {
    id: "jardim",
    name: "Jardim",
    tagline: "Folha, flor, recado entre as nervuras.",
    src: "/designs/blank-jardim.svg",
    tilt: 3.1,
    paid: true,
    priceBrl: 3.9,
    ink: "dark",
    fontFamily: "Cormorant Garamond, serif",
  },
  {
    id: "mapa",
    name: "Mapa",
    tagline: "A carta já nasce com um caminho.",
    src: "/designs/blank-mapa.svg",
    tilt: 1.8,
    paid: true,
    priceBrl: 3.9,
    ink: "dark",
    fontFamily: "Figtree, sans-serif",
  },
  {
    id: "coracoes",
    name: "Corações Pastel",
    tagline: "Corações de algodão-doce em volta das palavras.",
    src: "/designs/blank-coracoes.svg",
    tilt: 2.6,
    paid: false,
    priceBrl: 0,
    ink: "dark",
    fontFamily: "Quicksand, sans-serif",
  },
  {
    id: "nuvens",
    name: "Nuvens",
    tagline: "Arco-íris e nuvem fofa para dias leves.",
    src: "/designs/blank-nuvens.svg",
    tilt: -2.2,
    paid: false,
    priceBrl: 0,
    ink: "dark",
    fontFamily: "Nunito, sans-serif",
  },
  {
    id: "flores",
    name: "Flores",
    tagline: "Um buquê nas bordas, o recado no meio.",
    src: "/designs/blank-flores.svg",
    tilt: -2.4,
    paid: true,
    priceBrl: 1.9,
    ink: "dark",
    fontFamily: "Dancing Script, cursive",
  },
  {
    id: "piquenique",
    name: "Piquenique",
    tagline: "Toalha xadrez, morango e tarde de domingo.",
    src: "/designs/blank-piquenique.svg",
    tilt: 2.1,
    paid: true,
    priceBrl: 1.9,
    ink: "dark",
    fontFamily: "Satisfy, cursive",
  },
  {
    id: "retro",
    name: "Carta Retrô",
    tagline: "Par avion, selo e saudade carimbada.",
    src: "/designs/blank-retro.svg",
    tilt: -1.9,
    paid: true,
    priceBrl: 2.9,
    ink: "dark",
    fontFamily: "Libre Baskerville, serif",
  },
  {
    id: "ursinho",
    name: "Ursinho",
    tagline: "Um abraço de pelúcia em cada linha.",
    src: "/designs/blank-ursinho.svg",
    tilt: 1.9,
    paid: true,
    priceBrl: 2.9,
    ink: "dark",
    fontFamily: "Comfortaa, sans-serif",
  },
  {
    id: "estrelada",
    name: "Noite Estrelada",
    tagline: "Lua, céu inteiro e só nós dois acordados.",
    src: "/designs/blank-estrelada.svg",
    tilt: -1.6,
    paid: true,
    priceBrl: 2.9,
    ink: "light",
    fontFamily: "Cormorant Garamond, serif",
  },
  {
    id: "scrapbook",
    name: "Scrapbook",
    tagline: "Fita adesiva, polaroid e memória colada.",
    src: "/designs/blank-scrapbook.svg",
    tilt: 3,
    paid: true,
    priceBrl: 3.9,
    ink: "dark",
    fontFamily: "Indie Flower, cursive",
  },
  {
    id: "aquarela",
    name: "Aquarela",
    tagline: "Manchas de cor que secaram bonito.",
    src: "/designs/blank-aquarela.svg",
    tilt: -2,
    paid: false,
    priceBrl: 0,
    ink: "dark",
    fontFamily: "Cormorant Garamond, serif",
    isNew: true,
  },
  {
    id: "caderno",
    name: "Folha de Caderno",
    tagline: "Arrancada do caderno, com margem e tudo.",
    src: "/designs/blank-caderno.svg",
    tilt: 2.2,
    paid: false,
    priceBrl: 0,
    ink: "dark",
    fontFamily: "Patrick Hand, cursive",
    isNew: true,
  },
  {
    id: "cafe",
    name: "Café da Manhã",
    tagline: "Xícara, migalha e bom dia.",
    src: "/designs/blank-cafe.svg",
    tilt: -1.8,
    paid: true,
    priceBrl: 1.9,
    ink: "dark",
    fontFamily: "Kalam, cursive",
    isNew: true,
  },
  {
    id: "festa",
    name: "Festa",
    tagline: "Balão, confete e parabéns para nós.",
    src: "/designs/blank-festa.svg",
    tilt: 2.4,
    paid: true,
    priceBrl: 1.9,
    ink: "dark",
    fontFamily: "Baloo 2, sans-serif",
    isNew: true,
  },
  {
    id: "frajola",
    name: "Gato Frajola",
    tagline: "Um gato preto e branco vigia cada linha.",
    src: "/designs/blank-frajola.svg",
    tilt: -2.3,
    paid: true,
    priceBrl: 2.9,
    ink: "dark",
    fontFamily: "Quicksand, sans-serif",
    isNew: true,
  },
  {
    id: "girassol",
    name: "Girassóis",
    tagline: "Tudo aqui vira para você.",
    src: "/designs/blank-girassol.svg",
    tilt: 1.9,
    paid: true,
    priceBrl: 2.9,
    ink: "dark",
    fontFamily: "Satisfy, cursive",
    isNew: true,
  },
  {
    id: "junina",
    name: "Festa Junina",
    tagline: "Bandeirinha, fogueira e correio elegante.",
    src: "/designs/blank-junina.svg",
    tilt: -2.1,
    paid: true,
    priceBrl: 2.9,
    ink: "dark",
    fontFamily: "Londrina Solid, sans-serif",
    isNew: true,
  },
  {
    id: "cinema",
    name: "Cinema",
    tagline: "Luz baixa, duas poltronas, um recado.",
    src: "/designs/blank-cinema.svg",
    tilt: 1.7,
    paid: true,
    priceBrl: 2.9,
    ink: "light",
    fontFamily: "Limelight, serif",
    isNew: true,
  },
  {
    id: "vagalumes",
    name: "Vaga-lumes",
    tagline: "Uma noite acesa em pontinhos.",
    src: "/designs/blank-vagalumes.svg",
    tilt: -1.7,
    paid: true,
    priceBrl: 2.9,
    ink: "light",
    fontFamily: "Cormorant Garamond, serif",
    isNew: true,
  },
  {
    id: "ipe",
    name: "Ipê-rosa",
    tagline: "Flor de ipê caindo sobre as palavras.",
    src: "/designs/blank-ipe.svg",
    tilt: 2.3,
    paid: true,
    priceBrl: 3.9,
    ink: "dark",
    fontFamily: "Cormorant Garamond, serif",
    isNew: true,
  },
  {
    id: "praia",
    name: "Fim de Tarde na Praia",
    tagline: "Areia, mar e sol indo embora devagar.",
    src: "/designs/blank-praia.svg",
    tilt: -2.4,
    paid: true,
    priceBrl: 3.9,
    ink: "dark",
    fontFamily: "Caveat, cursive",
    isNew: true,
  },
  {
    id: "cordel",
    name: "Cordel",
    tagline: "Xilogravura de amor nordestino.",
    src: "/designs/blank-cordel.svg",
    tilt: 1.8,
    paid: true,
    priceBrl: 3.9,
    ink: "dark",
    fontFamily: "Special Elite, monospace",
    isNew: true,
  },
  {
    id: "azulejo",
    name: "Azulejo",
    tagline: "Moldura azul e branca de casa antiga.",
    src: "/designs/blank-azulejo.svg",
    tilt: -1.6,
    paid: true,
    priceBrl: 3.9,
    ink: "dark",
    fontFamily: "Libre Baskerville, serif",
    isNew: true,
  },
  {
    id: "votos",
    name: "Votos",
    tagline: "Papel de promessa, para ler de mãos dadas.",
    src: "/designs/blank-votos.svg",
    tilt: 1.5,
    paid: true,
    priceBrl: 3.9,
    ink: "dark",
    fontFamily: "Great Vibes, cursive",
    isNew: true,
  },
];

/** Papéis que já vêm no app, mesmo que o catálogo do banco ainda não os liste. */
const BUILT_IN_DESIGNS: Design[] = DESIGNS.map((d) => ({ ...d }));

/** Papel da lista do app, no formato do banco (para o servidor cobrar o preço certo). */
export function builtInPaper(id: string) {
  const d = BUILT_IN_DESIGNS.find((x) => x.id === id);
  return d ? { paid: d.paid, price_brl: d.priceBrl } : undefined;
}

export type PaperTheme = "todos" | "novos" | "gratis" | "romantico" | "flores" | "brasil" | "noite" | "divertido" | "lembranca";
export const PAPER_THEMES: { id: PaperTheme; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "novos", label: "Novos" },
  { id: "gratis", label: "Grátis" },
  { id: "romantico", label: "Românticos" },
  { id: "flores", label: "Flores" },
  { id: "brasil", label: "Brasil" },
  { id: "noite", label: "Noite" },
  { id: "divertido", label: "Divertidos" },
  { id: "lembranca", label: "Lembranças" },
];
const THEMES_OF: Record<string, PaperTheme[]> = {
  "classico": [
    "romantico"
  ],
  "rosa": [
    "romantico",
    "flores"
  ],
  "polaroid": [
    "lembranca"
  ],
  "noite": [
    "noite"
  ],
  "jardim": [
    "flores"
  ],
  "mapa": [
    "lembranca"
  ],
  "coracoes": [
    "romantico"
  ],
  "nuvens": [
    "divertido"
  ],
  "flores": [
    "flores",
    "romantico"
  ],
  "piquenique": [
    "divertido"
  ],
  "retro": [
    "lembranca"
  ],
  "ursinho": [
    "divertido"
  ],
  "estrelada": [
    "noite",
    "romantico"
  ],
  "scrapbook": [
    "lembranca"
  ],
  "aquarela": [
    "romantico"
  ],
  "caderno": [
    "lembranca"
  ],
  "cafe": [
    "divertido"
  ],
  "festa": [
    "divertido"
  ],
  "frajola": [
    "divertido"
  ],
  "girassol": [
    "flores"
  ],
  "junina": [
    "brasil",
    "divertido"
  ],
  "cinema": [
    "noite",
    "divertido"
  ],
  "vagalumes": [
    "noite",
    "romantico"
  ],
  "ipe": [
    "flores",
    "brasil"
  ],
  "praia": [
    "brasil"
  ],
  "cordel": [
    "brasil"
  ],
  "azulejo": [
    "brasil"
  ],
  "votos": [
    "romantico"
  ]
};
/** Papel criado no painel, sem tema, aparece em "Todos" (e em "Grátis" se for o caso). */
export function inTheme(d: Design, theme: PaperTheme) {
  if (theme === "todos") return true;
  if (theme === "novos") return Boolean(d.isNew);
  if (theme === "gratis") return !d.paid || d.priceBrl <= 0;
  return THEMES_OF[d.id]?.includes(theme) ?? false;
}

export function getDesign(id: string | undefined): Design {
  return DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];
}

/**
 * O catálogo do banco manda (preço, nome, ordem). Papéis do app que ainda não
 * estão no banco entram no fim, para os modelos novos aparecerem sem migração.
 */
export function replaceDesigns(rows: Design[]) {
  if (!rows.length) return;
  const known = new Set(rows.map((r) => r.id));
  const builtIn = new Map(BUILT_IN_DESIGNS.map((d) => [d.id, d]));
  const merged = rows.map((r) => (builtIn.get(r.id)?.isNew ? { ...r, isNew: true } : r));
  const extras = BUILT_IN_DESIGNS.filter((d) => !known.has(d.id));
  DESIGNS.splice(0, DESIGNS.length, ...merged, ...extras);
}
