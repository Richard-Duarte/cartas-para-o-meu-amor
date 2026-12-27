import { Image as Foto, Maximize2, Music2, Palette, Pause, Play, Trash2, Type } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { EscolheFotos } from "@/components/midia/EscolheFotos";
import { formatBrl } from "@/lib/cart";
import { extraPrice } from "@/lib/envelopes";
import { LIMITES, type FotoMontagem, type Montagem, type Ritmo } from "@/lib/midia";
import { urlDaMidia, useMidia } from "@/lib/midia-local";
import { Fotos } from "@/lib/montagem/acervo";
import { FOCO_PADRAO } from "@/lib/montagem/fotos";
import { roteiro } from "@/lib/montagem/pinta";
import { acharFoco } from "@/lib/montagem/rostos";
import { FINAIS, montagemPronta, somDoEstilo, titulos } from "@/lib/montagem/sugere";
import { toque } from "@/lib/toque";
import { cn } from "@/lib/utils";
import { Estilos } from "./Estilos";
import { relogio, useVideo } from "./useVideo";
import { VideoTela } from "./VideoTela";
import "./montagem.css";

const EscolheMusica = lazy(() => import("@/components/musica/EscolheMusica"));

type Props = {
  valor: Montagem | null;
  onChange: (montagem: Montagem | null) => void;
  /** Quem escreve e quem recebe, para sugerir o título. */
  nomes: { de: string; para: string };
  onFechar: () => void;
};

const { min, max } = LIMITES.fotosMontagem;
const ABAS = [
  { id: "fotos", nome: "Fotos", Icone: Foto },
  { id: "estilo", nome: "Estilo", Icone: Palette },
  { id: "musica", nome: "Música", Icone: Music2 },
  { id: "textos", nome: "Textos", Icone: Type },
] as const;
type Aba = (typeof ABAS)[number]["id"];
const RITMOS: { id: Ritmo; nome: string }[] = [
  { id: "calmo", nome: "Calmo" },
  { id: "medio", nome: "Médio" },
  { id: "animado", nome: "Animado" },
];

/** Montagem que a pessoa começou e ainda não pôs na carta: fechou sem querer, volta de onde parou. */
let guardada: Montagem | null = null;

