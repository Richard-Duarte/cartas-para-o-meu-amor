import assert from "node:assert/strict";
import test from "node:test";
import { avanco, criarMola, rolagemDe, TELAS } from "./compasso.js";

test("a rolagem só avança a cena, das pontas ao fim", () => {
  assert.equal(avanco(0), 0);
  assert.ok(Math.abs(avanco(TELAS) - 1) < 1e-9);
  for (let i = 1; i <= 2000; i++) assert.ok(avanco((i / 2000) * TELAS) > avanco(((i - 1) / 2000) * TELAS));
});
test("atalho volta ao mesmo ponto", () => {
  for (const p of [0.07, 0.3, 0.43, 0.6, 0.91]) assert.ok(Math.abs(avanco(rolagemDe(p)) - p) < 1e-6);
});
test("a mola tem peso, não passa do ponto e para", () => {
  for (const hz of [30, 60, 120]) {
    const m = criarMola();
    let antes = 0;
    let t = 0;
    while (!(m.x === 1.8 && m.parada) && t < 6) {
      const x = m.passo(1.8, 1 / hz);
      assert.ok(x >= antes && x <= 1.8);
      antes = x;
      t += 1 / hz;
    }
    assert.ok(t > 1.2 && t < 3.2, `${hz} Hz: ${t}`);
  }
});
test("gesto forte tem teto, e no fim o atraso se desfaz sem estalo", () => {
  const m = criarMola();
  let maior = 0;
  for (let i = 0; i < 300; i++) {
    const a = m.x;
    maior = Math.max(maior, (m.passo(6, 1 / 60) - a) * 60);
  }
  assert.ok(maior < 6);
  const n = criarMola();
  let salto = 0;
  for (let i = 0; i < 180; i++) {
    const a = n.x;
    salto = Math.max(salto, n.passo(1.6, 1 / 60, 0.4) - a);
  }
  assert.ok(salto < 0.09, `${salto}`);
  assert.ok(1.6 - n.x < 0.05);
});
