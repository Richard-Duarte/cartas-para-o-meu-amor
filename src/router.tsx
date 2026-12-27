import { createRouter } from "@tanstack/react-router";
import { ligarNavegacao } from "@/components/app/navegacao";
import { AppErrorComponent } from "@/lib/error-component";
import { NaoAchou } from "@/components/layout/NaoAchou";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const router = createRouter({
    routeTree,
    defaultErrorComponent: AppErrorComponent,
    defaultNotFoundComponent: NaoAchou,
    // Voltar devolve a tela na altura em que estava; tela nova já nasce no topo, sem rolar até lá.
    scrollRestoration: true,
    scrollRestorationBehavior: "instant",
    // O dedo encosta no link e a próxima tela já começa a baixar.
    defaultPreload: "intent",
  });
  if (typeof document !== "undefined") ligarNavegacao(router);
  return router;
}
