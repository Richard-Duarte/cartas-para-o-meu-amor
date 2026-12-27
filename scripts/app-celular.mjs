#!/usr/bin/env node
/**
 * Varredura de celular: abre cada tela nos tamanhos de aparelho e aponta o que não parece app:
 * alvo de toque menor que 44 px, campo com letra menor que 16 px (o iPhone dá zoom ao focar),
 * conteúdo que passa da lateral, coisa que pula de lugar ao abrir (CLS) e erro na página.
 *
 *   node scripts/app-celular.mjs [http://localhost:8080] [--telas=conta,pagar] [--tamanhos=390x844,320x568]
 *                                [--fotos=pasta] [--json=arquivo]
 *
 * Sai com código 1 se achar algo. As telas com conta usam uma conta de teste criada na hora,
 * por isso só rodam em localhost (banco local).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const opcao = (nome) => args.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
const U = (args.find((a) => !a.startsWith("--")) ?? "http://localhost:8080").replace(/\/$/, "");
const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(U);
const tamanhos = (opcao("tamanhos") ?? "320x568,360x640,390x844,430x932,844x390").split(",").map((t) => t.split("x").map(Number));
const so = opcao("telas")?.split(",");
const fotos = opcao("fotos");
if (fotos) mkdirSync(fotos, { recursive: true });

/** O que cada tela precisa para abrir: `conta` = entrar antes; `rascunho` = carta pronta para pagar. */
const TELAS = [
  { nome: "inicio", rota: "/" },
  { nome: "login", rota: "/login" },
  { nome: "acompanhar-sem-conta", rota: "/acompanhar" },
  { nome: "termos", rota: "/termos" },
  { nome: "privacidade", rota: "/privacidade" },
  { nome: "cookies", rota: "/cookies" },
  { nome: "acompanhar", rota: "/acompanhar", conta: true },
  { nome: "avisos", rota: "/avisos", conta: true },
  { nome: "conta", rota: "/conta", conta: true },
  { nome: "passo1", rota: "/escrever", conta: true, rascunho: true },
  { nome: "passo2", rota: "/escrever?passo=2", conta: true, rascunho: true },
  { nome: "passo3", rota: "/escrever?passo=3", conta: true, rascunho: true },
  { nome: "passo4", rota: "/escrever?passo=4", conta: true, rascunho: true },
  { nome: "passo5", rota: "/escrever?passo=5", conta: true, rascunho: true },
  { nome: "passo6", rota: "/escrever?passo=6", conta: true, rascunho: true },
  { nome: "pagar", rota: "/pagar", conta: true, rascunho: true },
].filter((t) => (!so || so.includes(t.nome)) && (local || !t.conta));

const navegador = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const contexto = await navegador.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
  locale: "pt-BR",
});
await contexto.addInitScript(() => {
  try {
    localStorage.setItem("cartas-consentimento", JSON.stringify({ v: 1, ads: false, at: new Date().toISOString() }));
    localStorage.setItem("cartas:tutorial:v1", JSON.stringify({ visto: [], fim: true }));
  } catch {
    /* página sem armazenamento */
  }
  window.__cls = [];
  try {
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries())
        if (!e.hadRecentInput)
          window.__cls.push({
            v: e.value,
            quem: [...(e.sources ?? [])].map((s) => s.node && (s.node.className || s.node.nodeName)).slice(0, 3),
          });
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    /* sem essa medida neste navegador */
  }
});
const pagina = await contexto.newPage();
pagina.setDefaultTimeout(20000);
let erros = [];
pagina.on("pageerror", (e) => erros.push(e.message.slice(0, 200)));

async function entrar() {
  await pagina.goto(`${U}/login`);
  await pagina.waitForTimeout(1200);
  if (!(await pagina.locator("input[type=email]").count())) return;
  await pagina.locator("input[type=email]").fill(`varredura${Date.now()}@exemplo.test`);
  await pagina.locator("input[type=password]").first().fill("senha-de-teste-123");
  const saiu = (ms) => pagina.waitForURL((u) => !u.pathname.includes("login"), { timeout: ms });
  await pagina.getByRole("button", { name: "Criar conta" }).last().click();
  await saiu(20000);
}

