/** Layouts do carrossel. `proporcao` = largura / altura com que ele nasce na folha. `vizinhas` = fotos à vista de cada lado. */
export type LayoutCarrossel = { id: string; nome: string; dica: string; proporcao: number; vizinhas: number };
export const LAYOUTS: LayoutCarrossel[] = [
  { id: "classico", nome: "Clássico", dica: "Uma foto por vez, deslizando.", proporcao: 1, vizinhas: 0 },
  { id: "polaroides", nome: "Polaroides", dica: "Uma pilha de fotos que se troca sozinha.", proporcao: 0.9, vizinhas: 2 },
  { id: "varal", nome: "Varal", dica: "Fotos penduradas, balançando.", proporcao: 1.5, vizinhas: 2 },
  { id: "filme", nome: "Filme", dica: "Quadros de cinema que correm.", proporcao: 1.7, vizinhas: 2 },
  { id: "coracao", nome: "Coração", dica: "Uma foto dentro da outra, em coração.", proporcao: 1.08, vizinhas: 0 },
  { id: "caixa", nome: "Caixa", dica: "Uma caixinha que gira.", proporcao: 1, vizinhas: 0 },
];
export const getLayout = (id: string | undefined) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
