import type { Carrossel } from "@/lib/pages";

type Props = {
  aberto: boolean;
  /** Editando um que já está na folha; vazio = carrossel novo. */
  valor?: Carrossel;
  onFechar: () => void;
  onPronto: (carrossel: Carrossel) => void;
};

/** Escolher fotos, layout e tempo de cada foto (3, 5 ou 10 segundos). */
export default function CarrosselEstudio({ aberto, onFechar }: Props) {
  if (!aberto) return null;
  return (
    <div role="dialog" aria-label="Carrossel de fotos">
      <button type="button" onClick={onFechar}>
        Fechar
      </button>
    </div>
  );
}
