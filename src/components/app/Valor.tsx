import { useEffect, useRef } from "react";

/** Preço que muda com uma troca curta: o novo sobe quando aumenta e desce quando diminui. */
export function Valor({ texto }: { texto: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const antes = useRef(texto);
  useEffect(() => {
    if (antes.current === texto) return;
    const numero = (t: string) => Number(t.replace(/\D/g, "")) || 0;
    const sobe = numero(texto) > numero(antes.current) ? 1 : -1;
    antes.current = texto;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    ref.current?.animate?.(
      [
        { opacity: 0, transform: `translateY(${sobe * 0.45}em)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: 300, easing: "cubic-bezier(.32,.72,0,1)" },
    );
  }, [texto]);
  return (
    <span ref={ref} className="valor">
      {texto}
    </span>
  );
}
