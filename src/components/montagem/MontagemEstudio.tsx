import { Folha } from "@/components/app/Folha";
import type { Montagem } from "@/lib/midia";

type Props = {
  valor: Montagem | null;
  onChange: (montagem: Montagem | null) => void;
  /** Quem escreve e quem recebe, para sugerir o título. */
  nomes: { de: string; para: string };
  onFechar: () => void;
};

/** Estúdio do vídeo de fotos: escolher e ordenar fotos, estilo, textos, música e trecho, com prévia. */
export default function MontagemEstudio({ onFechar }: Props) {
  return (
    <Folha aberta onFechar={onFechar} titulo="Vídeo de fotos" modo="tela">
      <p>Em construção.</p>
    </Folha>
  );
}
