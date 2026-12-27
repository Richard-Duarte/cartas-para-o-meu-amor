import { useEffect, useRef } from "react";
import { LAPIS, TINTA } from "./desenho";

const CADA = 75; // ms por barra
const PASSO = 5; // px de uma barra à outra
const PENA = 0.74; // onde a voz é "escrita" na linha

/** A linha da carta sendo escrita pela voz: a barra na pena responde na hora, as antigas correm para a esquerda. */
export function OndaAoVivo({ nivel, gravando }: { nivel: () => number; gravando: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const barras = useRef<number[]>([]);
  useEffect(() => {
    const c = tela.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let quadro = 0;
    let L = 0;
    let A = 0;
    let ultima = performance.now();
    let maior = 0;
    let viva = 0;
    const barra = (x: number, v: number) => {
      const h = Math.max(1, v * (A - 10)) / 2;
      g.beginPath();
      g.moveTo(x, A / 2 - h);
      g.lineTo(x, A / 2 + h);
      g.stroke();
    };
    const pinta = (anda: number) => {
      const lista = barras.current;
      const pena = Math.round(L * PENA);
      g.clearRect(0, 0, L, A);
      g.lineCap = "round";
      g.fillStyle = "rgba(152, 129, 118, 0.5)";
      for (let x = lista.length || gravando ? pena + 10 : 4; x < L; x += 8) g.fillRect(x, A / 2 - 1, 2.5, 2);
      g.lineWidth = 3;
      g.strokeStyle = gravando ? TINTA : LAPIS;
      // Quem pede menos movimento vê a linha encher parada e virar a página de vez em quando.
      const cabem = Math.floor(pena / PASSO);
      if (calma) {
        const de = Math.floor(lista.length / cabem) * cabem;
        for (let i = de; i < lista.length; i++) barra((i - de + 1) * PASSO, lista[i]);
        return;
      }
      for (let i = lista.length - 1, x = pena - PASSO * anda; i >= 0 && x > -4; i--, x -= PASSO) barra(x, lista[i]);
      if (gravando) barra(pena, viva);
    };
    const passo = () => {
      const agora = performance.now();
      const v = nivel() ** 1.6;
      viva += (v - viva) * (v > viva ? 0.6 : 0.25);
      maior = Math.max(maior, v);
      const antes = barras.current.length;
      while (agora - ultima >= CADA) {
        barras.current.push(maior);
        maior = v;
        ultima += CADA;
        if (agora - ultima > 2000) ultima = agora;
      }
      if (!calma || barras.current.length !== antes) pinta((agora - ultima) / CADA);
      quadro = requestAnimationFrame(passo);
    };
    const mede = () => {
      L = c.clientWidth;
      A = c.clientHeight;
      const k = Math.min(3, devicePixelRatio || 1);
      c.width = L * k;
      c.height = A * k;
      g.setTransform(k, 0, 0, k, 0, 0);
      pinta(0);
    };
    const ob = new ResizeObserver(mede);
    ob.observe(c);
    mede();
    if (gravando) quadro = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(quadro);
      ob.disconnect();
    };
  }, [nivel, gravando]);
  return <canvas ref={tela} className="gv-onda" aria-hidden="true" />;
}
