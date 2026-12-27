import { Check, ChevronRight, Lock } from "lucide-react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { cn } from "@/lib/utils";

/** Do nome ao lacre: a mesma ordem na barra de cima, na lista e no pagamento. */
export const PASSOS = [
  { n: 1, label: "Nomes" },
  { n: 2, label: "Papel" },
  { n: 3, label: "Envelope" },
  { n: 4, label: "Surpresas" },
  { n: 5, label: "Entregador" },
  { n: 6, label: "Entrega" },
  { n: 7, label: "Pagar" },
] as const;

type Props = { atual: number; onIr: (passo: number) => void };

/** Lista dos passos no celular: abre tocando no título da barra de cima. */
export function FolhaPassos({ aberta, onFechar, ...props }: Props & { aberta: boolean; onFechar: () => void }) {
  return (
    <Folha aberta={aberta} onFechar={onFechar} titulo="Os passos da carta" selo={`Passo ${props.atual} de ${PASSOS.length}`}>
      <Linhas {...props} />
    </Folha>
  );
}

function Linhas({ atual, onIr }: Props) {
  const fechar = useFecharFolha();
  return (
    <ol className="passos-lista">
      {PASSOS.map((p) => {
        const feito = p.n < atual;
        const aqui = p.n === atual;
        return (
          <li key={p.n}>
            <button
              type="button"
              className={cn(feito && "is-feito", aqui && "is-aqui")}
              aria-current={aqui ? "step" : undefined}
              disabled={p.n > atual}
              onClick={() => fechar(aqui ? undefined : () => onIr(p.n))}
            >
              <i aria-hidden="true">{feito ? <Check size={15} strokeWidth={2.6} /> : p.n}</i>
              <span>{p.label}</span>
              {aqui ? <small>Você está aqui</small> : feito ? <ChevronRight size={18} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
