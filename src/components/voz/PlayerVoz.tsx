import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as Toque } from "react";
import type { Voz } from "@/lib/pages";
import { toque } from "@/lib/toque";
import { useRecado } from "@/lib/voz/ouvir";
import { LAPIS, pecasDoSelo, pecasDoTempo, relogio, SINAL, TINTA, tira, type Peca } from "./desenho";
import "./player-voz.css";

type Props = {
  voz: Voz;
  /** No editor: só o desenho; o toque é da caixa. */
  editando?: boolean;
  /** Som ainda não guardado (prévia do gravador). */
  url?: string;
};

const falada = (s: number) => {
  const t = Math.round(s);
  const m = Math.floor(t / 60);
  const resto = `${t % 60} ${t % 60 === 1 ? "segundo" : "segundos"}`;
  return m ? `${m} ${m === 1 ? "minuto" : "minutos"}${t % 60 ? ` e ${resto}` : ""}` : resto;
};
const selo = pecasDoSelo();

export default function PlayerVoz({ voz, editando = false, url }: Props) {
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);
  const cheia = useRef<SVGRectElement>(null);
  const halo = useRef<HTMLSpanElement>(null);
  const trilho = useRef<HTMLDivElement>(null);
  const [razao, setRazao] = useState(864 / 176);
  const [agora, setAgora] = useState(0);
  const [arrasta, setArrasta] = useState(false);
  const [acima, setAcima] = useState(false);
  const { estado, velocidade, tocar, pausar, irPara, tempo, duracao, acelerar } = useRecado(voz, url, !editando);

  useLayoutEffect(() => {
    const pai = caixa.current?.parentElement;
    if (!pai) return;
    const mede = () => {
      const r = pai.clientWidth / (pai.clientHeight || 1);
      // Crescer sem deformar não redesenha: o SVG acompanha sozinho.
      if (r > 0) setRazao((antes) => (Math.abs(antes / r - 1) > 0.02 ? r : antes));
    };
    mede();
    const ob = new ResizeObserver(mede);
    ob.observe(pai);
    return () => ob.disconnect();
  }, []);

  const t = useMemo(() => tira(voz.picos, razao), [voz.picos, razao]);
  const { x0, x1 } = t.onda;

  const mostra = (s: number) => {
    const parte = Math.min(1, s / (duracao() || 1));
    cheia.current?.setAttribute("width", String((x1 - x0) * parte));
    setAgora(Math.floor(s));
  };
  useEffect(() => {
    if (arrasta) return;
    mostra(tempo());
    if (estado !== "tocando") return void halo.current?.style.removeProperty("scale");
    const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let quadro = 0;
    let volume = 0;
    const anda = () => {
      const s = tempo();
      mostra(s);
      // A cera respira com a voz.
      const p = voz.picos[Math.floor((s / (duracao() || 1)) * voz.picos.length)] ?? 0;
      volume += (p / 100 - volume) * 0.12;
      if (!calma && halo.current) halo.current.style.scale = (1.04 + volume * 0.2).toFixed(3);
      quadro = requestAnimationFrame(anda);
    };
    quadro = requestAnimationFrame(anda);
    return () => cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, arrasta, t]);

  const ativo = estado === "tocando" || estado === "carregando" || estado === "pausado";
  // Perto do pé da folha a etiqueta de velocidade sobe, para não ser cortada.
  useEffect(() => {
    const el = caixa.current;
    const folha = el?.closest(".letter-sheet");
    if (ativo && el && folha) setAcima(folha.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom < 22);
  }, [ativo]);

  const tocando = estado === "tocando" || estado === "carregando";
  const alterna = () => {
    toque();
    if (tocando) pausar();
    else tocar();
  };

  /** Onde o dedo está na onda (0 a 1), mesmo com a tira girada: projeta no eixo entre as duas pontas. */
  function parteEm(e: { clientX: number; clientY: number }) {
    const [a, b] = [...trilho.current!.querySelectorAll("i")].map((i) => i.getBoundingClientRect());
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return Math.min(1, Math.max(0, ((e.clientX - a.x) * dx + (e.clientY - a.y) * dy) / (dx * dx + dy * dy || 1)));
  }
  const dedo = useRef<{ x: number; y: number; moveu: boolean } | null>(null);
  const desce = (e: Toque<HTMLDivElement>) => {
    if (e.button || !e.isPrimary) return;
    dedo.current = { x: e.clientX, y: e.clientY, moveu: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const anda = (e: Toque<HTMLDivElement>) => {
    const d = dedo.current;
    if (!d) return;
    if (!d.moveu && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.moveu = true;
    setArrasta(true);
    mostra(parteEm(e) * duracao());
  };
  const solta = (e: Toque<HTMLDivElement>) => {
    const d = dedo.current;
    dedo.current = null;
    setArrasta(false);
    if (!d || e.type === "pointercancel") return;
    // Tira parada: um toque em qualquer lugar toca do começo. Só ouvindo é que ele escolhe o ponto.
    if (!d.moveu && !ativo) return alterna();
    irPara(parteEm(e) * duracao());
  };

  const desenho = (
    <svg viewBox={`0 0 ${t.W} 100`} aria-hidden="true">
      <Pecas pecas={t.fundo} id={`${id}f`} />
      <g className="voz-tracos" fill="none" strokeLinecap="round" strokeWidth={t.onda.traco}>
        <path d={t.onda.d} stroke={LAPIS} />
        {editando ? null : (
          <>
            <clipPath id={`${id}c`}>
              <rect ref={cheia} x={x0} y="0" width="0" height="100" />
            </clipPath>
            <path d={t.onda.d} stroke={TINTA} clipPath={`url(#${id}c)`} />
          </>
        )}
      </g>
      <g className="voz-tempo">
        <Pecas pecas={pecasDoTempo(ativo || arrasta ? agora : voz.s, t.fimDoTempo)} id={`${id}t`} />
      </g>
      <g className="voz-selo">
        <Pecas pecas={selo} id={`${id}s`} />
        <path className="voz-sinal is-tocar" d={SINAL.tocar} fill={SINAL.cor} />
        {editando ? null : (
          <>
            <path className="voz-sinal is-pausar" d={SINAL.pausar} fill={SINAL.cor} />
            <path className="voz-sinal is-denovo" d={SINAL.deNovo} fill="none" stroke={SINAL.cor} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </g>
    </svg>
  );
  const nome = `Recado de voz, ${falada(voz.s)}`;
  const estilo = { "--razao": t.W / 100, "--onda-de": `${x0}cqh`, "--onda-larga": `${x1 - x0}cqh` } as CSSProperties;

  if (editando)
    return (
      <div ref={caixa} className="voz is-editando" role="img" aria-label={nome} style={estilo}>
        {desenho}
      </div>
    );
  return (
    <div ref={caixa} className="voz" role="group" aria-label={nome} data-estado={estado} style={estilo}>
      <span ref={halo} className="voz-halo" aria-hidden="true" />
      {desenho}
      <div ref={trilho} className="voz-trilho" data-nao-arrasta="" onPointerDown={desce} onPointerMove={anda} onPointerUp={solta} onPointerCancel={solta}>
        <i />
        <i />
      </div>
      <button type="button" className="voz-toca" aria-label={estado === "erro" ? "Tentar abrir o recado de novo" : tocando ? "Pausar o recado" : `Ouvir o recado de voz, ${falada(voz.s)}`} aria-busy={estado === "carregando"} onClick={alterna}>
        <span className="voz-gira" aria-hidden="true" />
      </button>
      <input
        className="voz-faixa"
        type="range"
        min={0}
        max={Math.max(1, Math.round(voz.s))}
        step={1}
        value={Math.min(agora, Math.round(voz.s))}
        aria-label="Posição no recado"
        aria-valuetext={`${relogio(agora)} de ${relogio(voz.s)}`}
        onChange={(e) => {
          irPara(Number(e.target.value));
          mostra(Number(e.target.value));
        }}
      />
      <button type="button" className={acima ? "voz-passo is-acima" : "voz-passo"} aria-label={`Velocidade ${String(velocidade).replace(".", ",")} vezes. Tocar para mudar.`} onClick={acelerar}>
        <span>{String(velocidade).replace(".", ",")}×</span>
      </button>
      {estado === "erro" ? (
        <button type="button" className="voz-erro" role="alert" onClick={alterna}>
          Não abriu. Tentar de novo
        </button>
      ) : null}
    </div>
  );
}

function Pecas({ pecas, id }: { pecas: Peca[]; id: string }) {
  return pecas.map((p, i) => {
    let tinta: string;
    let degrade = null;
    if (typeof p.cor === "string") tinta = p.cor;
    else {
      const { de, ate, raio, cores } = p.cor;
      tinta = `url(#${id}${i})`;
      const paradas = cores.map(([onde, cor]) => <stop key={onde} offset={onde} stopColor={cor} />);
      degrade = ate ? (
        <linearGradient id={`${id}${i}`} gradientUnits="userSpaceOnUse" x1={de[0]} y1={de[1]} x2={ate[0]} y2={ate[1]}>
          {paradas}
        </linearGradient>
      ) : (
        <radialGradient id={`${id}${i}`} gradientUnits="userSpaceOnUse" cx={de[0]} cy={de[1]} r={raio}>
          {paradas}
        </radialGradient>
      );
    }
    return (
      <g key={i} opacity={p.alfa}>
        {degrade}
        <path d={p.d} transform={p.k ? `translate(${p.x} ${p.y}) scale(${p.k})` : undefined} {...(p.traco ? { fill: "none", stroke: tinta, strokeWidth: p.traco } : { fill: tinta })} />
      </g>
    );
  });
}
