import type { Som } from "@/lib/midia";
import { TRILHAS } from "@/lib/trilhas";

type Props = {
  valor: Som | null;
  onChange: (som: Som | null) => void;
  /** Na carta a música é um extra com preço; no vídeo ela já está incluída. */
  contexto: "carta" | "montagem";
  /** Tamanho do vídeo em segundos: sugere um trecho desse tamanho. */
  duracaoAlvo?: number;
};

/** Escolher a música (trilha da casa, YouTube ou áudio da pessoa) e o trecho. */
export default function EscolheMusica({ valor, onChange, contexto }: Props) {
  return (
    <select value={valor?.id ?? ""} aria-label="Música" onChange={(e) => {
      const t = TRILHAS.find((x) => x.id === e.target.value);
      onChange(t ? { fonte: "trilha", id: t.id, titulo: t.nome, autor: t.autor, duracao: t.duracao, inicio: 0, fim: 0, repetir: contexto === "carta" } : null);
    }}>
      <option value="">Sem música</option>
      {TRILHAS.map((t) => (
        <option key={t.id} value={t.id}>
          {t.nome}
        </option>
      ))}
    </select>
  );
}
