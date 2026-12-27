import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Escolha entre poucas opções, com a pílula que escorrega até a escolhida. */
export function Segmentado<T extends string>({
  rotulo,
  opcoes,
  valor,
  onMudar,
  className,
}: {
  rotulo: string;
  opcoes: ReadonlyArray<{ id: T; nome: ReactNode }>;
  valor: T;
  onMudar: (id: T) => void;
  className?: string;
}) {
  const i = Math.max(0, opcoes.findIndex((o) => o.id === valor));
  return (
    <div className={cn("segmentado", className)} role="group" aria-label={rotulo} style={{ "--n": opcoes.length, "--i": i } as CSSProperties}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === valor} onClick={() => onMudar(o.id)}>
          {o.nome}
        </button>
      ))}
    </div>
  );
}
