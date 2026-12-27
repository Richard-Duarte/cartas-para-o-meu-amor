import { Share } from "lucide-react";
import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from "react";
import type { Letter } from "@/lib/letters";
import "./share-letter.css";

const carregaFolha = () => import("./ShareLetterFolha");
const ShareLetterFolha = lazy(carregaFolha);
const Abrir = createContext<(() => void) | null>(null);

/**
 * Compartilhar a carta como imagem (Instagram Stories, Facebook…). Fica em volta da página da carta: a barra da
 * página e a da carta aberta em tela cheia abrem a mesma folha.
 */
export function CompartilharCarta({ carta, chegou, children }: { carta: Letter; chegou: boolean; children: ReactNode }) {
  const [aberta, setAberta] = useState(false);
  return (
    <Abrir.Provider value={() => setAberta(true)}>
      {children}
      {aberta ? (
        <Suspense fallback={null}>
          <ShareLetterFolha carta={carta} chegou={chegou} onFechar={() => setAberta(false)} />
        </Suspense>
      ) : null}
    </Abrir.Provider>
  );
}

/** Só aparece dentro de `CompartilharCarta` (no estúdio e no painel não há carta enviada para mostrar). */
export function BotaoCompartilhar() {
  const abrir = useContext(Abrir);
  if (!abrir) return null;
  return (
    <button type="button" className="compartilhar-botao" onPointerDown={() => void carregaFolha().catch(() => {})} onClick={abrir}>
      <Share size={17} aria-hidden="true" />
      Compartilhar
    </button>
  );
}
