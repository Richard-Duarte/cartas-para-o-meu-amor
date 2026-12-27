import { createFileRoute } from "@tanstack/react-router";
import { marcarLido, useAvisos } from "@/components/app/avisos";
import { EsqueletoLista } from "@/components/app/Esqueleto";
import { ListaAvisos } from "@/components/app/ListaAvisos";
import { useMontou } from "@/components/app/montou";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/avisos")({
  head: () => ({ meta: [{ title: "Avisos · Carta para o meu amor" }] }),
  component: AvisosPage,
});

function AvisosPage() {
  const { user, isPending } = useCurrentUserState();
  const montou = useMontou();
  const { itens, pronto, novos } = useAvisos(user?.id);
  if (montou && !isPending && !user) return <RedirectToSignIn next="/avisos" />;
  return (
    <div className="min-h-dvh">
      <SiteHeader titulo="Avisos" />
      <main className="tela-aba">
        <h1>Avisos</h1>
        <div className="avisos-topo">
          <p>{!pronto ? "\u00a0" : novos ? `${novos} sem ler` : "Tudo lido"}</p>
          <button type="button" disabled={!novos} onClick={() => marcarLido()}>
            Marcar todos como lidos
          </button>
        </div>
        {!pronto ? (
          <EsqueletoLista texto="Abrindo os avisos" linhas={4} />
        ) : itens.length ? (
          <div className="avisos-lista">
            <ListaAvisos itens={itens} />
          </div>
        ) : (
          <p className="notice-empty">Nada por aqui ainda.</p>
        )}
      </main>
    </div>
  );
}
