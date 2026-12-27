/** Montagem pronta a partir das fotos: a pessoa só muda o que quiser. */
import type { FotoMontagem, Montagem, Som } from "../midia";
import { TRILHAS } from "../trilhas";
import { getEstilo } from "./estilos";

const primeiro = (nome: string) => nome.trim().split(/\s+/)[0] ?? "";

export function titulos({ de, para }: { de: string; para: string }): string[] {
  const [a, b] = [primeiro(de), primeiro(para)];
  const dupla = a && b && a.toLowerCase() !== b.toLowerCase() ? `${a} e ${b}` : "";
  return [dupla, b ? `Para ${b}` : "", "Nossa história", "Nós dois", "Feliz aniversário, amor"].filter((t) => t && t.length <= 40);
}
export const FINAIS = ["Eu te escolheria de novo, todos os dias.", "E isso é só o começo.", "Te amo hoje e sempre.", "Obrigado por cada momento.", "O melhor lugar é do seu lado."];

/** Trilha que combina com o estilo. */
export function somDoEstilo(estilo: string): Som | null {
  const t = TRILHAS.find((x) => x.estilo === getEstilo(estilo).clima) ?? TRILHAS[0];
  return t ? { fonte: "trilha", id: t.id, titulo: t.nome, autor: t.autor, duracao: t.duracao, inicio: 0, fim: 0 } : null;
}

export function montagemPronta(fotos: FotoMontagem[], nomes: { de: string; para: string }): Montagem {
  const estilo = "classico";
  return { v: 1, fotos, estilo, titulo: titulos(nomes)[0] ?? "Nossa história", final: FINAIS[0], ritmo: "calmo", som: somDoEstilo(estilo) };
}
