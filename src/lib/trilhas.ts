/** Trilhas próprias, livres para tocar na carta e para ficar gravadas no vídeo baixado (ver docs/trilhas.md).
 *  Arquivo gerado por modelagem/trilhas/gera.py: para mudar, mude lá e gere de novo. */
import { DADOS } from "./trilhas-dados.ts";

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

// prettier-ignore
export const TRILHAS: Trilha[] = [
  {
    id: "gymnopedie",
    nome: "Gymnopédie nº 1",
    autor: "Erik Satie",
    clima: "Calma, para ler devagar",
    estilo: "piano",
    duracao: 101.56,
    compassos: [0.113, 2.556, 4.966, 7.356, 9.792, 12.189, 14.467, 16.832, 19.32, 21.869, 24.32, 26.764, 29.271, 31.75, 34.022, 36.336, 38.757, 41.179, 43.637, 46.185, 48.795, 51.533, 53.899, 56.193, 58.485, 60.81, 63.095, 65.347, 67.627, 70.017, 72.43, 75.033, 77.574, 80.091, 82.537, 84.993, 87.573, 90.514, 93.885],
    picos: [0.68, 0.75, 0.33, 0.84, 0.76, 0.54, 0.83, 0.62, 0.71, 0.79, 0.56, 0.65, 0.85, 0.67, 0.85, 0.9, 0.8, 0.95, 0.93, 0.87, 0.86, 0.67, 0.65, 0.89, 0.68, 0.65, 0.83, 0.7, 0.6, 0.84, 0.58, 0.65, 0.68, 0.45, 0.62, 0.81, 0.69, 0.84, 0.88, 0.85, 0.95, 0.9, 0.85, 0.92, 0.74, 0.79, 0.91, 0.61, 0.88, 0.82, 0.53, 0.83, 0.77, 0.55, 0.65, 0.69, 0.45, 0.67, 0.71, 0.49, 0.6, 0.9, 0.88, 0.92, 0.96, 0.98, 0.92, 0.93, 0.9, 0.97, 0.88, 0.76, 0.97, 0.91, 0.93, 1, 0.79, 0.97, 1, 0.96, 1, 1, 0.96, 0.86, 0.62, 0.78, 0.86, 0.82, 0.88, 0.84, 0.61, 0.87, 0.86, 0.61, 0.9, 0.89, 0.95, 0.87, 0.87, 0.77, 0.82, 0.83, 0.7, 0.81, 0.63, 0.71, 0.55, 0.83, 0.33, 0.32, 0.36, 0.9, 0.5, 0.37, 0.31, 0.26, 0.19, 0.16, 0.13, 0.03],
    credito: "Gymnopédie nº 1, de Erik Satie, em domínio público. Interpretação própria. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).",
  },
  {
    id: "luar",
    nome: "Clair de Lune",
    autor: "Claude Debussy",
    clima: "Noite calma, lua cheia",
    estilo: "piano",
    duracao: 89.56,
    compassos: [0.112, 3.703, 7.516, 11.292, 15.212, 18.814, 22.53, 26.221, 30.712, 34.527, 38.155, 41.696, 45.255, 48.681, 52.154, 56.392, 59.985, 63.606, 67.217, 71.04, 75.431, 81.192],
    picos: [0.8, 0.45, 0.2, 0.62, 0.25, 0.75, 0.82, 0.48, 0.16, 0.12, 0.8, 0.84, 0.71, 0.27, 0.63, 0.77, 0.87, 0.55, 0.18, 0.12, 0.67, 0.76, 0.85, 0.99, 0.9, 0.86, 0.93, 0.55, 0.77, 0.43, 0.74, 0.85, 0.85, 0.83, 0.79, 0.7, 0.72, 0.57, 0.48, 0.72, 0.46, 0.8, 0.88, 0.6, 0.65, 0.38, 0.83, 0.86, 0.65, 0.31, 0.2, 0.88, 0.93, 0.66, 0.77, 0.45, 0.95, 0.82, 0.51, 0.68, 0.54, 0.97, 0.88, 0.76, 0.69, 0.91, 1, 0.63, 0.89, 0.46, 0.97, 1, 0.52, 0.83, 0.58, 0.61, 0.78, 0.78, 0.83, 0.8, 0.82, 0.82, 1, 1, 0.56, 0.74, 0.8, 0.8, 0.76, 0.82, 0.8, 0.84, 0.81, 0.88, 0.4, 0.85, 0.85, 0.61, 0.48, 0.66, 0.45, 0.69, 0.62, 0.61, 0.61, 0.44, 0.39, 0.34, 0.4, 0.74, 0.3, 0.2, 0.11, 0.07, 0.06, 0.05, 0.03, 0.03, 0.03, 0.03],
    credito: "Clair de Lune, de Claude Debussy, em domínio público. Interpretação própria. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).",
  },
  {
    id: "noturno",
    nome: "Noturno op. 9 nº 2",
    autor: "Frédéric Chopin",
    clima: "Apaixonada, para dançar juntinho",
    estilo: "piano",
    duracao: 92.18,
    compassos: [0.66, 6.687, 12.624, 18.319, 24.448, 30.095, 36.487, 41.959, 48.238, 54.318, 60.043, 65.958, 73.149, 79.868],
    picos: [0.73, 0.71, 0.56, 0.72, 0.83, 0.7, 0.77, 0.66, 0.88, 0.63, 1, 0.63, 0.87, 0.7, 0.8, 0.81, 0.75, 0.64, 0.75, 0.82, 0.75, 0.59, 0.8, 0.65, 0.74, 0.71, 0.86, 0.88, 0.73, 0.57, 0.69, 0.75, 0.62, 0.73, 0.66, 0.68, 0.56, 0.75, 0.52, 0.7, 0.67, 0.66, 0.81, 0.75, 0.58, 0.66, 0.52, 0.76, 0.73, 0.79, 0.75, 0.83, 0.78, 0.74, 0.85, 0.69, 0.79, 0.95, 0.82, 0.91, 0.91, 0.99, 0.92, 0.88, 0.81, 0.95, 0.96, 0.75, 0.77, 0.91, 0.9, 1, 1, 0.97, 0.88, 0.83, 0.83, 0.82, 0.91, 0.97, 0.86, 0.78, 0.8, 0.67, 0.8, 0.69, 0.78, 0.69, 0.71, 0.88, 0.82, 0.78, 0.57, 0.56, 0.48, 0.78, 0.67, 0.74, 0.61, 0.73, 0.64, 0.62, 0.65, 0.5, 0.56, 0.33, 0.48, 0.28, 0.17, 0.11, 0.52, 0.39, 0.28, 0.21, 0.18, 0.13, 0.09, 0.08, 0.07, 0.03],
    credito: "Noturno op. 9 nº 2, de Frédéric Chopin, em domínio público. Interpretação própria a partir da primeira edição transcrita pelo Instituto Fryderyk Chopin (CC BY 4.0). Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).",
  },
  {
    id: "canone",
    nome: "Cânone em Ré",
    autor: "Johann Pachelbel",
    clima: "Emoção de casamento",
    estilo: "cordas",
    duracao: 81.92,
    compassos: [0.113, 4.416, 8.682, 12.846, 17.053, 21.271, 25.438, 29.615, 33.725, 37.826, 41.978, 46.153, 50.612, 54.872, 59.337, 63.708, 69.593],
    picos: [0.58, 0.5, 0.49, 0.64, 0.51, 0.56, 0.57, 0.54, 0.58, 0.54, 0.56, 0.61, 0.45, 0.66, 0.62, 0.64, 0.63, 0.67, 0.65, 0.57, 0.63, 0.68, 0.57, 0.59, 0.63, 0.75, 0.68, 0.64, 0.74, 0.74, 0.75, 0.75, 0.76, 0.78, 0.73, 0.76, 0.73, 0.75, 0.76, 0.72, 0.82, 0.77, 0.8, 0.77, 0.78, 0.8, 0.71, 0.77, 0.79, 0.73, 0.86, 0.78, 0.85, 0.83, 0.8, 0.81, 0.82, 0.84, 0.79, 0.8, 0.82, 0.86, 0.85, 0.87, 0.88, 0.94, 0.93, 0.86, 0.88, 0.9, 0.86, 0.86, 0.86, 0.93, 0.94, 0.89, 0.93, 1, 0.99, 1, 0.91, 0.96, 1, 0.93, 0.9, 0.82, 0.73, 0.73, 0.72, 0.74, 0.74, 0.73, 0.73, 0.73, 0.7, 0.79, 0.79, 0.78, 0.75, 0.7, 0.64, 0.66, 0.78, 0.67, 0.65, 0.64, 0.62, 0.62, 0.61, 0.65, 0.66, 0.67, 0.63, 0.53, 0.18, 0.05, 0.04, 0.04, 0.03, 0.03],
    credito: "Cânone em Ré, de Johann Pachelbel, em domínio público. Arranjo próprio. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0). Cordas e harpa: VSCO 2 Community Edition, da Versilian Studios (CC0).",
  },
  {
    id: "manha-de-amor",
    nome: "Manhã de Amor",
    autor: "Chiquinha Gonzaga",
    clima: "Valsa brasileira, bem doce",
    estilo: "violao",
    duracao: 71.49,
    compassos: [0.098, 1.842, 3.544, 5.301, 7.238, 8.892, 10.505, 12.122, 13.763, 15.456, 17.176, 18.907, 20.684, 22.328, 23.996, 25.614, 27.258, 28.918, 30.57, 32.353, 34.378, 36.03, 37.6, 39.194, 40.809, 42.473, 44.139, 45.834, 47.58, 49.209, 50.858, 52.512, 54.137, 55.823, 57.581, 59.512, 61.508, 63.378, 66.064],
    picos: [0.8, 0.78, 0.84, 0.7, 0.92, 0.9, 0.89, 0.74, 0.65, 0.78, 0.74, 0.66, 0.81, 0.82, 0.92, 0.88, 0.73, 0.93, 0.88, 0.78, 0.91, 0.63, 0.6, 0.81, 0.85, 0.84, 0.84, 0.87, 0.83, 0.92, 0.95, 0.84, 0.71, 0.72, 0.73, 0.87, 0.82, 0.81, 0.98, 1, 0.98, 0.83, 0.75, 0.88, 0.8, 0.76, 0.83, 0.75, 0.95, 0.89, 0.84, 0.93, 0.89, 0.82, 0.77, 0.56, 0.63, 0.77, 0.91, 0.75, 0.99, 0.9, 0.87, 0.88, 0.92, 0.86, 0.74, 0.66, 0.81, 0.91, 0.93, 0.82, 0.92, 0.85, 0.95, 0.97, 0.94, 0.79, 0.76, 0.71, 0.88, 0.92, 0.9, 0.92, 1, 0.96, 0.92, 0.87, 0.88, 0.87, 0.84, 0.79, 0.82, 0.78, 0.88, 0.8, 1, 0.88, 0.77, 0.67, 0.79, 0.82, 0.78, 0.72, 0.86, 0.75, 0.84, 0.7, 0.59, 0.72, 0.53, 0.85, 0.8, 0.63, 0.49, 0.53, 0.46, 0.31, 0.08, 0.03],
    credito: "Manhã de Amor, de Chiquinha Gonzaga, em domínio público. Arranjo próprio a partir da edição OpenScore (CC0). Violões: Universidade de Iowa, no pacote tonejs-instruments, de Nicholaus Brosowsky (CC BY 3.0). Violoncelos: VSCO 2 Community Edition (CC0).",
  },
  {
    id: "entardecer",
    nome: "Entardecer",
    autor: "Trilha da casa",
    clima: "Pôr do sol na varanda",
    estilo: "violao",
    duracao: 93.34,
    compassos: [0.094, 3.352, 6.636, 9.898, 13.069, 16.178, 19.45, 22.616, 25.849, 29.082, 32.464, 35.609, 38.67, 41.729, 44.809, 47.919, 51.127, 54.442, 58.06, 61.198, 64.275, 67.445, 70.597, 73.927, 77.358, 81.187, 86.223],
    picos: [0.62, 0.72, 0.71, 0.67, 0.6, 0.67, 0.71, 0.69, 0.74, 0.76, 0.93, 0.66, 0.89, 0.67, 0.68, 0.88, 0.88, 0.77, 0.88, 0.82, 0.82, 0.74, 0.65, 0.62, 0.67, 0.88, 0.83, 0.81, 0.79, 0.7, 0.74, 0.63, 0.88, 0.8, 0.73, 0.89, 0.76, 0.83, 0.64, 0.59, 0.78, 0.9, 0.63, 0.79, 0.93, 0.85, 0.78, 0.92, 0.78, 0.92, 0.9, 0.95, 1, 0.87, 0.83, 0.81, 0.83, 0.94, 0.77, 1, 0.91, 0.86, 0.81, 0.84, 0.9, 0.92, 0.89, 0.82, 0.78, 0.78, 0.9, 0.8, 0.89, 0.89, 0.86, 0.77, 1, 0.85, 1, 0.8, 0.99, 0.83, 0.98, 0.98, 0.9, 0.98, 0.86, 0.86, 0.89, 0.9, 0.86, 0.79, 0.89, 0.84, 0.76, 0.86, 0.73, 0.76, 0.82, 0.84, 0.78, 0.74, 0.65, 0.63, 0.7, 0.67, 0.71, 0.7, 0.72, 0.7, 0.62, 0.7, 0.73, 0.56, 0.52, 0.48, 0.46, 0.46, 0.37, 0.08],
    credito: "Entardecer, composição e interpretação próprias. Violões: Universidade de Iowa, no pacote tonejs-instruments, de Nicholaus Brosowsky (CC BY 3.0). Cordas: VSCO 2 Community Edition (CC0).",
  },
  {
    id: "bossa",
    nome: "Domingo no Mar",
    autor: "Trilha da casa",
    clima: "Bossa leve, de bem",
    estilo: "alegre",
    duracao: 81.5,
    compassos: [0.109, 2.047, 3.965, 5.871, 7.772, 9.662, 11.562, 13.472, 15.355, 17.254, 19.162, 21.053, 22.962, 24.858, 26.772, 28.673, 30.6, 32.504, 34.4, 36.294, 38.197, 40.106, 42.012, 43.899, 45.81, 47.712, 49.609, 51.5, 53.422, 55.329, 57.241, 59.134, 61.033, 62.935, 64.844, 66.758, 68.652, 70.55, 72.504, 74.534, 76.867],
    picos: [0.66, 0.59, 0.6, 0.64, 0.57, 0.68, 0.69, 0.68, 0.75, 0.79, 0.73, 0.84, 0.93, 0.87, 0.88, 0.88, 0.76, 0.85, 0.8, 1, 0.88, 0.82, 0.73, 0.9, 0.88, 0.96, 0.8, 0.79, 0.86, 0.86, 0.88, 0.86, 0.86, 0.98, 0.89, 0.89, 0.95, 0.86, 0.88, 0.92, 0.85, 0.92, 0.9, 0.88, 0.88, 0.93, 0.95, 1, 0.93, 0.92, 0.88, 0.92, 0.91, 0.99, 0.89, 0.83, 0.89, 0.92, 0.82, 0.96, 0.97, 0.82, 0.92, 0.88, 0.89, 0.93, 0.93, 0.99, 0.96, 0.92, 0.93, 0.9, 0.9, 0.91, 0.92, 0.86, 0.88, 0.86, 0.89, 0.92, 0.95, 0.97, 0.92, 0.86, 0.88, 0.91, 0.93, 0.93, 0.94, 0.87, 0.93, 0.91, 1, 0.91, 0.92, 0.89, 0.97, 0.9, 0.97, 0.88, 0.81, 0.91, 0.95, 0.8, 0.86, 0.9, 0.88, 0.83, 0.84, 0.78, 0.8, 0.87, 0.76, 0.83, 0.64, 0.56, 0.51, 0.38, 0.14, 0.03],
    credito: "Domingo no Mar, composição e interpretação próprias. Violão: Universidade de Iowa, no pacote tonejs-instruments, de Nicholaus Brosowsky (CC BY 3.0). Contrabaixo e flauta: VSCO 2 Community Edition (CC0). Vibrafone: VCSL (CC0). Escovinhas: FluidR3 GM, de Frank Wen (MIT).",
  },
  {
    id: "caixinha",
    nome: "Valsa da Caixinha",
    autor: "Trilha da casa",
    clima: "Delicada, de caixinha",
    estilo: "caixinha",
    duracao: 74.44,
    compassos: [0.101, 1.892, 3.799, 5.583, 7.366, 9.156, 10.945, 12.728, 14.505, 16.293, 18.068, 19.856, 21.647, 23.43, 25.217, 27.008, 28.821, 30.613, 32.403, 34.187, 35.964, 37.729, 39.493, 41.258, 43.024, 44.793, 46.566, 48.34, 50.11, 51.897, 53.681, 55.465, 57.258, 59.06, 60.938, 63.005, 65.344, 68.145],
    picos: [0.46, 0.69, 0.68, 0.44, 0.83, 0.69, 0.68, 0.67, 0.72, 0.82, 0.82, 1, 0.77, 0.84, 0.83, 0.76, 0.75, 0.92, 0.93, 0.71, 0.69, 0.51, 0.94, 0.83, 0.71, 0.77, 0.81, 0.63, 0.56, 0.73, 0.69, 0.73, 0.89, 0.8, 0.71, 0.74, 0.78, 0.77, 0.61, 0.87, 0.77, 0.71, 0.81, 0.93, 0.74, 0.76, 0.67, 0.79, 0.92, 0.91, 0.73, 0.81, 1, 0.81, 0.76, 0.68, 0.76, 0.86, 0.88, 0.86, 0.82, 0.67, 0.83, 0.75, 0.92, 0.9, 0.81, 0.71, 1, 0.84, 0.8, 0.83, 0.84, 0.76, 0.81, 0.88, 0.84, 0.82, 0.99, 0.87, 0.77, 0.72, 0.86, 0.85, 0.78, 0.87, 0.83, 0.78, 0.89, 0.94, 0.75, 0.75, 0.7, 0.81, 0.88, 0.84, 0.84, 0.81, 0.87, 0.78, 0.72, 0.87, 0.72, 0.61, 0.65, 0.82, 0.67, 0.6, 0.71, 0.65, 0.86, 0.79, 0.58, 0.46, 0.54, 0.35, 0.62, 0.18, 0.04, 0.03],
    credito: "Valsa da Caixinha, composição e interpretação próprias. Caixinha de música feita por síntese própria. Cordas: VSCO 2 Community Edition (CC0).",
  },
  {
    id: "pedido",
    nome: "O Pedido",
    autor: "Trilha da casa",
    clima: "Para a hora do sim",
    estilo: "cordas",
    duracao: 99.87,
    compassos: [0.102, 3.449, 6.784, 9.995, 13.084, 16.265, 19.61, 22.709, 25.782, 29.013, 32.482, 35.571, 38.634, 41.698, 44.769, 47.806, 50.835, 53.945, 57.79, 60.968, 64.018, 67.088, 70.232, 73.348, 76.506, 79.789, 83.504, 87.127, 92.252],
    picos: [0.55, 0.5, 0.49, 0.48, 0.55, 0.48, 0.52, 0.42, 0.7, 0.66, 0.72, 0.62, 0.71, 0.6, 0.63, 0.81, 0.7, 0.8, 0.74, 0.73, 0.64, 0.66, 0.78, 0.74, 0.61, 0.81, 0.64, 0.76, 0.77, 0.63, 0.8, 0.78, 0.76, 0.73, 0.78, 0.7, 0.7, 0.76, 0.67, 0.72, 0.74, 0.73, 0.72, 0.64, 0.82, 0.67, 0.78, 0.76, 0.75, 0.7, 0.82, 0.71, 0.81, 0.82, 0.79, 0.84, 0.77, 0.89, 0.9, 0.85, 0.73, 0.87, 0.84, 0.89, 0.92, 0.8, 0.86, 0.9, 0.92, 1, 1, 0.97, 0.98, 1, 0.9, 0.91, 0.95, 0.95, 0.98, 0.96, 0.94, 0.95, 0.94, 0.93, 0.97, 0.94, 0.96, 0.81, 0.99, 0.93, 0.88, 0.89, 0.96, 0.9, 0.92, 0.83, 0.76, 0.71, 0.74, 0.74, 0.8, 0.72, 0.72, 0.61, 0.7, 0.65, 0.64, 0.67, 0.57, 0.52, 0.59, 0.9, 0.56, 0.51, 0.48, 0.45, 0.44, 0.43, 0.38, 0.09],
    credito: "O Pedido, composição e interpretação próprias. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0). Cordas e harpa: VSCO 2 Community Edition (CC0).",
  },
  {
    id: "passeio",
    nome: "Passeio a Dois",
    autor: "Trilha da casa",
    clima: "Alegre, de mãos dadas",
    estilo: "alegre",
    duracao: 83.73,
    compassos: [0.102, 2.41, 4.683, 6.941, 9.228, 11.492, 13.764, 16.038, 18.301, 20.567, 22.841, 25.106, 27.407, 29.68, 31.95, 34.228, 36.498, 38.767, 41.043, 43.328, 45.667, 48.023, 50.398, 52.772, 55.212, 57.465, 59.701, 61.93, 64.179, 66.428, 68.666, 70.928, 73.177, 75.451, 78.122],
    picos: [0.43, 0.49, 0.49, 0.48, 0.51, 0.44, 0.46, 0.52, 0.46, 0.5, 0.48, 0.46, 0.47, 0.72, 0.93, 0.88, 0.74, 0.81, 0.8, 0.72, 0.82, 0.76, 0.75, 0.79, 0.6, 0.87, 0.81, 0.8, 0.82, 0.8, 0.85, 0.8, 0.97, 0.88, 0.86, 0.81, 0.8, 0.72, 0.67, 0.9, 0.85, 0.96, 0.81, 0.77, 0.92, 0.86, 0.84, 1, 0.85, 0.83, 0.77, 0.89, 0.91, 0.93, 0.88, 0.86, 0.78, 0.83, 0.95, 0.7, 0.78, 0.72, 0.79, 0.75, 0.65, 0.6, 0.59, 0.77, 0.74, 0.63, 0.81, 0.45, 0.79, 0.53, 0.77, 0.83, 0.5, 0.59, 0.49, 0.98, 0.86, 0.91, 0.85, 0.9, 0.89, 0.89, 0.96, 1, 0.92, 0.81, 0.86, 1, 0.89, 0.94, 0.92, 0.83, 0.96, 0.83, 0.92, 0.75, 0.88, 0.83, 0.75, 0.81, 0.89, 0.89, 0.79, 0.96, 0.87, 0.94, 0.72, 0.67, 0.81, 0.47, 0.42, 0.35, 0.28, 0.15, 0.03, 0.03],
    credito: "Passeio a Dois, composição e interpretação próprias. Violões: Universidade de Iowa, no pacote tonejs-instruments, de Nicholaus Brosowsky (CC BY 3.0). Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0). Contrabaixo e cordas: VSCO 2 Community Edition (CC0). Palmas, chocalho e sininhos: VCSL (CC0).",
  },
];

