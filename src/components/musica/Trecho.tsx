import { useRef } from "react";
import { LIMITES } from "@/lib/midia";
import { relogio } from "@/lib/relogio";

type Props = {
  duracao: number;
  inicio: number;
  /** 0 = até o final. */
  fim: number;
  onChange: (inicio: number, fim: number) => void;
  /** Força do som, de 0 a 1. Sem isso (YouTube) aparece só a régua. */
  picos?: number[];
  /** Segundos desde o começo da faixa, para a agulha (vazio = parado). */
  agulha?: number;
  /** Atalho com o tamanho do vídeo de fotos. */
  alvo?: number;
};

/** Escolher o pedaço da música: arraste o meio para andar, as pontas para aumentar ou diminuir. */
export function Trecho({ duracao, inicio, fim, onChange, picos, agulha, alvo }: Props) {
  const area = useRef<HTMLDivElement>(null);
  const pega = useRef<{ parte: "ini" | "fim" | "meio"; x: number; a: number; b: number } | null>(null);
  const b = fim || duracao;
  const barras = picos ?? Array.from({ length: 60 }, (_, i) => (i % 5 ? 0.16 : 0.4));
  const pct = (s: number) => `${(Math.min(duracao, Math.max(0, s)) / duracao) * 100}%`;
  const muda = (x: number, y: number) => {
    const i = Math.round(Math.min(duracao - LIMITES.trecho, Math.max(0, x)) * 10) / 10;
    const f = Math.round(Math.min(duracao, Math.max(i + LIMITES.trecho, y)) * 10) / 10;
    onChange(i, f >= duracao - 0.1 ? 0 : f);
  };
  function desce(e: React.PointerEvent) {
    const r = area.current?.getBoundingClientRect();
    if (!r) return;
    const s = ((e.clientX - r.left) / r.width) * duracao;
    const perto = (26 / r.width) * duracao;
    const di = Math.abs(s - inicio);
    const df = Math.abs(s - b);
    let parte: "ini" | "fim" | "meio" = "meio";
    let [i, f] = [inicio, b];
    if (Math.min(di, df) < perto) parte = di <= df ? "ini" : "fim";
    else if (s < inicio || s > b) {
      // Tocou fora: o trecho vem para cá, do mesmo tamanho.
      const t = b - inicio;
      i = Math.min(duracao - t, Math.max(0, s - t / 2));
      f = i + t;
      muda(i, f);
    }
    pega.current = { parte, x: e.clientX, a: i, b: f };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function anda(e: React.PointerEvent) {
    const p = pega.current;
    const r = area.current?.getBoundingClientRect();
    if (!p || !r) return;
    const d = ((e.clientX - p.x) / r.width) * duracao;
    if (p.parte === "ini") muda(Math.min(p.b - LIMITES.trecho, p.a + d), p.b);
    else if (p.parte === "fim") muda(p.a, p.b + d);
    else {
      const t = p.b - p.a;
      const i = Math.min(duracao - t, Math.max(0, p.a + d));
      muda(i, i + t);
    }
  }
  const tamanhos = [...(alvo && alvo < duracao - 1 ? [{ s: alvo, nome: "Tamanho do vídeo" }] : []), ...[15, 30, 60].filter((s) => s < duracao - 3).map((s) => ({ s, nome: s === 60 ? "1 min" : `${s} s` })), { s: 0, nome: "Inteira" }];
  const atual = b - inicio;
  return (
    <div className="musica-trecho">
      <div className="musica-trecho-onda" ref={area} data-nao-arrasta="" onPointerDown={desce} onPointerMove={anda} onPointerUp={() => (pega.current = null)} onPointerCancel={() => (pega.current = null)}>
        <svg viewBox={`0 0 ${barras.length} 100`} preserveAspectRatio="none" aria-hidden="true">
          {barras.map((p, i) => {
            const t = ((i + 0.5) / barras.length) * duracao;
            const h = Math.max(5, p * 92);
            return <rect key={i} x={i + 0.2} width={0.6} y={50 - h / 2} height={h} rx={0.3} className={t >= inicio && t <= b ? "dentro" : ""} />;
          })}
        </svg>
        <span className="musica-trecho-janela" style={{ left: pct(inicio), right: `calc(100% - ${pct(b)})` }} aria-hidden="true">
          <i />
          <i />
        </span>
        {agulha !== undefined ? <span className="musica-trecho-agulha" style={{ left: pct(agulha) }} aria-hidden="true" /> : null}
        {/* Teclado e leitor de tela: os mesmos dois pontos como controles deslizantes. */}
        <input type="range" className="musica-trecho-tecla" aria-label="Começo do trecho" aria-valuetext={relogio(inicio)} min={0} max={duracao - LIMITES.trecho} step={1} value={inicio} onChange={(e) => muda(Number(e.target.value), Math.max(b, Number(e.target.value) + LIMITES.trecho))} />
        <input type="range" className="musica-trecho-tecla" aria-label="Fim do trecho" aria-valuetext={relogio(b)} min={LIMITES.trecho} max={duracao} step={1} value={b} onChange={(e) => muda(Math.min(inicio, Number(e.target.value) - LIMITES.trecho), Number(e.target.value))} />
      </div>
      <p className="musica-trecho-conta">
        <span>{relogio(inicio)}</span>
        <b>{relogio(atual)} de música</b>
        <span>{relogio(b)}</span>
      </p>
      <div className="musica-trecho-atalhos" role="group" aria-label="Tamanho do trecho">
        {tamanhos.map((t) => {
          const ligado = t.s ? Math.abs(atual - t.s) < 0.6 : !fim && !inicio;
          return (
            <button key={t.nome} type="button" aria-pressed={ligado} onClick={() => (t.s ? muda(Math.min(inicio, duracao - t.s), Math.min(inicio, duracao - t.s) + t.s) : onChange(0, 0))}>
              {t.nome}
            </button>
          );
        })}
      </div>
    </div>
  );
}
