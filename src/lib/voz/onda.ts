/**
 * Tratamento do recado de voz, só com contas (roda num worker e nos testes): junta os canais, tira o ronco
 * grave, apara o silêncio das pontas, enche o volume sem estourar e mede as barras da onda.
 */
export type Tratado = {
  pcm: Float32Array<ArrayBuffer>;
  /** Barras da onda da carta, de 0 a 100. */
  picos: number[];
  /** false = quase não se ouve ninguém: vale avisar antes de pôr na carta. */
  fala: boolean;
  /** Passou do limite e ficou só o começo. */
  cortado: boolean;
};

export const PICOS = 48;
/** Volume médio da fala (dB) e o teto dos picos: o AAC devolve até 1 dB a mais do que entrou. */
const ALVO = -16.5;
const TETO = 10 ** (-2.2 / 20);

export function tratar(canais: Float32Array[], taxa: number, maxSegundos: number): Tratado {
  const x = juntar(canais);
  filtrar(x, taxa, 80, "alta");
  const quadro = Math.round(taxa * 0.02);
  const niveis = medir(x, quadro);
  const { de, ate, voz, fala } = pontas(niveis);
  // Folga para não comer a primeira letra nem o fim da respiração.
  const inicio = fala ? Math.max(0, Math.round(de * quadro - taxa * 0.2)) : 0;
  const fim = fala ? Math.min(x.length, Math.round((ate + 1) * quadro + taxa * 0.35)) : x.length;
  const max = Math.floor(maxSegundos * taxa);
  const pcm = x.slice(inicio, Math.min(fim, inicio + max));
  encher(pcm, taxa, niveis, voz);
  suavizarPontas(pcm, taxa);
  return { pcm, picos: medirPicos(pcm), fala, cortado: fim - inicio > max + taxa * 0.1 };
}

function juntar(canais: Float32Array[]) {
  const x = new Float32Array(canais[0]?.length ?? 0);
  for (const c of canais) for (let i = 0; i < x.length; i++) x[i] += c[i] / canais.length;
  return x;
}

/** Filtro de 2ª ordem (Butterworth). "alta" deixa passar acima de `f`; "baixa", abaixo. */
export function filtrar(x: Float32Array, taxa: number, f: number, passa: "alta" | "baixa") {
  const w = (2 * Math.PI * f) / taxa;
  const cos = Math.cos(w);
  const a = Math.sin(w) / Math.SQRT2;
  const k = passa === "alta" ? 1 + cos : 1 - cos;
  const b0 = k / 2 / (1 + a);
  const b1 = (passa === "alta" ? -k : k) / (1 + a);
  const a1 = (-2 * cos) / (1 + a);
  const a2 = (1 - a) / (1 + a);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = b0 * (v + x2) + b1 * x1 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
}

const db = (energia: number) => 10 * Math.log10(energia + 1e-10);

/** Volume (dB) de cada quadro de 20 ms. */
function medir(x: Float32Array, quadro: number) {
  const niveis = new Float32Array(Math.max(1, Math.floor(x.length / quadro)));
  for (let q = 0; q < niveis.length; q++) {
    let soma = 0;
    const base = q * quadro;
    for (let i = 0; i < quadro; i++) soma += (x[base + i] ?? 0) ** 2;
    niveis[q] = db(soma / quadro);
  }
  return niveis;
}

/** Primeiro e último quadro com voz. Um estalo (o dedo no botão) dura menos de 80 ms e não conta. */
function pontas(niveis: Float32Array) {
  const ordem = niveis.slice().sort();
  const ruido = ordem[Math.floor(ordem.length * 0.1)];
  // O meio segundo mais forte diz onde está a voz, seja a gravação curta ou longa.
  const voz = ordem[Math.max(0, ordem.length - 25)];
  const limiar = Math.min(ruido + 9, voz - 15);
  const firme = (i: number) => {
    let n = 0;
    for (let k = 0; k < 6; k++) if (niveis[i + k] > limiar) n++;
    return n >= 4 && niveis[i] > limiar;
  };
  let de = 0;
  while (de < niveis.length && !firme(de)) de++;
  let ate = niveis.length - 1;
  while (ate > de && !(niveis[ate] > limiar && firmeAntes(ate))) ate--;
  function firmeAntes(i: number) {
    let n = 0;
    for (let k = 0; k < 6; k++) if (niveis[i - k] > limiar) n++;
    return n >= 4;
  }
  return { de, ate, voz, fala: de < ate && voz > -62 && (voz - ruido > 8 || voz > -40) };
}

