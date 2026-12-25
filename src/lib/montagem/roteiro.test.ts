import assert from "node:assert/strict";
import { test } from "node:test";
import { getTrilha, TRILHAS } from "../trilhas.ts";
import { fazRoteiro } from "./roteiro.ts";

const fotos = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), w: 900, h: 1200 }));
const som = (id: string, inicio = 0, fim = 60) => ({ fonte: "trilha" as const, id, titulo: id, duracao: 60, inicio, fim });

test("o filme tem abertura, uma cena por foto e final, sem buraco entre elas", () => {
  for (const n of [3, 7, 20]) {
    const { cenas, total } = fazRoteiro({ fotos: fotos(n), ritmo: "medio", som: som("varanda") });
    assert.deepEqual(cenas.map((c) => c.tipo), ["abre", ...Array(n).fill("foto"), "fim"]);
    assert.deepEqual(cenas.filter((c) => c.tipo === "foto").map((c) => c.foto), [...Array(n).keys()]);
    cenas.slice(1).forEach((c, i) => assert.equal(c.ini, cenas[i].fim));
    assert.equal(cenas[0].ini, 0);
    assert.equal(cenas.at(-1)?.fim, total);
  }
});

test("com trilha da casa, toda troca cai numa batida da música", () => {
  for (const { id } of TRILHAS) {
    const trilha = getTrilha(id);
    assert.ok(trilha, id);
    const { cenas } = fazRoteiro({ fotos: fotos(8), ritmo: "medio", som: som(id) });
    const batidas = trilha.compassos.flatMap((c, i) => {
      const passo = ((trilha.compassos[i + 1] ?? c + (c - (trilha.compassos[i - 1] ?? 0))) - c) / trilha.tempos;
      return Array.from({ length: trilha.tempos }, (_, b) => c + b * passo);
    });
    for (const c of cenas.slice(1)) assert.ok(batidas.some((b) => Math.abs(b - c.ini) < 0.02), `${id}: troca em ${c.ini.toFixed(2)} s fora da batida`);
  }
});

test("calmo dura mais que médio, que dura mais que animado; sem música também funciona", () => {
  for (const musica of [som("valsa"), null]) {
    const [calmo, medio, animado] = (["calmo", "medio", "animado"] as const).map((ritmo) => fazRoteiro({ fotos: fotos(10), ritmo, som: musica }).total);
    assert.ok(calmo > medio && medio > animado, `${calmo} ${medio} ${animado}`);
  }
});

test("nenhuma foto passa rápido demais para ser vista", () => {
  for (const { id } of TRILHAS) for (const c of fazRoteiro({ fotos: fotos(20), ritmo: "animado", som: som(id) }).cenas) assert.ok(c.fim - c.ini >= 1.2, `${id}: ${c.fim - c.ini}`);
});
