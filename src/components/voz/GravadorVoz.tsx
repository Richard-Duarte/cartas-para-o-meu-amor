import type { Voz } from "@/lib/pages";

type Props = {
  /** Folha de baixo no celular, janela no computador. */
  aberto: boolean;
  onFechar: () => void;
  /** Gravação pronta e guardada em lib/midia-local. */
  onPronto: (voz: Voz) => void;
};

export default function GravadorVoz({ aberto, onFechar }: Props) {
  if (!aberto) return null;
  return (
    <div role="dialog" aria-label="Gravar recado de voz">
      <button type="button" onClick={onFechar}>
        Fechar
      </button>
    </div>
  );
}
