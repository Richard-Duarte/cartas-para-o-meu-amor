/**
 * Os estilos da montagem. O id fica gravado na carta: nunca mude nem reaproveite um id. Id que não existe
 * mais toca no clássico.
 */
import type { Estilo } from "../quadro";
import { classico } from "./classico";

export const ESTILOS: Estilo[] = [classico];

export function getEstilo(id: string | null | undefined): Estilo {
  return ESTILOS.find((e) => e.id === id) ?? classico;
}
