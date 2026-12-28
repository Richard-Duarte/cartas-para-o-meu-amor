#!/usr/bin/env node
// Prova da rolagem da página inicial, com deslizes de dedo de verdade (toque + inércia do navegador).
//
//   node scripts/rolagem.mjs [url] [--blocos deslizes,seguidos,camera,quadros,cenas,caminhos,mesa,secoes,webkit]
//                            [--tela 390x844] [--cpu 4] [--fotos pasta] [--json saida.json] [--antes antes.json]
//
// Sai com código 1 se algo falhar. `--json` guarda os números; `--antes` mostra os de outra rodada ao lado.
// `quadros` mede tempo de quadro: rode sozinho na máquina. `webkit` pede WebKitWebDriver em WEBKIT_DRIVER (ex.: http://127.0.0.1:4777).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { chromium } from "playwright";
import { CAPITULOS } from "../src/components/mundo/capitulos.js";

const args = process.argv.slice(2);
const opc = (nome, padrao) => (args.includes(`--${nome}`) ? args[args.indexOf(`--${nome}`) + 1] : padrao);
const URL_BASE = args[0] && !args[0].startsWith("--") ? args[0] : "http://localhost:8080/";
const [W, H] = opc("tela", "390x844").split("x").map(Number);
const CPU = Number(opc("cpu", 1));
const FOTOS = opc("fotos", "");
const TODOS = ["deslizes", "seguidos", "camera", "quadros", "cenas", "caminhos", "mesa", "secoes"];
const BLOCOS = opc("blocos", TODOS.join(",")).split(",");
const TELAS = ["320x568", "360x640", "390x844", "430x932", "844x390"].map((t) => t.split("x").map(Number));
const NOMES = CAPITULOS.map((c) => c.id);
const ULTIMA = NOMES.length - 1;

// ---------- placar ----------
const linhas = [];
const numeros = {};
const antes = opc("antes", "") ? JSON.parse(readFileSync(opc("antes"), "utf8")) : {};
/** Uma linha do placar. `ok` nulo = só informativo. */
function anota(bloco, item, valor, ok = null, meta = "") {
  numeros[`${bloco}: ${item}`] = valor;
  linhas.push({ bloco, item, antes: antes[`${bloco}: ${item}`] ?? "", agora: valor, meta, ok: ok === null ? "" : ok ? "ok" : "FALHOU" });
}
const dorme = (ms) => new Promise((k) => setTimeout(k, ms));
const mediana = (l) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;
const quantil = (l, q) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] ?? 0;
const nota = (x) => Math.round(Math.max(0, Math.min(10, x)) * 10) / 10;

