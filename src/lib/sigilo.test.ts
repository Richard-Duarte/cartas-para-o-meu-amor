import assert from "node:assert/strict";
import { test } from "node:test";
import { ehCopiador } from "./robos.mjs";
import { quando } from "./quando.ts";
import { letterSealed, privateUrl } from "./sigilo.ts";

test("a carta só abre depois da hora de chegada", () => {
  const agora = Date.parse("2026-12-24T12:00:00Z");
  assert.equal(letterSealed("2026-12-24T12:00:01Z", agora), true);
  assert.equal(letterSealed("2026-12-24T12:00:00Z", agora), false);
  assert.equal(letterSealed(null, agora), false);
});

test("página com o código da carta é particular; a demonstração não é", () => {
  assert.equal(privateUrl("/acompanhar/69871f8b", ""), true);
  assert.equal(privateUrl("/acompanhar/demo", "?mensageiro=cat"), false);
  assert.equal(privateUrl("/login", "?next=/acompanhar/69871f8b"), true);
  assert.equal(privateUrl("/escrever", "?responder=69871f8b"), true);
  assert.equal(privateUrl("/", "?utm_source=x"), false);
});

test("barra robô de IA e copiador, deixa passar gente, busca e prévia de link", () => {
  for (const a of ["GPTBot/1.2", "Mozilla/5.0 (compatible; ClaudeBot/1.0)", "HTTrack 3.0", "python-requests/2.31"]) assert.equal(ehCopiador(a), true, a);
  for (const a of ["Mozilla/5.0 (iPhone) Version/18.0 Safari/604.1", "Googlebot/2.1", "WhatsApp/2.23", "facebookexternalhit/1.1", "TelegramBot", null]) assert.equal(ehCopiador(a), false, String(a));
});

test("data em texto do banco vira data de verdade em qualquer navegador", () => {
  assert.equal(quando("2026-12-28 15:00:00.5+00").toISOString(), "2026-12-28T15:00:00.500Z");
  assert.equal(quando("2026-12-28 12:00:00-03").toISOString(), "2026-12-28T15:00:00.000Z");
  assert.equal(quando("2026-12-28T15:00:00.000Z").toISOString(), "2026-12-28T15:00:00.000Z");
});
