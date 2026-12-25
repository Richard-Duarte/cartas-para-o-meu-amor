import assert from "node:assert/strict";
import { test } from "node:test";
import { decodifica, nomes } from "./ruas.js";

// Montador mínimo de um pedaço vetorial, só para conferir a leitura.
const varint = (n: number) => {
  const r: number[] = [];
  do {
    r.push((n % 128) + (n > 127 ? 128 : 0));
    n = Math.floor(n / 128);
  } while (n);
  return r;
};
const zig = (n: number) => (n < 0 ? -n * 2 - 1 : n * 2);
const campo = (n: number, dados: number[]) => [...varint(n * 8 + 2), ...varint(dados.length), ...dados];
const numero = (n: number, v: number) => [...varint(n * 8), ...varint(v)];
const letras = (s: string) => [...new TextEncoder().encode(s)];
const item = (tipo: number, tags: number[], geo: number[]) =>
  campo(2, [...campo(2, tags.flatMap(varint)), ...numero(3, tipo), ...campo(4, geo.flatMap(varint))]);
const camada = (nome: string, itens: number[][], chaves: string[], valores: string[]) =>
  campo(3, [...campo(1, letras(nome)), ...itens.flat(), ...chaves.flatMap((k) => campo(3, letras(k))), ...valores.flatMap((v) => campo(4, campo(1, letras(v)))), ...numero(5, 4096), ...numero(15, 2)]);

const rua = item(2, [0, 0, 1, 1], [9, zig(100), zig(200), (2 << 3) | 2, zig(1000), zig(0), zig(1000), zig(-300)]);
const saida = item(1, [0, 2, 1, 3], [9, zig(50), zig(50)]);
const cidade = item(1, [0, 0, 1, 1], [9, zig(3000), zig(1000)]);
const bytes = new Uint8Array([
  ...camada("transportation_name", [rua, saida], ["class", "name"], ["primary", "Avenida São João", "motorway", "108"]),
  ...camada("place", [cidade], ["class", "name"], ["city", "Atibaia"]),
  ...camada("housenumber", [], [], []),
]);

test("lê linhas, pontos e atributos do pedaço", () => {
  const t = decodifica(bytes, new Set(["transportation_name", "place"])) as Record<string, { itens: { linhas: number[][]; dados: Record<string, unknown> }[] }>;
  assert.deepEqual(Object.keys(t), ["transportation_name", "place"]);
  assert.deepEqual(t.transportation_name.itens[0].linhas, [[100, 200, 1100, 200, 2100, -100]]);
  assert.equal(t.transportation_name.itens[0].dados.name, "Avenida São João");
});
test("nomes: ruas e cidades entram, número de saída da rodovia não", () => {
  const n = nomes(decodifica(bytes), 14);
  assert.deepEqual(n.map((x: { texto: string }) => x.texto).sort(), ["Atibaia", "Avenida São João"]);
});
test("nomes de um pedaço ampliado: só os que caem nele, na posição certa", () => {
  const [n, ...resto] = nomes(decodifica(bytes), 15, 1, 0, 2);
  assert.equal(resto.length, 0);
  assert.equal(n.texto, "Atibaia");
  assert.ok(Math.abs(n.u - ((3000 / 4096) * 2 - 1)) < 1e-9);
});
