/* eslint-disable */
// @ts-nocheck
// Envelope 3D só da carta (sem mapa e sem mensageiro). A folha em si entra em #letterPages.
import * as THREE from "three";
import { criarPalcoEnvelope } from "./palcoEnvelope.js";
import { criarRitmo, definicao } from "@/lib/qualidade.js";

const SHELL = (semCamada) => `
<section class="card envelope-only">
  <p class="eyebrow">sua carta</p>
  <h2 id="envTitle"></h2>
  <div class="stage"><canvas id="envc"></canvas></div>
  <p id="envHint" class="hint">Toque no selo para abrir</p>
</section>
${semCamada ? "" : `<div id="letter" class="letter-overlay" aria-hidden="true">
  <article class="letter">
    <button id="close" class="close" type="button" aria-label="Fechar"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
    <div id="letterPages"></div>
  </article>
</div>`}`;

export function mountEnvelope(root, options = {}) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => root.querySelector("#" + id);
  root.innerHTML = SHELL(options.semCamada);
  root.classList.add("delivery-preview");
  $("envTitle").textContent = options.title || "Uma carta para você";
  if (options.hint) $("envHint").textContent = options.hint;
  const off = [];
  const listen = (alvo, tipo, fn) => { alvo.addEventListener(tipo, fn); off.push(() => alvo.removeEventListener(tipo, fn)); };
  let vivo = true, raf = 0, timer = 0, avisou = false;
  const avisaFechou = () => { if (avisou) return; avisou = true; options.onClosed && options.onClosed(); };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $("envc"), antialias: true, alpha: true });
  } catch {
    root.dataset.envelopeFailed = "1";
    avisaFechou();
    return { dispose() { root.replaceChildren(); }, open() {}, close() {}, troca() {}, folha() {}, ver() {} };
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const tweens = [];
  let simMs = 0, last = 0;
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const tween = (dur, fn, done) => tweens.push({ t0: simMs, dur: reduced ? Math.min(dur, 120) : dur, fn, done });
  function runTweens() {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i], u = Math.min(1, (simMs - tw.t0) / tw.dur);
      tw.fn(ease(u), u);
      if (u >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
    }
  }
  const fechaSozinho = options.intro === "open-then-close";
  const P = criarPalcoEnvelope({ $, renderer, tween, reduced, vivo: () => vivo, options, aoFechar: () => { options.onLacrado && options.onLacrado(); if (fechaSozinho) avisaFechou(); } });

  $("envc").setAttribute("aria-label", "Abrir o envelope"); $("envc").removeAttribute("aria-disabled");
  let refaz = false, mexeu = 0;
  const ritmo = criarRitmo({ min: 0.7, aoMudar: () => { refaz = true; } });
  const el = $("envc").parentElement;
  const fit = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (w < 2 || h < 2) return;
    renderer.setPixelRatio(definicao(w, h, ritmo.escala));
    renderer.setSize(w, h, false);
    P.cam.aspect = w / h;
    // em telas estreitas afasta um pouco: o envelope cabe inteiro na largura
    P.cam.position.z = 3.4 * Math.max(1, 0.86 / P.cam.aspect);
    P.cam.updateProjectionMatrix();
  };
  const fecha = () => { window.clearTimeout(timer); if (!P.fechaFolha() && fechaSozinho && P.estado === "closed") avisaFechou(); };
  if (!options.semCamada) {
    $("close").onclick = fecha;
    $("letter").addEventListener("click", (e) => { if (e.target.id === "letter") fecha(); });
    listen(window, "keydown", (e) => { if (e.key === "Escape") fecha(); });
  }

  if (fechaSozinho && reduced) {
    P.posa(false);
    avisaFechou();
  } else if (fechaSozinho) {
    // A carta de verdade fica para fora; só guarda depois que a tela assentou.
    P.posa(true, false);
    $("envHint").textContent = "Guardando a carta…";
    Promise.all([P.folhaPronta, options.startWhen ? options.startWhen() : Promise.resolve()]).then(() => {
      if (vivo) timer = window.setTimeout(() => P.guarda(), 420);
    });
  } else P.posa(false);

  let gira = 0, giraAlvo = 0;
  if (options.girar) {
    let d = null;
    listen($("envc"), "pointerdown", (e) => { d = [e.clientX, giraAlvo]; });
    listen(window, "pointermove", (e) => { if (d) giraAlvo = d[1] + (e.clientX - d[0]) * 0.012; });
    listen(window, "pointerup", () => { if (d) giraAlvo = Math.round(giraAlvo / (Math.PI * 2)) * Math.PI * 2; d = null; });
  }
  listen(window, "resize", fit);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
  if (ro) ro.observe(el);
  let naTela = true;
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((es) => { naTela = es.some((e) => e.isIntersecting); }) : null;
  if (io) io.observe(el);
  fit();
  function loop(now) {
    if (!vivo) return;
    raf = requestAnimationFrame(loop);
    if (!naTela || document.hidden) { ritmo.pausa(); if (!tweens.length) { last = 0; return; } }
    if (tweens.length || Math.abs(giraAlvo - gira) > 0.002) mexeu = now;
    const calmo = now - mexeu > 900;
    if (calmo) ritmo.pausa(); else ritmo.mede(now);
    if (!ritmo.vez(now, calmo)) return;
    if (refaz) { refaz = false; fit(); }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; simMs += dt * 1000;
    runTweens(); P.flutua(simMs / 1000);
    gira += (giraAlvo - gira) * (1 - Math.exp(-dt * 7)); P.E.grupo.rotation.y = gira;
    if (naTela && !document.hidden) renderer.render(P.cena, P.cam);
  }
  raf = requestAnimationFrame(loop);

  return {
    open() { if (P.estado === "closed") P.abre(); else if (P.estado === "open" && !options.semCamada) P.abreFolha(true); },
    close: fecha,
    guarda() { P.guarda(); },
    get estado() { return P.estado; },
    /** Troca envelope/selo com uma voltinha, sem recriar o WebGL. */
    troca(escolha) {
      if (tweens.length && P.estado !== "closed") { P.posa(false); tweens.length = 0; }
      options.escolha = escolha; P.monta(escolha); P.E.carimba(1);
      if (!reduced) tween(620, (k, u) => { P.env.scale.setScalar(0.9 + 0.1 * P.easeOutBack(u)); P.E.carimba(0.5 + 0.5 * P.easeOutBack(u)); });
    },
    refaz() { tweens.length = 0; P.posa(false); },
    folha() { return P.pintaFolha(); },
    dispose() {
      vivo = false; window.clearTimeout(timer); cancelAnimationFrame(raf); ro && ro.disconnect(); io && io.disconnect(); off.forEach((f) => f());
      P.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} root.replaceChildren();
    },
  };
}
