/* eslint-disable */
// @ts-nocheck
// Quanto 3D este aparelho aguenta. Um lugar só decide, para a página inicial, o mapa, o palco e o envelope:
//   alta  placa dedicada ou Mac Pro/Max: foco, brilho e pelo cheio
//   media notebook comum: mesma cena, sem o acabamento de cinema
//   leve  celular ou máquina fraca
// Depois disso, criarRitmo() mede os quadros de verdade e ajusta a definição enquanto a pessoa usa.
const CHAVE = 'cartas:qualidade', VALE = 14 * 864e5;
export const ORDEM = ['leve', 'media', 'alta'];
/** Definição máxima e teto de pontos desenhados (tela 4K não pode custar quatro vezes mais). */
const LIMITE = { leve: [1.35, 0.95e6], media: [1.35, 1.5e6], alta: [1.6, 2.9e6] };
let nivel = null, placaLida = null;

/** Nome da placa de vídeo ('' = sem WebGL 2). */
export function placa() {
  if (placaLida !== null) return placaLida;
  try {
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return (placaLida = '');
    const i = gl.getExtension('WEBGL_debug_renderer_info'); placaLida = String(gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) || '?';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { placaLida = ''; }
  return placaLida;
}
export const semPlaca = () => { const p = placa(); return !p || /swiftshader|llvmpipe|software|basic render/i.test(p); };

function chuta() {
  const n = navigator, toque = matchMedia('(pointer: coarse)').matches, menor = Math.min(innerWidth, innerHeight);
  if (toque || menor < 600 || (n.hardwareConcurrency || 8) <= 4 || (n.deviceMemory || 8) <= 4) return 'leve';
  return /RTX|GTX 1[0-9]{3}|Radeon (RX|Pro W)|Apple M\d+ (Pro|Max|Ultra)/i.test(placa()) ? 'alta' : 'media';
}
export function qualidade() {
  if (!nivel) { nivel = escolhe(); document.documentElement.dataset.qualidade = nivel; }
  return nivel;
}
function escolhe() {
  let n;
  const q = new URLSearchParams(location.search), pedida = q.get('qualidade') || { low: 'leve', high: 'alta' }[q.get('tier')];
  if (ORDEM.includes(pedida)) return pedida;
  n = chuta();
  try { const g = JSON.parse(localStorage.getItem(CHAVE)); if (g && Date.now() - g.em < VALE && ORDEM.indexOf(g.nivel) < ORDEM.indexOf(n) && ORDEM.includes(g.nivel)) n = g.nivel; } catch {}
  return n;
}
/** Este aparelho não deu conta: a próxima página já abre um nível abaixo. */
export function rebaixa() {
  const i = ORDEM.indexOf(qualidade()); if (i <= 0) return;
  try { localStorage.setItem(CHAVE, JSON.stringify({ nivel: ORDEM[i - 1], em: Date.now() })); } catch {}
}
/** Definição para uma tela de w x h pontos CSS. `nitida`: tela pequena com texto e traço fino (o mapa) pode passar do limite por ponto; o teto continua. */
export function definicao(w, h, escala = 1, n = qualidade(), nitida = 0) {
  const [d0, teto] = LIMITE[n], d = Math.max(d0, nitida); return Math.max(0.5, Math.min(devicePixelRatio || 1, d, Math.sqrt(teto / Math.max(1, w * h))) * escala);
}

/**
 * Compasso dos quadros: sempre a taxa máxima da tela (60, 90, 120 Hz...).
 * Se a máquina não acompanha, primeiro sai definição; numa tela rápida que nem assim acompanha, desenha um quadro sim, um não.
 * Uma taxa firme parece lisa; uma taxa que oscila parece tremida. Por isso um engasgo isolado nunca muda nada.
 * @param {{ aoMudar: (escala: number) => void, min?: number, aoDesistir?: () => void }} o
 */
export function criarRitmo({ aoMudar, min = 0.6, aoDesistir }) {
  let ultimo = 0, visto = 0, tela = 16.7, conta = 0, cada = 1, antes = 0, l = [], soma = 0, escala = 1, folga = 0, teto = 1, cortes = 0, media0 = 0, ruins = 0, travado = false, noChao = 0; const ult = [];
  const meio = (v) => [...v].sort((a, b) => a - b)[v.length >> 1], zera = () => { l = []; soma = 0; };
  return {
    get escala() { return escala; },
    /** Intervalo da tela em ms e de quantos em quantos quadros dela se desenha. */
    get tela() { return tela; }, get cada() { return cada; },
    /** Desenha agora? `parado`: nada na tela depende de rapidez, 30 por segundo bastam. */
    vez(agora, parado = false) {
      const d = agora - visto; visto = agora; if (d > 3 && d < 60) { ult.push(d); if (ult.length > 23) { tela = Math.min(tela, meio(ult)); ult.length = 0; } }
      if (parado) { if (agora - ultimo < 1000 / 30 - 2) return false; ultimo = agora; return true; }
      if (++conta % cada) return false; ultimo = agora; return true;
    },
    /** A pessoa parou: hora de devolver definição sem que a troca apareça no movimento. */
    pausa() { antes = 0; zera(); if (folga > 8 && escala < teto - 0.04) { folga = 0; escala = Math.min(teto, escala * 1.12); aoMudar(escala); } },
    /** Chamar em todo quadro do navegador, com o relógio dele. */
    mede(agora) {
      const d = agora - antes; antes = agora; if (d <= 0 || d > 400 || travado) return zera();
      l.push(d); soma += d; if (soma < 600 || l.length < 8) return; const m = meio(l), lentos = l.filter((x) => x > tela * 1.5).length / l.length; zera();
      if (m <= tela * 1.3 && lentos < 0.2) { ruins = noChao = 0; folga++; return; }
      folga = 0; if (++ruins < 2 && m < 45) return; ruins = 0;
      // Economia de bateria do Safari trava em 30: tirar definição não muda nada, então devolve e para de mexer.
      if (cortes >= 2 && Math.abs(m - media0) < 1.6 && m > 31 && m < 35.5) { travado = true; escala = 1; return aoMudar(1); }
      if (!cortes) media0 = m; cortes++;
      if (tela < 12 && cada === 1 && escala <= 0.8) { cada = 2; escala = teto = 1; cortes = 0; return aoMudar(1); }
      if (escala <= min + 1e-3) { if (++noChao === 3) rebaixa(); if (noChao > 5 && m > 90) { travado = true; aoDesistir?.(); } return; }
      teto = Math.min(teto, escala * 0.97); escala = Math.max(min, escala * (m > 45 ? 0.68 : m > 30 ? 0.8 : 0.88)); aoMudar(escala);
    },
  };
}
