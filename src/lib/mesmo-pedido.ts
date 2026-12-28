type Solto = Record<string, unknown>;

/** O pedido sem o que muda entre dois toques no mesmo botão. Sobra só o que decide que carta sai, para onde e como. */
export function essencia(pedido: object): string {
  const { sendKey: _k, paidBrl: _p, attribution: _a, origin: _o, method: _m, ...resto } = pedido as Solto;
  return JSON.stringify(Object.keys(resto).sort().filter((k) => resto[k] !== undefined).map((k) => [k, resto[k]]));
}

/** Mesma carta, mesmo endereço, mesma data, mesmas surpresas? Mudou qualquer coisa: é outro pedido. */
export const pedidoIgual = (a: object, b: object) => essencia(a) === essencia(b);
