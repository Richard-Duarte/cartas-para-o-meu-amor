import assert from "node:assert/strict";
import test from "node:test";
import { CAPITULOS } from "../src/components/mundo/capitulos.js";
import { PARADAS } from "../src/components/mundo/viagem.js";

test("cada parada cai dentro do seu capítulo, em ordem", () => {
  assert.equal(PARADAS.length, 12);
  CAPITULOS.forEach((c, i) => assert.ok(PARADAS[i] >= c.de && PARADAS[i] <= c.ate, c.id));
  for (let i = 1; i < PARADAS.length; i++) assert.ok(PARADAS[i] > PARADAS[i - 1]);
});
