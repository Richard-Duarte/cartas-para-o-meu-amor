import { Folha } from "@/components/app/Folha";
import type { Voz } from "@/lib/pages";

type Props = {
  /** Folha de baixo no celular, janela no computador. */
  aberto: boolean;
  onFechar: () => void;
  /** Gravação pronta e guardada em lib/midia-local. */
  onPronto: (voz: Voz) => void;
};

export default function GravadorVoz({ aberto, onFechar }: Props) {
  return (
    <Folha aberta={aberto} onFechar={onFechar} titulo="Recado de voz">
      <p>Em construção.</p>
    </Folha>
  );
}
