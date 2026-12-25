import assert from "node:assert/strict";
import test from "node:test";
import { criarRitmo } from "./qualidade.js";

/** Simula a tela: `custo(escala, cada)` diz quanto dura cada quadro do navegador. */
function roda(custo: (escala: number, cada: number) => number, ms: number) {
  const mudou: number[] = [];
  const r = criarRitmo({ aoMudar: (k: number) => mudou.push(k), min: 0.58 });
  let t = 1000;
  let desenhos = 0;
  while (t < 1000 + ms) {
    t += custo(r.escala, r.cada);
    r.mede(t);
    if (r.vez(t)) desenhos++;
  }
  return { r, mudou, porSegundo: (desenhos / ms) * 1000 };
}

test("usa a taxa inteira da tela", () => {
  for (const hz of [60, 90, 120, 144]) {
    const { porSegundo, mudou } = roda(() => 1000 / hz, 6000);
    assert.ok(Math.abs(porSegundo - hz) < 2, `${hz}: ${porSegundo}`);
    assert.equal(mudou.length, 0);
  }
});
test("engasgo isolado não mexe na imagem", () => {
  let i = 0;
  assert.equal(roda(() => (++i % 40 === 0 ? 34 : 16.7), 8000).mudou.length, 0);
});
test("máquina apertada perde definição até ficar firme", () => {
  const { r, mudou } = roda((k) => (k > 0.8 ? 33.4 : 16.7), 9000);
  assert.ok(mudou.length > 0 && r.escala <= 0.8 && r.cada === 1);
});
test("tela de 120 Hz que não acompanha fica firme em 60", () => {
  let i = 0;
  const { r } = roda((_, cada) => (++i < 60 || cada === 2 ? 8.33 : 16.7), 12000);
  assert.equal(r.cada, 2);
  assert.equal(r.escala, 1);
});
