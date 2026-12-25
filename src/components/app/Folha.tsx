import { createContext, useCallback, useContext, useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import "./folha.css";

type Props = {
  aberta: boolean;
  /** Chamado depois que a folha terminou de sair da tela. */
  onFechar: () => void;
  titulo: string;
  /** Linha pequena acima do título. */
  selo?: string;
  /** "folha" sobe do rodapé até o tamanho do conteúdo; "tela" ocupa o celular inteiro (estúdios). */
  modo?: "folha" | "tela";
  /** Botão à direita do título, como "Pronto" (use `useFecharFolha` nele). */
  acao?: ReactNode;
  /** Barra presa embaixo, sempre à vista. */
  rodape?: ReactNode;
  /** false = não fecha arrastando nem tocando fora (gravando, enviando). O X continua. */
  solta?: boolean;
  className?: string;
  children: ReactNode;
};

const Fechar = createContext<(depois?: () => void) => void>((depois) => depois?.());
/** Dentro da folha: fecha com a animação e só então roda `depois`. `const fechar = useFecharFolha()`. */
export const useFecharFolha = () => useContext(Fechar);

/**
 * Folha de app: sobe do rodapé, segue o dedo e fecha com um puxão para baixo. É um `<dialog>` de verdade:
 * fica acima de tudo, prende o foco, fecha no Esc e deixa o resto da página parado. No computador vira
 * uma janela no meio da tela.
 */
export function Folha({ aberta, onFechar, titulo, selo, modo = "folha", acao, rodape, solta = true, className, children }: Props) {
  const caixa = useRef<HTMLDialogElement>(null);
  const saindo = useRef(false);
  const aoFechar = useRef(onFechar);
  aoFechar.current = onFechar;
  const id = useId();

  const fechar = useCallback((depois?: () => void) => {
    const d = caixa.current;
    if (!d || saindo.current) return;
    saindo.current = true;
    d.dataset.estado = "saindo";
    const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(
      () => {
        depois?.();
        aoFechar.current();
      },
      calma ? 120 : 300,
    );
  }, []);

  useEffect(() => {
    const d = caixa.current;
    if (!aberta || !d) return;
    saindo.current = false;
    const antes = document.activeElement as HTMLElement | null;
    if (typeof d.showModal === "function") {
      if (!d.open) d.showModal();
    } else d.setAttribute("open", "");
    d.style.setProperty("--puxa", "0px");
    // Um quadro com a folha embaixo antes de subir; sem ele a entrada não anima.
    void d.offsetHeight;
    d.dataset.estado = "aberta";
    const raiz = document.documentElement;
    const rolagem = raiz.style.overflow;
    raiz.style.overflow = "hidden";
    return () => {
      raiz.style.overflow = rolagem;
      if (typeof d.close === "function" && d.open) d.close();
      else d.removeAttribute("open");
      delete d.dataset.estado;
      if (antes?.isConnected) antes.focus({ preventScroll: true });
    };
  }, [aberta]);

  // O dedo puxa a folha: pelo cabeçalho sempre; pelo conteúdo quando ele já está no topo.
  useEffect(() => {
    const d = caixa.current;
    if (!aberta || !d || !solta) return;
    let dedo: { x: number; y: number; pode: boolean; puxando: boolean; /** posição de ~80 ms atrás, para a velocidade */ antes: { y: number; t: number }; agora: { y: number; t: number } } | null = null;
    const move = (y: number) => d.style.setProperty("--puxa", `${Math.max(0, y)}px`);
    const desce = (e: TouchEvent) => {
      const alvo = e.target as HTMLElement;
      const t = e.touches[0];
      if (e.touches.length > 1 || alvo.closest("input[type=range], [data-nao-arrasta]")) return void (dedo = null);
      const rola = alvo.closest<HTMLElement>(".folha-corpo");
      const p = { y: t.clientY, t: e.timeStamp };
      dedo = { x: t.clientX, y: t.clientY, pode: !rola || rola.scrollTop <= 0, puxando: false, antes: p, agora: p };
    };
    const anda = (e: TouchEvent) => {
      if (!dedo?.pode) return;
      const t = e.touches[0];
      const dy = t.clientY - dedo.y;
      if (!dedo.puxando) {
        // Uma foto que acabou de ser pega na grade, por exemplo.
        if ((e.target as HTMLElement).closest("[data-nao-arrasta]")) return void (dedo = null);
        if (Math.abs(dy) < 6 && Math.abs(t.clientX - dedo.x) < 6) return;
        if (dy <= 0 || Math.abs(t.clientX - dedo.x) > dy) return void (dedo.pode = false);
        dedo.puxando = true;
        dedo.y = t.clientY;
        d.dataset.puxando = "";
        return;
      }
      if (e.cancelable) e.preventDefault();
      if (e.timeStamp - dedo.antes.t > 80) dedo.antes = dedo.agora;
      dedo.agora = { y: t.clientY, t: e.timeStamp };
      move(dy);
    };
    const solta_ = (e: TouchEvent) => {
      if (!dedo?.puxando) return void (dedo = null);
      const dy = e.changedTouches[0].clientY - dedo.y;
      const parado = e.timeStamp - dedo.agora.t > 120;
      const v = parado ? 0 : (dedo.agora.y - dedo.antes.y) / Math.max(1, dedo.agora.t - dedo.antes.t);
      const altura = d.querySelector(".folha-caixa")?.clientHeight ?? d.clientHeight;
      dedo = null;
      delete d.dataset.puxando;
      // Estúdio de tela cheia guarda trabalho: só um puxão longo fecha. Folha pequena fecha com um peteleco.
      const peteleco = d.classList.contains("is-tela") ? altura * 0.25 : 32;
      if (e.type === "touchend" && v > -0.1 && (dy > altura * 0.4 || (dy > peteleco && v > 0.4))) fechar();
      else move(0);
    };
    d.addEventListener("touchstart", desce, { passive: true });
    d.addEventListener("touchmove", anda, { passive: false });
    d.addEventListener("touchend", solta_);
    d.addEventListener("touchcancel", solta_);
    return () => {
      d.removeEventListener("touchstart", desce);
      d.removeEventListener("touchmove", anda);
      d.removeEventListener("touchend", solta_);
      d.removeEventListener("touchcancel", solta_);
    };
  }, [aberta, solta, fechar]);

  if (!aberta || typeof document === "undefined") return null;
  return createPortal(
    <dialog
      ref={caixa}
      className={cn("folha", modo === "tela" && "is-tela", className)}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        if (solta) fechar();
      }}
      onPointerDown={(e) => {
        if (solta && e.target === e.currentTarget) fechar();
      }}
      // Teclas e toques daqui não chegam à tela de baixo (atalhos do editor, por exemplo).
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Fechar.Provider value={fechar}>
        <div className="folha-caixa">
          <header className="folha-topo">
            <span className="folha-puxador" aria-hidden="true" />
            <div className="folha-titulo">
              {selo ? <small>{selo}</small> : null}
              <h2 id={id}>{titulo}</h2>
            </div>
            {acao}
            <button type="button" className="folha-fechar" aria-label="Fechar" onClick={() => fechar()}>
              <X size={18} />
            </button>
          </header>
          <div className="folha-corpo">{children}</div>
          {rodape ? <footer className="folha-rodape">{rodape}</footer> : null}
        </div>
      </Fechar.Provider>
    </dialog>,
    document.body,
  );
}