/** Rascunho completo direto no aparelho: nomes, texto e dois endereços (sem chamar o mapa). */
async function rascunhar() {
  await pagina.goto(`${U}/escrever`);
  await pagina.locator('input[placeholder="Seu nome"]').waitFor();
  // Antes de a página acordar o texto digitado se perde: repete até o rascunho aparecer no aparelho.
  for (let i = 0; i < 20; i++) {
    await pagina.fill('input[placeholder="Seu nome"]', "Lucas");
    await pagina.fill('input[placeholder="Nome de quem recebe"]', "Marina");
    await pagina.waitForTimeout(600);
    if (await pagina.evaluate(() => (localStorage.getItem("cartas-para-o-meu-amor:draft:v2") ?? "").includes("Marina"))) break;
  }
  await pagina.evaluate(() => {
    const K = "cartas-para-o-meu-amor:draft:v2";
    const d = JSON.parse(sessionStorage.getItem(K) || localStorage.getItem(K));
    const lugar = (cep, street, number) => ({ ...d.fromAddress, cep, street, number, neighborhood: "Bela Vista", city: "São Paulo", state: "SP" });
    d.pages[0].blocks[0] = { ...d.pages[0].blocks[0], text: "Marina,\nesta carta atravessou o mapa só para te dizer que eu te amo." };
    Object.assign(d, {
      messengerId: "plane",
      fromAddress: lugar("01310-100", "Avenida Paulista", "1578"),
      toAddress: lugar("01310-200", "Avenida Paulista", "1800"),
      fromGeo: { lat: -23.5614, lng: -46.6559 },
      toGeo: { lat: -23.559, lng: -46.6588 },
    });
    for (const onde of [sessionStorage, localStorage]) onde.setItem(K, JSON.stringify(d));
  });
}

