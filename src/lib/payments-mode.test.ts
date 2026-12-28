import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { paymentsMode } from "./payments-mode.ts";

const modo = (mode?: string, token?: string) => {
  process.env.PAYMENTS_MODE = mode ?? "";
  process.env.MERCADOPAGO_ACCESS_TOKEN = token ?? "";
  return paymentsMode();
};
afterEach(() => {
  delete process.env.PAYMENTS_MODE;
  delete process.env.MERCADOPAGO_ACCESS_TOKEN;
});

test("vazio ou test: nada é cobrado", () => {
  assert.equal(modo(), "test");
  assert.equal(modo(" Test "), "test");
});
test("mercadopago com chave cobra", () => assert.equal(modo("mercadopago", "chave"), "mercadopago"));
test("cobrança pedida e mal configurada fecha, nunca vira envio grátis", () => {
  assert.equal(modo("mercadopago"), "off");
  assert.equal(modo("mercadopago", "  "), "off");
  assert.equal(modo("mercado-pago", "chave"), "off");
  assert.equal(modo("", "chave"), "off");
});
