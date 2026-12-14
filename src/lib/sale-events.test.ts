import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isOct31TestPayment,
  orderCountsAsSale,
  purchaseEventId,
  qualifiesForMetaPurchase,
  shouldTrackCheckout,
} from "./sale-events.ts";

test("event_id do Purchase continua purchase-<carta>", () => {
  assert.equal(purchaseEventId("ab12cd34"), "purchase-ab12cd34");
});

test("Purchase só com Mercado Pago aprovado, valor > 0 e conta real", () => {
  const real = { mode: "mercadopago" as const, status: "approved", amountBrl: 9.9, testAccount: false };
  assert.equal(qualifiesForMetaPurchase(real), true);
  assert.equal(qualifiesForMetaPurchase({ ...real, amountBrl: 0 }), false);
  assert.equal(qualifiesForMetaPurchase({ ...real, amountBrl: 1, testAccount: true }), false);
  assert.equal(qualifiesForMetaPurchase({ ...real, status: "pending" }), false);
  assert.equal(qualifiesForMetaPurchase({ ...real, mode: "test" }), false);
});

test("InitiateCheckout não sai de ilimitado, bypass ou teste", () => {
  assert.equal(shouldTrackCheckout({ unlimitedFree: false, testAccount: false }), true);
  assert.equal(shouldTrackCheckout({ unlimitedFree: true, testAccount: false }), false);
  assert.equal(shouldTrackCheckout({ unlimitedFree: false, testAccount: true }), false);
});

test("receita ignora grátis, ilimitado, bypass e o teste de R$ 1 em 31/10/2026", () => {
  assert.equal(orderCountsAsSale({ totalBrl: 9.9, method: "pix" }), true);
  assert.equal(orderCountsAsSale({ totalBrl: 0, method: "pix" }), false);
  assert.equal(orderCountsAsSale({ totalBrl: "0.00", method: "pix" }), false);
  assert.equal(orderCountsAsSale({ totalBrl: 0, method: "ilimitado" }), false);
  assert.equal(orderCountsAsSale({ totalBrl: 0, method: "bypass" }), false);
  assert.equal(orderCountsAsSale({ totalBrl: 19.9, method: "bypass" }), false);
  assert.equal(orderCountsAsSale({ totalBrl: 6.9, method: "pix", isTest: true }), false);
  assert.equal(
    orderCountsAsSale({ totalBrl: 1, method: "pix", createdAt: "2026-10-31T15:00:00.000Z" }),
    false,
  );
  assert.equal(
    orderCountsAsSale({ totalBrl: "1.00", method: "pix", createdAt: "2026-11-01T02:30:00.000Z" }),
    false,
  );
  assert.equal(
    orderCountsAsSale({ totalBrl: 1, method: "pix", createdAt: "2026-10-31T02:30:00.000Z" }),
    true,
  );
  assert.equal(orderCountsAsSale({ totalBrl: 1, method: "pix", createdAt: "2026-11-02T15:00:00.000Z" }), true);
  assert.equal(isOct31TestPayment(1, "2026-10-31T18:00:00.000Z"), true);
  assert.equal(isOct31TestPayment(9.9, "2026-10-31T18:00:00.000Z"), false);
});
