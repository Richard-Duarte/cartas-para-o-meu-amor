import { useEffect, useRef } from "react";
import { toque } from "@/lib/toque";

/** O instante em que o envio foi confirmado: o selo cai no papel e o anel de cera se abre. Tocar pula. */
export function Lacrada({ selo, entregador, onFim }: { selo: string; entregador: string; onFim: () => void }) {
  const fim = useRef(onFim);
  fim.current = onFim;
  useEffect(() => {
    const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bate = window.setTimeout(() => toque("medio"), calma ? 0 : 360);
    const sai = window.setTimeout(() => fim.current(), calma ? 1100 : 1900);
    return () => {
      window.clearTimeout(bate);
      window.clearTimeout(sai);
    };
  }, []);
  return (
    <button type="button" className="lacrada" onClick={() => fim.current()} aria-label="Carta lacrada. Continuar">
      <span className="lacrada-selo" aria-hidden="true">
        <i />
        <img src={`/selos/${selo}.webp`} alt="" width={148} height={148} />
      </span>
      <strong>Carta lacrada.</strong>
      <span>Quem leva: {entregador}.</span>
    </button>
  );
}
