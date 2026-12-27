import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** Bloco do tamanho do que vai chegar: a tela abre com a forma certa e nada pula de lugar. */
export function Osso({ alto, largo = "100%", raio = "0.6rem", className }: { alto: string; largo?: string; raio?: string; className?: string }) {
  return <i className={cn("osso", className)} style={{ height: alto, width: largo, borderRadius: raio } as CSSProperties} aria-hidden="true" />;
}

/** Envolve o esqueleto e avisa o leitor de tela uma vez só. */
export function Esperando({ texto, className, children }: { texto: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("esperando", className)} role="status" aria-busy="true">
      <span className="sr-only">{texto}</span>
      {children}
    </div>
  );
}

export function EsqueletoPasso({ passo }: { passo: number }) {
  return (
    <main className="write-main mx-auto w-full max-w-5xl px-5">
      <Esperando texto="Abrindo a sua carta" className="mt-6">
        {passo === 2 ? null : (
          <>
            <Osso alto="0.9rem" largo="6rem" />
            <Osso alto="2.1rem" largo="80%" />
          </>
        )}
        {passo === 2 ? <Osso alto="min(62dvh, 32rem)" raio="1rem" /> : null}
        {passo === 3 ? <Osso alto="15rem" raio="1.4rem" /> : null}
        {passo === 5 ? <Osso alto="22rem" raio="1.2rem" /> : null}
        {passo === 3 || passo === 2 ? <Osso alto="2.9rem" raio="99px" /> : null}
        {passo >= 4 ? [0, 1, 2].map((i) => <Osso key={i} alto={passo === 4 ? "7rem" : passo === 5 ? "4rem" : "7.5rem"} raio="1.2rem" />) : null}
      </Esperando>
    </main>
  );
}

/** Lista de cartas ou avisos. */
export function EsqueletoLista({ texto, linhas = 3 }: { texto: string; linhas?: number }) {
  return (
    <Esperando texto={texto} className="mt-4">
      {Array.from({ length: linhas }, (_, i) => (
        <Osso key={i} alto="5rem" raio="1.1rem" />
      ))}
    </Esperando>
  );
}
