/** Trilhas próprias, livres para tocar na carta e para ficar gravadas no vídeo baixado (ver docs/trilhas.md). */
export type Trilha = {
  id: string;
  nome: string;
  autor: string;
  clima: string;
  estilo: "piano" | "cordas" | "violao" | "caixinha" | "alegre";
  duracao: number;
  /** Instante dos compassos (segundos), para a montagem trocar de foto no tempo da música. */
  compassos: number[];
  /** 120 picos de 0 a 1 para desenhar a onda. */
  picos: number[];
  credito: string;
};

export const TRILHAS: Trilha[] = [
  {
    id: "exemplo",
    nome: "Exemplo",
    autor: "Trilha da casa",
    clima: "Só para testar",
    estilo: "piano",
    duracao: 48,
    compassos: Array.from({ length: 24 }, (_, i) => i * 2),
    picos: Array.from({ length: 120 }, (_, i) => 0.35 + 0.3 * Math.abs(Math.sin(i / 4))),
    credito: "",
  },
];

export function getTrilha(id: string | null | undefined): Trilha | undefined {
  return TRILHAS.find((t) => t.id === id);
}
export const arquivoDaTrilha = (id: string) => `/trilhas/${id}.m4a`;
export const capaDaTrilha = (id: string) => `/trilhas/${id}.webp`;
