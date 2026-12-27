/** Microfone do recado: pede, grava, pausa e mede a voz. Ao terminar ou fechar, solta o aparelho (a luz apaga). */

export type MotivoMicrofone = "negado" | "fechou" | "sem-microfone" | "em-uso" | "navegador" | "app" | "previa";
export class ErroMicrofone extends Error {
  constructor(readonly motivo: MotivoMicrofone) {
    super(motivo);
  }
}

export type Gravacao = {
  pausar: () => void;
  continuar: () => void;
  /** Termina e devolve o som, com o microfone já solto. */
  parar: () => Promise<Blob>;
  cancelar: () => void;
  /** Segundos gravados, sem contar as pausas. */
  tempo: () => number;
  /** Força da voz agora, de 0 a 1. */
  nivel: () => number;
};

/** O navegador de dentro de Instagram, Facebook, TikTok… costuma não gravar. Devolve o nome do app. */
export function appInterno(ua = navigator.userAgent): string | null {
  const m = /(Instagram)|(FBAN|FBAV|FB_IAB)|(TikTok|musical_ly|Bytedance)|(Snapchat)|(Pinterest)|(LinkedInApp)/i.exec(ua);
  if (m) return ["Instagram", "Facebook", "TikTok", "Snapchat", "Pinterest", "LinkedIn"][m.slice(1).findIndex(Boolean)];
  return /; wv\)/.test(ua) ? "app" : null;
}

export async function gravar(aviso: {
  /** O aparelho tirou o microfone no meio (fone desligado, permissão retirada). */
  caiu: () => void;
  /** Ligação ou outro app silenciou o microfone. */
  mudou: () => void;
}): Promise<Gravacao> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new ErroMicrofone(appInterno() ? "app" : "navegador");
  let fluxo: MediaStream;
  try {
    fluxo = await pedir();
  } catch (err) {
    throw new ErroMicrofone(await motivoDe(err));
  }
  const faixa = fluxo.getAudioTracks()[0];
  let contexto: AudioContext | undefined;
  let tela: { release: () => Promise<void> } | undefined;
  let solto = false;
  const soltar = () => {
    solto = true;
    faixa.onended = faixa.onmute = null;
    fluxo.getTracks().forEach((t) => t.stop());
    void contexto?.close().catch(() => undefined);
    contexto = undefined;
    void tela?.release().catch(() => undefined);
  };

  try {
    // No iPhone, mp4 é o formato da casa; nos outros, opus em webm.
    const tipos = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"];
    if (navigator.vendor?.startsWith("Apple")) tipos.reverse();
    const tipo = tipos.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(fluxo, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 128_000 });
    const partes: Blob[] = [];
    rec.ondataavailable = (e) => void (e.data.size && partes.push(e.data));
    const terminou = new Promise<void>((ok) => (rec.onstop = () => ok()));
    await new Promise<void>((ok, erro) => {
      rec.onstart = () => ok();
      rec.onerror = erro;
      rec.start();
    });

    let somado = 0;
    let desde: number | null = performance.now();
    const congela = () => {
      if (desde !== null) somado += (performance.now() - desde) / 1000;
      desde = null;
    };
    const nivel = medidor();
    faixa.onended = aviso.caiu;
    faixa.onmute = aviso.mudou;
    // Falando por minutos sem tocar na tela, o celular apagaria e cortaria o microfone.
    const trava = (navigator as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    void trava?.request("screen").then((t) => (solto ? void t.release() : (tela = t)), () => undefined);

    return {
      pausar: () => {
        if (rec.state === "recording") rec.pause();
        congela();
      },
      continuar: () => {
        if (rec.state !== "paused") return;
        rec.resume();
        desde = performance.now();
      },
      parar: async () => {
        congela();
        if (rec.state !== "inactive") rec.stop();
        await terminou;
        soltar();
        return new Blob(partes, { type: rec.mimeType || tipo });
      },
      cancelar: () => {
        if (rec.state !== "inactive") rec.stop();
        soltar();
      },
      tempo: () => somado + (desde === null ? 0 : (performance.now() - desde) / 1000),
      nivel: () => (desde === null ? 0 : nivel()),
    };
  } catch (err) {
    soltar();
    console.warn("[voz] gravador", err);
    throw new ErroMicrofone("navegador");
  }

  function medidor() {
    try {
      const Contexto = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      contexto = new Contexto();
      void contexto.resume().catch(() => undefined);
      const analise = contexto.createAnalyser();
      analise.fftSize = 1024;
      contexto.createMediaStreamSource(fluxo).connect(analise);
      const onda = new Float32Array(analise.fftSize);
      // Microfone baixo também enche a tela: a régua acompanha a voz mais forte ouvida até aqui.
      let forte = -30;
      return () => {
        analise.getFloatTimeDomainData(onda);
        let soma = 0;
        for (const v of onda) soma += v * v;
        const db = 10 * Math.log10(soma / onda.length + 1e-9);
        forte = Math.max(forte, db);
        return Math.min(1, Math.max(0, (db + 60) / (forte + 60)));
      };
    } catch {
      return () => 0;
    }
  }
}

