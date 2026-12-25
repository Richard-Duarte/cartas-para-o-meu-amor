/** Layouts do carrossel. `proporcao` = largura / altura com que ele nasce na folha. */
export type LayoutCarrossel = { id: string; nome: string; dica: string; proporcao: number };
export const LAYOUTS: LayoutCarrossel[] = [{ id: "classico", nome: "Clássico", dica: "Uma foto por vez, deslizando.", proporcao: 1 }];
export const getLayout = (id: string | undefined) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
