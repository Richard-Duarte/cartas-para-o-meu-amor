// lab.html?baixo=1&dpr=1 — bancada da página inicial: L.q(p, t, peso) desenha um quadro; L.J é a cena
import { criarJornada } from '../src/components/mundo/jornada.js';
const q = new URLSearchParams(location.search), J = await criarJornada(document.getElementById('c'), { baixo: !!q.get('baixo'), dpr: +(q.get('dpr') || 1) });
window.L = { J, q(p, t = 1, w = 0.5) { J.tamanho(innerWidth, innerHeight); J.quadro(p, t, 0, w); }, tempo(p = 0, n = 40) { const gl = J.R.getContext(), px = new Uint8Array(4); for (let i = 0; i < 4; i++) J.quadro(p, i / 60, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < n; i++) J.quadro(p, i / 60, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return +((performance.now() - a) / n).toFixed(2); } };
if (!q.get('ja')) await J.carregar; if (J.falhou) console.error(J.falhou); await new Promise((r) => setTimeout(r, 300)); L.q(+(q.get('p') || 0)); window.PRONTO = 1;
