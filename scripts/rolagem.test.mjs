import assert from "node:assert/strict";
import test from "node:test";
import { CAPITULOS } from "../src/components/mundo/capitulos.js";
import { avancoDoPasso, cenaAberta, cenaPerto, criarCamera, PARADAS, RITMO, ULTIMA } from "../src/components/mundo/viagem.js";

test("cada parada cai dentro do seu capítulo, em ordem", () => {
  assert.equal(PARADAS.length, 12);
  CAPITULOS.forEach((c, i) => assert.ok(PARADAS[i] >= c.de && PARADAS[i] <= c.ate, c.id));
  for (let i = 1; i < PARADAS.length; i++) assert.ok(PARADAS[i] > PARADAS[i - 1]);
});

test("o mapa passa por todas as paradas, nunca volta e responde desde o primeiro toque", () => {
  PARADAS.forEach((p, i) => assert.ok(Math.abs(avancoDoPasso(i) - p) < 1e-9));
  for (let s = 0, antes = -1; s <= ULTIMA; s += 0.01) { const p = avancoDoPasso(s); assert.ok(p > antes, `passo ${s}`); antes = p; }
  assert.equal(avancoDoPasso(-3), 0);
  assert.equal(avancoDoPasso(99), 1);
  assert.ok(avancoDoPasso(0.05) > 0.003, "a primeira cena reage ao dedo");
});

/** Leva a câmera até o alvo e devolve o caminho. `quadros` = duração de cada quadro (ms). */
function viaja(de, alvo, ritmo, quadros = () => 16.7) {
  const c = criarCamera(), r = [];
  c.poe(de);
  for (let i = 0; i < 2000; i++) { const dt = quadros(i) / 1000, antes = c.p, chegou = c.segue(alvo, dt, ritmo); r.push({ p: c.p, v: c.v, dt, anda: c.p - antes }); if (chegou) return r; }
  assert.fail("a câmera não parou");
}

test("chega sem passar do ponto, para os dois lados e em qualquer tela", () => {
  for (const ritmo of Object.values(RITMO)) for (const ms of [8.3, 16.7, 33.3]) for (const [de, ate] of [[0, 0.1], [0.545, 0.609], [0.609, 0.545], [0.1, 0.9], [1, 0]]) {
    let antes = de;
    for (const { p } of viaja(de, ate, ritmo, () => ms)) { assert.ok(ate > de ? p >= antes - 1e-9 && p <= ate + 1e-9 : p <= antes + 1e-9 && p >= ate - 1e-9); antes = p; }
    assert.equal(antes, ate);
  }
});

test("uma cena leva de 0,7 a 2,5 s e respeita o limite de velocidade", () => {
  for (let i = 1; i < PARADAS.length; i++) for (const [a, b] of [[i - 1, i], [i, i - 1]]) {
    const r = viaja(PARADAS[a], PARADAS[b], RITMO.solto), perto = r.findIndex(({ p }) => Math.abs(p - PARADAS[b]) < 0.002);
    assert.ok(perto * 16.7 > 700 && perto * 16.7 < 2500, `${CAPITULOS[a].id} a ${CAPITULOS[b].id}: ${Math.round(perto * 16.7)} ms`);
    assert.ok(Math.max(...r.map(({ v }) => Math.abs(v))) <= RITMO.solto.teto * 1.02);
  }
});

test("o coração de fumaça passa devagar", () => {
  for (const { p, v } of viaja(PARADAS[1], PARADAS[2], RITMO.solto)) if (p > 0.135 && p < 0.155) assert.ok(v <= 0.066, `p ${p}: ${v}`);
});

test("quadro atrasado não vira pulo, nem num salto longo", () => {
  for (const { anda } of viaja(0, 1, RITMO.solto, (i) => (i % 9 === 4 ? 400 : 16.7))) assert.ok(Math.abs(anda) <= 0.018 + 1e-9);
});

test("o cartão abre perto da parada e não pisca na divisa", () => {
  assert.equal(cenaAberta(3.1, -1), 3);
  assert.equal(cenaAberta(3.5, 3), -1);
  assert.equal(cenaAberta(3.34, 3), 3, "aberto: aguenta até 0,36");
  assert.equal(cenaAberta(3.34, -1), -1, "fechado: só abre em 0,32");
  assert.equal(cenaAberta(3.7, 3), 4);
  assert.equal(cenaPerto(3.52, 3), 3);
  assert.equal(cenaPerto(3.52, 4), 4);
  assert.equal(cenaPerto(3.6, 3), 4);
});
