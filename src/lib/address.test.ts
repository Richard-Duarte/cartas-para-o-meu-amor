import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { formatCep, lookupCep } from "./address.ts";

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});
const responde = (corpo: unknown, ok = true) => {
  globalThis.fetch = (async () => ({ ok, json: async () => corpo })) as unknown as typeof fetch;
};

test("a faixa de números do CEP não vira complemento do endereço", async () => {
  for (const complemento of ["de 612 a 1510 - lado par", "até 610 - lado par", "lado ímpar", "de 2133 ao fim - lado ímpar"]) {
    responde({ logradouro: "Avenida Paulista", complemento, bairro: "Bela Vista", localidade: "São Paulo", uf: "SP" });
    const r = await lookupCep("01310-100");
    assert.ok(!("error" in r));
    assert.equal(r.complement, "", complemento);
    assert.equal(r.city, "São Paulo");
  }
});

test("complemento de verdade fica", async () => {
  responde({ logradouro: "Rua A", complemento: "Bloco 2", localidade: "Recife", uf: "PE" });
  const r = await lookupCep("50000-000");
  assert.ok(!("error" in r));
  assert.equal(r.complement, "Bloco 2");
});

test("CEP incompleto, inexistente ou fora do ar viram aviso, não quebra", async () => {
  assert.ok("error" in (await lookupCep("123")));
  responde({ erro: true });
  assert.ok("error" in (await lookupCep("99999-999")));
  responde(null, false);
  assert.ok("error" in (await lookupCep("01310-100")));
  assert.equal(formatCep("01310100"), "01310-100");
});
