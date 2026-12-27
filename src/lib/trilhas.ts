/** Trilhas próprias, livres para tocar na carta e para ficar gravadas no vídeo baixado (ver docs/trilhas.md).
 *  Arquivo gerado por modelagem/trilhas/gera.py: para mudar, mude lá e gere de novo. */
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
    compassos: [0.113, 2.556, 4.966, 7.356, 9.792, 12.189, 14.467, 16.832, 19.32, 21.869, 24.32, 26.764, 29.271, 31.75, 34.022, 36.336, 38.757, 41.179, 43.637, 46.185, 48.795, 51.533, 53.899, 56.193, 58.485, 60.81, 63.095, 65.347, 67.627, 70.017, 72.43, 75.033, 77.574, 80.091, 82.537, 84.993, 87.573, 90.636, 94.118],
    picos: [0.68, 0.75, 0.33, 0.84, 0.76, 0.54, 0.83, 0.62, 0.71, 0.78, 0.56, 0.65, 0.85, 0.67, 0.85, 0.9, 0.8, 0.94, 0.91, 0.87, 0.87, 0.68, 0.64, 0.89, 0.7, 0.64, 0.82, 0.71, 0.59, 0.83, 0.6, 0.64, 0.68, 0.47, 0.61, 0.8, 0.69, 0.83, 0.87, 0.86, 0.95, 0.9, 0.78, 0.95, 0.77, 0.75, 0.93, 0.64, 0.86, 0.83, 0.56, 0.81, 0.78, 0.56, 0.64, 0.69, 0.46, 0.65, 0.71, 0.51, 0.51, 0.89, 0.91, 0.9, 0.96, 0.99, 0.91, 0.93, 0.91, 0.96, 0.88, 0.68, 0.99, 0.93, 0.92, 0.99, 0.82, 0.96, 1, 0.86, 1, 1, 0.99, 0.86, 0.66, 0.76, 0.86, 0.82, 0.88, 0.83, 0.65, 0.83, 0.86, 0.66, 0.86, 0.91, 0.95, 0.87, 0.87, 0.78, 0.81, 0.83, 0.71, 0.8, 0.66, 0.68, 0.56, 0.84, 0.34, 0.33, 0.21, 0.91, 0.54, 0.38, 0.31, 0.27, 0.19, 0.17, 0.13, 0.03],
    credito: "Gymnopédie nº 1, de Erik Satie, em domínio público. Interpretação própria. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).",
  },
  {
    id: "luar",
    nome: "Clair de Lune",
    autor: "Claude Debussy",
    clima: "Noite calma, lua cheia",
    estilo: "piano",
    duracao: 89.56,
    compassos: [0.112, 3.703, 7.516, 11.292, 15.212, 18.814, 22.53, 26.221, 30.712, 34.527, 38.155, 41.696, 45.255, 48.681, 52.154, 56.392, 59.985, 63.606, 67.217, 71.04, 75.431, 81.552],
    picos: [0.8, 0.45, 0.2, 0.62, 0.24, 0.75, 0.82, 0.48, 0.16, 0.12, 0.79, 0.84, 0.72, 0.27, 0.63, 0.76, 0.87, 0.56, 0.18, 0.12, 0.65, 0.78, 0.85, 0.98, 0.9, 0.86, 0.93, 0.57, 0.76, 0.45, 0.73, 0.84, 0.84, 0.84, 0.79, 0.69, 0.71, 0.61, 0.42, 0.75, 0.46, 0.79, 0.87, 0.63, 0.65, 0.38, 0.8, 0.86, 0.67, 0.32, 0.2, 0.84, 0.94, 0.69, 0.76, 0.42, 0.93, 0.84, 0.47, 0.72, 0.52, 0.96, 0.89, 0.73, 0.72, 0.88, 1, 0.68, 0.88, 0.43, 0.97, 1, 0.55, 0.8, 0.63, 0.59, 0.77, 0.79, 0.82, 0.8, 0.8, 0.84, 0.99, 1, 0.6, 0.71, 0.8, 0.78, 0.78, 0.8, 0.79, 0.85, 0.79, 0.91, 0.41, 0.82, 0.84, 0.65, 0.3, 0.72, 0.47, 0.68, 0.6, 0.63, 0.59, 0.48, 0.39, 0.34, 0.28, 0.76, 0.33, 0.2, 0.11, 0.07, 0.06, 0.05, 0.03, 0.03, 0.03, 0.03],
    credito: "Clair de Lune, de Claude Debussy, em domínio público. Interpretação própria. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).",
  },
  {
    id: "noturno",
    nome: "Noturno op. 9 nº 2",
    autor: "Frédéric Chopin",
    clima: "Apaixonada, para dançar juntinho",
    estilo: "piano",
    duracao: 92.18,
    compassos: [0.66, 6.687, 12.624, 18.319, 24.448, 30.095, 36.487, 41.959, 48.463, 54.318, 60.043, 65.958, 73.149, 79.868],
    picos: [0.74, 0.71, 0.56, 0.73, 0.84, 0.71, 0.78, 0.67, 0.89, 0.64, 1, 0.64, 0.88, 0.69, 0.82, 0.82, 0.77, 0.64, 0.76, 0.83, 0.77, 0.56, 0.84, 0.64, 0.76, 0.69, 0.88, 0.89, 0.76, 0.57, 0.7, 0.75, 0.65, 0.73, 0.65, 0.7, 0.57, 0.75, 0.54, 0.7, 0.68, 0.63, 0.84, 0.75, 0.59, 0.67, 0.52, 0.77, 0.74, 0.78, 0.78, 0.84, 0.77, 0.78, 0.84, 0.71, 0.81, 0.94, 0.85, 0.88, 0.95, 1, 0.93, 0.89, 0.79, 0.95, 0.99, 0.78, 0.77, 0.91, 0.91, 0.97, 1, 0.98, 0.9, 0.84, 0.82, 0.86, 0.88, 1, 0.89, 0.79, 0.82, 0.62, 0.86, 0.61, 0.83, 0.74, 0.69, 0.87, 0.86, 0.78, 0.61, 0.53, 0.53, 0.69, 0.77, 0.69, 0.7, 0.68, 0.71, 0.63, 0.65, 0.52, 0.58, 0.34, 0.43, 0.37, 0.17, 0.12, 0.49, 0.43, 0.29, 0.22, 0.18, 0.14, 0.09, 0.08, 0.08, 0.03],
    credito: "Noturno op. 9 nº 2, de Frédéric Chopin, em domínio público. Interpretação própria a partir da primeira edição transcrita pelo Instituto Fryderyk Chopin (CC BY 4.0). Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).",
  },
];

export function getTrilha(id: string | null | undefined): Trilha | undefined {
  return TRILHAS.find((t) => t.id === id);
}
export const arquivoDaTrilha = (id: string) => `/trilhas/${id}.m4a`;
export const capaDaTrilha = (id: string) => `/trilhas/${id}.webp`;