// ---------- dentro da página ----------
/** Anota cada quadro e sabe em que cena a viagem está. Vale para cartões em página (celular) e presos ao palco (computador). */
function sonda(caps) {
  const raiz = document.querySelector(".jornada");
  const palco = raiz.querySelector(".jornada-palco");
  const trechos = [...raiz.querySelectorAll(".trecho")];
  const avanco = () => (window.__viagem ? window.__viagem() : Number(palco.style.getPropertyValue("--p")) || 0);
  const topos = () => {
    const t = trechos.map((x) => x.getBoundingClientRect().top + scrollY);
    if (t[11] - t[0] > innerHeight * 5) return t;
    const r = raiz.getBoundingClientRect();
    const curso = r.height - palco.offsetHeight;
    return caps.map((c) => r.top + scrollY + (c.id === "inicio" ? 0 : c.id === "fim" ? 1 : c.de + (c.ate - c.de) * 0.55) * curso);
  };
  const abertas = () => trechos.flatMap((x, i) => (x.hasAttribute("data-aberto") ? [i] : []));
  const s = (window.__rol = {
    q: [],
    topos,
    avanco,
    abertas,
    fim: () => raiz.getBoundingClientRect().bottom + scrollY,
    cena() {
      const t = topos();
      let i = 0;
      t.forEach((y, k) => { if (Math.abs(y - scrollY) < Math.abs(t[i] - scrollY)) i = k; });
      return { i, erro: Math.abs(t[i] - scrollY), abertas: abertas(), y: scrollY, p: avanco() };
    },
  });
  const f = (t) => { s.q.push([t, scrollY, avanco(), abertas()[0] ?? -1]); requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

// ---------- Chromium com toque ----------
const navegador = BLOCOS.some((b) => b !== "webkit") ? await chromium.launch() : null;
async function celular({ w = W, h = H, menos = false, url = URL_BASE, tresD = false } = {}) {
  const c = await navegador.newContext({
    viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: menos ? "reduce" : "no-preference",
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36",
  });
  return abre(c, { h, w, url, tresD });
}
async function abre(c, { w, h, url, tresD }) {
  await c.addInitScript(() => { try { localStorage.setItem("cartas:consent:v1", "x"); } catch { /* sem armazenamento */ } });
  const p = await c.newPage();
  const erros = [];
  p.on("pageerror", (e) => erros.push(e.message));
  await p.goto(tresD ? `${url}${url.includes("?") ? "&" : "?"}cena=3d&qualidade=leve` : url);
  await p.waitForFunction(() => document.querySelector(".jornada .trecho[data-aberto]"), null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.getByRole("button", { name: /Recusar/ }).click({ timeout: 600 }).catch(() => {});
  const s = await c.newCDPSession(p);
  const o = { c, p, s, w, h, erros };
  await p.evaluate(sonda, CAPITULOS);
  return o;
}
const toca = (o, tipo, y, quando) => o.s.send("Input.dispatchTouchEvent", { type: tipo, timestamp: quando, touchPoints: tipo === "touchEnd" ? [] : [{ x: Math.round(o.w * 0.6), y }] });
/** Um deslize: `dist` px (negativo = dedo sobe, página desce) a `vel` px/s, com a hora certa em cada ponto. Não solta se `segura`. */
async function desliza(o, dist, vel, { segura = false } = {}) {
  const y0 = dist < 0 ? o.h * 0.82 : o.h * 0.2;
  const n = Math.max(3, Math.round(Math.abs(dist) / vel / 0.016));
  const t0 = Date.now() / 1000;
  await toca(o, "touchStart", y0, t0);
  for (let i = 1; i <= n; i++) {
    await toca(o, "touchMove", y0 + (dist * i) / n, t0 + i * 0.016);
    const falta = t0 * 1000 + i * 16 - Date.now();
    if (falta > 0) await dorme(falta);
  }
  if (!segura) await toca(o, "touchEnd", 0, t0 + (n + 0.4) * 0.016);
}
/** Espera a página e a câmera pararem; devolve os quadros anotados desde `de`. */
async function assenta(o, de, { limite = 6000, camera = true } = {}) {
  await o.p.waitForFunction(
    ([n, cam]) => {
      const q = window.__rol.q, u = q.at(-1);
      if (q.length - n < 12) return false;
      for (let i = q.length - 1; i >= n && u[0] - q[i][0] < 260; i--) if (Math.abs(q[i][1] - u[1]) > 0.4 || (cam && Math.abs(q[i][2] - u[2]) > 4e-5)) return false;
      return true;
    },
    [de, camera], { timeout: limite, polling: 60 },
  ).catch(() => {});
  return o.p.evaluate((n) => window.__rol.q.slice(n), de);
}
const quantos = (o) => o.p.evaluate(() => window.__rol.q.length);
const cena = (o) => o.p.evaluate(() => window.__rol.cena());
async function vaiPara(o, i) {
  await o.p.evaluate((k) => window.scrollTo({ top: window.__rol.topos()[k], behavior: "instant" }), i);
  await assenta(o, await quantos(o), { limite: 9000 });
}

/** Lê o movimento da página depois que o dedo sai. */
function leMovimento(q, solto) {
  const r = q.filter((x) => x[0] >= solto - 20);
  const fim = r.at(-1);
  let ultimo = r[0], ultimaCam = r[0], recuos = 0, sentido = 0, base = r[0][1], parados = 0, seguidos = 0;
  for (let i = 1; i < r.length; i++) {
    if (Math.abs(r[i][1] - r[i - 1][1]) > 0.5) ultimo = r[i];
    if (Math.abs(r[i][2] - r[i - 1][2]) > 1e-4) ultimaCam = r[i];
    const d = r[i][1] - base;
    if (Math.abs(d) > 3) { const n = Math.sign(d); if (sentido && n !== sentido) recuos++; sentido = n; base = r[i][1]; }
  }
  const mexe = r.filter((x) => x[0] <= ultimo[0]);
  for (let i = 1; i < mexe.length; i++) {
    const falta = Math.abs(fim[1] - mexe[i][1]);
    if (mexe[i][0] - mexe[i - 1][0] > 50) parados++;
    seguidos = Math.abs(mexe[i][1] - mexe[i - 1][1]) < 0.05 && falta > 6 ? seguidos + 1 : 0;
    if (seguidos === 3) parados++;
  }
  return { pagina: Math.max(0, ultimo[0] - solto), camera: Math.max(0, ultimaCam[0] - solto), recuos, parados, quadros: mexe.length };
}

async function blocoDeslizes() {
  const o = await celular();
  if (CPU > 1) await o.s.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  const gestos = [[60, 300], [60, 900], [120, 300], [120, 1200], [200, 800], [250, 900], [300, 1500], [420, 2200], [450, 3000], [500, 4000], [500, 4500]];
  const tudo = [];
  let de = 2;
  for (const [dist, vel] of gestos) {
    await vaiPara(o, de);
    for (const lado of [-1, 1]) {
      const a = await cena(o);
      const n = await quantos(o);
      await desliza(o, lado * dist, vel);
      const solto = await o.p.evaluate(() => performance.now());
      const q = await assenta(o, n, { limite: 9000 });
      const b = await cena(o);
      const m = leMovimento(q, solto);
      const cenaA = a.abertas[0] ?? a.i, cenaB = b.abertas[0] ?? b.i;
      const andou = (cenaB - cenaA) * -lado;
      const forte = dist >= 100 && vel >= 500;
      const certo = b.abertas.length === 1 && (forte ? andou === 1 : andou === 0 || andou === 1);
      tudo.push({ gesto: `${lado < 0 ? "desce" : "sobe"} ${dist}px a ${vel}px/s`, de: NOMES[cenaA], para: b.abertas.length ? NOMES[cenaB] : "no meio", andou, telas: +(Math.abs(b.y - a.y) / o.h).toFixed(2), certo, forte, ...m });
    }
    de = de >= 8 ? 2 : de + 1;
  }
  console.table(tudo.map((t) => ({ gesto: t.gesto, de: t.de, para: t.para, cenas: t.andou, telas: t.telas, "assenta (ms)": Math.round(t.pagina), "câmera (ms)": Math.round(t.camera), recuos: t.recuos, parados: t.parados, alvo: t.certo ? "ok" : "ERRADO" })));
  const f = tudo.filter((t) => t.forte), uma = f.filter((t) => t.andou === 1).length, certos = tudo.filter((t) => t.certo).length;
  const tempo = tudo.filter((t) => t.andou), semRecuo = tudo.filter((t) => !t.recuos).length, parados = tudo.reduce((s, t) => s + t.parados, 0), quadros = tudo.reduce((s, t) => s + t.quadros, 0);
  const nome = CPU > 1 ? `toque, CPU ${CPU}x` : "toque";
  anota(nome, "cenas por deslize (média / pior)", `${(f.reduce((s, t) => s + t.andou, 0) / f.length).toFixed(2)} / ${Math.max(...f.map((t) => t.andou))}`, uma === f.length, "1 / 1");
  anota(nome, "nota: uma cena por deslize", nota((10 * uma) / f.length), uma === f.length, "10");
  anota(nome, "tempo até a página assentar (mediana / pior)", `${Math.round(mediana(tempo.map((t) => t.pagina)))} / ${Math.round(Math.max(...tempo.map((t) => t.pagina)))} ms`, Math.max(...tempo.map((t) => t.pagina)) < 1500, "< 1500 ms");
  anota(nome, "nota: assentar", nota(10 - (mediana(tempo.map((t) => t.pagina)) - 1000) / 200), mediana(tempo.map((t) => t.pagina)) <= 1200, ">= 9");
  anota(nome, "nota: sem recuo", nota((10 * semRecuo) / tudo.length), semRecuo === tudo.length, "10");
  anota(nome, "quadros parados", `${parados} em ${quadros}`, CPU > 1 ? parados / quadros < 0.03 : parados === 0, CPU > 1 ? "< 3%" : "0");
  anota(nome, "nota: alvo certo", nota((10 * certos) / tudo.length), certos === tudo.length, "10");
  anota(nome, "erros na página", o.erros.length, o.erros.length === 0, "0");
  await o.c.close();
}

async function blocoSeguidos() {
  const o = await celular();
  const series = [["5 deslizes em 2 s, descendo", -1, 1, 300, 400], ["5 deslizes em 2 s, subindo", 1, 9, 300, 400], ["5 toquinhos em 1,5 s, descendo", -1, 1, 130, 300], ["5 toquinhos em 1,5 s, subindo", 1, 9, 130, 300]];
  for (const [nome, lado, de, dist, cada] of series) {
    await vaiPara(o, de);
    const n = await quantos(o), t0 = Date.now();
    for (let i = 0; i < 5; i++) { await desliza(o, lado * dist, 2500); await dorme(Math.max(0, t0 + (i + 1) * cada - Date.now())); }
    const q = await assenta(o, n, { limite: 9000 });
    const ordem = q.map((x) => x[3]).filter((x, i, l) => x >= 0 && x !== l[i - 1] && x !== l.slice(0, i).findLast((y) => y >= 0));
    const quero = Array.from({ length: 6 }, (_, i) => de - lado * i);
    anota("seguidos", nome, ordem.map((i) => NOMES[i]).join(" "), String(ordem) === String(quero), "6 cartões, em ordem");
  }
  // Arrastar devagar e soltar sem impulso: vai à cena seguinte. Voltar à mesma cena parecia site travado.
  await vaiPara(o, 4);
  await desliza(o, -240, 900, { segura: true });
  await dorme(260);
  await toca(o, "touchEnd", 0, Date.now() / 1000);
  await assenta(o, await quantos(o), { limite: 6000 });
  const solta = await cena(o);
  anota("seguidos", "arrastou 240 px, esperou e soltou", `${NOMES[solta.i]}, ${solta.erro.toFixed(1)} px fora`, solta.i === 5 && solta.erro < 2 && solta.abertas.length === 1, `${NOMES[5]}, < 2 px`);
  // Desistir no meio da animação: a página obedece ao dedo na hora e volta de onde saiu.
  const esperas = [];
  let volta;
  for (const lado of [-1, 1, -1]) {
    await vaiPara(o, 4);
    await desliza(o, lado * 300, 2200);
    await dorme(110);
    const n = await quantos(o), quando = await o.p.evaluate(() => performance.now());
    await desliza(o, -lado * 300, 1500);
    const q = await assenta(o, n, { limite: 6000 });
    const i = q.findIndex((x, k) => k && x[0] > quando && (x[1] - q[k - 1][1]) * lado > 1);
    esperas.push(i < 0 ? 9999 : q[i][0] - quando);
    volta = await cena(o);
    if (volta.abertas[0] !== 4) break;
  }
  anota("seguidos", "desistiu no meio: tempo até obedecer (ms)", Math.round(Math.max(...esperas)), Math.max(...esperas) < 120, "< 120");
  anota("seguidos", "desistiu no meio: volta à cena de onde saiu", NOMES[volta.abertas[0] ?? volta.i], volta.abertas[0] === 4, NOMES[4]);
  await o.c.close();
}

/** Velocidade, tranco e maior salto da câmera (p por segundo), quadro a quadro. */
function leCamera(q) {
  let vmax = 0, salto = 0, tranco = 0, v0 = 0, base = q[0];
  for (let i = 1; i < q.length; i++) {
    salto = Math.max(salto, Math.abs(q[i][2] - q[i - 1][2]));
    const dt = (q[i][0] - base[0]) / 1000;
    if (dt < 0.048) continue; // janela de três quadros: um quadro perdido na máquina de teste não é tranco da câmera
    const v = (q[i][2] - base[2]) / dt;
    vmax = Math.max(vmax, Math.abs(v)); tranco = Math.max(tranco, Math.abs(v - v0)); v0 = v; base = q[i];
  }
  return { vmax, salto, tranco };
}
async function blocoCamera() {
  const o = await celular();
  for (const [nome, de, gestos] of [["um deslize", 5, [-420]], ["pelo coração de fumaça", 1, [-420]], ["5 deslizes seguidos", 4, [-300, -300, -300, -300, -300]]]) {
    await vaiPara(o, de);
    const n = await quantos(o);
    for (const g of gestos) { await desliza(o, g, 2200); await dorme(240); }
    const q = await assenta(o, n, { limite: 9000 }), m = leCamera(q);
    // No coração só conta o miolo: é onde a câmera tem de ir devagar para o desenho aparecer.
    const v = nome.includes("coração") ? leCamera(q.filter((x) => x[2] > 0.13 && x[2] < 0.156)).vmax : m.vmax, teto = gestos.length > 1 ? 0.4 : nome.includes("coração") ? 0.07 : 0.115;
    anota("câmera", `${nome}: velocidade máxima (p/s)`, +v.toFixed(3), v <= teto, `<= ${teto}`);
    anota("câmera", `${nome}: maior salto entre quadros`, +m.salto.toFixed(4), m.salto <= 0.02, "<= 0.02");
    anota("câmera", `${nome}: maior mudança de velocidade em 50 ms`, +m.tranco.toFixed(3), m.tranco <= (gestos.length > 1 ? 0.2 : 0.06), gestos.length > 1 ? "<= 0.2" : "<= 0.06");
  }
  // Um quadro atrasado de 300 ms no meio do movimento não pode virar um pulo.
  await vaiPara(o, 5);
  const n = await quantos(o);
  await desliza(o, -420, 2200);
  await dorme(200);
  await o.p.evaluate(() => new Promise((k) => requestAnimationFrame(() => { const t = performance.now(); while (performance.now() - t < 300); k(); })));
  const m = leCamera(await assenta(o, n, { limite: 9000 }));
  anota("câmera", "depois de travar 300 ms: maior salto", +m.salto.toFixed(4), m.salto <= 0.02, "<= 0.02");
  await o.c.close();
}

async function blocoQuadros() {
  const o = await celular();
  await o.s.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await o.s.send("Performance.enable");
  const mede = async () => Object.fromEntries((await o.s.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const gestos = [[-250, 900], [-420, 2200], [-500, 4000], [-120, 1200], [-500, 4500], [400, 2500], [-450, 3000]];
  await vaiPara(o, 0);
  const n = await quantos(o), a = await mede();
  for (const [d, v] of gestos) { const k = await quantos(o); await desliza(o, d, v); await assenta(o, k, { limite: 5000 }); }
  const b = await mede(), q = await o.p.evaluate((k) => window.__rol.q.slice(k), n);
  const dt = q.slice(1).map((x, i) => x[0] - q[i][0]), conta = (k) => +(((b[k] - a[k]) * 1000) / q.length).toFixed(2);
  anota("quadros, CPU 4x", "q50 / q95 / pior (ms)", `${quantil(dt, 0.5).toFixed(1)} / ${quantil(dt, 0.95).toFixed(1)} / ${Math.max(...dt).toFixed(0)}`);
  anota("quadros, CPU 4x", "q95 (ms)", +quantil(dt, 0.95).toFixed(1), quantil(dt, 0.95) <= 34, "<= 34");
  anota("quadros, CPU 4x", "pior quadro (ms)", +Math.max(...dt).toFixed(0), Math.max(...dt) <= 100, "<= 100");
  anota("quadros, CPU 4x", "recálculo de estilo por quadro (ms)", conta("RecalcStyleDuration"), conta("RecalcStyleDuration") < 2, "< 2");
  anota("quadros, CPU 4x", "layout por quadro (ms)", conta("LayoutDuration"), conta("LayoutDuration") < 1, "< 1");
  anota("quadros, CPU 4x", "script por quadro (ms)", conta("ScriptDuration"));
  await o.c.close();
}

// ---------- legibilidade em repouso ----------
/** O que há de errado com o cartão da cena `i`: cortado, sob o cabeçalho, papel transbordando, rolagem lateral. */
function examina(i) {
  const c = document.querySelectorAll(".jornada .trecho")[i], alvo = c.querySelector(".bilhete, .abertura, .frase"), r = alvo.getBoundingClientRect(), ruim = [];
  const cab = document.querySelector(".site-header"), rc = cab?.getBoundingClientRect(), barra = document.querySelector(".jornada-barra").getBoundingClientRect();
  if (!c.hasAttribute("data-aberto") || Number(getComputedStyle(alvo).opacity) < 0.99) ruim.push("fechado");
  if (r.top < 0 || r.bottom > innerHeight || r.left < -3 || r.right > innerWidth + 3) ruim.push(`fora da tela (${Math.round(r.top)}..${Math.round(r.bottom)})`);
  if (rc && rc.bottom > 0 && r.top < rc.bottom - 1) ruim.push("sob o cabeçalho");
  if (barra.height && r.bottom > barra.top) ruim.push("sobre a barra");
  const fora = [...alvo.querySelectorAll("p, a, button, li, h1, h2, svg.mini-mapa, .folhinha, .varal-mini, .mini-carta")].filter((x) => { const b = x.getBoundingClientRect(); return b.height && !x.closest(".selo") && (b.bottom > r.bottom - (alvo.matches(".bilhete") ? 4 : -1) || b.right > r.right + 4); });
  if (fora.length) ruim.push(`sai do papel: ${fora[0].getAttribute("class") || fora[0].tagName}`);
  const selo = alvo.querySelector(".selo-papel")?.getBoundingClientRect();
  if (selo) for (const t of alvo.querySelectorAll("h2, .bilhete-texto")) { const g = document.createRange(); g.selectNodeContents(t); if ([...g.getClientRects()].some((b) => b.right > selo.left + 2 && b.top < selo.bottom - 2 && b.bottom > selo.top + 2)) ruim.push("texto sob o selo"); }
  if (document.documentElement.scrollWidth > innerWidth) ruim.push("rolagem lateral");
  const alvos = [...alvo.querySelectorAll("button")].filter((x) => { const b = x.getBoundingClientRect(); return b.height && b.height < 43.5; });
  if (alvos.length) ruim.push(`toque de ${Math.round(alvos[0].getBoundingClientRect().height)} px`);
  return ruim;
}
async function blocoCenas() {
  if (FOTOS) mkdirSync(FOTOS, { recursive: true });
  for (const [w, h] of TELAS) {
    const o = await celular({ w, h }), ruins = [];
    for (let i = 0; i <= ULTIMA; i++) {
      await o.p.evaluate((k) => window.scrollTo({ top: window.__rol.topos()[k], behavior: "instant" }), i);
      await dorme(1150);
      const r = await o.p.evaluate(examina, i);
      if (r.length) ruins.push(`${NOMES[i]}: ${r.join(", ")}`);
      if (FOTOS) await o.p.screenshot({ path: join(FOTOS, `${w}x${h}-${String(i).padStart(2, "0")}.png`) });
    }
    ruins.forEach((r) => console.log(`  ${w}x${h} ${r}`));
    anota("cenas", `${w}x${h}: cartões inteiros e legíveis`, `${12 - ruins.length} de 12`, !ruins.length, "12 de 12");
    await o.c.close();
  }
}

// ---------- entrar, sair, voltar ----------
async function blocoCaminhos() {
  const o = await celular();
  const y = () => o.p.evaluate(() => scrollY), fim = await o.p.evaluate(() => window.__rol.fim());
  const passa = async (d, v) => { const n = await quantos(o); await desliza(o, d, v); await assenta(o, n, { limite: 9000 }); return y(); };
  await vaiPara(o, ULTIMA);
  const saiu = await passa(-300, 1500);
  anota("caminhos", "da última cena, um deslize chega às seções (px do começo)", Math.round(saiu - fim), Math.abs(saiu - fim) < 3, "0");
  const a = await passa(-250, 1500), b = await passa(-180, 700);
  anota("caminhos", "seções rolam soltas, com inércia (px por deslize)", `${Math.round(a - saiu)} e ${Math.round(b - a)}`, a - saiu > 300 && b - a > 180, "> 300 e > 180");
  await dorme(500);
  anota("caminhos", "quem lê as seções não é puxado de volta (px)", Math.round(Math.abs((await y()) - b)), Math.abs((await y()) - b) < 1, "0");
  const sobe = await passa(500, 4500), c1 = await cena(o);
  anota("caminhos", "subida forte vinda das seções para na chegada", sobe < fim - 5 ? NOMES[c1.i] : "começo das seções", sobe >= fim - 3 || (c1.i === ULTIMA && c1.erro < 2), "não atravessa a viagem");
  let z = await y(); for (let i = 0; i < 4 && z > fim - 5; i++) z = await passa(300, 2500);
  const c2 = await cena(o);
  anota("caminhos", "volta para a viagem", NOMES[c2.i], c2.i === ULTIMA && c2.erro < 2, NOMES[ULTIMA]);
  await o.p.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await dorme(900);
  const falta = await o.p.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
  anota("caminhos", "alcança o fim da página (px que faltam)", Math.round(falta), falta < 2, "0");
  // Atalhos
  await vaiPara(o, 2);
  await o.p.locator(".fila button").nth(6).tap(); await dorme(2600);
  const c3 = await cena(o);
  anota("caminhos", "atalho no cartão do pombo", NOMES[c3.abertas[0] ?? c3.i], c3.erro < 2 && c3.i > 4 && c3.abertas[0] === c3.i, "abre o cartão certo");
  // Girar a tela no meio
  await vaiPara(o, 7);
  await o.p.setViewportSize({ width: 844, height: 390 }); await dorme(1500);
  const g1 = await cena(o);
  await o.p.setViewportSize({ width: 390, height: 844 }); await dorme(1500);
  const g2 = await cena(o);
  anota("caminhos", "girar a tela e desgirar: mesma cena", `${NOMES[g1.abertas[0]]}, ${NOMES[g2.abertas[0]]}`, g1.abertas[0] === 7 && g2.abertas[0] === 7 && g1.erro < 2 && g2.erro < 2, `${NOMES[7]}, ${NOMES[7]}`);
  // Recarregar e voltar
  const reabre = async (nome) => { await o.p.waitForSelector(".jornada[data-viva]"); await dorme(1800); await o.p.evaluate(sonda, CAPITULOS); const c = await cena(o); anota("caminhos", nome, NOMES[c.abertas[0]] ?? "nenhum cartão", c.abertas[0] === 7 && c.erro < 2 && Math.abs(c.p - 0.6835) < 0.002, NOMES[7]); };
  await o.p.reload(); await reabre("recarregar no meio");
  await o.p.goto(new URL("/cookies", URL_BASE).href); await o.p.goBack(); await reabre("botão voltar do navegador");
  await o.p.goto(`${URL_BASE}#mensageiros`); await o.p.reload(); await dorme(2500);
  const m = await o.p.evaluate(() => document.getElementById("mensageiros").getBoundingClientRect().top);
  anota("caminhos", "abrir em #mensageiros (px do topo)", Math.round(m), m > -5 && m < 120, "0 a 120");
  anota("caminhos", "erros na página", o.erros.length, !o.erros.length, "0");
  await o.c.close();
  const c = await navegador.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, reducedMotion: "reduce" }), p = await c.newPage();
  await p.goto(URL_BASE); await p.waitForSelector(".jornada.is-parada"); await dorme(500);
  const r = await p.evaluate(() => ({ encaixe: getComputedStyle(document.documentElement).scrollSnapType, vistos: [...document.querySelectorAll(".trecho")].filter((x) => getComputedStyle(x).opacity === "1" && x.getBoundingClientRect().height > 100).length }));
  anota("caminhos", "menos movimento: página comum, sem encaixe", `${r.encaixe}, ${r.vistos} cartões`, r.encaixe === "none" && r.vistos === 12, "none, 12 cartões");
  await c.close();
}

// ---------- computador ----------
async function blocoMesa() {
  const c = await navegador.newContext({ viewport: { width: 1280, height: 800 } }), o = await abre(c, { w: 1280, h: 800, url: URL_BASE });
  const n = await quantos(o);
  await o.p.mouse.move(640, 400);
  for (let i = 0; i < 12; i++) { await o.p.mouse.wheel(0, 100); await dorme(90); }
  let q = await assenta(o, n), m = leCamera(q);
  anota("computador", "roda em degraus: maior salto / velocidade", `${m.salto.toFixed(4)} / ${m.vmax.toFixed(3)}`, m.salto <= 0.02 && m.vmax <= 0.2, "<= 0.02 / 0.2");
  const n2 = await quantos(o);
  for (let i = 0; i < 80; i++) { await o.p.mouse.wheel(0, 40 * Math.exp(-i / 30)); await dorme(14); }
  q = await assenta(o, n2); m = leCamera(q);
  anota("computador", "trackpad contínuo: maior salto / velocidade", `${m.salto.toFixed(4)} / ${m.vmax.toFixed(3)}`, m.salto <= 0.02 && m.vmax <= 0.2, "<= 0.02 / 0.2");
  anota("computador", "sem encaixe", await o.p.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType), (await o.p.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType)) === "none", "none");
  for (const tecla of ["Space", "PageDown", "ArrowDown", "PageUp"]) {
    const y0 = (await cena(o)).y, k = await quantos(o);
    await o.p.keyboard.press(tecla); await assenta(o, k);
    const d = (await cena(o)).y - y0;
    anota("computador", `tecla ${tecla} (px)`, Math.round(d), tecla === "PageUp" ? d < -300 : d > 20, tecla === "PageUp" ? "sobe" : "desce");
  }
  for (const id of ["cat", "plane", "pigeon", "fim"]) {
    await o.p.locator(`[data-parada="${id}"]`).click(); await dorme(600); await assenta(o, await quantos(o));
    const r = await o.p.evaluate(() => ({ aberta: document.querySelector(".trecho[data-aberto]")?.id, aqui: document.querySelector(".trilho [aria-current]")?.dataset.parada }));
    anota("computador", `trilho: ${id}`, `${r.aberta}, marcado ${r.aqui}`, r.aberta === `parada-${id}` && r.aqui === id, id);
  }
  await vaiPara(o, 0); await o.p.locator(".trecho-inicio .abertura-demo").focus();
  const vistos = [];
  for (let i = 0; i < 5; i++) { await o.p.keyboard.press("Tab"); await dorme(1700); vistos.push(await o.p.evaluate(() => { const t = document.activeElement.closest(".trecho"); return !t || (t.hasAttribute("data-aberto") && getComputedStyle(t).opacity > 0.9); })); }
  anota("computador", "Tab: o cartão do botão em foco aparece", `${vistos.filter(Boolean).length} de 5`, vistos.every(Boolean), "5 de 5");
  anota("computador", "erros na página", o.erros.length, !o.erros.length, "0");
  await c.close();
}

// ---------- as outras seções ----------
async function blocoSecoes() {
  const o = await celular();
  await vaiPara(o, ULTIMA);
  await o.p.evaluate(() => {
    window.__cls = []; window.__longas = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cls.push([e.value, [...(e.sources || [])].map((s) => s.node?.className || s.node?.nodeName).join("|")]); }).observe({ type: "layout-shift" });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__longas.push(Math.round(e.duration)); }).observe({ type: "longtask" });
  });
  for (let i = 0; i < 22; i++) { const n = await quantos(o); await desliza(o, -380, 1800); await assenta(o, n, { limite: 2500 }); if (await o.p.evaluate(() => scrollY + innerHeight > document.documentElement.scrollHeight - 5)) break; }
  const r = await o.p.evaluate(() => ({ cls: window.__cls, longas: window.__longas, falta: document.documentElement.scrollHeight - innerHeight - scrollY }));
  const cls = r.cls.reduce((s, x) => s + x[0], 0);
  if (cls > 0.005) console.log("  deslocou:", r.cls.filter((x) => x[0] > 0.002).slice(0, 6));
  anota("seções", "deslocamento de layout ao rolar até o fim", +cls.toFixed(4), cls < 0.02, "< 0.02");
  anota("seções", "tarefas longas (ms)", r.longas.join(", ") || "nenhuma", r.longas.every((x) => x < 100), "nenhuma acima de 100");
  anota("seções", "chegou ao fim da página (px que faltam)", Math.round(r.falta), r.falta < 5, "0");
  await o.c.close();
}