/** Roda dentro da página. */
function medir() {
  const L = innerWidth;
  const visivel = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    if (!el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) return false;
    return !el.closest("[aria-hidden=true], [inert], .leaflet-container, #mp-brick");
  };
  const nomeDe = (el) => {
    const t = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("placeholder") || el.getAttribute("name") || "").trim().replace(/\s+/g, " ").slice(0, 32);
    return `${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/)[0] : ""} "${t}"`;
  };
  const alvos = [];
  const vistos = new Set();
  for (const el of document.querySelectorAll("a[href], button, input, select, textarea, summary, [role=button], [role=tab], [role=switch]")) {
    if (el.type === "hidden") continue;
    // Caixa de marcar dentro de um rótulo: quem recebe o dedo é o rótulo.
    const alvo = (el.matches("input[type=checkbox], input[type=radio], input[type=file]") && el.closest("label")) || el;
    if (vistos.has(alvo) || !visivel(alvo)) continue;
    vistos.add(alvo);
    // Link no meio de uma frase: a regra dos 44 px não vale (a linha seguinte ficaria por cima).
    if (alvo.matches("a") && getComputedStyle(alvo).display === "inline" && alvo.parentElement && alvo.parentElement.textContent.trim() !== alvo.textContent.trim()) continue;
    let r = alvo.getBoundingClientRect();
    if (r.width >= 43.5 && r.height >= 43.5) continue;
    alvo.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    r = alvo.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    // A área de toque pode ser maior que o desenho (::after): confere tocando nas quatro pontas.
    const pega = (x, y) => {
      const q = document.elementFromPoint(Math.min(L - 1, Math.max(1, x)), Math.min(innerHeight - 1, Math.max(1, y)));
      return Boolean(q && (alvo === q || alvo.contains(q)));
    };
    const larga = r.width >= 43.5 || (pega(cx - 21.5, cy) && pega(cx + 21.5, cy));
    const alta = r.height >= 43.5 || (pega(cx, cy - 21.5) && pega(cx, cy + 21.5));
    if (!larga || !alta) alvos.push(`${nomeDe(alvo)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  scrollTo({ top: 0, behavior: "instant" });
  const campos = [];
  for (const el of document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]):not([type=hidden]), select, textarea, [contenteditable=true]")) {
    if (!visivel(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (px < 15.99) campos.push(`${nomeDe(el)} ${px.toFixed(1)}px`);
  }
  // Passa da lateral: só conta o que ninguém recorta nem rola por dentro.
  const lados = [];
  const largura = document.documentElement.scrollWidth;
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    // Até 8 px de sobra (sombra, carrossel que sangra) não aparece nem rola: a raiz recorta.
    if (r.width < 2 || r.height < 2 || (r.right <= L + 8 && r.left >= -8)) continue;
    if (!el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
    let pai = el.parentElement;
    let recortado = false;
    while (pai && pai !== document.body) {
      if (getComputedStyle(pai).overflowX !== "visible") {
        const p = pai.getBoundingClientRect();
        if (p.right <= L + 8 && p.left >= -8) {
          recortado = true;
          break;
        }
      }
      pai = pai.parentElement;
    }
    if (!recortado) lados.push(`${nomeDe(el)} ${Math.round(r.left)}→${Math.round(r.right)}`);
  }
  return {
    alvos,
    campos,
    lados: lados.slice(0, 6),
    rolaDeLado: Math.max(0, largura - L),
    cls: +window.__cls.reduce((s, e) => s + e.v, 0).toFixed(4),
    pulos: window.__cls.filter((e) => e.v > 0.002).map((e) => `${e.v.toFixed(3)} ${e.quem.join(" | ")}`).slice(0, 5),
  };
}

const linhas = [];
let entrou = false;
let rascunhou = false;
try {
  for (const tela of TELAS) {
    if (tela.conta && !entrou) {
      await entrar();
      entrou = true;
    }
    if (tela.rascunho && !rascunhou) {
      await rascunhar();
      rascunhou = true;
    }
    for (const [w, h] of tamanhos) {
      await pagina.setViewportSize({ width: w, height: h });
      erros = [];
      await pagina.goto(U + tela.rota, { waitUntil: "load" });
      await pagina.waitForTimeout(tela.nome === "passo2" ? 2600 : 2000);
      // O passo do papel abre com a escolha por cima: vale medir a folha também.
      if (tela.nome === "passo2") await pagina.getByRole("button", { name: "Pronto" }).first().click({ timeout: 1500 }).catch(() => {});
      if (fotos) await pagina.screenshot({ path: join(fotos, `${tela.nome}-${w}.png`) });
      const m = await pagina.evaluate(medir);
      linhas.push({ tela: tela.nome, tamanho: `${w}x${h}`, ...m, erros: [...erros] });
    }
  }
} catch (e) {
  console.error("PAROU:", e.message.slice(0, 300), pagina.url());
  linhas.push({ tela: "parou", tamanho: "-", alvos: [], campos: [], lados: [], rolaDeLado: 0, cls: 0, pulos: [], erros: [e.message.slice(0, 200)] });
}
await navegador.close();

const arquivo = opcao("json");
if (arquivo) writeFileSync(arquivo, JSON.stringify(linhas, null, 1));
console.table(
  Object.fromEntries(
    linhas.map((l) => [
      `${l.tela} ${l.tamanho}`,
      { "alvo < 44": l.alvos.length, "campo < 16": l.campos.length, lateral: l.lados.length || l.rolaDeLado, CLS: l.cls, erros: l.erros.length },
    ]),
  ),
);
const juntos = (campo) => {
  const conta = new Map();
  for (const l of linhas) for (const x of l[campo]) conta.set(`${l.tela}: ${x}`, [...(conta.get(`${l.tela}: ${x}`) ?? []), l.tamanho]);
  return [...conta].map(([x, onde]) => `  ${x}  (${onde.join(", ")})`).join("\n");
};
for (const [campo, titulo] of [
  ["alvos", "Alvos de toque menores que 44 px"],
  ["campos", "Campos com letra menor que 16 px"],
  ["lados", "Passa da lateral"],
  ["pulos", "Pulou de lugar ao abrir"],
  ["erros", "Erros na página"],
]) {
  const t = juntos(campo);
  if (t) console.log(`\n${titulo}:\n${t}`);
}
const ruim = linhas.some((l) => l.alvos.length || l.campos.length || l.lados.length || l.rolaDeLado || l.cls > 0.02 || l.erros.length);
console.log(ruim ? "\nTem coisa para arrumar." : "\nTudo certo.");
process.exit(ruim ? 1 : 0);
