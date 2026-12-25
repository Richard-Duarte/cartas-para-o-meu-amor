import assert from "node:assert/strict";
import test from "node:test";
import { cidadePerto } from "../../lib/cidades.ts";
import { alisa, menorCaminho } from "./rotaTerra.js";

test("quem anda contorna a baía em vez de atravessar o mar", () => {
  const n = 40;
  const mar = new Uint8Array(n * n);
  // Uma baía aberta para baixo, entre a saída e a chegada.
  for (let y = 10; y < n; y++) for (let x = 14; x < 26; x++) mar[y * n + x] = 1;
  const rota = menorCaminho(mar, n, [5, 25], [35, 25]);
  assert.deepEqual(rota[0], [5, 25]);
  assert.deepEqual(rota[rota.length - 1], [35, 25]);
  assert.ok(rota.every(([x, y]: number[]) => !mar[y * n + x]));
  const lisa = alisa(rota, 100, 2, 3);
  assert.equal(lisa.length, 101);
  assert.deepEqual(lisa[0], [5, 25]);
});
test("ilha: a travessia existe quando não há terra", () => {
  const n = 20;
  const mar = new Uint8Array(n * n).fill(1);
  assert.ok(menorCaminho(mar, n, [1, 1], [18, 18]).length > 10);
});
test("cidade conhecida mais perto", () => {
  assert.equal(cidadePerto(-23.0, -45.6), "Taubaté");
  assert.equal(cidadePerto(-30, -30), null);
});
