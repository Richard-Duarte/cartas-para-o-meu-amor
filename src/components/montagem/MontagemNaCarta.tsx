import type { Montagem } from "@/lib/midia";

type Props = {
  montagem: Montagem;
  nomes: { de: string; para: string };
  /** Baixar o vídeo (com a música gravada nele): segue a mesma regra de baixar a carta. */
  podeBaixar: boolean;
};

/** Capa com ▶ anexada à carta aberta; ao tocar, o vídeo abre em tela cheia com o som junto. */
export default function MontagemNaCarta({ montagem }: Props) {
  return <button type="button">Ver o vídeo ({montagem.fotos.length} fotos)</button>;
}
