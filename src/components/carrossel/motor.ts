/**
 * Move o carrossel sem passar pelo React: monta as peças, marca o tempo das trocas e segue o dedo.
 * Cada troca vira uma animação do navegador (só transform e opacity), calculada antes pela cena.
 */
import { toque } from "@/lib/toque";
import { borrar } from "./borrao";
import { BEIRADA, criaCena, DESCIDA, FOCO, LATERAL, quantasPecas, type Adereco, type Cena, type Medida, type Momento, type Peca, type Pose, type Sombra } from "./cena";

type Foto = Medida & { id: string };
type No = { el: HTMLElement; i: number; img: HTMLImageElement; borrao: HTMLImageElement; veu: HTMLElement; enfeites: HTMLElement[]; carga?: Promise<void>; pronta?: boolean; medida: Peca };
type Opcoes = {
  layout: string;
  fotos: Foto[];
  inicio: number;
  /** ms entre uma troca e outra */
  intervalo: number;
  /** ms até a primeira troca, quando é diferente do intervalo */
  primeira?: number;
  /** Onde o dedo desliza. Sem ele o carrossel só anda sozinho. */
  toque?: HTMLElement | null;
  url: (id: string) => Promise<string>;
  /** `mao` = foi a pessoa que passou. */
  aoMudar?: (i: number, mao: boolean) => void;
  aoFalhar?: (id: string) => void;
  /** Segurou a foto (sim) e soltou (não). */
  aoSegurar?: (sim: boolean) => void;
};

const QUADROS = 24;
const resto = (a: number, b: number) => ((a % b) + b) % b;
const px = (n: number) => `${n.toFixed(2)}px`;
const cssSombra = (s?: Sombra[]) => s?.map((x) => `0 ${px(x.y)} ${px(x.b)} ${x.cor}`).join() ?? "none";

