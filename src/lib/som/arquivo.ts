/** Áudio da pessoa: abrir, medir a onda e gravar em AAC (.m4a), que toca em todo celular e navegador. */
let contexto: AudioContext | undefined;
export function contextoDeSom() {
  contexto ??= new AudioContext();
  return contexto;
}

export async function abrirAudio(arquivo: Blob): Promise<AudioBuffer> {
  try {
    return await contextoDeSom().decodeAudioData(await arquivo.arrayBuffer());
  } catch {
    throw new Error("Não deu para abrir este áudio. Tente um em MP3 ou M4A.");
  }
}

/** Força do som em `n` partes, de 0 a 1, para desenhar a onda. */
export function picosDe(b: AudioBuffer, n: number): number[] {
  const x = b.getChannelData(0);
  const passo = x.length / n;
  const p = Array.from({ length: n }, (_, i) => {
    let soma = 0;
    let q = 0;
    const fim = Math.min(x.length, Math.floor((i + 1) * passo));
    const pulo = Math.max(1, Math.floor(passo / 400));
    for (let j = Math.floor(i * passo); j < fim; j += pulo, q++) soma += x[j] * x[j];
    return Math.sqrt(soma / Math.max(1, q));
  });
  const topo = Math.max(...p, 1e-4);
  return p.map((v) => Math.round((v / topo) ** 0.75 * 100) / 100);
}

/** Recorta (segundos), iguala o volume quando pedido e devolve um AudioBuffer novo. */
export function recortar(b: AudioBuffer, inicio: number, fim: number, op: { mono?: boolean; nivelar?: boolean } = {}): AudioBuffer {
  const a = Math.max(0, Math.floor(inicio * b.sampleRate));
  const n = Math.max(1, Math.min(b.length, Math.ceil(fim * b.sampleRate)) - a);
  const canais = op.mono ? 1 : Math.min(2, b.numberOfChannels);
  const novo = new AudioBuffer({ length: n, numberOfChannels: canais, sampleRate: b.sampleRate });
  let topo = 0;
  for (let c = 0; c < canais; c++) {
    const saida = novo.getChannelData(c);
    const lados = op.mono ? Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)) : [b.getChannelData(c)];
    for (const l of lados) for (let i = 0; i < n; i++) saida[i] += l[a + i] / lados.length;
    if (op.nivelar) for (let i = 0; i < n; i++) topo = Math.max(topo, Math.abs(saida[i]));
  }
  const borda = Math.min(Math.floor(b.sampleRate * 0.012), n >> 1);
  const ganho = op.nivelar && topo > 0.004 ? Math.min(8, 0.89 / topo) : 1;
  for (let c = 0; c < canais; c++) {
    const saida = novo.getChannelData(c);
    if (ganho !== 1) for (let i = 0; i < n; i++) saida[i] *= ganho;
    for (let i = 0; i < borda; i++) {
      saida[i] *= i / borda;
      saida[n - 1 - i] *= i / borda;
    }
  }
  return novo;
}

/** O navegador grava AAC sozinho? Senão, o codificador vem junto (só é baixado quando precisa). */
export async function garantirAac() {
  const { canEncodeAudio } = await import("mediabunny");
  if (await canEncodeAudio("aac").catch(() => false)) return;
  const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
  registerAacEncoder();
}

export async function gravarAac(b: AudioBuffer, bitrate = 96_000): Promise<Blob> {
  const { AudioBufferSource, BufferTarget, Mp4OutputFormat, Output } = await import("mediabunny");
  await garantirAac();
  const saida = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const fonte = new AudioBufferSource({ codec: "aac", bitrate });
  saida.addAudioTrack(fonte);
  await saida.start();
  await fonte.add(b);
  await saida.finalize();
  if (!saida.target.buffer) throw new Error("Não deu para gravar o áudio. Tente de novo.");
  return new Blob([saida.target.buffer], { type: "audio/mp4" });
}
