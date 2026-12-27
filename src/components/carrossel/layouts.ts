/**
 * Layouts do carrossel. `proporcao` = largura / altura com que ele nasce na folha. O `id` fica gravado na
 * carta: não mude um que já existe (id desconhecido cai no Clássico). O desenho de cada um está em cena.ts.
 */
export type LayoutCarrossel = { id: string; nome: string; dica: string; proporcao: number };
export const LAYOUTS: LayoutCarrossel[] = [
  { id: "classico", nome: "Clássico", dica: "Uma foto por vez, deslizando.", proporcao: 0.94 },
  { id: "polaroides", nome: "Polaroides", dica: "Uma cai em cima da outra, numa pilha torta.", proporcao: 1 },
  { id: "varal", nome: "Varal", dica: "Penduradas no barbante, balançam ao passar.", proporcao: 1.55 },
  { id: "coracao", nome: "Coração", dica: "Ele bate e a foto já é outra.", proporcao: 1.05 },
  { id: "dissolver", nome: "Dissolver", dica: "Uma foto se desfaz no papel e outra nasce.", proporcao: 0.9 },
  { id: "baralho", nome: "Baralho", dica: "A carta de cima vai para o fim do monte.", proporcao: 1.04 },
  { id: "vitrine", nome: "Vitrine 3D", dica: "A do meio de frente, as outras de lado.", proporcao: 1.65 },
  { id: "revista", nome: "Revista", dica: "Três fotos que trocam de lugar.", proporcao: 1.22 },
  { id: "filme", nome: "Tira de filme", dica: "A fita corre um quadro por vez.", proporcao: 2 },
  { id: "cubo", nome: "Cubo", dica: "Um cubo de fotos que gira.", proporcao: 1 },
  { id: "medalhao", nome: "Medalhão", dica: "Gira na corrente e mostra outra foto.", proporcao: 0.8 },
];
export const getLayout = (id: string | undefined) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
