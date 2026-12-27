import assert from "node:assert/strict";
import { test } from "node:test";
import type { Montagem, Ritmo, Som } from "../midia";
import { TRILHAS } from "../trilhas.ts";
import { roteiroDe } from "./roteiro.ts";

const jeito = { capaComFoto: true, duplas: true };
const fotos = (n: number, deitada = false) => Array.from({ length: n }, (_, i) => ({ id: String(i), w: deitada ? 1600 : 1200, h: deitada ? 900 : 1600 }));
const monta = (n: number, ritmo: Ritmo = "calmo", som: Som | null = null, deitada = false): Montagem => ({ v: 1, fotos: fotos(n, deitada), estilo: "classico", titulo: "", final: "", ritmo, som });
const trilha = (i: number, p: Partial<Som> = {}): Som => ({ fonte: "trilha", id: TRILHAS[i].id, titulo: "", duracao: TRILHAS[i].duracao, inicio: 0, fim: 0, ...p });

test("de 3 a 20 fotos, em todo ritmo e trilha: tamanho bom, sem buraco e sem foto esquecida", () => {
  for (const ritmo of ["calmo", "medio", "animado"] as const)
    for (const n of [3, 4, 7, 12, 20])
      for (const som of [null, ...TRILHAS.map((_, i) => trilha(i))]) {
        const m = monta(n, ritmo, som);
        const r = roteiroDe(m, jeito);
        const onde = `${n} fotos, ${ritmo}, ${som?.id ?? "sem som"}`;
        assert.ok(r.dura >= 17 && r.dura <= 78, `${onde}: ${r.dura}`);
        assert.equal(r.cenas[0].de, 0);
        r.cenas.forEach((c, i) => {
          assert.ok(c.ate - c.de >= 1.2, `${onde}: cena ${i} de ${c.ate - c.de}`);
          if (i) assert.equal(c.de, r.cenas[i - 1].ate, onde);
        });
        assert.equal(r.cenas.at(-1)!.ate, r.dura);
        assert.deepEqual([...new Set(r.cenas.slice(0, -1).flatMap((c) => c.fotos))].map(String), m.fotos.map((f) => f.id), onde);
      }
});

test("os cortes caem nos tempos da música, contados do trecho escolhido", () => {
  let certos = 0;
  let total = 0;
  TRILHAS.forEach((t, i) => {
    for (const inicio of [0, 11.3]) {
      const c = t.compassos;
      const tempos = c.flatMap((v, k) => (k + 1 < c.length ? [v, (v + c[k + 1]) / 2] : [v]));
      for (const cena of roteiroDe(monta(8, "calmo", trilha(i, { inicio })), jeito).cenas.slice(1)) {
        total++;
        if (tempos.some((v) => Math.abs(v - inicio - cena.de) < 1 / 30)) certos++;
      }
    }
  });
  assert.ok(certos / total > 0.9, `${certos} de ${total}`);
});

test("trecho curto: o vídeo acaba junto com a música", () => {
  const r = roteiroDe(monta(5, "calmo", trilha(0, { inicio: 10, fim: 34 })), jeito);
  assert.ok(Math.abs(r.dura - 24) < 0.05, String(r.dura));
});

test("fotos deitadas seguidas dividem a tela só quando há bastante foto", () => {
  assert.ok(roteiroDe(monta(9, "calmo", null, true), jeito).cenas.some((c) => c.tipo === "fotos" && c.fotos.length === 2));
  assert.ok(roteiroDe(monta(4, "calmo", null, true), jeito).cenas.every((c) => c.tipo !== "fotos" || c.fotos.length === 1));
});
