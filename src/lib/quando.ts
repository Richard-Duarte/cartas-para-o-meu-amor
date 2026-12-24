/**
 * Data que veio do banco como texto ("2026-12-28 15:00:00.1+00"). O Chrome entende assim; versões do Safari
 * respondem "Invalid Date". Aqui ela vira ISO antes de ser lida.
 */
export function quando(texto: string | number | Date): Date {
  if (typeof texto !== "string") return new Date(texto);
  return new Date(texto.trim().replace(/^(\d{4}-\d\d-\d\d) /, "$1T").replace(/(T.*[+-]\d\d)$/, "$1:00"));
}
