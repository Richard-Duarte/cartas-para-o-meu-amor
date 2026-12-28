import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { foraDoProjeto, pastaDoBanco } from "./banco-local.server.ts";

const antes = process.env.CARTAS_DB_DIR;
afterEach(() => {
  if (antes === undefined) delete process.env.CARTAS_DB_DIR;
  else process.env.CARTAS_DB_DIR = antes;
});

describe("banco local em disco", () => {
  it("sem a variável, fica na memória", async () => {
    delete process.env.CARTAS_DB_DIR;
    assert.equal(await pastaDoBanco(), undefined);
  });
  it("recusa pasta dentro do projeto, que é público", async () => {
    assert.equal(foraDoProjeto("/a/projeto/banco", "/a/projeto"), false);
    assert.equal(foraDoProjeto("/a/projeto", "/a/projeto"), false);
    assert.equal(foraDoProjeto("/a/projeto-2", "/a/projeto"), true);
    process.env.CARTAS_DB_DIR = join(process.cwd(), "banco");
    await assert.rejects(pastaDoBanco());
    process.env.CARTAS_DB_DIR = "banco";
    await assert.rejects(pastaDoBanco());
  });
  it("guarda uma cópia por dia e só as sete últimas", async () => {
    const casa = mkdtempSync(join(tmpdir(), "banco-"));
    try {
      const pasta = join(casa, "banco");
      process.env.CARTAS_DB_DIR = pasta;
      assert.equal(await pastaDoBanco(), pasta);
      assert.equal(existsSync(join(casa, "copias")), false); // banco novo: nada a copiar
      writeFileSync(join(pasta, "PG_VERSION"), "18");
      const auto = join(casa, "copias", "auto");
      for (let d = 1; d <= 9; d++) mkdirSync(join(auto, `banco-2020-01-0${d}`), { recursive: true });
      await pastaDoBanco();
      await pastaDoBanco();
      const nomes = readdirSync(auto).sort();
      assert.equal(nomes.length, 7);
      assert.ok(existsSync(join(auto, nomes[6], "PG_VERSION")));
      assert.ok(!nomes.includes("banco-2020-01-03"));
    } finally {
      rmSync(casa, { recursive: true, force: true });
    }
  });
});