/** Estúdio do vídeo de fotos: escolheu as fotos, o vídeo já existe. O resto é gosto. */
export default function MontagemEstudio({ valor, onChange, nomes, onFechar }: Props) {
  const [m, setM] = useState<Montagem>(() => valor ?? guardada ?? montagemPronta([], nomes));
  const [aba, setAba] = useState<Aba>("fotos");
  const somMeu = useRef(Boolean(valor));
  const pode = m.fotos.length >= min;

  useEffect(() => {
    // Só o que ainda não foi para a carta: o vídeo pronto de uma carta não reaparece na próxima.
    guardada = !valor && m.fotos.length ? m : null;
  }, [m, valor]);

  const muda = useCallback((p: Partial<Montagem>) => setM((x) => ({ ...x, ...p })), []);
  const mudaFoto = useCallback((id: string, p: Partial<FotoMontagem>) => setM((x) => ({ ...x, fotos: x.fotos.map((f) => (f.id === id ? { ...f, ...p } : f)) })), []);

  // Cada foto nova é olhada uma vez, para o corte respeitar os rostos.
  const vistas = useRef(new Set<string>());
  useEffect(() => {
    for (const f of m.fotos) {
      if (f.foco || vistas.current.has(f.id)) continue;
      vistas.current.add(f.id);
      void urlDaMidia(f.id)
        .then(acharFoco)
        .then((foco) => foco && setM((x) => ({ ...x, fotos: x.fotos.map((y) => (y.id === f.id && !y.foco ? { ...y, foco } : y)) })))
        .catch(() => undefined);
    }
  }, [m.fotos]);

  function escolheFotos(lista: FotoMontagem[]) {
    // A grade devolve a lista dela; legenda e foco são os daqui.
    setM((x) => ({ ...x, fotos: lista.map((f) => ({ ...f, ...x.fotos.find((y) => y.id === f.id) })) }));
  }

  const preco = formatBrl(extraPrice("montagem", "video"));
  return (
    <Folha
      aberta
      onFechar={onFechar}
      titulo="Vídeo de fotos"
      modo="tela"
      className="me-folha"
      rodape={
        <Pronto
          pode={pode}
          texto={valor ? "Salvar o vídeo" : `Pôr na carta · ${preco}`}
          falta={min - m.fotos.length}
          onPronto={() => {
            guardada = null;
            onChange(m);
          }}
        />
      }
    >
      {pode ? (
        <div className="me">
          <Previa m={m} />
          <div className="me-lado">
            <div className="me-abas" role="tablist" aria-label="Partes do vídeo">
              {ABAS.map(({ id, nome, Icone }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  id={`me-aba-${id}`}
                  aria-selected={aba === id}
                  aria-controls="me-painel"
                  className={cn("me-aba", aba === id && "is-on")}
                  onClick={() => {
                    toque();
                    setAba(id);
                  }}
                >
                  <Icone size={18} aria-hidden="true" />
                  {nome}
                </button>
              ))}
            </div>
            <div className="me-painel" id="me-painel" role="tabpanel" aria-labelledby={`me-aba-${aba}`}>
              {aba === "fotos" ? <PainelFotos m={m} onFotos={escolheFotos} onFoto={mudaFoto} /> : null}
              {aba === "estilo" ? (
                <EstiloComFotos
                  m={m}
                  onEstilo={(estilo) => muda({ estilo, ...(somMeu.current ? {} : { som: somDoEstilo(estilo) }) })}
                  onRitmo={(ritmo) => muda({ ritmo })}
                />
              ) : null}
              {aba === "musica" ? (
                <Suspense fallback={<p className="text-muted">Abrindo…</p>}>
                  <EscolheMusica
                    valor={m.som}
                    contexto="montagem"
                    duracaoAlvo={Math.round(roteiro({ ...m, som: null }).dura)}
                    onChange={(som) => {
                      somMeu.current = true;
                      muda({ som });
                    }}
                  />
                  <p className="me-nota">A música do vídeo já está incluída no preço.</p>
                </Suspense>
              ) : null}
              {aba === "textos" ? <Textos m={m} nomes={nomes} muda={muda} /> : null}
              {valor ? <Tirar onTirar={() => { guardada = null; onChange(null); }} /> : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="me-vazio">
          <p className="me-chamada">Escolha de {min} a {max} fotos. O vídeo se monta sozinho, com música, e abre em tela cheia dentro da carta.</p>
          <EscolheFotos fotos={m.fotos} onChange={escolheFotos} min={min} max={max} />
          <p className="me-nota">Use fotos suas ou que você tem permissão para usar.</p>
        </div>
      )}
    </Folha>
  );
}

function Pronto({ pode, texto, falta, onPronto }: { pode: boolean; texto: string; falta: number; onPronto: () => void }) {
  const fechar = useFecharFolha();
  return (
    <button type="button" disabled={!pode} className="me-pronto" onClick={() => fechar(onPronto)}>
      {pode ? texto : falta === min ? "Escolha as fotos" : `Falta${falta > 1 ? "m" : ""} ${falta} foto${falta > 1 ? "s" : ""}`}
    </button>
  );
}
function Tirar({ onTirar }: { onTirar: () => void }) {
  const fechar = useFecharFolha();
  return (
    <button type="button" className="me-tirar" onClick={() => fechar(onTirar)}>
      <Trash2 size={16} aria-hidden="true" /> Tirar o vídeo da carta
    </button>
  );
}

/** Uma caixa de fotos abertas por estúdio: prévia, estilos e tela cheia usam a mesma. */
let caixaAberta: Fotos | null = null;

function Previa({ m }: { m: Montagem }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const lugar = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLElement>(null);
  const fotos = useRef<Fotos | null>(null);
  const [cheia, setCheia] = useState(false);
  const { dura } = roteiro(m);
  const { video, rodando, estado, aberto, alterna } = useVideo(tela, m, {
    fotos,
    lugar,
    capa: true,
    maxW: 720,
    aoAndar: (t) => barra.current && (barra.current.style.transform = `scaleX(${t / dura})`),
  });
  useEffect(() => {
    caixaAberta = fotos.current;
    return () => {
      caixaAberta = null;
      fotos.current?.solta();
      fotos.current = null;
    };
  }, []);
  const youtube = m.som?.fonte === "youtube";
  return (
    <div className={cn("me-previa", youtube && "com-youtube")}>
      <div className="me-tela">
        <button type="button" className="me-toca" aria-label={rodando ? "Pausar a prévia" : "Tocar a prévia com som"} onClick={alterna}>
          <canvas ref={tela} aria-hidden="true" />
          {!aberto || estado === "esperando" ? <span className="vt-roda" aria-hidden="true" /> : null}
          {aberto && !rodando ? (
            <span className="me-play" aria-hidden="true">
              <Play size={26} fill="currentColor" />
            </span>
          ) : null}
          {rodando ? (
            <span className="me-pausa" aria-hidden="true">
              <Pause size={16} fill="currentColor" />
            </span>
          ) : null}
          <i ref={barra} className="me-barra" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="me-cheia"
          aria-label="Ver em tela cheia"
          disabled={!aberto}
          onClick={() => {
            video.current?.pausar();
            setCheia(true);
          }}
        >
          <Maximize2 size={18} />
        </button>
        <span className="me-dura">{relogio(dura)}</span>
      </div>
      {youtube ? <div className="me-youtube" ref={lugar} /> : null}
      {cheia ? <VideoTela montagem={m} fotos={fotos} onFechar={() => setCheia(false)} /> : null}
    </div>
  );
}

function EstiloComFotos({ m, onEstilo, onRitmo }: { m: Montagem; onEstilo: (id: string) => void; onRitmo: (r: Ritmo) => void }) {
  return (
    <>
      <Estilos montagem={m} fotos={caixaAberta} onEstilo={onEstilo} />
      <h3 className="me-titulo">Ritmo</h3>
      <div className="me-ritmo" role="radiogroup" aria-label="Ritmo do vídeo">
        {RITMOS.map((r) => (
          <button key={r.id} type="button" role="radio" aria-checked={m.ritmo === r.id} className={cn(m.ritmo === r.id && "is-on")} onClick={() => onRitmo(r.id)}>
            {r.nome}
          </button>
        ))}
      </div>
    </>
  );
}

function PainelFotos({ m, onFotos, onFoto }: { m: Montagem; onFotos: (f: FotoMontagem[]) => void; onFoto: (id: string, p: Partial<FotoMontagem>) => void }) {
  const [ativa, setAtiva] = useState<string>();
  const foto = m.fotos.find((f) => f.id === ativa);
  return (
    <>
      <EscolheFotos fotos={m.fotos} onChange={onFotos} min={min} max={max} ativa={ativa} onAtiva={(id) => setAtiva((x) => (x === id ? undefined : id))} />
      {foto ? <Ajuste key={foto.id} foto={foto} primeira={m.fotos[0].id === foto.id} onFoto={onFoto} /> : <p className="me-nota">Toque numa foto para pôr uma legenda ou marcar o rosto. Segure e arraste para mudar a ordem.</p>}
      <p className="me-nota">Use fotos suas ou que você tem permissão para usar.</p>
    </>
  );
}

/** Legenda e ponto que o corte não pode tirar. */
function Ajuste({ foto, primeira, onFoto }: { foto: FotoMontagem; primeira: boolean; onFoto: (id: string, p: Partial<FotoMontagem>) => void }) {
  const { url } = useMidia(foto.id);
  const caixa = useRef<HTMLDivElement>(null);
  const [x, y] = foto.foco ?? FOCO_PADRAO;
  const marca = (a: number, b: number) => onFoto(foto.id, { foco: [Math.min(1, Math.max(0, a)), Math.min(1, Math.max(0, b))].map((v) => Math.round(v * 100) / 100) as [number, number] });
  const doDedo = (e: React.PointerEvent) => {
    const r = caixa.current!.getBoundingClientRect();
    marca((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  useEffect(() => {
    caixa.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  return (
    <div className="me-ajuste">
      <div
        ref={caixa}
        className="me-foco"
        data-nao-arrasta
        style={{ aspectRatio: `${foto.w} / ${foto.h}` }}
        role="group"
        tabIndex={0}
        aria-label="Ponto principal da foto. Use as setas para mover."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          doDedo(e);
        }}
        onPointerMove={(e) => e.buttons && doDedo(e)}
        onKeyDown={(e) => {
          const d = ({ ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] } as Record<string, number[]>)[e.key];
          if (!d) return;
          e.preventDefault();
          marca(x + d[0], y + d[1]);
        }}
      >
        {url ? <img src={url} alt="" draggable={false} /> : null}
        <i style={{ left: `${x * 100}%`, top: `${y * 100}%` }} aria-hidden="true" />
      </div>
      <div className="me-ajuste-lado">
        <p className="me-nota">Toque no rosto ou no que importa: o vídeo nunca corta esse ponto.</p>
        <label className="me-campo">
          <span>{primeira ? "Linha embaixo do título (se quiser)" : "Legenda (se quiser)"}</span>
          <input type="text" maxLength={60} value={foto.legenda ?? ""} placeholder={primeira ? "Desde 2019" : "O dia em que tudo começou"} onChange={(e) => onFoto(foto.id, { legenda: e.target.value || undefined })} />
        </label>
      </div>
    </div>
  );
}

function Textos({ m, nomes, muda }: { m: Montagem; nomes: { de: string; para: string }; muda: (p: Partial<Montagem>) => void }) {
  const campo = (rotulo: string, chave: "titulo" | "final", limite: number, ideias: string[]) => (
    <div className="me-bloco">
      <label className="me-campo">
        <span>{rotulo}</span>
        <input type="text" maxLength={limite} value={m[chave]} onChange={(e) => muda({ [chave]: e.target.value })} />
      </label>
      <div className="me-ideias" data-nao-arrasta>
        {ideias.map((t) => (
          <button key={t} type="button" className={cn(m[chave] === t && "is-on")} onClick={() => muda({ [chave]: t })}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <>
      {campo("Título de abertura", "titulo", 40, titulos(nomes))}
      {campo("Frase do final", "final", 80, FINAIS)}
    </>
  );
}
