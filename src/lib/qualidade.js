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
/** Definição para uma tela de w x h pontos CSS. */
export function definicao(w, h, escala = 1, n = qualidade()) {
  const [d, teto] = LIMITE[n]; return Math.max(0.5, Math.min(devicePixelRatio || 1, d, Math.sqrt(teto / Math.max(1, w * h))) * escala);
}

/**
 * Compasso dos quadros. Tela de 120 Hz ou mais fica em torno de 60 (não dobra o trabalho); parado, cai para 30.
 * @param {{ aoMudar: (escala: number) => void, min?: number, aoDesistir?: () => void }} o
 */
export function criarRitmo({ aoMudar, min = 0.6, aoDesistir }) {
  let ultimo = 0, visto = 0, tela = 16.7, antes = 0, soma = 0, n = 0, escala = 1, folga = 0, teto = 1, cortes = 0, media0 = 0, travado = false, noChao = 0;
  const zera = () => { soma = n = 0; };
  return {
    get escala() { return escala; },
    /** Desenha agora? `parado`: nada na tela depende de rapidez. */
    vez(agora, parado = false) {
      // `tela` = intervalo real do monitor. Até ~105 Hz desenha todos os quadros; acima disso, mira 60 sem perder o resto do tempo.
      const cru = agora - visto; visto = agora; if (cru > 3 && cru < 60) tela += (cru - tela) * 0.08;
      if (!parado && tela > 9.5) { ultimo = agora; return true; }
      const passo = parado ? 1000 / 30 : 1000 / 60, d = agora - ultimo; if (d < passo - 2) return false;
      ultimo = d > passo * 3 ? agora : agora - Math.min(d - passo > 0 ? d % passo : 0, passo / 2); return true;
    },
    pausa() { antes = 0; zera(); },
    /** Chamar em todo quadro do navegador, com o relógio dele. */
    mede(agora) {
      const d = agora - antes; antes = agora; if (d <= 0 || d > 400 || travado) return zera();
      soma += d; if (++n < 24 && soma < 900) return; const m = soma / n; zera();
      if (m > 21.5) {
        folga = 0;
        // Economia de bateria do Safari trava em 30: tirar definição não muda nada, então devolve e para de mexer.
        if (cortes >= 2 && Math.abs(m - media0) < 1.6 && m > 31 && m < 35.5) { travado = true; escala = 1; return aoMudar(1); }
        if (!cortes) media0 = m; cortes++;
        if (escala <= min + 1e-3) { if (++noChao === 3) rebaixa(); if (noChao > 5 && m > 90) { travado = true; aoDesistir?.(); } return; }
        teto = Math.min(teto, escala * 0.97); escala = Math.max(min, escala * (m > 45 ? 0.68 : m > 30 ? 0.8 : 0.9)); aoMudar(escala);
      } else { noChao = 0; if (m < 18 && ++folga > 14 && escala < teto - 0.04) { folga = 0; escala = Math.min(teto, escala * 1.08); aoMudar(escala); } }
    },
  };
}
