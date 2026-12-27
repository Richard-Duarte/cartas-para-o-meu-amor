import assert from "node:assert/strict";
import { test } from "node:test";
import { extrasTotal } from "./envelopes.ts";
import { duracaoDoTrecho, extrasDaCarta, idMidiaValido, limparMontagem, limparSom, midiasDaCarta, novoIdMidia, srcDaFoto } from "./midia.ts";

const foto = () => ({ id: novoIdMidia(), w: 900, h: 1200 });
const youtube = { fonte: "youtube", id: "dQw4w9WgXcQ", titulo: "Nossa música", duracao: 212, inicio: 40, fim: 70 };

test("nome de arquivo é longo, aleatório e só com letras e números", () => {
  const a = novoIdMidia();
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.notEqual(a, novoIdMidia());
  for (const ruim of ["", "../x", a.slice(1), `${a}'`, null, 3]) assert.equal(idMidiaValido(ruim), false);
});

test("música: o trecho fica dentro da duração e lixo vira nada", () => {
  const som = limparSom(youtube);
  assert.equal(som?.inicio, 40);
  assert.equal(som && duracaoDoTrecho(som), 30);
  assert.equal(limparSom({ ...youtube, id: "javascript:alert(1)" }), null);
  assert.equal(limparSom({ ...youtube, fonte: "outra" }), null);
  assert.equal(limparSom("não é json"), null);
  const passou = limparSom({ ...youtube, inicio: 500, fim: 900 });
  assert.ok(!passou || (passou.inicio < 212 && passou.fim <= 212));
});

test("o que se cobra sai do conteúdo da carta", () => {
  const fotos = [foto(), foto(), foto()];
  const pages = [{ blocks: [{ kind: "carrossel", carrossel: { fotos, layout: "classico", segundos: 5 } }] }] as never;
  const montage = limparMontagem({ v: 1, fotos, estilo: "classico", titulo: "Nós", final: "", ritmo: "calmo", som: null });
  assert.ok(montage);
  const music = limparSom(youtube);
  assert.deepEqual(extrasDaCarta({ pages, music, montage }), { musicId: "youtube", montageId: "video", carouselId: "fotos" });
  assert.equal(extrasTotal(extrasDaCarta({ pages, music, montage })), 21.9);
  assert.equal(extrasTotal(extrasDaCarta({ pages: [], music: null, montage: null })), 0);
  // Mudar o preço no painel vale para a conta.
  assert.equal(extrasTotal(extrasDaCarta({ pages, music, montage: null }), { "musica:youtube": 0 }), 0);
});

test("toda foto e todo áudio usados entram na lista de arquivos da carta, uma vez só", () => {
  const [a, b, c, solta] = [foto(), foto(), foto(), foto()];
  const voz = novoIdMidia();
  const pages = [
    { blocks: [{ kind: "carrossel", carrossel: { fotos: [a, b], layout: "classico", segundos: 3 } }, { kind: "voz", voz: { id: voz, s: 5, picos: [] } }] },
    { blocks: [{ kind: "sticker", src: srcDaFoto(solta.id) }, { kind: "sticker", src: "/stickers/rosa.svg" }] },
  ] as never;
  const montage = limparMontagem({ v: 1, fotos: [a, b, c], estilo: "classico", titulo: "", final: "", ritmo: "calmo", som: null });
  const ids = midiasDaCarta({ pages, music: null, montage }).map((m) => m.id);
  assert.deepEqual([...ids].sort(), [a.id, b.id, c.id, solta.id, voz].sort());
});
