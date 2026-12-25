import assert from "node:assert/strict";
import { test } from "node:test";
import { localizacaoAtual } from "./localizacao.ts";

type Resposta = { code: number } | { latitude: number; longitude: number; accuracy: number };
function aparelho(...respostas: Resposta[]) {
  const pedidos: PositionOptions[] = [];
  const geo = {
    getCurrentPosition(ok: PositionCallback, erro?: PositionErrorCallback | null, o?: PositionOptions) {
      pedidos.push(o!);
      const r = respostas.shift()!;
      if ("code" in r) erro?.(r as GeolocationPositionError);
      else ok({ coords: r } as GeolocationPosition);
    },
  };
  return { geo, pedidos };
}
const casa = { latitude: -23.56, longitude: -46.65, accuracy: 20 };

test("devolve o ponto e a precisão", async () => {
  assert.deepEqual(await localizacaoAtual(aparelho(casa).geo), { lat: -23.56, lng: -46.65, precisao: 20 });
});
test("sem GPS, tenta de novo pela rede", async () => {
  const a = aparelho({ code: 3 }, { ...casa, accuracy: 900 });
  assert.deepEqual(await localizacaoAtual(a.geo), { lat: -23.56, lng: -46.65, precisao: 900 });
  assert.deepEqual(a.pedidos.map((o) => o.enableHighAccuracy), [true, false]);
});
test("permissão negada não insiste", async () => {
  const a = aparelho({ code: 1 });
  assert.deepEqual(await localizacaoAtual(a.geo), { falha: "negada" });
  assert.equal(a.pedidos.length, 1);
});
test("aparelho sem localização", async () => {
  assert.deepEqual(await localizacaoAtual(undefined), { falha: "indisponivel" });
});
