import { useEffect, useRef, useState } from "react";
import type { Voz } from "@/lib/pages";
import { tomarSom } from "@/lib/som/foco";
import type { Tocador } from "@/lib/som/tocador";

type Props = { voz: Voz; /** No editor: só o desenho; o toque é da caixa. */ editando?: boolean };

export default function PlayerVoz({ voz, editando = false }: Props) {
  const [tocando, setTocando] = useState(false);
  const som = useRef<Tocador | null>(null);
  const solta = useRef<(() => void) | null>(null);
  useEffect(() => () => {
    som.current?.destruir();
    solta.current?.();
  }, []);
  async function alterna() {
    if (tocando) return som.current?.pausar();
    if (!som.current) {
      const { criarTocador } = await import("@/lib/som/tocador");
      som.current = await criarTocador({ fonte: "audio", id: voz.id, titulo: "Recado de voz", duracao: voz.s, inicio: 0, fim: 0 });
      som.current.aoMudar((e) => {
        setTocando(e === "tocando");
        if (e !== "tocando" && e !== "carregando") solta.current?.();
      });
    }
    solta.current = tomarSom(() => som.current?.pausar());
    await som.current.tocar();
  }
  return (
    <button type="button" tabIndex={editando ? -1 : undefined} onClick={() => void alterna()} style={{ width: "100%", height: "100%", borderRadius: 999, background: "#b62f51", color: "#fff", pointerEvents: editando ? "none" : undefined }}>
      {tocando ? "Pausar" : "Ouvir"} · {Math.round(voz.s)}s
    </button>
  );
}
