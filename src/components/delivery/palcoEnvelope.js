/* eslint-disable */
// @ts-nocheck
// Palco do envelope: abrir, tirar a carta, guardar e lacrar. Usado na chegada do animal (engine.js)
// e no envelope avulso (mountEnvelope.js): os dois mostram o envelope, o selo e a folha escolhidos.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { criarEnvelope, EW, EH, ED } from './envelope3d.js';
import { iluminarEnvelope } from './envelopeLuz.js';

const easeOutBack = (u) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);
const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const FOLHA_H = 0.96;

/**
 * ctx: { $, renderer, tween, reduced, vivo(), options }
 * options.escolha = { envelopeId, sealId, letra }; options.paintSheet(canvas) devolve
 * { ok, aspecto } com a folha da carta (em branco quando há efeito de abertura).
 */
export function criarPalcoEnvelope({ $, renderer, tween, reduced, vivo, options, aoFechar }) {
  const cena = new THREE.Scene(); const apagaLuz = renderer ? iluminarEnvelope(renderer, cena, RoomEnvironment) : () => {};
  const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 50); cam.position.set(0, 0.1, 3.4); cam.lookAt(0, 0, 0);
  const env = new THREE.Group(); cena.add(env);
  let E = null, estado = 'closed', flutua = 1;
  const monta = (escolha) => { const aberta = estado === 'open'; if (E) E.dispose(); E = criarEnvelope({ ...escolha, paintNames: options.paintNames }); env.add(E.grupo); if (aberta) { E.selo(2); E.aba(1); } };
  monta(options.escolha || {});

  // ---- a folha: papel em branco até a carta de verdade ficar pronta (nunca um texto inventado)
  const folhaC = document.createElement('canvas'); folhaC.width = 768; folhaC.height = 1024;
  { const g = folhaC.getContext('2d'); g.fillStyle = options.corPapel || '#fbf6f0'; g.fillRect(0, 0, 768, 1024); }
  let folhaT = new THREE.CanvasTexture(folhaC); folhaT.colorSpace = THREE.SRGBColorSpace; folhaT.anisotropy = 4;
  const folhaM = new THREE.MeshBasicMaterial({ map: folhaT, toneMapped: false });
  const versoM = new THREE.MeshStandardMaterial({ color: 0xf4ebdc, roughness: 0.9 });
  // leve curva de papel que estava dobrado; some quando a folha sai
  const geo = new THREE.BoxGeometry(1, 1, 0.006, 1, 24, 1);
  const folha = new THREE.Mesh(geo, [versoM, versoM, versoM, versoM, folhaM, versoM]);
  let altura = FOLHA_H; const FOLHA_Y = () => EH / -2 + 0.03 + altura / 2; const SOBE = () => EH / 2 + 0.035 - (FOLHA_Y() - altura / 2);
  const FOLHA_Z = ED / 2 + 0.03;
  const proporcao = (a) => { altura = Math.min(FOLHA_H, (EW - 0.14) / a); folha.scale.set(altura * a, altura, 1); };
  proporcao(0.75); folha.position.set(0, FOLHA_Y(), FOLHA_Z); env.add(folha);
  let folhaPronta = Promise.resolve(false), vez = 0, folhaOk = false, esperando = false;
  function pintaFolha() {
    if (!options.paintSheet) return folhaPronta; const eu = ++vez; folhaOk = false; const c = document.createElement('canvas'); c.width = 900; c.height = 1200;
    folhaPronta = Promise.race([Promise.resolve(options.paintSheet(c)), new Promise((r) => setTimeout(() => r(false), 5000))]).then((r) => {
      if (!r || !vivo() || eu !== vez) return false;
      try { c.getContext('2d').getImageData(0, 0, 1, 1); } catch (e) { return false; } // imagem de outro domínio sem CORS
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; folhaM.map = t; folhaM.needsUpdate = true; folhaT.dispose(); folhaT = t;
      const y0 = folha.position.y - FOLHA_Y(); proporcao((r && r.aspecto) || c.width / c.height); folha.position.y = FOLHA_Y() + y0; folhaOk = true; return true;
    }).catch(() => false);
    return folhaPronta;
  }
  pintaFolha();

  // ---- ligação com a carta em tela cheia
  const camada = () => $('letter');
  // A carta aberta vai para a camada de cima do navegador: nenhum topo, aba ou barra passa na frente.
  const sobe = (o) => { try { o.setAttribute('popover', 'manual'); o.matches(':popover-open') || o.showPopover(); } catch { /* navegador antigo: vale o z-index */ } };
  const desce = (o) => window.setTimeout(() => { try { if (!o.classList.contains('open') && o.matches(':popover-open')) o.hidePopover(); } catch { /* idem */ } }, 650);
  function alvo() { const o = camada(), p = new THREE.Vector3(); folha.getWorldPosition(p); p.project(cam); const r = $('envc').getBoundingClientRect(); o.style.setProperty('--tx', r.left + (p.x * 0.5 + 0.5) * r.width - innerWidth / 2 + 'px'); o.style.setProperty('--ty', r.top + (-p.y * 0.5 + 0.5) * r.height - innerHeight / 2 + 'px'); }
  function abreFolha(doEnvelope) { const o = camada(); if (!o) return; sobe(o); if (doEnvelope) alvo(); requestAnimationFrame(() => { o.classList.add('open'); o.setAttribute('aria-hidden', 'false'); options.onOpened && options.onOpened(); }); $('envHint').textContent = 'Toque na carta para ler de novo'; }
  const dica = () => options.hint || 'Toque no selo para abrir';

  /** Com a aba aberta e a folha para fora o conjunto fica mais alto: encolhe e desce para caber inteiro no cartão. */
  const recua = (k) => { const s = 1 - 0.28 * k; env.scale.setScalar(s); env.position.y = -0.42 * k; };
  function abre() {
    // Tocou antes de a folha ficar pronta: espera um instante, para nunca sair um papel errado.
    if (!folhaOk && options.paintSheet && estado === 'closed') { if (esperando) return; esperando = true; folhaPronta.then(() => { esperando = false; folhaOk = true; if (vivo() && estado === 'closed') abre(); }); return; }
    if (estado !== 'closed') return; estado = 'opening'; $('envHint').textContent = 'Abrindo…'; const y0 = FOLHA_Y();
    tween(220, (k, u) => (flutua = 1 - u));
    tween(280, (k, u) => E.selo(easeOutBack(u)), () => tween(520, (k, u) => E.selo(1 + easeOutCubic(u)), () => { E.selo(2);
      tween(1000, (k, u) => { E.aba(easeInOut(u)); recua(0.7 * easeInOut(u)); }, () => tween(1050, (k, u) => { folha.position.y = FOLHA_Y() + SOBE() * easeInOut(u); recua(0.7 + 0.3 * easeInOut(u)); }, () =>
        tween(480, (k, u) => { const e = easeOutCubic(u); folha.position.z = FOLHA_Z + e * 0.9; folha.rotation.x = -0.15 * e; }, () => { estado = 'open'; if (options.semCamada) { options.onOpened && options.onOpened(); } else abreFolha(true); }))); }));
  }
  function guarda() {
    if (estado !== 'open') return; estado = 'closing'; $('envHint').textContent = 'Guardando…'; if (options.paintSheet) pintaFolha(); // depois do efeito, a folha guardada já é a escrita
   
    tween(450, (k, u) => { const e = 1 - easeInOut(u); folha.position.z = FOLHA_Z + e * 0.9; folha.rotation.x = -0.15 * e; }, () =>
      tween(950, (k, u) => { folha.position.y = FOLHA_Y() + SOBE() * (1 - easeInOut(u)); recua(1 - 0.3 * easeInOut(u)); }, () =>
        tween(1000, (k, u) => { E.aba(1 - easeInOut(u)); recua(0.7 * (1 - easeInOut(u))); }, () => { E.aba(0); recua(0);
          tween(460, (k, u) => E.carimba(easeOutBack(u) * (1 + 0.12 * Math.sin(Math.PI * u))), () => { E.carimba(1); tween(400, (k, u) => (flutua = u)); estado = 'closed'; $('envHint').textContent = dica(); aoFechar && aoFechar(); }); })));
  }
  function fechaFolha() { const o = camada(); if (!o || !o.classList.contains('open')) return false; alvo(); o.classList.remove('open'); desce(o); o.setAttribute('aria-hidden', 'true'); options.onSheetClosed && options.onSheetClosed(); tween(reduced ? 1 : 620, () => {}, guarda); return true; }
  function posa(aberto, comFolha) { env.visible = true; env.scale.setScalar(1); env.position.y = 0; env.rotation.set(0, 0, 0); folha.position.set(0, FOLHA_Y(), FOLHA_Z); folha.rotation.x = 0; E.aba(0); E.carimba(1); flutua = 1; estado = 'closed'; if (aberto) { E.selo(2); E.aba(1); folha.position.y = FOLHA_Y() + SOBE(); folha.position.z = FOLHA_Z + 0.9; folha.rotation.x = -0.15; flutua = 0; recua(1); estado = 'open'; if (comFolha) abreFolha(false); } else { const o = camada(); if (o) { o.classList.remove('open'); desce(o); o.setAttribute('aria-hidden', 'true'); } } }

  // ---- toque: selo abre, folha reabre a leitura (arrastar não conta)
  const ray = new THREE.Raycaster(); let ini = null, arrastou = false, tocou = 0;
  function toque(ev) {
    if (estado === 'open') { if (!options.semCamada) abreFolha(true); return; } if (estado !== 'closed') return; const r = $('envc').getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), cam); env.updateMatrixWorld(true); if (ray.intersectObject(E.alvo, true).length) abre();
  }
  const c = $('envc');
  c.addEventListener('pointerdown', (e) => { ini = [e.clientX, e.clientY]; arrastou = false; });
  c.addEventListener('pointermove', (e) => { if (ini && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > (e.pointerType === 'touch' ? 12 : 6)) arrastou = true; });
  c.addEventListener('pointercancel', () => { ini = null; arrastou = false; });
  c.addEventListener('pointerup', (e) => { const foi = arrastou; ini = null; if (!e.pointerType || e.pointerType === 'mouse' || foi) return; tocou = performance.now(); toque(e); });
  c.addEventListener('click', (e) => { if (performance.now() - tocou < 800 || arrastou) { arrastou = false; return; } toque(e); });
  // teclado: o envelope também é um botão
  c.tabIndex = 0; c.setAttribute('role', 'button'); const rotula = () => { const falta = estado === 'none'; c.setAttribute('aria-label', falta ? 'O envelope ainda não chegou' : 'Abrir o envelope'); c.toggleAttribute('data-espera', falta); if (falta) c.setAttribute('aria-disabled', 'true'); else c.removeAttribute('aria-disabled'); }; rotula();
  c.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (estado === 'closed') abre(); else if (estado === 'open' && !options.semCamada) abreFolha(true); });

  const pal = {
    cena, cam, env, folha, get E() { return E; }, get estado() { return estado; }, set estado(v) { estado = v; rotula(); }, get folhaPronta() { return folhaPronta; }, easeOutBack, easeOutCubic,
    abre, guarda, abreFolha, fechaFolha, posa, monta, pintaFolha,
    flutua(t) { if (reduced || !env.visible || estado !== 'closed') return; const f = flutua; env.position.y = Math.sin(t * 1.3) * 0.05 * f; env.rotation.y = Math.sin(t * 0.8) * 0.16 * f; env.rotation.x = Math.sin(t * 1.1) * 0.05 * f; env.rotation.z = Math.sin(t * 0.7) * 0.025 * f; },
    /** Foto do envelope fechado, para a viagem do palco até o cartão. */
    foto() { const v = env.visible; env.visible = true; const s = env.scale.x, ry = env.rotation.y, py = env.position.y; env.scale.setScalar(1); env.rotation.y = 0; env.position.y = 0; renderer.render(cena, cam); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); env.scale.setScalar(s); env.rotation.y = ry; env.position.y = py; env.visible = v; renderer.render(cena, cam); return o; },
    dispose() { E.dispose(); geo.dispose(); folhaM.dispose(); versoM.dispose(); folhaT.dispose(); apagaLuz(); },
  };
  return pal;
}