// ---------- WebKit (motor do Safari) ----------
/** WebKitGTK não rola com dedo, e a roda do WebDriver não aciona o encaixe nem numa página mínima. Aqui quem anda é o teclado, que passa
 *  pelo encaixe do motor: confere paradas, cartões e erros, NÃO a inércia do dedo no iPhone. Um repasse local troca `(pointer: coarse)` para valer a versão do celular. */
async function blocoWebkit() {
  const repasse = createServer(async (q, a) => {
    try {
      const x = await fetch(new URL(q.url, URL_BASE), { headers: { accept: q.headers.accept ?? "*/*" } }), tipo = x.headers.get("content-type") ?? "";
      const corpo = Buffer.from(await x.arrayBuffer());
      a.writeHead(x.status, { "content-type": tipo }).end(/css|javascript|html/.test(tipo) ? corpo.toString().replaceAll(/\(pointer:\s*coarse\)/g, "(min-width: 1px)") : corpo);
    } catch { a.writeHead(502).end(); }
  });
  await new Promise((k) => repasse.listen(0, "127.0.0.1", k));
  const base = process.env.WEBKIT_DRIVER || "http://127.0.0.1:4777";
  const r = async (m, c, d) => (await (await fetch(base + c, { method: m, body: d ? JSON.stringify(d) : undefined })).json()).value;
  const s = await r("POST", "/session", { capabilities: { alwaysMatch: { "webkitgtk:browserOptions": { binary: process.env.WEBKIT_BIN || "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser", args: ["--automation"] } } } });
  if (!s?.sessionId) throw new Error(s?.message || "WebKitWebDriver não respondeu");
  const P = `/session/${s.sessionId}`, js = (f, ...a) => r("POST", `${P}/execute/sync`, { script: `return (${f})(...arguments)`, args: a });
  try {
    await r("POST", `${P}/window/rect`, { width: W, height: H });
    await r("POST", `${P}/url`, { url: `http://127.0.0.1:${repasse.address().port}/` });
    await dorme(9000);
    const versao = `WebKit ${s.capabilities?.browserVersion ?? ""}`;
    await js(() => { window.__erros = []; addEventListener("error", (e) => window.__erros.push(e.message)); });
    await js(sonda, CAPITULOS); await dorme(1500);
    const modo = await js(() => getComputedStyle(document.documentElement).scrollSnapType);
    anota(versao, "encaixe reconhecido", modo, /y mandatory/.test(modo), "y mandatory");
    const cenaW = () => js(() => window.__rol.cena());
    const aperta = (k, n = 1) => r("POST", `${P}/actions`, { actions: [{ type: "key", id: "tecla", actions: Array.from({ length: n }, () => [{ type: "keyDown", value: k }, { type: "keyUp", value: k }, { type: "pause", duration: 700 }]).flat() }] });
    for (let i = 0; i <= ULTIMA; i++) { // cada parada repousa no lugar exato
      await js((k) => window.scrollTo({ top: window.__rol.topos()[k], behavior: "instant" }), i); await dorme(500);
      const c = await cenaW(); if (c.i !== i || c.erro > 1.5) anota(versao, `parada ${NOMES[i]}`, `${NOMES[c.i]}, ${c.erro} px`, false, "no lugar");
    }
    anota(versao, "12 paradas conferidas", "sim");
    let certos = 0;
    const andou = [], erro = [], recuos = [], tempos = [], parados = [];
    for (const [nome, k, dy, de] of [["seta baixo", "\uE015", 1, 3], ["seta cima", "\uE013", -1, 4], ["PageDown", "\uE00F", 1, 5], ["PageUp", "\uE00E", -1, 6], ["seta baixo", "\uE015", 1, 9], ["seta cima", "\uE013", -1, 1]]) {
      await js((k) => window.scrollTo({ top: window.__rol.topos()[k], behavior: "instant" }), de); await dorme(900);
      const [n, t] = await js(() => [window.__rol.q.length, performance.now()]);
      const er = await aperta(k); if (er?.error) throw new Error(`tecla: ${er.message}`);
      await dorme(2600);
      const c = await cenaW(), q = await js((k) => window.__rol.q.slice(k), n), m = leMovimento(q, t);
      if (c.abertas[0] !== c.i || c.i - de !== dy) console.log(`  ${nome}: ${NOMES[de]} -> ${NOMES[c.i]}, cartão ${NOMES[c.abertas[0]] ?? "nenhum"}`);
      certos += c.abertas[0] === c.i;
      andou.push((c.i - de) * Math.sign(dy)); erro.push(c.erro); recuos.push(m.recuos); tempos.push(m.pagina); parados.push(m.parados);
    }
    anota(versao, "cenas por tecla (setas e PageUp/Down)", andou.join(" "), andou.every((x) => x === 1), "1 em todas");
    anota(versao, "o cartão da cena abre", `${certos} de 6`, certos === 6, "6 de 6");
    anota(versao, "alvo certo (pior erro, px)", +Math.max(...erro).toFixed(1), Math.max(...erro) < 2, "< 2");
    anota(versao, "recuos", recuos.reduce((a, b) => a + b, 0), recuos.every((x) => !x), "0");
    anota(versao, "tempo até assentar (mediana / pior)", `${Math.round(mediana(tempos))} / ${Math.round(Math.max(...tempos))} ms`, Math.max(...tempos) < 1500, "< 1500 ms");
    anota(versao, "quadros parados", parados.reduce((a, b) => a + b, 0));
    const seq = await js(() => { window.scrollTo({ top: window.__rol.fim() + 900, behavior: "instant" }); return scrollY; }); await dorme(900);
    const livre = await js(() => scrollY);
    anota(versao, "seções: fica onde a pessoa parou (px)", Math.abs(livre - seq), Math.abs(livre - seq) < 2, "0");
    const er = await js(() => window.__erros); anota(versao, "erros na página", er.length, !er.length, "0");
    if (FOTOS) { mkdirSync(FOTOS, { recursive: true }); await js(() => window.scrollTo({ top: window.__rol.topos()[8], behavior: "instant" })); await dorme(1500); writeFileSync(join(FOTOS, "webkit.png"), Buffer.from(await r("GET", `${P}/screenshot`), "base64")); }
  } finally { await r("DELETE", P); repasse.close(); }
}

