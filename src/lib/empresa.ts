/**
 * Quem vende. O Decreto 7.962/2013 (art. 2º) pede nome, CNPJ ou CPF e endereço à vista no site.
 * Os dados vêm de variáveis de ambiente (docs/juridico.md); vazias, o rodapé não inventa nada.
 */
export const CONTACT_EMAIL = "contato.cartaparaomeuamor@gmail.com";

const v = (s: unknown) => String(s ?? "").trim();

export const EMPRESA = {
  nome: v(import.meta.env.VITE_EMPRESA_NOME),
  documento: v(import.meta.env.VITE_EMPRESA_DOCUMENTO),
  endereco: v(import.meta.env.VITE_EMPRESA_ENDERECO),
  encarregado: v(import.meta.env.VITE_ENCARREGADO_NOME),
};
