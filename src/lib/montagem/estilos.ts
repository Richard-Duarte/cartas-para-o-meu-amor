/** Estilos do vídeo de fotos. O desenho de cada um fica em lib/montagem/motor. */
export type Estilo = { id: string; nome: string; dica: string };
export const ESTILOS: Estilo[] = [
  { id: "classico", nome: "Cinema", dica: "Tela cheia, luz quente, sem pressa." },
  { id: "envelope", nome: "Envelope", dica: "As fotos saem de dentro da carta." },
  { id: "mesa", nome: "Álbum", dica: "A câmera passeia por fotos coladas no papel." },
  { id: "luzes", nome: "Varal de luzes", dica: "Fotos penduradas no fim de tarde." },
  { id: "coracao", nome: "Corações", dica: "Uma foto nasce de dentro da outra." },
  { id: "super8", nome: "Super 8", dica: "Cara de filme antigo de família." },
];
export const getEstilo = (id: string | undefined) => ESTILOS.find((e) => e.id === id) ?? ESTILOS[0];