/** As trilhas de modelagem/trilhas/compor.py, com os números em trilhas-dados.ts. */
const CASA: Pick<Trilha, "id" | "nome" | "clima" | "estilo">[] = [
  { id: "primeira-carta", nome: "Primeira carta", clima: "Piano macio, para ler devagar", estilo: "piano" },
  { id: "abraco", nome: "Abraço", clima: "Cordas e harpa, para emocionar", estilo: "cordas" },
  { id: "varanda", nome: "Varanda", clima: "Violão de bossa, fim de tarde", estilo: "violao" },
  { id: "lembranca", nome: "Caixinha de música", clima: "Delicada, com cara de lembrança", estilo: "caixinha" },
  { id: "domingo", nome: "Domingo de sol", clima: "Ukulele e palmas, para sorrir", estilo: "alegre" },
  { id: "valsa", nome: "Valsa para dois", clima: "Piano e cordas, para dançar junto", estilo: "piano" },
  { id: "xote", nome: "Xote do reencontro", clima: "Sanfona, triângulo e zabumba", estilo: "alegre" },
];
TRILHAS.push(...CASA.map((t) => ({ ...t, autor: "Trilha da casa", credito: `${t.nome}, composição e interpretação próprias, com instrumentos de síntese própria.`, ...DADOS[t.id] })));

export function getTrilha(id: string | null | undefined): Trilha | undefined {
  return TRILHAS.find((t) => t.id === id);
}
export const arquivoDaTrilha = (id: string) => `/trilhas/${id}.m4a`;
export const capaDaTrilha = (id: string) => `/trilhas/${id}.webp`;
