import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { BlobsServer } from "@netlify/blobs/server";
import { apagarArquivos, guardarArquivo, lerArquivo } from "../src/lib/server/arquivo.server.ts";

const pasta = await mkdtemp(join(tmpdir(), "blobs-"));
const servidor = new BlobsServer({ directory: pasta, token: "t", debug: false });
const { address } = await servidor.start();
const naNetlify = (edgeURL) => {
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL, siteID: "s", token: "t" })).toString("base64");
};
after(async () => {
  delete process.env.NETLIFY_BLOBS_CONTEXT;
  await servidor.stop();
  await rm(pasta, { recursive: true, force: true });
});

const id = "a".repeat(32);
const bytes = new Uint8Array(300_000).map((_, i) => (i * 7) % 256);

test("fora da Netlify, quem chama fica com o banco", async () => {
  delete process.env.NETLIFY_BLOBS_CONTEXT;
  assert.equal(await guardarArquivo(id, bytes), false);
  assert.equal(await lerArquivo(id), null);
  await apagarArquivos([id]);
});

test("na Netlify guarda, devolve igual e apaga", async () => {
  naNetlify(address);
  assert.equal(await guardarArquivo(id, bytes), true);
  assert.deepEqual(await lerArquivo(id), bytes);
  await apagarArquivos([id, "b".repeat(32)]);
  assert.equal(await lerArquivo(id), null);
});

test("Blobs fora do ar: gravar avisa na hora e ler dá erro (nunca \"não existe\")", async () => {
  naNetlify("http://127.0.0.1:1");
  const t = performance.now();
  assert.equal(await guardarArquivo(id, bytes), false);
  assert.ok(performance.now() - t < 3_000);
  await assert.rejects(lerArquivo(id));
});
