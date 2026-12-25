/** Trilhas próprias, livres para tocar na carta e para ficar gravadas no vídeo baixado (ver docs/trilhas.md). */
import { DADOS } from "./trilhas-dados.ts";

export type Trilha = {
  id: string;
  nome: string;
  autor: string;
  clima: string;
  estilo: "piano" | "cordas" | "violao" | "caixinha" | "alegre";
  duracao: number;
  /** Batidas por compasso. */
  tempos: number;
  /** Instante dos compassos (segundos), para a montagem trocar de foto no tempo da música. */
  compassos: number[];
  /** 120 picos de 0 a 1 para desenhar a onda. */
  picos: number[];
};

const LISTA: Pick<Trilha, "id" | "nome" | "clima" | "estilo">[] = [
  { id: "primeira-carta", nome: "Primeira carta", clima: "Piano macio, para ler devagar", estilo: "piano" },
  { id: "abraco", nome: "Abraço", clima: "Cordas e harpa, para emocionar", estilo: "cordas" },
  { id: "varanda", nome: "Varanda", clima: "Violão de bossa, fim de tarde", estilo: "violao" },
  { id: "caixinha", nome: "Caixinha de música", clima: "Delicada, com cara de lembrança", estilo: "caixinha" },
  { id: "domingo", nome: "Domingo de sol", clima: "Ukulele e palmas, para sorrir", estilo: "alegre" },
  { id: "valsa", nome: "Valsa para dois", clima: "Piano e cordas, para dançar junto", estilo: "piano" },
  { id: "xote", nome: "Xote do reencontro", clima: "Sanfona, triângulo e zabumba", estilo: "alegre" },
];

export const TRILHAS: Trilha[] = LISTA.map((t) => ({ ...t, autor: "Trilha da casa", ...DADOS[t.id] }));

export function getTrilha(id: string | null | undefined): Trilha | undefined {
  return TRILHAS.find((t) => t.id === id);
}
export const arquivoDaTrilha = (id: string) => `/trilhas/${id}.m4a`;
export const capaDaTrilha = (id: string) => `/trilhas/${id}.webp`;