async function pedir() {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  } catch (err) {
    if ((err as DOMException)?.name !== "OverconstrainedError") throw err;
    return navigator.mediaDevices.getUserMedia({ audio: true });
  }
}

async function motivoDe(err: unknown): Promise<MotivoMicrofone> {
  const nome = (err as DOMException)?.name;
  if (nome === "NotFoundError" || nome === "OverconstrainedError") return "sem-microfone";
  if (nome === "NotReadableError" || nome === "AbortError") return "em-uso";
  if (nome !== "NotAllowedError" && nome !== "SecurityError") return "navegador";
  if (window.self !== window.top) return "previa";
  if (appInterno()) return "app";
  const p = await navigator.permissions?.query({ name: "microphone" as PermissionName }).catch(() => null);
  return p?.state === "prompt" ? "fechou" : "negado";
}

export type Ajuda = { titulo: string; texto?: string; passos?: string[]; nota?: string };

/** O que aconteceu e o que fazer, no aparelho em que a pessoa está. */
export function ajudaDoMicrofone(motivo: MotivoMicrofone, ua = navigator.userAgent, toques = navigator.maxTouchPoints): Ajuda {
  const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1);
  const android = /Android/.test(ua);
  const naveg = /CriOS|Chrome/.test(ua) ? "Chrome" : /FxiOS|Firefox/.test(ua) ? "Firefox" : "Safari";
  switch (motivo) {
    case "negado":
      if (iphone)
        return {
          titulo: "O microfone está bloqueado",
          passos: [`Abra os Ajustes do aparelho, toque em Apps e depois em ${naveg}.`, "Em Microfone, deixe permitido.", "Volte aqui, recarregue a página e toque em Gravar."],
          nota: `Se não houver Apps nos Ajustes, o ${naveg} aparece direto na lista.`,
        };
      if (android)
        return {
          titulo: "O microfone está bloqueado",
          passos: ["Toque no ícone ao lado do endereço do site, no alto da tela.", "Toque em Permissões e libere o Microfone.", "Volte aqui e toque em Gravar."],
          nota: "Não apareceu? Nas Configurações do aparelho, abra Apps, o seu navegador, Permissões e Microfone.",
        };
      return { titulo: "O microfone está bloqueado", passos: ["Clique no ícone ao lado do endereço do site.", "Libere o Microfone.", "Volte aqui e clique em Gravar."] };
    case "fechou":
      return {
        titulo: "Faltou permitir o microfone",
        texto: "Toque em Gravar e, quando o aparelho perguntar, escolha Permitir.",
        nota: android ? "O pedido não apareceu? Nas Configurações do aparelho, abra Apps, o seu navegador, Permissões e Microfone." : undefined,
      };
    case "sem-microfone":
      return { titulo: "Nenhum microfone encontrado", texto: "Conecte um microfone ou um fone com microfone e tente de novo." };
    case "em-uso":
      return { titulo: "O microfone está ocupado", texto: "Feche a ligação ou o outro app que está usando o microfone e tente de novo." };
    case "app": {
      const app = appInterno(ua);
      return {
        titulo: app && app !== "app" ? `O navegador do ${app} não grava som` : "Este navegador não grava som",
        texto: "Grave no gravador do aparelho e envie o áudio aqui. Assim a carta que você já começou continua nesta tela.",
        nota: `Também dá para abrir o site no ${iphone ? "Safari" : "Chrome"}, mas lá a carta começa do zero.`,
      };
    }
    case "previa":
      return { titulo: "Aqui o microfone não abre", texto: "Esta é uma prévia dentro de outra página. Abra o site em uma aba só dele para gravar." };
    default:
      return { titulo: "Este navegador não grava som", texto: "Atualize o navegador, ou use o Chrome ou o Safari." };
  }
}
