/**
 * Por onde o som sai: elementos de áudio que já receberam um toque e volume que sobe e desce macio.
 *
 * O iPhone tem duas regras próprias. (1) Só toca com som o elemento que tocou uma vez dentro de um toque:
 * `liberarSom()` deixa dois prontos, em silêncio, para usar depois. (2) O volume do elemento não obedece à
 * página: lá o ganho passa pelo AudioContext. No resto, o volume do próprio elemento basta.
 */
let ctx: AudioContext | null | undefined;

/** O AudioContext da página (um só). Nulo em navegador sem Web Audio. */
export function contextoDeSom(): AudioContext | null {
  if (ctx === undefined) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    try {
      ctx = C ? new C({ latencyHint: "playback" }) : null;
    } catch {
      ctx = null;
    }
  }
  return ctx;
}

/** Liga o AudioContext. No iPhone, com a chave de silêncio ligada, a música toca como em um app de música. */
export async function acordarContexto(): Promise<AudioContext | null> {
  const c = contextoDeSom();
  if (!c) return null;
  const sessao = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (sessao && sessao.type !== "playback") sessao.type = "playback";
  if (c.state !== "running") await Promise.race([c.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 400))]);
  return (c.state as string) === "running" ? c : null;
}

let obedece: boolean | undefined;
function volumeObedece() {
  if (obedece === undefined) {
    const a = document.createElement("audio");
    a.volume = 0.5;
    obedece = a.volume === 0.5;
  }
  return obedece;
}

/** Depois de uma ligação o iPhone dorme o AudioContext, e a música que passa por ele fica muda: acorda antes de tocar. */
export function acordarSeUsa() {
  if (!volumeObedece()) void acordarContexto();
}

/** Um décimo de segundo de silêncio (WAV), para o primeiro toque. */
let vazio = "";
function silencio() {
  if (!vazio) {
    const b = new DataView(new ArrayBuffer(844));
    const txt = (i: number, s: string) => [...s].forEach((c, k) => b.setUint8(i + k, c.charCodeAt(0)));
    txt(0, "RIFF");
    b.setUint32(4, 836, true);
    txt(8, "WAVEfmt ");
    b.setUint32(16, 16, true);
    b.setUint16(20, 1, true);
    b.setUint16(22, 1, true);
    b.setUint32(24, 8000, true);
    b.setUint32(28, 8000, true);
    b.setUint16(32, 1, true);
    b.setUint16(34, 8, true);
    txt(36, "data");
    b.setUint32(40, 800, true);
    new Uint8Array(b.buffer, 44).fill(128);
    vazio = URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" }));
  }
  return vazio;
}

const livres: HTMLAudioElement[] = [];
let liberando: Promise<boolean> | null = null;

function elemento() {
  const a = new Audio();
  a.preload = "auto";
  a.setAttribute("playsinline", "");
  return a;
}

/**
 * Chame DENTRO de um toque ou tecla, sem `await` antes. Depois disso a música pode começar sozinha, sem outro
 * toque. Pode chamar à vontade: se já está liberado, não faz nada. `false`: o navegador recusou.
 */
export function liberarSom(): Promise<boolean> {
  if (!volumeObedece()) void acordarContexto();
  if (livres.length >= 2) return Promise.resolve(true);
  liberando ??= Promise.all(
    Array.from({ length: 2 - livres.length }, async () => {
      const a = elemento();
      a.src = silencio();
      try {
        await a.play();
        a.pause();
        livres.push(a);
        return true;
      } catch {
        return false;
      }
    }),
  )
    .then((r) => r.every(Boolean))
    .finally(() => (liberando = null));
  return liberando;
}

type Ganho = { volume: GainNode; mudo: GainNode };
const ganhos = new WeakMap<HTMLAudioElement, Ganho>();
/** Passa o elemento pelo AudioContext (iPhone). Só com ele ligado: parado, o som sumiria. */
function ganhoDe(el: HTMLAudioElement): Ganho | null {
  const tem = ganhos.get(el);
  if (tem || volumeObedece()) return tem ?? null;
  const c = ctx;
  if (!c || c.state !== "running") return null;
  try {
    const g = { volume: c.createGain(), mudo: c.createGain() };
    g.mudo.gain.value = el.muted ? 0 : 1;
    c.createMediaElementSource(el).connect(g.volume).connect(g.mudo).connect(c.destination);
    ganhos.set(el, g);
    return g;
  } catch {
    return null;
  }
}

export type Canal = {
  el: HTMLAudioElement;
  /** Leva o volume até `v` (0 a 1) em `s` segundos. */
  volume(v: number, s?: number): void;
  mudo(liga: boolean): void;
  /** Para e devolve o elemento para o próximo som. */
  solta(): void;
};

export function abreCanal(): Canal {
  const el = livres.pop() ?? elemento();
  let timer = 0;
  const volume = (v: number, s = 0) => {
    window.clearInterval(timer);
    const g = ganhoDe(el);
    if (g) {
      const t = g.volume.context.currentTime;
      const p = g.volume.gain;
      const agora = p.value;
      p.cancelScheduledValues(t);
      p.setValueAtTime(s > 0 ? agora : v, t);
      if (s > 0) p.linearRampToValueAtTime(v, t + s);
      return;
    }
    const de = el.volume;
    if (s <= 0 || de === v) return void (el.volume = v);
    const t0 = performance.now();
    timer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / (s * 1000));
      el.volume = de + (v - de) * k;
      if (k >= 1) window.clearInterval(timer);
    }, 30);
  };
  const mudo = (liga: boolean) => {
    el.muted = liga;
    const g = ganhos.get(el);
    if (g) g.mudo.gain.setTargetAtTime(liga ? 0 : 1, g.mudo.context.currentTime, 0.02);
  };
  return {
    el,
    volume,
    mudo,
    solta() {
      window.clearInterval(timer);
      el.pause();
      el.removeAttribute("src");
      el.load();
      volume(1);
      mudo(false);
      if (livres.length < 4) livres.push(el);
    },
  };
}
