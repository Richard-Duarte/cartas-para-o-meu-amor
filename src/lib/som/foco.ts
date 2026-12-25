/**
 * Um som de cada vez na carta. A música é o fundo: para quando um recado de voz ou o vídeo toca e volta
 * depois. Entre recados e vídeo, quem começa cala o anterior.
 */
type Dono = { parar: () => void };
let frente: Dono | null = null;
const fundos = new Set<(livre: boolean) => void>();

/** Recado de voz ou vídeo vai tocar. Devolve a função de "terminei" (pode chamar mais de uma vez). */
export function tomarSom(parar: () => void): () => void {
  const eu: Dono = { parar };
  const antes = frente;
  frente = eu;
  antes?.parar();
  if (!antes) fundos.forEach((f) => f(false));
  return () => {
    if (frente !== eu) return;
    frente = null;
    fundos.forEach((f) => f(true));
  };
}

/** Música de fundo: avisada com `false` (cale) e `true` (pode voltar). Devolve como sair da lista. */
export function ouvirSomDaFrente(f: (livre: boolean) => void): () => void {
  fundos.add(f);
  if (frente) f(false);
  return () => void fundos.delete(f);
}
