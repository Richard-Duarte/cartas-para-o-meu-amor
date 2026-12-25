import { Link } from "@tanstack/react-router";
import { SiteHeader } from "./SiteHeader";

/** Endereço que não existe. */
export function NaoAchou() {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="nao-achou">
        <img src="/messengers/cutout/pigeon.webp" alt="" width={220} height={220} onError={(e) => (e.currentTarget.hidden = true)} />
        <h1 className="font-logo text-4xl italic sm:text-5xl">O pombo não achou esta página.</h1>
        <p className="text-muted">O endereço pode ter mudado ou vindo cortado. Se era o link de uma carta, peça para quem enviou mandar de novo.</p>
        <div>
          <Link to="/escrever" className="pay-submit nao-achou-acao">
            Escrever uma carta
          </Link>
          <Link to="/acompanhar" className="nao-achou-outra">
            Acompanhar uma carta
          </Link>
        </div>
      </main>
    </div>
  );
}
