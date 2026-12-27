import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { describe, it } from "node:test";
import { arquivoDaTrilha, capaDaTrilha, getTrilha, TRILHAS } from "./trilhas.ts";

const publico = (caminho: string) => new URL(`../../public${caminho}`, import.meta.url).pathname;

/** Segundos do arquivo pelo ffprobe, ou null onde ele não está instalado. */
function duracaoReal(arquivo: string): number | null {
  try {
    const saida = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", arquivo], { stdio: ["ignore", "pipe", "ignore"] });
    return Number(saida.toString().trim());
  } catch {
    return null;
  }
}

describe("trilhas", () => {
  it("tem ids únicos, minúsculos e sem acento", () => {
    assert.ok(TRILHAS.length > 0);
    assert.equal(new Set(TRILHAS.map((t) => t.id)).size, TRILHAS.length);
    for (const t of TRILHAS) assert.match(t.id, /^[a-z0-9-]+$/);
  });

  it("acha pelo id e não inventa", () => {
    assert.equal(getTrilha(TRILHAS[0].id), TRILHAS[0]);
    assert.equal(getTrilha("nao-existe"), undefined);
    assert.equal(getTrilha(null), undefined);
  });

  for (const t of TRILHAS) {
    describe(t.id, () => {
      const som = publico(arquivoDaTrilha(t.id));
      const capa = publico(capaDaTrilha(t.id));

      it("tem som e capa, leves o bastante para o celular", () => {
        assert.ok(existsSync(som), som);
        assert.ok(existsSync(capa), capa);
        assert.ok(statSync(som).size <= 1.7 * 1024 * 1024, `som com ${statSync(som).size} bytes`);
        assert.ok(statSync(capa).size <= 25 * 1024, `capa com ${statSync(capa).size} bytes`);
      });

      it("diz a duração certa", (ctx) => {
        assert.ok(t.duracao >= 60 && t.duracao <= 110, String(t.duracao));
        const real = duracaoReal(som);
        if (real === null) return ctx.skip("sem ffprobe");
        assert.ok(Math.abs(real - t.duracao) <= 0.1, `${t.duracao} no catálogo, ${real} no arquivo`);
      });

      it("tem compassos em ordem e dentro da música", () => {
        assert.ok(t.compassos.length >= 8);
        assert.ok(t.compassos[0] >= 0 && t.compassos[t.compassos.length - 1] < t.duracao);
        for (let i = 1; i < t.compassos.length; i++) assert.ok(t.compassos[i] - t.compassos[i - 1] > 0.8, `compasso ${i + 1}`);
      });

      it("tem 120 picos de 0 a 1", () => {
        assert.equal(t.picos.length, 120);
        assert.ok(t.picos.every((p) => p >= 0 && p <= 1));
        assert.ok(Math.max(...t.picos) > 0.9);
      });

      it("tem nome, clima curto e crédito", () => {
        assert.ok(t.nome && t.autor && t.credito.endsWith("."));
        assert.ok(t.clima.length <= 40, t.clima);
      });
    });
  }
});
