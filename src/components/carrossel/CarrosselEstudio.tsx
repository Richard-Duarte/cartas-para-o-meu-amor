import { useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { EscolheFotos } from "@/components/midia/EscolheFotos";
import { LIMITES } from "@/lib/midia";
import type { Carrossel } from "@/lib/pages";
import { LAYOUTS } from "./layouts";

type Props = {
  aberto: boolean;
  /** Editando um que já está na folha; vazio = carrossel novo. */
  valor?: Carrossel;
  onFechar: () => void;
  onPronto: (carrossel: Carrossel) => void;
};

/** Escolher fotos, layout e tempo de cada foto (3, 5 ou 10 segundos). */
export default function CarrosselEstudio({ aberto, valor, onFechar, onPronto }: Props) {
  const [c, setC] = useState<Carrossel>(valor ?? { fotos: [], layout: LAYOUTS[0].id, segundos: 5 });
  const { min, max } = LIMITES.fotosCarrossel;
  return (
    <Folha aberta={aberto} onFechar={onFechar} titulo="Carrossel de fotos" modo="tela" rodape={<Pronto pode={c.fotos.length >= min} onPronto={() => onPronto(c)} />}>
      <EscolheFotos fotos={c.fotos} onChange={(fotos) => setC((x) => ({ ...x, fotos }))} min={min} max={max} />
    </Folha>
  );
}

function Pronto({ pode, onPronto }: { pode: boolean; onPronto: () => void }) {
  const fechar = useFecharFolha();
  return (
    <button type="button" disabled={!pode} className="min-h-12 w-full rounded-full bg-rose px-8 text-paper" onClick={() => fechar(onPronto)}>
      Colocar na carta
    </button>
  );
}
