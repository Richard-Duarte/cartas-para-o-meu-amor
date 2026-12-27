import { useEffect, useMemo, useRef, useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { EscolheFotos } from "@/components/midia/EscolheFotos";
import { LIMITES } from "@/lib/midia";
import { urlDaMidia } from "@/lib/midia-local";
import type { Carrossel as Dados } from "@/lib/pages";
import { toque } from "@/lib/toque";
import { cn } from "@/lib/utils";
import { EXEMPLOS } from "./arte";
import Carrossel from "./Carrossel";
import { getLayout, LAYOUTS } from "./layouts";
import "./estudio.css";

type Props = {
  aberto: boolean;
  /** Editando um que já está na folha; vazio = carrossel novo. */
  valor?: Dados;
  onFechar: () => void;
  onPronto: (carrossel: Dados) => void;
};

const TEMPOS = [3, 5, 10] as const;
const { min, max } = LIMITES.fotosCarrossel;
const DE_EXEMPLO = Object.fromEntries(EXEMPLOS.map((e) => [e.id, e.src]));
/** Carrossel novo fechado sem querer: as escolhas voltam ao abrir de novo. */
let guardado: Dados | null = null;

/** Escolher fotos, layout e tempo de cada foto, com o resultado vivo em cima do papel da carta. */
export default function CarrosselEstudio({ aberto, valor, onFechar, onPronto }: Props) {
  const [c, setC] = useState<Dados>(() => valor ?? guardado ?? { fotos: [], layout: LAYOUTS[0].id, segundos: 5 });
  const [foto, setFoto] = useState<string>();
  const [trocou, setTrocou] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const papel = usePapel();
  const pequenas = usePequenas(c.fotos);
  const tem = c.fotos.length >= min;
  const layout = getLayout(c.layout);
  // Antes de escolher, o estúdio se mexe com fotos de exemplo.
  const mostra = useMemo<Dados>(() => ({ ...c, fotos: tem ? c.fotos : EXEMPLOS.map(({ id, w, h }) => ({ id, w, h })) }), [c, tem]);
  useEffect(() => {
    if (!valor) guardado = c.fotos.length ? c : null;
  }, [c, valor]);

  const muda = (parte: Partial<Dados>) => setC((x) => ({ ...x, ...parte }));
  const pronto = () => {
    guardado = null;
    onPronto(c);
  };
  return (
    <Folha
      aberta={aberto}
      onFechar={onFechar}
      titulo="Carrossel de fotos"
      modo="tela"
      className="carr-estudio"
      rodape={<Pronto pode={tem} nome={valor ? "Salvar" : "Colocar na carta"} falta={c.fotos.length ? "Escolha mais uma foto" : "Escolher fotos"} onPronto={pronto} onEscolher={() => caixa.current?.querySelector<HTMLInputElement>("input[type=file]")?.click()} />}
    >
      <div ref={caixa} className="estudio-grade">
        <div className="estudio-previa" data-nao-arrasta="" style={papel}>
          <div className="estudio-folha" style={{ aspectRatio: layout.proporcao, "--proporcao": layout.proporcao } as React.CSSProperties}>
            <Carrossel key={layout.id} carrossel={mostra} fontes={tem ? undefined : DE_EXEMPLO} primeira={trocou ? 900 : undefined} foto={foto} />
          </div>
          {tem ? null : <span className="estudio-exemplo">Exemplo</span>}
        </div>
        <div className="estudio-ajustes">
          <section>
            <div className="estudio-linha">
              <h3 id="estudio-layout">Layout</h3>
              <p>{layout.dica}</p>
            </div>
            <Opcoes className="estudio-layouts" rotulo="estudio-layout" valor={layout.id} opcoes={LAYOUTS.map((l) => l.id)} nome={(id) => getLayout(id).nome} onMuda={(id) => {
              setTrocou(true);
              muda({ layout: id });
            }}>
              {(id, i) => (
                <>
                  <span className="estudio-mini">
                    <span style={{ aspectRatio: getLayout(id).proporcao, "--proporcao": getLayout(id).proporcao } as React.CSSProperties}>
                      <Carrossel mini carrossel={{ ...mostra, layout: id }} fontes={tem ? pequenas : DE_EXEMPLO} intervalo={2600} primeira={700 + i * 230} />
                    </span>
                  </span>
                  {getLayout(id).nome}
                </>
              )}
            </Opcoes>
          </section>
          <section className="estudio-tempo">
            <h3 id="estudio-tempo">Troca a cada</h3>
            <Opcoes className="estudio-segundos" rotulo="estudio-tempo" valor={String(c.segundos)} opcoes={TEMPOS.map(String)} nome={(s) => `${s} segundos`} onMuda={(s) => muda({ segundos: Number(s) as Dados["segundos"] })}>
              {(s) => `${s} s`}
            </Opcoes>
          </section>
          <section>
            <h3>Fotos</h3>
            <EscolheFotos fotos={c.fotos} onChange={(fotos) => muda({ fotos })} min={min} max={max} ativa={foto} onAtiva={setFoto} />
          </section>
        </div>
      </div>
    </Folha>
  );
}

/** Uma escolha entre várias, com as setas do teclado. */
function Opcoes(p: { className: string; rotulo: string; valor: string; opcoes: string[]; nome: (v: string) => string; onMuda: (v: string) => void; children: (v: string, i: number) => React.ReactNode }) {
  const lista = useRef<HTMLDivElement>(null);
  const escolhe = (v: string, foca = false) => {
    if (v !== p.valor) {
      toque();
      p.onMuda(v);
    }
    const el = lista.current?.children[p.opcoes.indexOf(v)] as HTMLElement | undefined;
    if (foca) el?.focus({ preventScroll: true });
    if (el && lista.current) lista.current.scrollTo({ left: el.offsetLeft - (lista.current.clientWidth - el.offsetWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  useEffect(() => {
    const el = lista.current?.querySelector<HTMLElement>("[aria-checked=true]");
    if (el && lista.current) lista.current.scrollLeft = el.offsetLeft - (lista.current.clientWidth - el.offsetWidth) / 2;
  }, []);
  return (
    <div
      ref={lista}
      className={p.className}
      role="radiogroup"
      aria-labelledby={p.rotulo}
      style={{ "--qual": p.opcoes.indexOf(p.valor) } as React.CSSProperties}
      onKeyDown={(e) => {
        const d = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        escolhe(p.opcoes[(p.opcoes.indexOf(p.valor) + d + p.opcoes.length) % p.opcoes.length], true);
      }}
    >
      {p.opcoes.map((v, i) => (
        <button key={v} type="button" role="radio" aria-checked={v === p.valor} aria-label={p.nome(v)} tabIndex={v === p.valor ? 0 : -1} className={cn(v === p.valor && "is-on")} onClick={() => escolhe(v)}>
          {p.children(v, i)}
        </button>
      ))}
    </div>
  );
}

function Pronto(p: { pode: boolean; nome: string; falta: string; onPronto: () => void; onEscolher: () => void }) {
  const fechar = useFecharFolha();
  return (
    <button type="button" className="estudio-pronto" onClick={() => (p.pode ? fechar(p.onPronto) : p.onEscolher())}>
      {p.pode ? p.nome : p.falta}
    </button>
  );
}

/** O papel escolhido na carta, lido da folha aberta no editor logo abaixo. */
function usePapel() {
  const [papel] = useState<React.CSSProperties>(() => {
    const folha = typeof document === "undefined" ? null : document.querySelector(".canva-page");
    if (!folha) return { backgroundImage: "url(/designs/blank-classico.svg)" };
    const { backgroundImage, color } = getComputedStyle(folha);
    return { backgroundImage, color };
  });
  return papel;
}

const feitas = new Map<string, string>();
/** Cópias pequenas das fotos: onze miniaturas se mexendo não podem carregar as fotos inteiras. */
function usePequenas(fotos: Dados["fotos"]) {
  const [prontas, setProntas] = useState<Record<string, string>>(() => Object.fromEntries(feitas));
  const ids = fotos.map((f) => f.id).join();
  useEffect(() => {
    let vivo = true;
    void (async () => {
      for (const id of ids.split(",").filter((x) => x && !feitas.has(x))) {
        try {
          const img = new Image();
          img.src = await urlDaMidia(id);
          await img.decode();
          const k = 260 / Math.max(img.naturalWidth, img.naturalHeight);
          const tela = document.createElement("canvas");
          tela.width = Math.round(img.naturalWidth * k);
          tela.height = Math.round(img.naturalHeight * k);
          const g = tela.getContext("2d")!;
          g.imageSmoothingQuality = "high";
          g.drawImage(img, 0, 0, tela.width, tela.height);
          feitas.set(id, tela.toDataURL("image/jpeg", 0.8));
        } catch {
          /* a miniatura usa a foto inteira */
        }
      }
      if (vivo) setProntas(Object.fromEntries(feitas));
    })();
    return () => {
      vivo = false;
    };
  }, [ids]);
  return prontas;
}