// ---------- fim ----------
const blocos = { deslizes: blocoDeslizes, seguidos: blocoSeguidos, camera: blocoCamera, quadros: blocoQuadros, cenas: blocoCenas, caminhos: blocoCaminhos, mesa: blocoMesa, secoes: blocoSecoes, webkit: blocoWebkit };
for (const b of BLOCOS) {
  if (!blocos[b]) { console.error(`bloco desconhecido: ${b}`); process.exitCode = 1; continue; }
  const t0 = Date.now();
  try { await blocos[b](); } catch (e) { anota(b, "terminou", String(e.message).split("\n")[0], false); }
  console.log(`(${b}: ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
await navegador?.close();
const comAntes = Object.keys(antes).length > 0;
console.table(linhas.map(({ antes: a, ...l }) => (comAntes ? { bloco: l.bloco, item: l.item, antes: a, agora: l.agora, meta: l.meta, ok: l.ok } : l)));
if (opc("json", "")) writeFileSync(opc("json"), JSON.stringify(numeros, null, 1));
const falhas = linhas.filter((l) => l.ok === "FALHOU").length;
console.log(falhas ? `${falhas} de ${linhas.filter((l) => l.ok).length} itens falharam.` : `Tudo certo: ${linhas.filter((l) => l.ok).length} itens.`);
process.exit(falhas || process.exitCode ? 1 : 0);
