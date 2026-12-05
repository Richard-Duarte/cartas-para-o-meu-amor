import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isMercadoPagoPublicKey,
  mercadoPagoNotificationUrl,
  mercadoPagoPublicKey,
  resolveMercadoPagoPublicKey,
} from "./mercado-pago.ts";

const PUBLIC = "APP_USR-7eb01348-298e-4d32-8776-53b6da5e3d83";
const TEST_PUBLIC = "TEST-7eb01348-298e-4d32-8776-53b6da5e3d83";
/** Forma de access token: não pode ser entregue ao Brick. */
const ACCESS_TOKEN = "APP_USR-6317427424180639-042414-47e969706991d3a442922b0702a0da44-469485398";

describe("chave pública do Mercado Pago", () => {
  it("aceita chave pública de produção e de teste", () => {
    assert.equal(isMercadoPagoPublicKey(PUBLIC), true);
    assert.equal(isMercadoPagoPublicKey(`  ${TEST_PUBLIC}  `), true);
  });

  it("rejeita access token e vazio", () => {
    assert.equal(isMercadoPagoPublicKey(ACCESS_TOKEN), false);
    assert.equal(isMercadoPagoPublicKey(""), false);
    assert.equal(isMercadoPagoPublicKey(undefined), false);
  });

  it("build sem chave usa a chave que só existe no runtime (o bug do Brick indisponível)", () => {
    // O bundle publicado compilava a chave como "" e o efeito caía sempre no erro,
    // mesmo com PAYMENTS_MODE e o access token no servidor.
    assert.equal(
      resolveMercadoPagoPublicKey({ buildTime: "", runtimeVite: PUBLIC }),
      PUBLIC,
    );
    assert.equal(
      resolveMercadoPagoPublicKey({ buildTime: "", runtimePublic: TEST_PUBLIC, runtimeVite: "" }),
      TEST_PUBLIC,
    );
  });

  it("não devolve access token mesmo se estiver no lugar da chave pública", () => {
    assert.equal(
      resolveMercadoPagoPublicKey({ buildTime: "", runtimePublic: ACCESS_TOKEN, runtimeVite: PUBLIC }),
      PUBLIC,
    );
    assert.equal(resolveMercadoPagoPublicKey({ runtimePublic: ACCESS_TOKEN, buildTime: "" }), "");
  });

  it("lê MERCADOPAGO_PUBLIC_KEY do ambiente, sem depender do build", () => {
    assert.equal(
      mercadoPagoPublicKey({ MERCADOPAGO_PUBLIC_KEY: PUBLIC, VITE_MERCADOPAGO_PUBLIC_KEY: "" }, ""),
      PUBLIC,
    );
    assert.equal(mercadoPagoPublicKey({}, ""), "");
  });
});

describe("URL de notificação", () => {
  const site = "https://cartaparaomeuamor.com.br";

  it("sem configuração usa o domínio principal", () => {
    assert.equal(
      mercadoPagoNotificationUrl({ configured: "", siteUrl: site }),
      `${site}/api/mercadopago/webhook`,
    );
  });

  it("host antigo da Vercel (deploy desligado) volta para o domínio principal", () => {
    assert.equal(
      mercadoPagoNotificationUrl({
        configured: "https://cartas-para-o-meu-amor.vercel.app/api/mercadopago/webhook",
        siteUrl: site,
      }),
      `${site}/api/mercadopago/webhook`,
    );
  });

  it("mantém uma URL https própria", () => {
    const custom = "https://cartaparaomeuamor.com.br/api/mercadopago/webhook";
    assert.equal(mercadoPagoNotificationUrl({ configured: custom, siteUrl: site }), custom);
  });

  it("SITE_URL ainda na Vercel também cai no domínio principal", () => {
    assert.equal(
      mercadoPagoNotificationUrl({
        configured: "",
        siteUrl: "https://cartas-para-o-meu-amor.vercel.app",
      }),
      `${site}/api/mercadopago/webhook`,
    );
  });

  it("recusa http", () => {
    assert.equal(
      mercadoPagoNotificationUrl({ configured: "http://cartaparaomeuamor.com.br/api/mercadopago/webhook", siteUrl: site }),
      `${site}/api/mercadopago/webhook`,
    );
  });
});
