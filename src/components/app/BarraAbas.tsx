import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, House, Mails, PenLine, User } from "lucide-react";
import type { ReactNode } from "react";
import { useAvisos } from "@/components/app/avisos";
import { ABAS } from "@/components/app/navegacao";
import { MeasuredBar } from "@/components/ui/MeasuredBar";
import { useGoogleAdmin } from "@/lib/auth/use-admin";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

/** Barra de abas do celular: só nas telas-raiz (cartas, avisos, conta). */
export function BarraAbas() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (!ABAS.includes(path)) return null;
  return <Barra path={path} />;
}

function Barra({ path }: { path: string }) {
  const { user } = useCurrentUserState();
  const admin = useGoogleAdmin(user?.id);
  const { novos } = useAvisos(user?.id);

  function aba(to: string, nome: string, icone: ReactNode, selo?: ReactNode) {
    const aqui = path === to;
    return (
      <Link
        to={to}
        className="barra-aba"
        aria-current={aqui ? "page" : undefined}
        onClick={(e) => {
          // Tocar na aba em que já se está leva ao topo, como nos apps.
          if (!aqui) return;
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      >
        <i aria-hidden="true">{icone}</i>
        <span>{nome}</span>
        {selo}
      </Link>
    );
  }

  return (
    <MeasuredBar spaceVar="--app-bar-space" className="barra-abas" role="navigation" aria-label="Abas">
      {aba("/", "Início", <House size={23} />)}
      {aba("/acompanhar", "Cartas", <Mails size={23} />)}
      <Link to="/escrever" className="barra-aba barra-escrever">
        <i aria-hidden="true">
          <PenLine size={22} />
        </i>
        <span>Escrever</span>
      </Link>
      {aba(
        "/avisos",
        "Avisos",
        <Bell size={23} />,
        novos ? (
          <b className="barra-selo">
            {novos > 9 ? "9+" : novos}
            <span className="sr-only"> sem ler</span>
          </b>
        ) : null,
      )}
      {aba(admin ? "/admin" : "/conta", "Conta", <User size={23} />)}
    </MeasuredBar>
  );
}
