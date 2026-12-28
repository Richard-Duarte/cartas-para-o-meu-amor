"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent } from "react";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { bilhete, Selo, type IdCapitulo } from "@/components/home/Bilhetes";
import { CAPS, conduzJornada } from "@/components/home/conduz-jornada";
import { CAUDA, TELAS } from "@/components/mundo/compasso.js";
import { formatMoney } from "@/lib/cart";
import { getMessenger, MESSENGERS } from "@/lib/messengers";

const foto = (id: string, em: "d" | "m") => `/jornada/${id}-${em}.webp`;
const nomeParada = (id: IdCapitulo) => (id === "inicio" ? "Começo" : id === "fim" ? "Chegada" : getMessenger(id).name);

/**
 * "Do céu à terra": a viagem da carta conduzida pela rolagem.
 * Três camadas: quadros parados (sempre), a cena 3D por cima quando fica pronta, e os textos, que são HTML de verdade.
 * Quem lê a rolagem e move tudo isso é conduz-jornada.ts; aqui fica só o que é página.
 */
export function JornadaCeuTerra() {
  const raiz = useRef<HTMLElement>(null);
  const viagem = useRef<ReturnType<typeof conduzJornada> | null>(null);
  const [parada, setParada] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setParada(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (parada || !raiz.current) return;
    const v = conduzJornada(raiz.current);
    viagem.current = v;
    return () => {
      viagem.current = null;
      v.desliga();
    };
  }, [parada]);

  const irPara = useCallback((id: IdCapitulo) => {
    if (viagem.current) viagem.current.irPara(id);
    else document.getElementById(`parada-${id}`)?.scrollIntoView({ block: "start" });
  }, []);

  function pular(e: MouseEvent) {
    e.preventDefault();
    const alvo = document.getElementById("mensageiros");
    if (!alvo) return;
    alvo.scrollIntoView({ block: "start", behavior: "instant" });
    alvo.setAttribute("tabindex", "-1");
    alvo.focus({ preventScroll: true });
  }

  return (
    <section ref={raiz} key={parada ? "parada" : "viva"} className={parada ? "jornada is-parada" : "jornada"} style={{ "--telas": TELAS + CAUDA } as CSSProperties} aria-label="A viagem da carta, do céu à terra">
      <div className="jornada-palco">
        <div className="jornada-tela" aria-hidden="true">
          {CAPS.map((c, i) => (
            <picture key={c.id} className="jornada-foto" data-lado={i ? "depois" : "aqui"}>
              <source media="(max-aspect-ratio: 1/1)" srcSet={foto(c.id, "m")} />
              <img src={foto(c.id, "d")} alt="" loading={i ? "lazy" : "eager"} fetchPriority={i ? "low" : "high"} decoding="async" />
            </picture>
          ))}
          <div className="jornada-bruma" />
        </div>

        {CAPS.map((c, i) => {
          // Quem navega pelo teclado leva a viagem junto: focar um botão escondido rola até o trecho dele.
          const foco = (e: FocusEvent<HTMLElement>) => {
            if (!parada && !e.currentTarget.hasAttribute("data-aberto")) irPara(c.id);
          };
          const lugar = { "--k": i } as CSSProperties;
          const fig = parada ? (
            <picture className="parada-foto">
              <source media="(max-width: 767px)" srcSet={foto(c.id, "d")} />
              <img src={foto(c.id, "d")} alt="" loading={c.id === "inicio" ? "eager" : "lazy"} />
            </picture>
          ) : null;
          if (c.id === "inicio")
            return (
              <div key={c.id} id="parada-inicio" className="trecho trecho-inicio" style={lugar} data-aberto="" onFocus={foco}>
                {fig}
                <div className="abertura">
                  <h1>Carta para o meu amor</h1>
                  <p>Você escreve uma carta. Um bicho leva. Quem você ama acompanha no mapa até ela chegar.</p>
                  <p className="abertura-preco">A partir de {formatMoney(Math.min(...MESSENGERS.map((m) => m.basePriceBrl)))}</p>
                  <div className="abertura-acoes">
                    <MagneticButton to="/escrever">Escrever minha carta</MagneticButton>
                    <a className="abertura-demo" href="/acompanhar/demo">Ver uma carta a caminho</a>
                  </div>
                </div>
                <a className="jornada-pular" href="#mensageiros" onClick={pular}>
                  Pular a viagem
                </a>
              </div>
            );
          if (c.id === "terra")
            return (
              <div key={c.id} className="trecho trecho-centro" style={lugar}>
                {fig}
                <p className="frase">Nem toda carta tem pressa.</p>
              </div>
            );
          const b = bilhete(c.id, irPara);
          return (
            <article key={c.id} id={`parada-${c.id}`} className={`trecho trecho-${c.texto} trecho-${c.id}`} style={lugar} onFocus={foco}>
              {fig}
              <div className="bilhete">
                {b.selo ? <Selo id={b.selo} /> : null}
                <h2>{b.titulo}</h2>
                <p className="bilhete-texto">{b.texto}</p>
                {b.extra ? <div className="bilhete-extra">{b.extra}</div> : null}
              </div>
            </article>
          );
        })}

        {parada ? null : (
          <div className="jornada-frente">
            <nav className="trilho" aria-label="Paradas da viagem">
              <ol>
                {CAPS.map((c, i) =>
                  c.id === "terra" ? null : (
                    <li key={c.id} style={{ "--k": i, "--p": c.id === "fim" ? 1 : c.id === "inicio" ? 0 : (c.de + c.ate) / 2 } as CSSProperties}>
                      <button type="button" data-parada={c.id} onClick={() => irPara(c.id)} aria-current={i ? undefined : "step"}>
                        <span>{nomeParada(c.id)}</span>
                      </button>
                    </li>
                  ),
                )}
              </ol>
              <i className="trilho-fio" aria-hidden="true" />
            </nav>
            <div className="jornada-barra" aria-hidden="true">
              <i />
            </div>
            <div className="jornada-veu" aria-hidden="true" />
          </div>
        )}
      </div>
    </section>
  );
}
