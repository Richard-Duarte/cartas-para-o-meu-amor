#!/usr/bin/env node
/**
 * Confere o site depois de publicar, só olhando: nenhum pedido daqui grava, cobra ou manda aviso.
 *   node scripts/confere-publicado.mjs https://cartaparaomeuamor.com.br [commit]
 * Com o commit, confere também se a versão no ar é ele. Sai com 1 se algo falhou.
 */
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { PASTAS_ARTE } from "../src/lib/robos.mjs";

const [alvo, commit = ""] = process.argv.slice(2);
if (!/^https?:\/\//.test(alvo ?? "")) {
  console.error("Uso: node scripts/confere-publicado.mjs https://endereco-do-site [commit]");
  process.exit(2);
}
const SITE = new URL(alvo).origin;
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ROBO = "Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)";

let falhas = 0;
let avisos = 0;
function diz(certo, nome, detalhe = "", soAviso = false) {
  if (!certo && soAviso) avisos++;
  else if (!certo) falhas++;
  console.log(`${certo ? "  ok   " : soAviso ? "  aviso" : "  FALHA"}  ${nome}${detalhe ? `  (${detalhe})` : ""}`);
}
async function pede(caminho, cabecalhos = {}, inicio = SITE) {
  try {
    return await fetch(new URL(caminho, inicio), {
      redirect: "manual",
      headers: { "user-agent": IPHONE, ...cabecalhos },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    return new Response(null, { status: 599, statusText: err?.cause?.code || err?.name || "erro" });
  }
}
const h = (r, nome) => r.headers.get(nome) ?? "";
const guardaPouco = (r) => /no-cache|no-store/.test(h(r, "cache-control"));

console.log(`\nConferindo ${SITE}\n\nVersão e página inicial`);
const t = performance.now();
const inicio = await pede("/");
const html = await inicio.text();
diz(inicio.status === 200, "página inicial abre", `${inicio.status} em ${Math.round(performance.now() - t)} ms`);
if (inicio.status === 599) {
  console.log("\nO site não respondeu. Nada mais a conferir.");
  process.exit(1);
}
const versao = h(inicio, "x-versao");
if (commit) diz(versao !== "" && commit.startsWith(versao), "a versão no ar é a do commit", `no ar: ${versao || "sem x-versao: ainda é a antiga"}`);
else diz(versao !== "", "versão no ar", versao || "sem x-versao: ainda é a antiga");
diz(guardaPouco(inicio), "a página nunca fica guardada velha", h(inicio, "cache-control"));
diz(h(inicio, "server").toLowerCase() === "netlify" || Boolean(h(inicio, "x-nf-request-id")), "quem responde é a Netlify", h(inicio, "server"), true);
for (const [nome, esperado] of [["x-content-type-options", "nosniff"], ["referrer-policy", "strict-origin"], ["strict-transport-security", "max-age"], ["permissions-policy", "microphone=(self)"]]) {
  diz(h(inicio, nome).includes(esperado), `cabeçalho ${nome}`);
}
diz(!h(inicio, "x-frame-options") && !h(inicio, "content-security-policy"), "sem bloqueio que quebre a prévia, o pagamento ou o mapa");
const pecas = [...new Set(html.match(/\/assets\/[\w.-]+\.(?:js|css)/g) ?? [])];
const ruins = (await Promise.all(pecas.map(async (p) => [p, await pede(p)]))).filter(([p, r]) => r.status !== 200 || !h(r, "content-type").includes(p.endsWith("css") ? "css" : "javascript"));
diz(pecas.length > 0 && !ruins.length, "os arquivos da página existem", ruins.length ? ruins.map(([p, r]) => `${p} ${r.status}`).join(", ") : `${pecas.length} arquivos`);

console.log("\nPáginas");
for (const p of ["/escrever", "/pagar", "/acompanhar", "/acompanhar/demo", "/login", "/conta", "/admin", "/privacidade", "/termos", "/cookies", "/robots.txt", "/manifest.webmanifest", "/offline.html", "/og.jpg", "/api/auth/get-session"]) {
  const r = await pede(p);
  diz(r.status === 200, p, String(r.status));
}
const perdida = await pede("/pagina-que-nao-existe");
diz(perdida.status === 404, "página inexistente dá 404", String(perdida.status));
const carta = await pede("/acompanhar/nao-existe-conferencia");
diz(h(carta, "x-robots-tag").includes("noindex"), "carta não aparece em buscador", h(carta, "x-robots-tag"));

console.log("\nBanco");
// Catálogo: prova que a função fala com o banco e que ele recebeu os animais e papéis novos.
const funcao = createHash("sha256").update("src/lib/server/shop.ts--listCatalog_createServerFn_handler").digest("hex");
const catalogo = await pede(`/_serverFn/${funcao}`, { "x-tsr-serverFn": "true", "sec-fetch-site": "same-origin", accept: "application/x-tss-framed, application/x-ndjson, application/json" });
const lista = await catalogo.text();
diz(catalogo.status === 200, "o catálogo vem do banco", String(catalogo.status));
for (const [id, nome] of [["dog", "cachorro"], ["cat", "gato"], ["pigeon", "pombo"]]) diz(lista.includes(`"${id}"`), `tem ${nome}`);

console.log("\nArte e barreira contra cópia");
const arte = "/jornada/cat-d.webp";
for (const [nome, ua] of [["iPhone", IPHONE], ["WhatsApp", "WhatsApp/2.23.20.0 A"], ["Facebook", "facebookexternalhit/1.1"], ["Google", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"]]) {
  const [pagina, foto] = await Promise.all([pede("/", { "user-agent": ua }), pede(arte, { "user-agent": ua })]);
  diz(pagina.status === 200 && foto.status === 200, `${nome} entra`, `página ${pagina.status}, arte ${foto.status}`);
}
const [roboPagina, roboArte, roboRecado] = await Promise.all(["/", arte, "/robots.txt"].map((p) => pede(p, { "user-agent": ROBO })));
diz(roboPagina.status === 403 && roboArte.status === 403, "robô de IA é barrado", `página ${roboPagina.status}, arte ${roboArte.status}`);
diz(roboRecado.status === 200, "robô ainda lê o robots.txt", String(roboRecado.status));
// Um arquivo de cada pasta: a regra da CDN é por pasta.
const amostras = PASTAS_ARTE.map((pasta) => {
  if (pasta === "assets") return pecas[0];
  const nome = readdirSync(new URL(`../public/${pasta}/`, import.meta.url), { recursive: true }).find((n) => /\.\w+$/.test(n));
  return `/${pasta}/${nome}`;
});
const abertas = [];
const trancadas = [];
await Promise.all(
  amostras.map(async (p) => {
    const [fora, casa] = await Promise.all(["cross-site", "same-origin"].map((s) => pede(p, { "sec-fetch-site": s })));
    if (fora.status !== 403) abertas.push(`${p} ${fora.status}`);
    if (casa.status !== 200 || h(casa, "cross-origin-resource-policy") !== "same-site" || !h(casa, "x-robots-tag").includes("noai")) trancadas.push(`${p} ${casa.status}`);
  }),
);
diz(!abertas.length, "outro site não usa a nossa arte", abertas.join(", ") || `${amostras.length} pastas`);
diz(!trancadas.length, "o nosso site usa, e ela vai marcada como nossa", trancadas.join(", ") || `${amostras.length} pastas`);

console.log("\nCache, som e aplicativo");
const guardada = h(await pede(arte), "cache-control");
diz(/max-age=86400/.test(guardada), "arte fica um dia no aparelho", guardada);
if (pecas[0]) diz(/immutable/.test(h(await pede(pecas[0]), "cache-control")), "código com versão no nome fica guardado");
diz(guardaPouco(await pede("/sw.js")), "o aplicativo instalado troca de versão");
const som = await pede("/snd/cat_arrive.mp3", { range: "bytes=0-99" });
diz(som.status === 206 && h(som, "content-range").startsWith("bytes 0-99/"), "som em partes (iPhone)", `${som.status} ${h(som, "content-range")}`);
const midia = await pede(`/api/midia/${"0".repeat(32)}`);
diz(midia.status === 404 && !/public/.test(h(midia, "cache-control")), "foto que não existe não abre nem fica guardada", String(midia.status));

if (SITE.startsWith("https://") && !SITE.endsWith(".netlify.app")) {
  console.log("\nEndereço");
  const semCadeado = await pede("/", {}, SITE.replace("https:", "http:"));
  diz([301, 308].includes(semCadeado.status) && h(semCadeado, "location").startsWith("https://"), "http vira https", `${semCadeado.status} ${h(semCadeado, "location")}`, true);
  const outro = SITE.includes("//www.") ? SITE.replace("//www.", "//") : SITE.replace("//", "//www.");
  const irmao = await pede("/", {}, outro);
  diz([301, 308].includes(irmao.status) && h(irmao, "location").startsWith(SITE), `${new URL(outro).host} leva para ${new URL(SITE).host}`, `${irmao.status} ${h(irmao, "location")}`, true);
}

console.log(falhas ? `\n${falhas} FALHA(S). Se for grave, volte para a versão anterior (docs/publicacao.md).` : `\nTudo certo${avisos ? `, com ${avisos} aviso(s)` : ""}.`);
process.exit(falhas ? 1 : 0);
