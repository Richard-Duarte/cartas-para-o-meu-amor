import { useEffect, useMemo, useRef, useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { EscolheFotos } from "@/components/midia/EscolheFotos";
import EscolheMusica from "@/components/musica/EscolheMusica";
import { LIMITES, type FotoMontagem, type Montagem, type Ritmo } from "@/lib/midia";
import { useMidia } from "@/lib/midia-local";
import { ESTILOS } from "@/lib/montagem/estilos";
import { abreFilme, desenhaQuadro } from "@/lib/montagem/motor";
import { fazRoteiro } from "@/lib/montagem/roteiro";
import { TRILHAS } from "@/lib/trilhas";
import { Projecao } from "./Projecao";
import "@/components/musica/musica.css";
import "@/components/carrossel/carrossel.css";
import "./montagem.css";

type Props = {
  valor: Montagem | null;
  onChange: (montagem: Montagem | null) => void;
  /** Quem escreve e quem recebe, para sugerir o título. */
  nomes: { de: string; para: string };
  onFechar: () => void;
};

type Aba = "fotos" | "estilo" | "textos" | "musica";
const ABAS: { id: Aba; nome: string }[] = [
  { id: "fotos", nome: "Fotos" },
  { id: "estilo", nome: "Estilo" },
  { id: "textos", nome: "Textos" },
  { id: "musica", nome: "Música" },
];
const RITMOS: { id: Ritmo; nome: string }[] = [
  { id: "calmo", nome: "Calmo" },
  { id: "medio", nome: "Médio" },
  { id: "animado", nome: "Animado" },
];

function novo({ de, para }: Props["nomes"]): Montagem {
  const t = TRILHAS[0];
  return {
    v: 1,
    fotos: [],
    estilo: ESTILOS[0].id,
    titulo: (de && para ? `${de} e ${para}` : para ? `Para ${para}` : "Nós dois").slice(0, 40),
    final: "Que venham muitos outros dias com você.",
    ritmo: "calmo",
    som: { fonte: "trilha", id: t.id, titulo: t.nome, autor: t.autor, duracao: t.duracao, inicio: 0, fim: 0 },
  };
}

/** Estúdio do vídeo de fotos: escolher e ordenar fotos, estilo, textos, música e trecho, com prévia. */
export default function MontagemEstudio({ valor, onChange, nomes, onFechar }: Props) {
  const [m, setM] = useState<Montagem>(() => valor ?? novo(nomes));
  const [aba, setAba] = useState<Aba>("fotos");
  const [ativa, setAtiva] = useState<string>();
  const [mostra, setMostra] = useState<{ t: number; vez: number }>();
  const min = LIMITES.fotosMontagem.min;
  const da = m.fotos.length >= min;
  const roteiro = useMemo(() => fazRoteiro(m), [m]);
  const manda = useRef(onChange);
  useEffect(() => {
    manda.current = onChange;
  });
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) primeira.current = false;
    else manda.current(m.fotos.length >= min ? m : null);
  }, [m, min]);
  const muda = (p: Partial<Montagem>) => setM((x) => ({ ...x, ...p }));
  /** Mostra na prévia a cena que está sendo mexida, já com tudo no lugar. */
  const cena = (i: number) => {
    const c = roteiro.cenas[i];
    if (c) setMostra({ t: Math.min(c.fim - 0.75, c.ini + 2.4), vez: Date.now() });
  };
  const foto = m.fotos.find((f) => f.id === ativa);
  return (
    <Folha
      aberta
      onFechar={onFechar}
      titulo="Vídeo de fotos"
      modo="tela"
      className="mont-folha"
      rodape={
        <Pronto
          falta={min - m.fotos.length}
          onTirar={
            valor
              ? () => {
                  onChange(null);
                  onFechar();
                }
              : undefined
          }
        />
      }
    >
      <div className={da ? "mont tem-previa" : "mont"}>
        {da ? (
          <div className="mont-previa">
            <Projecao m={m} mostra={mostra} />
          </div>
        ) : null}
        <div className="mont-lado">
          {da ? (
            <div className="musica-abas mont-abas" role="tablist" aria-label="Partes do vídeo">
              {ABAS.map((a) => (
                <button key={a.id} type="button" role="tab" id={`mont-aba-${a.id}`} aria-selected={aba === a.id} aria-controls="mont-painel" onClick={() => setAba(a.id)}>
                  {a.nome}
                </button>
              ))}
            </div>
          ) : (
            <p className="mont-dica">Escolha as fotos na ordem da história de vocês. Depois é só segurar e arrastar para trocar de lugar.</p>
          )}
          <div id="mont-painel" role={da ? "tabpanel" : undefined} aria-labelledby={da ? `mont-aba-${aba}` : undefined}>
            {!da || aba === "fotos" ? (
              <>
                {da && foto ? (
                  <Ajuste
                    key={foto.id}
                    foto={foto}
                    onChange={(p) => {
                      muda({ fotos: m.fotos.map((f) => (f.id === foto.id ? { ...f, ...p } : f)) });
                      cena(m.fotos.indexOf(foto) + 1);
                    }}
                  />
                ) : null}
                <EscolheFotos
                  fotos={m.fotos}
                  onChange={(fotos) => muda({ fotos })}
                  {...LIMITES.fotosMontagem}
                  ativa={ativa}
                  onAtiva={(id) => {
                    setAtiva(id === ativa ? undefined : id);
                    cena(m.fotos.findIndex((f) => f.id === id) + 1);
                  }}
                />
                {da && !foto ? <p className="mont-dica">Toque numa foto para escrever uma legenda ou acertar o enquadramento.</p> : null}
              </>
            ) : null}
            {da && aba === "estilo" ? (
              <div className="mont-estilos">
                {ESTILOS.map((e) => (
                  <button key={e.id} type="button" aria-pressed={e.id === m.estilo} onClick={() => (muda({ estilo: e.id }), cena(1))}>
                    <Amostra m={m} estilo={e.id} />
                    <b>{e.nome}</b>
                    <span>{e.dica}</span>
                  </button>
                ))}
                <fieldset className="mont-ritmo">
                  <legend>Ritmo</legend>
                  <div className="carr-tempos">
                    {RITMOS.map((r) => (
                      <button key={r.id} type="button" aria-pressed={m.ritmo === r.id} onClick={() => muda({ ritmo: r.id })}>
                        {r.nome}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            ) : null}
            {da && aba === "textos" ? (
              <div className="musica-bloco">
                <label className="musica-campo">
                  Título, na abertura
                  <input value={m.titulo} maxLength={40} onFocus={() => cena(0)} onChange={(e) => (muda({ titulo: e.target.value }), cena(0))} />
                </label>
                <label className="musica-campo">
                  Frase do final
                  <input value={m.final} maxLength={80} onFocus={() => cena(roteiro.cenas.length - 1)} onChange={(e) => (muda({ final: e.target.value }), cena(roteiro.cenas.length - 1))} />
                </label>
              </div>
            ) : null}
            {da && aba === "musica" ? <EscolheMusica valor={m.som} onChange={(som) => muda({ som })} contexto="montagem" duracaoAlvo={Math.round(roteiro.total)} /> : null}
          </div>
        </div>
      </div>
    </Folha>
  );
}

/** Um quadro de verdade do estilo, com a primeira foto da pessoa. */
function Amostra({ m, estilo }: { m: Montagem; estilo: string }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const chave = m.fotos
    .slice(0, 3)
    .map((f) => f.id)
    .join();
  useEffect(() => {
    const g = tela.current?.getContext("2d");
    if (!g) return;
    let vivo = true;
    const curto: Montagem = { ...m, estilo, fotos: m.fotos.slice(0, 3), som: null, ritmo: "calmo" };
    void abreFilme(curto, 1200).then((f) => vivo && desenhaQuadro(g, 216, 384, f, f.r.cenas[1].ini + 1.7));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, estilo]);
  return <canvas ref={tela} width={216} height={384} aria-hidden="true" />;
}

function Ajuste({ foto, onChange }: { foto: FotoMontagem; onChange: (p: Partial<FotoMontagem>) => void }) {
  const { url } = useMidia(foto.id);
  const [x, y] = foto.foco ?? [0.5, 0.38];
  const poe = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const n = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
    onChange({ foco: [n((e.clientX - r.left) / r.width), n((e.clientY - r.top) / r.height)] });
  };
  return (
    <div className="mont-ajuste">
      <div
        className="mont-foco"
        role="application"
        aria-label="Ponto que nunca é cortado. Use as setas para mover."
        tabIndex={0}
        data-nao-arrasta=""
        style={{ aspectRatio: foto.w / foto.h }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          poe(e);
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && poe(e)}
        onKeyDown={(e) => {
          const d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key];
          if (!d) return;
          e.preventDefault();
          onChange({ foco: [Math.min(1, Math.max(0, x + d[0])), Math.min(1, Math.max(0, y + d[1]))] });
        }}
      >
        {url ? <img src={url} alt="" draggable={false} /> : null}
        <i style={{ left: `${x * 100}%`, top: `${y * 100}%` }} aria-hidden="true" />
      </div>
      <div className="mont-ajuste-lado">
        <p className="mont-dica">Arraste o círculo para o rosto. Essa parte nunca é cortada.</p>
        <label className="musica-campo">
          Legenda
          <input value={foto.legenda ?? ""} maxLength={60} placeholder="Nosso primeiro dia" onChange={(e) => onChange({ legenda: e.target.value || undefined })} />
        </label>
      </div>
    </div>
  );
}

function Pronto({ falta, onTirar }: { falta: number; onTirar?: () => void }) {
  const fechar = useFecharFolha();
  return (
    <div className="mont-pe">
      {onTirar ? (
        <button type="button" className="musica-tira" onClick={onTirar}>
          Tirar o vídeo
        </button>
      ) : null}
      <button type="button" disabled={falta > 0} className="min-h-12 grow rounded-full bg-rosa-botao px-8 text-paper disabled:opacity-60" onClick={() => fechar()}>
        {falta > 0 ? (falta === 1 ? "Escolha mais uma foto" : `Escolha pelo menos ${falta} fotos`) : "Pronto"}
      </button>
    </div>
  );
}
