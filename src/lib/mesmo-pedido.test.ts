import assert from "node:assert/strict";
import { test } from "node:test";
import { pedidoIgual } from "./mesmo-pedido.ts";

const base = { sendKey: "a", pagesJson: "[1]", messengerId: "pigeon", toName: "Ana", toAddressJson: '{"number":"10"}', paidBrl: 6.9, method: "pix", arriveOn: undefined };
test("tocar de novo é o mesmo pedido", () => {
  assert.ok(pedidoIgual(base, { ...base, sendKey: "b", method: "card", paidBrl: 1, attribution: { x: 1 } }));
  assert.ok(pedidoIgual(JSON.parse(JSON.stringify(base)), base));
});
test("endereço, data ou música nova é outro pedido", () => {
  assert.ok(!pedidoIgual(base, { ...base, toAddressJson: '{"number":"12"}' }));
  assert.ok(!pedidoIgual(base, { ...base, arriveOn: "2027-01-02T10:00" }));
  assert.ok(!pedidoIgual(base, { ...base, musicJson: "{}" }));
});