/** Leva a fala ao volume cheio e segura só os picos, com 5 ms de aviso para não estalar. */
function encher(x: Float32Array, taxa: number, niveis: Float32Array, voz: number) {
  let soma = 0;
  let n = 0;
  for (const v of niveis) {
    if (v <= voz - 20) continue;
    soma += 10 ** (v / 10);
    n++;
  }
  const ganho = 10 ** (Math.min(30, Math.max(-20, ALVO - db(n ? soma / n : 0))) / 20);
  const passo = Math.round(taxa / 1000);
  const blocos = Math.ceil(x.length / passo);
  const cabe = new Float32Array(blocos + 1).fill(1);
  for (let b = 0; b < blocos; b++) {
    let pico = 0;
    for (let i = b * passo, f = Math.min(x.length, i + passo); i < f; i++) pico = Math.max(pico, Math.abs(x[i]));
    cabe[b] = Math.min(1, TETO / (pico * ganho || 1));
  }
  // Solta devagar (0,12 s) depois de cada pico.
  for (let b = 1; b <= blocos; b++) cabe[b] = Math.min(cabe[b], cabe[b - 1] + 1 / 120);
  const JANELA = 5;
  const menor = new Float32Array(blocos + 1);
  for (let b = 0; b <= blocos; b++) {
    let m = 1;
    for (let k = 0; k <= JANELA && b + k <= blocos; k++) m = Math.min(m, cabe[b + k]);
    menor[b] = m;
  }
  let antes = menor[0];
  for (let b = 0; b < blocos; b++) {
    let media = 0;
    for (let k = 0; k <= JANELA; k++) media += menor[Math.max(0, b + 1 - k)];
    const agora = media / (JANELA + 1);
    for (let i = b * passo, k = 0, f = Math.min(x.length, i + passo); i < f; i++, k++) x[i] *= ganho * (antes + ((agora - antes) * k) / passo);
    antes = agora;
  }
}

function suavizarPontas(x: Float32Array, taxa: number) {
  const entra = Math.min(x.length, Math.round(taxa * 0.012));
  for (let i = 0; i < entra; i++) x[i] *= i / entra;
  const sai = Math.min(x.length, Math.round(taxa * 0.09));
  for (let i = 0; i < sai; i++) x[x.length - 1 - i] *= i / sai;
}

/** A onda que a carta mostra: volume de cada fatia, com o contraste esticado para o desenho ter vida. */
export function medirPicos(x: Float32Array, n = PICOS): number[] {
  const fatia = x.length / n;
  const v = Array.from({ length: n }, (_, b) => {
    const de = Math.floor(b * fatia);
    const ate = Math.max(de + 1, Math.floor((b + 1) * fatia));
    let soma = 0;
    for (let i = de; i < ate; i++) soma += (x[i] ?? 0) ** 2;
    return Math.sqrt(soma / (ate - de));
  });
  const alto = Math.max(...v);
  if (alto < 1e-4) return v.map(() => 0);
  const baixo = Math.min(...v) * 0.7;
  return v.map((p) => Math.round(((p - baixo) / (alto - baixo)) ** 0.8 * 100));
}

/** WAV mono de 16 bits: a prévia no aparelho e a reserva quando ele não consegue gravar AAC. */
export function paraWav(pcm: Float32Array, taxa: number): ArrayBuffer {
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const texto = (i: number, s: string) => [...s].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0)));
  texto(0, "RIFF");
  v.setUint32(4, 36 + pcm.length * 2, true);
  texto(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, taxa, true);
  v.setUint32(28, taxa * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  texto(36, "data");
  v.setUint32(40, pcm.length * 2, true);
  const amostras = new Int16Array(v.buffer, 44);
  for (let i = 0; i < pcm.length; i++) amostras[i] = Math.max(-1, Math.min(1, pcm[i])) * 32767;
  return v.buffer as ArrayBuffer;
}

/** 48 kHz → 16 kHz, com o agudo filtrado antes para não chiar. */
export function reduzir(pcm: Float32Array, vezes = 3) {
  const x = pcm.slice();
  filtrar(x, 48, 6.8, "baixa");
  filtrar(x, 48, 6.8, "baixa");
  return x.filter((_, i) => i % vezes === 0);
}
