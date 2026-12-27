import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { moveTrecho, puxaBorda, relogio, tempoFalado, vistaDaRegua, type Trecho } from "@/lib/som/trecho";
import { toque } from "@/lib/toque";

type Parte = "inicio" | "fim" | "janela";
type Props = {
  trecho: Trecho;
  duracao: number;
  /** Desenho da música, de 0 a 1. Sem ele (YouTube) a régua mostra só o tempo. */
  picos?: number[];
  max?: number;
  /** Enquanto o dedo mexe. */
  onMexer: (t: Trecho) => void;
  /** Soltou: hora de ouvir. */
  onSoltar: (t: Trecho) => void;
  /** Segundos desde o começo do trecho, para o risco que anda. Negativo = parado. */
  agora: () => number;
};

/** Régua do trecho: a janela desliza sobre a música, as bordas esticam. A faixa de baixo leva longe. */
export function ReguaTrecho({ trecho, duracao, picos, max, onMexer, onSoltar, agora }: Props) {
  const trilho = useRef<HTMLDivElement>(null);
  const mapa = useRef<HTMLDivElement>(null);
  const risco = useRef<HTMLSpanElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const [vista, setVista] = useState(() => vistaDaRegua(trecho, duracao));
  const [pego, setPego] = useState<Parte | "mapa" | null>(null);
  const dedo = useRef<{ x: number; t: Trecho; ultimo: Trecho } | null>(null);
  const [largura, setLargura] = useState(0);

  // A lupa só muda com o dedo fora, para a música não correr debaixo dele. Na faixa de baixo ela acompanha.
  useEffect(() => {
    if (!pego || pego === "mapa") setVista(vistaDaRegua(trecho, duracao));
  }, [trecho, duracao, pego]);

  useLayoutEffect(() => {
    const el = trilho.current;
    if (!el) return;
    const mede = new ResizeObserver(() => setLargura(el.clientWidth));
    mede.observe(el);
    setLargura(el.clientWidth);
    return () => mede.disconnect();
  }, []);

  const escala = largura / Math.max(0.1, vista.ate - vista.de);
  const x1 = (trecho.inicio - vista.de) * escala;
  const x2 = (trecho.fim - vista.de) * escala;

  useEffect(() => {
    const c = tela.current;
    const g = c?.getContext("2d");
    if (!c || !g || !largura) return;
    const dpr = Math.min(3, devicePixelRatio || 1);
    const h = c.clientHeight;
    c.width = Math.round(largura * dpr);
    c.height = Math.round(h * dpr);
    g.scale(dpr, dpr);
    const passo = 5;
    for (let x = 1; x < largura - 2; x += passo) {
      const s = vista.de + (x + 1.5) / escala;
      const dentro = s >= trecho.inicio && s <= trecho.fim;
      let p = 0.06;
      if (picos?.length) {
        const a = Math.floor(((s - passo / escala / 2) / duracao) * picos.length);
        const b = Math.ceil(((s + passo / escala / 2) / duracao) * picos.length);
        p = Math.max(0.06, ...picos.slice(Math.max(0, a), Math.max(a + 1, b)));
      }
      const alto = Math.max(3, p * (h - 14));
      g.fillStyle = dentro ? "#b5304f" : "rgba(26,20,16,.26)";
      g.beginPath();
      g.roundRect?.(x, (h - alto) / 2, 3, alto, 1.5);
      if (!g.roundRect) g.rect(x, (h - alto) / 2, 3, alto);
      g.fill();
    }
  }, [picos, vista, largura, escala, trecho, duracao]);

  useEffect(() => {
    let q = 0;
    const anda = () => {
      const s = agora();
      const el = risco.current;
      if (el) {
        el.style.opacity = s >= 0 && !dedo.current ? "1" : "0";
        el.style.transform = `translateX(${Math.min(x2, x1 + Math.max(0, s) * escala)}px)`;
      }
      q = requestAnimationFrame(anda);
    };
    q = requestAnimationFrame(anda);
    return () => cancelAnimationFrame(q);
  }, [agora, x1, x2, escala]);

  const muda = (parte: Parte, t: Trecho, para: number) => (parte === "janela" ? moveTrecho(t, para, duracao) : puxaBorda(t, parte, para, duracao, { max }));
  const de = (parte: Parte, t: Trecho) => (parte === "fim" ? t.fim : t.inicio);

  const pega = (parte: Parte | "mapa") => (e: PointerEvent<HTMLElement>) => {
    if (e.button) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dedo.current = { x: e.clientX, t: trecho, ultimo: trecho };
    setPego(parte);
    toque();
    if (parte === "mapa") arrasta(parte)(e);
  };
  const arrasta = (parte: Parte | "mapa") => (e: PointerEvent<HTMLElement>) => {
    const d = dedo.current;
    if (!d) return;
    let t: Trecho;
    if (parte === "mapa") {
      const r = mapa.current!.getBoundingClientRect();
      const meio = ((e.clientX - r.left) / r.width) * duracao;
      t = moveTrecho(d.t, meio - (d.t.fim - d.t.inicio) / 2, duracao);
    } else {
      const s = Math.min(vista.ate, Math.max(vista.de, de(parte, d.t) + (e.clientX - d.x) / escala));
      t = muda(parte, d.t, parte === "janela" ? Math.min(s, vista.ate - (d.t.fim - d.t.inicio)) : s);
    }
    if (t.inicio === d.ultimo.inicio && t.fim === d.ultimo.fim) return;
    d.ultimo = t;
    onMexer(t);
  };
  const solta = () => {
    const d = dedo.current;
    if (!d) return;
    dedo.current = null;
    setPego(null);
    onSoltar(d.ultimo);
  };
  const dedos = (parte: Parte | "mapa") => ({ onPointerDown: pega(parte), onPointerMove: arrasta(parte), onPointerUp: solta, onPointerCancel: solta });

  const teclas = (parte: Parte) => (e: KeyboardEvent) => {
    const passo = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    const para = e.key === "Home" ? 0 : e.key === "End" ? duracao : passo ? de(parte, trecho) + passo : null;
    if (para === null) return;
    e.preventDefault();
    const t = muda(parte, trecho, para);
    onMexer(t);
    onSoltar(t);
  };
  const slider = (parte: Parte, nome: string) => ({
    type: "button" as const,
    role: "slider",
    "aria-label": nome,
    "aria-valuemin": 0,
    "aria-valuemax": Math.round(duracao),
    "aria-valuenow": Math.round(de(parte, trecho)),
    "aria-valuetext": parte === "janela" ? `de ${tempoFalado(trecho.inicio)} até ${tempoFalado(trecho.fim)}` : tempoFalado(de(parte, trecho)),
    onKeyDown: teclas(parte),
    ...dedos(parte),
  });

  const cabeToda = vista.ate - vista.de >= duracao - 0.1;
  return (
    <div className="regua" data-nao-arrasta>
      <div className="regua-trilho" ref={trilho} data-pego={pego ?? undefined}>
        <canvas ref={tela} aria-hidden="true" />
        <button {...slider("janela", "Mover o trecho")} className="regua-janela" style={{ transform: `translateX(${x1}px)`, width: Math.max(0, x2 - x1) }} />
        <span className="regua-risco" ref={risco} aria-hidden="true" />
        <button {...slider("inicio", "Começo do trecho")} className="regua-alca" style={{ transform: `translateX(${x1}px)` }} />
        <button {...slider("fim", "Fim do trecho")} className="regua-alca is-fim" style={{ transform: `translateX(${x2}px)` }} />
      </div>
      <div className="regua-tempos" aria-hidden="true">
        <span>{relogio(vista.de)}</span>
        <span>{relogio(vista.ate)}</span>
      </div>
      {cabeToda ? null : (
        <div className="regua-mapa" ref={mapa} {...dedos("mapa")} title="A música inteira">
          <span style={{ left: `${(trecho.inicio / duracao) * 100}%`, width: `${((trecho.fim - trecho.inicio) / duracao) * 100}%` }} />
        </div>
      )}
    </div>
  );
}
