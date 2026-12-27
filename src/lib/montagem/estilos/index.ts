/**
 * Os estilos da montagem. O id fica gravado na carta: nunca mude nem reaproveite um id. Id que não existe
 * mais toca no clássico.
 */
import type { Estilo } from "../quadro";
import { album } from "./album";
import { classico } from "./classico";
import { filme } from "./filme";
import { noite } from "./noite";
import { petalas } from "./petalas";
import { polaroides } from "./polaroides";
import { revista } from "./revista";

export const ESTILOS: Estilo[] = [classico, polaroides, album, petalas, filme, noite, revista];

export function getEstilo(id: string | null | undefined): Estilo {
  return ESTILOS.find((e) => e.id === id) ?? classico;
}
