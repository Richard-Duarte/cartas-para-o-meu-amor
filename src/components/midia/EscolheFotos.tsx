import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { useMidia, prepararFoto } from "@/lib/midia-local";
import { toque } from "@/lib/toque";
import { cn } from "@/lib/utils";
import "./escolhe-fotos.css";

type Foto = { id: string; w: number; h: number };
type Props<F extends Foto> = {
  fotos: F[];
  onChange: (fotos: F[]) => void;
  min: number;
  max: number;
  /** Foto marcada (abre a legenda ou o enquadramento de quem usa a grade). */
  ativa?: string;
  onAtiva?: (id: string) => void;
};

/** Grade de fotos: escolhe várias de uma vez, tira e muda a ordem segurando e arrastando (ou com as setas). */
export function EscolheFotos<F extends Foto>({ fotos, onChange, min, max, ativa, onAtiva }: Props<F>) {
  const campo = useRef<HTMLInputElement>(null);
  const grade = useRef<HTMLUListElement>(null);
  const [abrindo, setAbrindo] = useState(0);
  const [erro, setErro] = useState("");
  const [voando, setVoando] = useState<{ id: string; x: number; y: number } | null>(null);
  const atual = useRef(fotos);
  atual.current = fotos;

  async function escolhe(lista: File[]) {
    setErro("");
    const cabem = lista.slice(0, max - atual.current.length);
    if (lista.length > cabem.length) setErro(`Cabem até ${max} fotos.`);
    setAbrindo(cabem.length);
    for (const file of cabem) {
      try {
        const foto = (await prepararFoto(file)) as F;
        atual.current = [...atual.current, foto];
        onChange(atual.current);
      } catch (err) {
        setErro(err instanceof Error ? err.message : "Não deu para abrir uma das fotos.");
      }
      setAbrindo((n) => n - 1);
    }
  }

  function troca(de: number, para: number) {
    const f = [...atual.current];
    if (para < 0 || para >= f.length || de === para) return;
    f.splice(para, 0, ...f.splice(de, 1));
    atual.current = f;
    onChange(f);
    toque();
  }

  // As vizinhas deslizam para o lugar novo em vez de pular.
  const lugares = useRef(new Map<string, DOMRect>());
  useEffect(() => {
    const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const novos = new Map<string, DOMRect>();
    for (const li of grade.current?.querySelectorAll<HTMLElement>("li[data-foto]") ?? []) {
      const id = li.dataset.foto!;
      const r = li.getBoundingClientRect();
      const a = lugares.current.get(id);
      novos.set(id, r);
      if (a && !calma && id !== voando?.id && (a.left !== r.left || a.top !== r.top))
        li.animate([{ transform: `translate(${a.left - r.left}px, ${a.top - r.top}px)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.32,.72,0,1)" });
    }
    lugares.current = novos;
    // Só quando a ordem muda: rolar a tela não pode disparar o deslize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fotos.map((f) => f.id).join()]);

  function pega(e: React.PointerEvent<HTMLElement>, id: string) {
    if (e.button || (e.target as HTMLElement).closest("button.foto-tira")) return;
    const li = e.currentTarget;
    const inicio = { x: e.clientX, y: e.clientY };
    let solto = false;
    let espera = 0;
    const comeca = () => {
      solto = true;
      toque("medio");
      lugares.current = new Map([...grade.current!.querySelectorAll<HTMLElement>("li[data-foto]")].map((x) => [x.dataset.foto!, x.getBoundingClientRect()]));
      setVoando({ id, x: 0, y: 0 });
    };
    const anda = (ev: PointerEvent) => {
      const dx = ev.clientX - inicio.x;
      const dy = ev.clientY - inicio.y;
      if (!solto) {
        if (Math.hypot(dx, dy) < 6) return;
        // Mouse arrasta na hora; no dedo, mexer antes de segurar é rolar a tela.
        if (ev.pointerType !== "mouse") return fim();
        window.clearTimeout(espera);
        comeca();
      }
      const minha = grade.current?.querySelector<HTMLElement>(`li[data-foto="${id}"]`);
      if (!minha) return;
      const alvo = document.elementsFromPoint(ev.clientX, ev.clientY).find((x): x is HTMLElement => x instanceof HTMLElement && Boolean(x.closest("li[data-foto]")) && !minha.contains(x));
      const para = alvo?.closest<HTMLElement>("li[data-foto]")?.dataset.foto;
      if (para) troca(atual.current.findIndex((f) => f.id === id), atual.current.findIndex((f) => f.id === para));
      setVoando({ id, x: ev.clientX - inicio.x, y: ev.clientY - inicio.y });
    };
    const segura = (ev: TouchEvent) => solto && ev.cancelable && ev.preventDefault();
    const fim = () => {
      window.clearTimeout(espera);
      window.removeEventListener("pointermove", anda);
      window.removeEventListener("pointerup", fim);
      window.removeEventListener("pointercancel", fim);
      li.removeEventListener("touchmove", segura);
      if (solto) li.addEventListener("click", (c) => c.stopPropagation(), { capture: true, once: true });
      setVoando(null);
    };
    if (e.pointerType !== "mouse") espera = window.setTimeout(comeca, 220);
    window.addEventListener("pointermove", anda);
    window.addEventListener("pointerup", fim);
    window.addEventListener("pointercancel", fim);
    li.addEventListener("touchmove", segura, { passive: false });
  }

  return (
    <div className="escolhe-fotos" data-nao-arrasta={voando ? "" : undefined}>
      <ul ref={grade} className={cn("fotos-grade", voando && "is-movendo")}>
        {fotos.map((f, i) => (
          <Miniatura
            key={f.id}
            foto={f}
            n={i + 1}
            total={fotos.length}
            ativa={ativa === f.id}
            voa={voando?.id === f.id ? voando : null}
            onPega={(e) => pega(e, f.id)}
            onToca={() => onAtiva?.(f.id)}
            onTira={() => onChange(fotos.filter((x) => x.id !== f.id))}
            onAnda={(d) => troca(i, i + d)}
          />
        ))}
        {Array.from({ length: abrindo }, (_, i) => (
          <li key={`abrindo-${i}`} className="foto-casa is-abrindo" aria-hidden="true" />
        ))}
        {fotos.length + abrindo < max ? (
          <li className="foto-casa">
            <button type="button" className="foto-mais" onClick={() => campo.current?.click()}>
              <ImagePlus size={22} />
              {fotos.length ? "Mais fotos" : "Escolher fotos"}
            </button>
          </li>
        ) : null}
      </ul>
      <p className="fotos-conta" role="status">
        {erro || (fotos.length < min ? `Escolha de ${min} a ${max} fotos.` : `${fotos.length} de ${max} fotos. Segure uma foto para mudar a ordem.`)}
      </p>
      <input
        ref={campo}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const lista = [...(e.target.files ?? [])];
          e.target.value = "";
          if (lista.length) void escolhe(lista);
        }}
      />
    </div>
  );
}

function Miniatura(p: {
  foto: Foto;
  n: number;
  total: number;
  ativa: boolean;
  voa: { x: number; y: number } | null;
  onPega: (e: React.PointerEvent<HTMLElement>) => void;
  onToca: () => void;
  onTira: () => void;
  onAnda: (d: number) => void;
}) {
  const { url, falhou } = useMidia(p.foto.id);
  const li = useRef<HTMLLIElement>(null);
  // A casa muda enquanto a foto voa: o deslocamento é medido a partir de onde o dedo a pegou.
  const origem = useRef<{ x: number; y: number } | null>(null);
  if (!p.voa) origem.current = null;
  else if (!origem.current && li.current) origem.current = { x: li.current.offsetLeft, y: li.current.offsetTop };
  const dx = p.voa && origem.current && li.current ? p.voa.x + origem.current.x - li.current.offsetLeft : 0;
  const dy = p.voa && origem.current && li.current ? p.voa.y + origem.current.y - li.current.offsetTop : 0;
  return (
    <li
      ref={li}
      data-foto={p.foto.id}
      className={cn("foto-casa", p.ativa && "is-on", p.voa && "is-voando")}
      style={p.voa ? { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.06)` } : undefined}
      onPointerDown={p.onPega}
      onContextMenu={(e) => e.preventDefault()}
    >
      <button
        type="button"
        className="foto-ver"
        aria-label={`Foto ${p.n} de ${p.total}. Setas mudam a ordem.`}
        aria-pressed={p.ativa}
        onClick={p.onToca}
        onKeyDown={(e) => {
          const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (d) {
            e.preventDefault();
            p.onAnda(d);
          }
        }}
      >
        {url ? <img src={url} alt="" draggable={false} /> : falhou ? "Não abriu" : null}
      </button>
      <button type="button" className="foto-tira" aria-label={`Tirar a foto ${p.n}`} onClick={p.onTira}>
        <X size={14} />
      </button>
    </li>
  );
}