function bezier([x1, y1, x2, y2]: [number, number, number, number]) {
  const f = (a: number, b: number, t: number) => (((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t + 3 * a) * t;
  return (x: number) => {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    let [a, b, t] = [0, 1, x];
    for (let i = 0; i < 20; i++) {
      if (f(x1, x2, t) < x) a = t;
      else b = t;
      t = (a + b) / 2;
    }
    return f(y1, y2, t);
  };
}
const degraus = (lado: string, parte: number) => {
  const n = DESCIDA.length - 1;
  const ida = DESCIDA.map((a, i) => `rgb(0 0 0 / ${a}) ${((i / n) * parte * 100).toFixed(2)}%`);
  const volta = DESCIDA.map((a, i) => `rgb(0 0 0 / ${a}) ${(100 - (i / n) * parte * 100).toFixed(2)}%`).reverse();
  return `linear-gradient(${lado}, ${[...ida, ...volta].join()})`;
};
function mascara(el: HTMLElement, imagem: string, junta = false) {
  const s = el.style;
  s.setProperty("-webkit-mask-image", imagem);
  s.setProperty("mask-image", imagem);
  s.setProperty("-webkit-mask-size", "100% 100%");
  s.setProperty("mask-size", "100% 100%");
  s.setProperty("-webkit-mask-repeat", "no-repeat");
  s.setProperty("mask-repeat", "no-repeat");
  if (junta) {
    s.setProperty("-webkit-mask-composite", "source-in");
    s.setProperty("mask-composite", "intersect");
  }
}

export class Motor {
  private p: number;
  private cena!: Cena;
  private pecas: No[] = [];
  private aderecos: { el: HTMLElement; a: Adereco }[] = [];
  private palco = document.createElement("div");
  private vai: { de: number; para: number; dur: number; e: (t: number) => number; anims: Animation[] } | null = null;
  private zoom: Animation | null = null;
  private relogio = 0;
  private prox = 0;
  private comecou = false;
  private naTela = false;
  private pausado = false;
  private morto = false;
  private medido = "";
  private calmo = matchMedia("(prefers-reduced-motion: reduce)");
  private dedo: { id: number; x: number; y: number; p0: number; p: number; vx: number; t: number; ultimo: number; moveu: boolean; quadro: number; espera: number } | null = null;
  /** O último toque arrastou ou segurou: não vale como clique. */
  gesto = false;
  private limpa: (() => void)[] = [];

  constructor(
    private corpo: HTMLElement,
    private o: Opcoes,
  ) {
    const n = o.fotos.length;
    this.p = resto(o.inicio, n);
    this.palco.className = "carr-palco";
    this.cena = criaCena(o.layout, 100, 100, o.fotos);
    const novo = (dentro: HTMLElement, classe: string, tag = "i") => {
      const el = document.createElement(tag);
      el.className = classe;
      dentro.append(el);
      return el;
    };
    const frente = document.createDocumentFragment();
    for (const a of this.cena.aderecos) {
      const el = novo(a.onde === "dentro" ? this.palco : a.onde === "atras" ? corpo : (frente as unknown as HTMLElement), "carr-peca");
      this.aderecos.push({ el, a });
    }
    for (let k = 0; k < quantasPecas(o.layout, n); k++) {
      const i = k % n;
      const m = this.cena.peca(i);
      const el = novo(this.palco, "carr-peca", "div");
      const atras = (m.enfeites ?? []).map((e) => (e.atras ? novo(el, "carr-enfeite") : null));
      const caixa = novo(el, "carr-foto", "div");
      const borrao = novo(caixa, "carr-borrao", "img") as HTMLImageElement;
      const img = novo(caixa, "carr-img", "img") as HTMLImageElement;
      img.alt = borrao.alt = "";
      img.draggable = false;
      const enfeites = (m.enfeites ?? []).map((_, j) => atras[j] ?? novo(el, "carr-enfeite"));
      this.pecas.push({ el, i, img, borrao, veu: novo(el, "carr-veu"), enfeites, medida: m });
    }
    // Brilho do filme por cima das fotos: o que é "dentro" e tem desenho sem repetição vai para o fim.
    corpo.append(this.palco, frente);
    for (const { el, a } of this.aderecos) if (a.onde === "dentro" && a.src && !a.repete) this.palco.append(el);

    const ro = new ResizeObserver(() => this.mede());
    ro.observe(corpo);
    const io = new IntersectionObserver(
      ([e]) => {
        this.naTela = e.isIntersecting && (e.intersectionRatio >= 0.35 || e.intersectionRect.height > innerHeight * 0.4);
        this.recomeca();
      },
      { threshold: [0, 0.35, 0.6] },
    );
    io.observe(corpo);
    const aba = () => this.recomeca();
    document.addEventListener("visibilitychange", aba);
    this.limpa.push(() => ro.disconnect(), () => io.disconnect(), () => document.removeEventListener("visibilitychange", aba));
    if (o.toque) this.ouveDedo(o.toque);
    this.mede();
    void this.comeca();
  }

  fim() {
    this.morto = true;
    window.clearTimeout(this.relogio);
    if (this.dedo) window.clearTimeout(this.dedo.espera);
    this.solta();
    this.zoom?.cancel();
    this.limpa.forEach((f) => f());
    this.corpo.replaceChildren();
  }

  /* ---------- medida ---------- */
  private mede() {
    const W = this.corpo.clientWidth;
    const H = this.corpo.clientHeight;
    if (this.morto || !W || !H || this.medido === `${W}x${H}`) return;
    this.medido = `${W}x${H}`;
    const c = (this.cena = criaCena(this.o.layout, W, H, this.o.fotos));
    if (this.vai) this.chega();
    const q = c.palco;
    const poe = (el: HTMLElement, x: number, y: number, w: number, h: number) =>
      Object.assign(el.style, { left: px(x), top: px(y), width: px(w), height: px(h) });
    poe(this.palco, (W - q.w) / 2 + q.x, (H - q.h) / 2 + q.y, q.w, q.h);
    Object.assign(this.palco.style, {
      borderRadius: px(q.raio),
      boxShadow: cssSombra(q.sombra),
      overflow: q.recorta ? "hidden" : "",
      transformStyle: q.recorta ? "" : "preserve-3d",
      perspective: c.perspectiva ? px(c.perspectiva) : "",
    });
    if (c.esmaeceLados) mascara(this.corpo, degraus("90deg", LATERAL));
    this.aderecos.forEach((no, j) => {
      const a = (no.a = c.aderecos[j]);
      const [w, h] = a.onde === "dentro" ? [q.w, q.h] : [W, H];
      poe(no.el, (w - a.w) / 2, (h - a.h) / 2, a.w, a.h);
      Object.assign(no.el.style, {
        borderRadius: px(a.raio ?? 0),
        background: a.src ? `url("${a.src}") 0 0 / ${a.repete ? `${a.repete}px` : "100%"} 100% ${a.repete ? "repeat-x" : "no-repeat"}` : a.cor === "tinta" ? "currentColor" : (a.cor ?? ""),
        boxShadow: cssSombra(a.sombra),
      });
    });
    for (const no of this.pecas) {
      const m = (no.medida = c.peca(no.i));
      poe(no.el, (q.w - m.w) / 2, (q.h - m.h) / 2, m.w, m.h);
      Object.assign(no.el.style, { borderRadius: px(m.raio), background: m.papel ?? "", boxShadow: cssSombra(m.sombra) });
      const caixa = no.img.parentElement!;
      const f = m.foto;
      if (m.borrado) poe(caixa, 0, 0, m.w, m.h);
      else poe(caixa, f.x, f.y, f.w, f.h);
      caixa.style.borderRadius = px(m.raioFoto);
      if (m.borrado) poe(no.img, f.x, f.y, f.w, f.h);
      else Object.assign(no.img.style, { left: "0", top: "0", width: "100%", height: "100%" });
      no.img.style.objectPosition = `${FOCO.x * 100}% ${FOCO.y * 100}%`;
      no.borrao.hidden = !m.borrado;
      if (m.borrado && no.pronta) this.poeBorrao(no);
      if (m.recorte) mascara(no.el, `url("${m.recorte}")`);
      // O recorte tira o fio que o navegador deixa na borda da máscara.
      if (m.esmaece) caixa.style.clipPath = "inset(1px)";
      if (m.esmaece) mascara(caixa, `${degraus("90deg", BEIRADA)}, ${degraus("180deg", BEIRADA)}`, true);
      no.veu.style.borderRadius = px(m.raio);
      m.enfeites?.forEach((e, j) => {
        poe(no.enfeites[j], e.x, e.y, e.w, e.h);
        no.enfeites[j].style.background = `url("${e.src}") 0 0 / 100% 100% no-repeat`;
      });
    }
    this.pinta(this.p);
    this.perto();
  }

  /* ---------- pintura ---------- */
  private css(o: Pose) {
    const c = this.cena;
    const z = c.palco.recorta ? 0 : o.z;
    return `translate3d(${px(o.x)}, ${px(o.y)}, ${px(z)}) rotateY(${o.ry.toFixed(2)}deg) rotate(${o.rz.toFixed(2)}deg) scale(${o.s.toFixed(4)})`;
  }
  private poe(el: HTMLElement, o: Pose) {
    el.style.transform = this.css(o);
    el.style.opacity = o.o.toFixed(3);
    el.style.visibility = o.o > 0.002 ? "" : "hidden";
  }
  private pinta(p: number) {
    const m: Momento = { t: 1, dir: 0, ref: Math.floor(p) };
    this.pecas.forEach((no, k) => {
      const o = this.cena.pose(k, p, m);
      this.poe(no.el, o);
      no.veu.style.opacity = o.veu.toFixed(3);
    });
    for (const { el, a } of this.aderecos) this.poe(el, a.pose(p, m));
  }

  /** Leva até a posição `para`, com uma animação só para cada peça que aparece no caminho. */
  private anda(para: number, mao: boolean, dur = this.cena.dur, curva = this.cena.curva) {
    this.solta();
    const de = this.p;
    if (Math.abs(para - de) < 1e-4) return this.pinta((this.p = para));
    const i = resto(Math.round(para), this.o.fotos.length);
    this.o.primeira = undefined;
    this.corpo.dataset.foto = String(i + 1);
    this.o.aoMudar?.(i, mao);
    if (this.calmo.matches) {
      // Sem movimento: apaga, troca, acende.
      this.p = para;
      const a = this.corpo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: "forwards" });
      a.onfinish = () => {
        if (this.morto) return;
        this.pinta(this.p);
        this.corpo.animate([{ opacity: 0 }, { opacity: 1 }], 180);
        a.cancel();
        this.perto();
      };
      return;
    }
    const e = bezier(curva);
    const dir = Math.sign(para - de);
    const ref = Math.floor(Math.min(de, para) + 1e-6);
    const passos = Array.from({ length: QUADROS + 1 }, (_, j) => {
      const t = j / QUADROS;
      return { p: de + (para - de) * e(t), m: { t, dir, ref } };
    });
    const anims: Animation[] = [];
    const tempo = { duration: dur, easing: "linear" };
    const move = (el: HTMLElement, poses: Pose[], veu?: HTMLElement) => {
      this.poe(el, poses[QUADROS]);
      if (veu) veu.style.opacity = poses[QUADROS].veu.toFixed(3);
      if (poses.every((o) => o.o <= 0.002)) return;
      el.style.visibility = "";
      const quadros = poses.map((o) => ({ transform: this.css(o), opacity: o.o.toFixed(3) }));
      if (quadros.some((x) => x.transform !== quadros[0].transform || x.opacity !== quadros[0].opacity)) anims.push(el.animate(quadros, tempo));
      if (veu && poses.some((o) => Math.abs(o.veu - poses[0].veu) > 0.004)) anims.push(veu.animate(poses.map((o) => ({ opacity: o.veu.toFixed(3) })), tempo));
    };
    this.pecas.forEach((no, k) => move(no.el, passos.map((x) => this.cena.pose(k, x.p, x.m)), no.veu));
    for (const { el, a } of this.aderecos) move(el, passos.map((x) => a.pose(x.p, x.m)));
    const { corpo } = this.cena;
    if (corpo) anims.push(this.corpo.animate(passos.map((x) => ({ transform: `scale(${corpo(x.m).toFixed(4)})` })), tempo));
    this.vai = { de, para, dur, e, anims };
    if (this.cena.aproxima) this.aproxima(resto(para, this.pecas.length), dur);
    if (anims[0]) anims[0].onfinish = () => this.chega();
    else this.chega();
  }
  private chega() {
    const v = this.vai;
    if (!v) return;
    this.solta();
    this.p = v.para;
    this.pinta(this.p);
    this.perto();
  }
  /** Para onde estiver: o dedo pega a foto no meio do caminho. */
  private solta() {
    const v = this.vai;
    if (!v) return;
    this.vai = null;
    const t = Number(v.anims[0]?.currentTime ?? v.dur) / v.dur;
    this.p = v.de + (v.para - v.de) * v.e(t);
    for (const a of v.anims) {
      a.onfinish = null;
      a.cancel();
    }
  }
  private aproxima(k: number, dur: number) {
    this.zoom?.cancel();
    const zoom = this.pecas[k]?.img.animate([{ transform: "scale(1)" }, { transform: "scale(1.075)" }], { duration: this.o.intervalo + dur, fill: "forwards" });
    this.zoom = zoom ?? null;
  }

  /* ---------- fotos ---------- */
  private aparecem(p: number) {
    const m: Momento = { t: 1, dir: 0, ref: Math.floor(p) };
    return this.pecas.filter((_, k) => this.cena.pose(k, p, m).o > 0.002);
  }
  private carrega(no: No) {
    return (no.carga ??= (async () => {
      const id = this.o.fotos[no.i].id;
      try {
        no.img.src = await this.o.url(id);
        await no.img.decode().catch((err) => {
          if (!no.img.naturalWidth) throw err;
        });
        no.pronta = true;
        no.el.dataset.pronta = "";
        if (no.medida.borrado) this.poeBorrao(no);
      } catch {
        if (!this.morto) this.o.aoFalhar?.(id);
      }
    })());
  }
  private poeBorrao(no: No) {
    if (!no.borrao.getAttribute("src")) no.borrao.src = borrar(no.img).toDataURL("image/jpeg", 0.8);
  }
  /** As da vez e as próximas ficam prontas antes de entrar. */
  private perto() {
    const p = Math.round(this.p);
    const agora = [...this.aparecem(p), ...this.aparecem(p + 0.5), ...this.aparecem(p + 1)].map((no) => this.carrega(no));
    void Promise.all(agora).then(() => !this.morto && this.aparecem(p - 1).forEach((no) => void this.carrega(no)));
  }
  private async comeca() {
    await Promise.all(this.aparecem(this.p).map((no) => this.carrega(no)));
    if (this.morto) return;
    this.corpo.dataset.pronto = "";
    this.corpo.dataset.foto = String(this.p + 1);
    this.comecou = true;
    if (this.cena.aproxima && !this.calmo.matches && this.pode()) this.aproxima(resto(this.p, this.pecas.length), 0);
    this.recomeca();
  }

  /* ---------- tempo ---------- */
  private pode() {
    return !this.morto && this.comecou && this.naTela && !this.pausado && !this.dedo && !document.hidden && this.o.fotos.length > 1;
  }
  /** Conta o tempo inteiro a partir de agora. */
  private recomeca() {
    window.clearTimeout(this.relogio);
    if (this.pode()) this.zoom?.play();
    else this.zoom?.pause();
    if (!this.pode()) return;
    this.prox = performance.now() + (this.o.primeira ?? this.o.intervalo);
    this.arma();
  }
  private arma() {
    window.clearTimeout(this.relogio);
    this.relogio = window.setTimeout(() => this.bate(), Math.max(0, this.prox - performance.now()));
  }
  private bate() {
    if (!this.pode()) return;
    // Dentro do envelope fechado ou debaixo do efeito de abertura: espera aparecer.
    const c = this.corpo.parentElement as HTMLElement & { checkVisibility?: (o: object) => boolean };
    if (c.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true }) === false) {
      this.relogio = window.setTimeout(() => this.bate(), 300);
      this.prox = 0;
      return;
    }
    if (!this.prox) return this.recomeca();
    const p = Math.round(this.p);
    const faltam = [...this.aparecem(p + 0.5), ...this.aparecem(p + 1)].filter((no) => !no.pronta);
    if (faltam.length) {
      void Promise.all(faltam.map((no) => this.carrega(no))).then(() => {
        if (this.morto || !faltam.every((no) => no.pronta)) return;
        this.prox = performance.now();
        this.arma();
      });
      return;
    }
    this.anda(p + 1, false);
    // A próxima conta da hora marcada, não da hora em que esta saiu: o tempo não escorrega.
    this.prox += this.o.intervalo;
    if (this.prox < performance.now()) this.prox = performance.now() + this.o.intervalo;
    this.arma();
  }
  ritmo(ms: number) {
    if (this.o.intervalo === ms) return;
    this.o.intervalo = ms;
    this.recomeca();
  }
  pausa(sim: boolean) {
    if (this.pausado === sim) return;
    this.pausado = sim;
    this.recomeca();
  }
  passa(d: number) {
    this.anda(Math.round(this.vai ? this.vai.para : this.p) + d, true);
    this.recomeca();
  }
  /** Direto para uma foto, pelo caminho mais curto e sem animação. */
  vaPara(i: number) {
    const n = this.o.fotos.length;
    this.solta();
    const p = Math.round(this.p);
    this.p = p + resto(i - p, n);
    this.corpo.dataset.foto = String(i + 1);
    this.pinta(this.p);
    this.perto();
    this.o.aoMudar?.(i, true);
    this.recomeca();
  }

  /* ---------- dedo ---------- */
  /** Foto desenhada nesse ponto da tela (a da frente, se nenhuma). */
  fotoEm(x: number, y: number) {
    let achou = { i: resto(Math.round(this.p), this.o.fotos.length), z: -Infinity, r: null as DOMRect | null };
    this.pecas.forEach((no, k) => {
      const o = this.cena.pose(k, this.p, { t: 1, dir: 0, ref: 0 });
      if (o.o < 0.5) return;
      const r = no.img.getBoundingClientRect();
      const dentro = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      if ((dentro && o.z > achou.z) || (!achou.r && no.i === achou.i)) achou = { i: no.i, z: dentro ? o.z : -Infinity, r };
    });
    return { i: achou.i, r: achou.r };
  }
  private ouveDedo(el: HTMLElement) {
    const desce = (e: PointerEvent) => {
      if (e.button || this.o.fotos.length < 2) return;
      if (this.dedo) return larga(true);
      this.gesto = false;
      this.solta();
      this.pinta(this.p);
      const espera = window.setTimeout(() => {
        this.gesto = true;
        this.o.aoSegurar?.(true);
      }, 280);
      this.dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, p0: this.p, p: this.p, vx: 0, t: e.timeStamp, ultimo: e.clientX, moveu: false, quadro: 0, espera };
      this.recomeca();
    };
    const anda = (e: PointerEvent) => {
      const d = this.dedo;
      if (!d || e.pointerId !== d.id) return;
      if (!d.moveu) {
        if (Math.abs(e.clientX - d.x) < 7) return;
        d.moveu = this.gesto = true;
        window.clearTimeout(d.espera);
        d.x = e.clientX;
        el.setPointerCapture?.(d.id);
      }
      const dt = Math.max(1, e.timeStamp - d.t);
      d.vx = d.vx * 0.4 + ((e.clientX - d.ultimo) / dt) * 0.6;
      d.t = e.timeStamp;
      d.ultimo = e.clientX;
      d.p = d.p0 - Math.max(-1, Math.min(1, (e.clientX - d.x) / this.cena.passo));
      if (this.calmo.matches) return;
      d.quadro ||= requestAnimationFrame(() => {
        d.quadro = 0;
        if (this.dedo === d) this.pinta((this.p = d.p));
      });
    };
    const larga = (desiste: boolean, agora = 0) => {
      const d = this.dedo;
      if (!d) return;
      window.clearTimeout(d.espera);
      cancelAnimationFrame(d.quadro);
      this.dedo = null;
      this.o.aoSegurar?.(false);
      if (d.moveu && !this.calmo.matches) this.p = d.p;
      // Peteleco passa a foto mesmo curto; arrasto lento precisa andar um quarto do caminho.
      const parou = agora - d.t > 90;
      const anda = d.p - d.p0 + (parou ? 0 : -d.vx * (190 / this.cena.passo));
      const base = Math.round(d.p0);
      const alvo = desiste || !d.moveu ? Math.round(this.p) : Math.abs(anda) > 0.24 ? base + Math.sign(anda) : base;
      const falta = Math.abs(alvo - this.p);
      if (alvo !== base) toque();
      this.anda(alvo, alvo !== base, 300 + (this.cena.dur - 300) * Math.min(1, falta), [0.22, 0.7, 0.2, 1]);
      this.recomeca();
    };
    const sobe = (e: PointerEvent) => e.pointerId === this.dedo?.id && larga(false, e.timeStamp);
    const cancela = (e: PointerEvent) => e.pointerId === this.dedo?.id && larga(true);
    el.addEventListener("pointerdown", desce);
    window.addEventListener("pointermove", anda);
    window.addEventListener("pointerup", sobe);
    window.addEventListener("pointercancel", cancela);
    this.limpa.push(() => {
      el.removeEventListener("pointerdown", desce);
      window.removeEventListener("pointermove", anda);
      window.removeEventListener("pointerup", sobe);
      window.removeEventListener("pointercancel", cancela);
    });
  }
}
