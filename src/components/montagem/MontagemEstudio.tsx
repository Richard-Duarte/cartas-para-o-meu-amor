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
    <div role="dialog" aria-label="Vídeo de fotos">
      <button type="button" onClick={onFechar}>
        Fechar
      </button>
    </div>
  );
}
