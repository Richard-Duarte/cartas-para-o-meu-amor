import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_UNLIMITED_EMAILS,
  UNLIMITED_SEND_METHOD,
  amountDueBrl,
  isDefaultUnlimitedAccount,
  isUnlimitedFlag,
  paymentRequired,
  unlimitedFreeForProfile,
  unlimitedSendPayload,
} from "./unlimited-free.ts";

describe("envios ilimitados gratuitos", () => {
  it("lê o boolean do Postgres sem tratar texto solto como ligado", () => {
    assert.equal(isUnlimitedFlag(true), true);
    assert.equal(isUnlimitedFlag("t"), true);
    assert.equal(isUnlimitedFlag("true"), true);
    assert.equal(isUnlimitedFlag(false), false);
    assert.equal(isUnlimitedFlag("f"), false);
    assert.equal(isUnlimitedFlag(null), false);
  });

  it("o dono e a conta admin da Carta nascem ligados", () => {
    assert.equal(isDefaultUnlimitedAccount("Richard.Duarte.Silva@gmail.com"), true);
    assert.equal(isDefaultUnlimitedAccount("contato.cartaparaomeuamor@gmail.com"), true);
    assert.equal(isDefaultUnlimitedAccount("outra@example.com", "Richard Duarte"), true);
    assert.equal(isDefaultUnlimitedAccount("outra@example.com", "richard.duarte.silva"), true);
    assert.equal(isDefaultUnlimitedAccount("visita@example.com", "Maria"), false);
    for (const email of DEFAULT_UNLIMITED_EMAILS) {
      assert.equal(isDefaultUnlimitedAccount(email), true);
    }
  });

  it("conta que já existe não volta a ligar sozinha depois que o admin desativa", () => {
    assert.equal(
      unlimitedFreeForProfile({
        exists: true,
        stored: false,
        email: "richard.duarte.silva@gmail.com",
        name: "Richard Duarte",
      }),
      false,
    );
    assert.equal(
      unlimitedFreeForProfile({
        exists: true,
        stored: true,
        email: "visita@example.com",
      }),
      true,
    );
  });

  it("conta nova do dono nasce ligada; as outras nascem desligadas", () => {
    assert.equal(
      unlimitedFreeForProfile({ exists: false, stored: false, email: "contato.cartaparaomeuamor@gmail.com" }),
      true,
    );
    assert.equal(
      unlimitedFreeForProfile({ exists: false, stored: false, email: "visita@example.com", name: "Ana" }),
      false,
    );
  });

  it("ilimitado não paga, nem o R$ 1 do pagador de teste", () => {
    assert.equal(amountDueBrl({ computedTotal: 19.9, unlimitedFree: true, testPayer: true }), 0);
    assert.equal(amountDueBrl({ computedTotal: 19.9, unlimitedFree: false, testPayer: true }), 1);
    assert.equal(amountDueBrl({ computedTotal: 19.9, unlimitedFree: false, testPayer: false }), 19.9);
  });

  it("com o Mercado Pago ligado, R$ 0 não exige pagamento; valor cheio exige", () => {
    assert.equal(paymentRequired({ mode: "mercadopago", amountDue: 0, bypass: false }), false);
    assert.equal(paymentRequired({ mode: "mercadopago", amountDue: 19.9, bypass: false }), true);
    assert.equal(paymentRequired({ mode: "mercadopago", amountDue: 19.9, bypass: true }), false);
    assert.equal(paymentRequired({ mode: "test", amountDue: 19.9, bypass: false }), false);
  });

  it("o envio ilimitado zera cobrança, cupom e comissão", () => {
    const out = unlimitedSendPayload({
      paidBrl: 19.9,
      method: "pix",
      couponCode: "AMOR",
      affiliateCode: "AMORXYZ",
      useCredit: true,
      fromName: "Richard",
    });
    assert.equal(out.paidBrl, 0);
    assert.equal(out.method, UNLIMITED_SEND_METHOD);
    assert.equal(out.couponCode, undefined);
    assert.equal(out.affiliateCode, undefined);
    assert.equal(out.useCredit, false);
    assert.equal(out.fromName, "Richard");
  });
});
