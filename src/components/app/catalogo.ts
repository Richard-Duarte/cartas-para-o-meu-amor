import { bootCatalog } from "@/lib/catalog";

let pedido: Promise<void> | null = null;
let naMao = false;

/** Papéis e preços vêm do servidor uma vez por visita; a cobrança é sempre refeita lá. */
export function carregarCatalogo() {
  pedido ??= Promise.resolve(bootCatalog()).then(() => {
    naMao = true;
  });
  return pedido;
}

/** Já chegou? Então a tela abre na hora, sem passar pelo esqueleto. */
export const catalogoNaMao = () => naMao;
