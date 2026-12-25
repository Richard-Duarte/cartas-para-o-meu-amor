import { lazy, Suspense, useEffect, useRef } from "react";
import type { TextBlock } from "@/lib/pages";
import "./bloco-vivo.css";

const PlayerVoz = lazy(() => import("@/components/voz/PlayerVoz"));
const Carrossel = lazy(() => import("@/components/carrossel/Carrossel"));

/**
 * Recado de voz e carrossel dentro da folha. O componente vivo aparece na tela; a tela de desenho ao lado
 * guarda a cara dele parado, usada na folha que sai do envelope, nos efeitos de abertura, na imagem
 * baixada e na impressão (lib/letter-measure e lib/download-letter).
 */
export function BlocoVivo({ block, editando = false }: { block: TextBlock; editando?: boolean }) {
  const parado = useRef<HTMLCanvasElement>(null);
  const { voz, carrossel } = block;
  const chave = JSON.stringify([block.kind, voz ?? carrossel, Math.round(block.w), Math.round(block.h)]);
  useEffect(() => {
    const c = parado.current;
    const caixa = c?.parentElement;
    if (editando || !c || !caixa) return;
    let vivo = true;
    // Sempre a mesma medida, seja qual for a tela: 100% da folha = 1200 px.
    c.width = Math.max(8, Math.round((block.w / 100) * 1200));
    c.height = Math.max(8, Math.round((block.h / 100) * 1600));
    c.dataset.parado = "";
    void (async () => {
      try {
        if (voz) (await import("@/components/voz/parado")).pintaVoz(c, voz);
        else if (carrossel) await (await import("@/components/carrossel/parado")).pintaCarrossel(c, carrossel);
      } catch (err) {
        console.warn("[carta] desenho parado", err);
      }
      if (vivo) c.dataset.parado = "pronto";
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, editando]);
  return (
    <>
      <div className="bloco-vivo">
        <Suspense fallback={null}>
          {block.kind === "voz" && voz ? <PlayerVoz voz={voz} editando={editando} /> : null}
          {block.kind === "carrossel" && carrossel ? <Carrossel carrossel={carrossel} editando={editando} /> : null}
        </Suspense>
      </div>
      {editando ? null : <canvas ref={parado} data-parado="" className="bloco-parado" aria-hidden="true" />}
    </>
  );
}
