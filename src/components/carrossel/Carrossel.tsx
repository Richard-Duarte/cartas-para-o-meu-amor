import { Pause, Play } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { urlDaMidia } from "@/lib/midia-local";
import type { Carrossel as Dados } from "@/lib/pages";
import { cn } from "@/lib/utils";
import { getLayout } from "./layouts";
import { Motor } from "./motor";
import "./carrossel.css";

const TelaCheia = lazy(() => import("./TelaCheia"));

type Props = {
  carrossel: Dados;
  /** No editor: anda, mas o toque é da caixa. */
  editando?: boolean;
  /** Miniatura do estúdio: anda sozinha, sem botões nem dedo. */
  mini?: boolean;
  /** Endereços prontos por id (miniaturas e fotos de exemplo). */
  fontes?: Record<string, string>;
  /** Tempo entre as trocas e até a primeira, em ms, quando não é o da carta. */
  intervalo?: number;
  primeira?: number;
  /** Mostra esta foto agora. */
  foto?: string;
};

export default function Carrossel({ carrossel, editando = false, mini = false, fontes, intervalo, primeira, foto }: Props) {
  const corpo = useRef<HTMLDivElement>(null);
  const dedo = useRef<HTMLButtonElement>(null);
  const motor = useRef<Motor | null>(null);
  const ultima = useRef(0);
  const [i, setI] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [foco, setFoco] = useState(false);
  const [mostra, setMostra] = useState<"" | "segura" | "soltou">("");
  const [fala, setFala] = useState("");
  const [ruins, setRuins] = useState<string[]>([]);
  const [aberta, setAberta] = useState<{ i: number; de: DOMRect | null } | null>(null);
  const fotos = carrossel.fotos.filter((f) => !ruins.includes(f.id));
  const n = fotos.length;
  const layout = getLayout(carrossel.layout).id;
  const ms = intervalo ?? ([3, 5, 10].includes(carrossel.segundos) ? carrossel.segundos : 5) * 1000;
  const solto = !editando && !mini;
  const opcoes = useRef({ fontes, ms, primeira });
  opcoes.current = { fontes, ms, primeira };

  const chave = [layout, solto, ...fotos.map((f) => f.id)].join();
  useEffect(() => {
    if (!corpo.current || !fotos.length) return;
    const m = new Motor(corpo.current, {
      layout,
      fotos,
      inicio: Math.min(ultima.current, fotos.length - 1),
      intervalo: opcoes.current.ms,
      primeira: opcoes.current.primeira,
      toque: solto ? dedo.current : null,
      url: async (id) => opcoes.current.fontes?.[id] ?? urlDaMidia(id),
      aoMudar: (qual, mao) => {
        ultima.current = qual;
        if (!solto) return;
        setI(qual);
        if (mao) setFala(`Foto ${qual + 1} de ${fotos.length}`);
      },
      aoFalhar: (id) => setRuins((r) => (r.includes(id) ? r : [...r, id])),
      aoSegurar: (sim) => setMostra((x) => (sim ? "segura" : x && "soltou")),
    });
    motor.current = m;
    setI(Math.min(ultima.current, fotos.length - 1));
    return () => m.fim();
    // As fotos entram pela chave: outra lista com os mesmos ids é o mesmo carrossel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  useEffect(() => motor.current?.ritmo(ms), [ms, chave]);
  const parado = pausado || foco || Boolean(aberta);
  useEffect(() => motor.current?.pausa(parado), [parado, chave]);
  useEffect(() => {
    const qual = fotos.findIndex((f) => f.id === foto);
    if (qual >= 0) motor.current?.vaPara(qual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foto]);
  // Depois de segurar, o botão de pausar fica à mão por um instante.
  useEffect(() => {
    if (mostra !== "soltou") return;
    const t = window.setTimeout(() => setMostra(""), 4000);
    return () => window.clearTimeout(t);
  }, [mostra]);

  if (!n) return carrossel.fotos.length ? <p className="carr-vazio">As fotos não abriram.</p> : null;
  return (
    <div className={cn("carrossel", (mostra || pausado) && "is-mostra")} role={mini ? undefined : "group"} aria-roledescription={mini ? undefined : "carrossel"} aria-label={mini ? undefined : `Carrossel com ${n} ${n === 1 ? "foto" : "fotos"}`}>
      {solto && n > 1 ? (
        <button
          type="button"
          className="carr-pausa"
          aria-label={pausado ? "Continuar as fotos" : "Pausar as fotos"}
          onClick={() => setPausado((x) => !x)}
        >
          <span>{pausado ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}</span>
        </button>
      ) : null}
      <div ref={corpo} className="carr-corpo" aria-hidden="true" />
      {solto ? (
        <>
          <button
            ref={dedo}
            type="button"
            className="carr-dedo"
            aria-label={`Foto ${i + 1} de ${n}. Ver em tela cheia`}
            // Pelo teclado a troca espera: o nome do botão não muda enquanto é lido.
            onFocus={(e) => setFoco(e.currentTarget.matches(":focus-visible"))}
            onBlur={() => setFoco(false)}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
              if (!d || n < 2) return;
              e.preventDefault();
              motor.current?.passa(d);
            }}
            onClick={(e) => {
              const m = motor.current;
              if (!m || (e.detail && m.gesto)) return;
              const alvo = e.detail ? m.fotoEm(e.clientX, e.clientY) : m.fotoEm(-1, -1);
              setAberta({ i: alvo.i, de: alvo.r });
            }}
          />
          <span className="sr-only" aria-live="polite">
            {fala}
          </span>
        </>
      ) : null}
      {aberta ? (
        <Suspense fallback={null}>
          <TelaCheia
            fotos={fotos}
            inicio={aberta.i}
            de={aberta.de}
            fontes={fontes}
            onFechar={(qual) => {
              if (qual !== i) motor.current?.vaPara(qual);
              setAberta(null);
            }}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
