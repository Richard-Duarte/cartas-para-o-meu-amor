#!/usr/bin/env node
// Prova da rolagem da página inicial, com deslizes de dedo de verdade (toque + inércia do navegador).
//
//   node scripts/rolagem.mjs [url] [--blocos deslizes,seguidos,camera,quadros,cenas,caminhos,mesa,secoes,webkit]
//                            [--tela 390x844] [--cpu 4] [--fotos pasta] [--json saida.json] [--antes antes.json]
//
// Sai com código 1 se algo falhar. `--json` guarda os números; `--antes` mostra os de outra rodada ao lado.
// `quadros` mede tempo de quadro: rode sozinho na máquina. `webkit` pede WebKitWebDriver em WEBKIT_DRIVER (ex.: http://127.0.0.1:4777).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
  // Arrastar e soltar parado, sem impulso: vai à cena mais próxima, não fica no meio.
  await vaiPara(o, 4);
  await desliza(o, -240, 900, { segura: true });
  await dorme(260);
  await toca(o, "touchEnd", 0, Date.now() / 1000);
  await assenta(o, await quantos(o), { limite: 6000 });
  const solta = await cena(o);
  anota("seguidos", "arrastou 240 px, esperou e soltou", `${NOMES[solta.i]}, ${solta.erro.toFixed(1)} px fora`, solta.i === 4 && solta.erro < 2 && solta.abertas.length === 1, `${NOMES[4]}, < 2 px`);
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
  let vmax = 0, salto = 0, tranco = 0, v0 = 0;
  for (let i = 1; i < q.length; i++) {
    const dt = (q[i][0] - q[i - 1][0]) / 1000, d = q[i][2] - q[i - 1][2];
    salto = Math.max(salto, Math.abs(d));
    if (dt < 0.004) continue;
    const v = d / dt;
    vmax = Math.max(vmax, Math.abs(v)); tranco = Math.max(tranco, Math.abs(v - v0)); v0 = v;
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
    anota("câmera", `${nome}: maior mudança de velocidade num quadro`, +m.tranco.toFixed(3), m.tranco <= (gestos.length > 1 ? 0.12 : 0.05), gestos.length > 1 ? "<= 0.12" : "<= 0.05");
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

// ---------- fim ----------
const blocos = { deslizes: blocoDeslizes, seguidos: blocoSeguidos, camera: blocoCamera, quadros: blocoQuadros };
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
