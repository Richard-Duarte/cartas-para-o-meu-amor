import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import arte, { config as configArte } from "../netlify/edge-functions/arte.ts";
import robos, { config as configRobos } from "../netlify/edge-functions/robos.ts";
import { COPIADORES, PADRAO_CDN, PASTAS_ARTE, ROBOS_IA, SO_TREINO } from "../src/lib/robos.mjs";

const pede = (caminho, cabecalhos) => new Request(`https://exemplo.com${caminho}`, { headers: cabecalhos });
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const BONS = [IPHONE, "WhatsApp/2.23.20.0", "facebookexternalhit/1.1", "meta-externalads/1.1", "Googlebot/2.1", "AdsBot-Google", "bingbot/2.0", "TelegramBot (like TwitterBot)", "TikTokSpider", "node", "node-fetch/1.0", "axios/1.7.9", "MercadoPago WebHook v1.0"];

test("robô de IA e copiador levam 403 nos arquivos; gente, busca, anúncio e prévia de link passam", async () => {
  for (const nome of [...ROBOS_IA, ...COPIADORES]) {
    const ua = `Mozilla/5.0 (compatible; ${nome}/1.0)`;
    const r = robos(pede("/models/dog.glb", { "user-agent": ua }));
    assert.equal(r?.status, 403, nome);
    assert.equal(r.headers.get("cache-control"), "no-store");
    assert.ok(new RegExp(configRobos.header["user-agent"]).test(ua), nome);
    // /api (Mercado Pago, cron, login) e robots.txt nunca são barrados.
    for (const livre of ["/api/mercadopago/webhook", "/robots.txt"]) assert.equal(robos(pede(livre, { "user-agent": ua })), undefined);
  }
  for (const ua of BONS) {
    assert.equal(robos(pede("/", { "user-agent": ua })), undefined, ua);
    assert.equal(new RegExp(PADRAO_CDN).test(ua), false, ua);
  }
  assert.equal(robos(pede("/", {})), undefined);
});

test("a arte só abre dentro do nosso site", () => {
  assert.equal(arte(pede("/models/dog.glb", { "sec-fetch-site": "cross-site" }))?.status, 403);
  for (const s of ["same-origin", "same-site", "none"]) assert.equal(arte(pede("/models/dog.glb", { "sec-fetch-site": s })), undefined);
  assert.equal(arte(pede("/models/dog.glb", {})), undefined); // Safari antigo e robô de prévia não mandam o aviso
  for (const p of ["/icons/", "/og/", "/api/", "/"]) assert.equal(configArte.path.some((c) => c.startsWith(p) && c !== "/*"), p === "/", p);
});

test("toda pasta de public/ está classificada: arte protegida ou aberta de propósito", () => {
  const abertas = ["__grok", "draco", "icons", "logos", "og", "pwa", "splash"];
  const pastas = readdirSync(new URL("../public", import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  for (const p of pastas) assert.ok(PASTAS_ARTE.includes(p) || abertas.includes(p), `ponha "${p}" em PASTAS_ARTE (src/lib/robos.mjs)`);
});

test("o robots.txt dá o mesmo recado que a barreira", () => {
  const txt = readFileSync(new URL("../public/robots.txt", import.meta.url), "utf8");
  const barrados = txt.split("Disallow: /\n")[0].match(/(?<=^User-agent: ).+$/gm);
  for (const nome of [...ROBOS_IA, ...SO_TREINO]) assert.ok(barrados.some((b) => b.toLowerCase().includes(nome.toLowerCase())), nome);
  const lista = new RegExp([...ROBOS_IA, ...COPIADORES, ...SO_TREINO].join("|"), "i");
  for (const b of barrados) assert.match(b, lista);
});
