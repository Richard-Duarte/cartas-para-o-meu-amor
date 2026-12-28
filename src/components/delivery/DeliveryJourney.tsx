import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LetterDocument, ReplyButton } from "@/components/letters/LetterDocument";
import { realEffect } from "@/lib/envelopes";
import { sheetPainterFrom } from "@/lib/letter-measure";
import { paintEnvelopeNames } from "@/lib/letter-raster";
import { letterProgress, shareUrl, shownFromName, type Letter } from "@/lib/letters";
import { reloadOnceForStaleChunks } from "@/lib/chunk-reload";
import { getDesign } from "@/lib/designs";
import { messengerModelId } from "@/lib/messengers";
import { journeyScene, journeySnapshot, letterEndpoints, letterOverlay } from "./journey";
import { MapOnlyFallback } from "./MapOnlyFallback";
import "./delivery.css";

function loseHostWebgl(host: HTMLElement) {
  host.querySelectorAll("canvas").forEach((canvas) => {
    for (const type of ["webgl2", "webgl", "experimental-webgl"] as const) {
      try {
        const gl = canvas.getContext(type) as WebGLRenderingContext | null;
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        /* ignore */
      }
    }
  });
}

type Props = {
  letter: Letter;
  allowDownload?: boolean;
  /** Mostra "Simular chegada" (só logins de teste). */
  allowSimulate?: boolean;
  onDelivered?: () => void;
  onOpened?: () => void;
  /** Primeira abertura de quem recebe (carta já entregue): toca a chegada completa. */
  firstArrival?: boolean;
  /** Link "Enviar resposta" mostrado na carta aberta (só para quem recebeu). */
  replyHref?: string;
};

export type DeliveryJourneyHandle = {
  openRead: () => void;
};

type DeliveryHost = HTMLDivElement & { __openRead?: () => void; __pintaFolha?: () => void };

function geoKey(n: number) {
  return Number.isFinite(n) ? n.toFixed(5) : "x";
}


/**
 * O cartão de progresso (e "Simular chegada") fica dentro do mapa, mas quando o mapa passa por baixo
 * do menu ele desce para ficar logo abaixo do menu (altura real medida, segue o menu quando ele
 * esconde/aparece). Nunca sai do mapa e nunca fica por cima do menu.
 */
function useStickyMapUi(slot: React.RefObject<HTMLDivElement | null>, deps: unknown[]) {
  useEffect(() => {
    const root = slot.current;
    if (!root || typeof window === "undefined") return;
    let raf = 0;
    let onScreen = true;
    let last = -1;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;height:env(safe-area-inset-top,0px);width:0;visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
    // Medir a página a cada quadro custa caro no celular: só enquanto ela rola (e o menu acaba de se mexer) ou, parada, de vez em quando.
    let quadro = 0;
    let rolouEm = 0;
    const aoRolar = () => {
      rolouEm = performance.now();
    };
    window.addEventListener("scroll", aoRolar, { passive: true });
    const tick = () => {
      raf = 0;
      if (quadro++ % 12 && performance.now() - rolouEm > 700) {
        if (onScreen) raf = requestAnimationFrame(tick);
        return;
      }
      const card = root.querySelector<HTMLElement>(".map-card");
      const ui = card?.querySelector<HTMLElement>(".map-ui");
      if (card && ui) {
        const header = document.querySelector<HTMLElement>(".site-header");
        let top = probe.offsetHeight;
        if (header) {
          const r = header.getBoundingClientRect();
          const cs = getComputedStyle(header);
          if (cs.visibility !== "hidden" && Number(cs.opacity) > 0.05 && r.height > 0) top = Math.max(top, r.bottom);
        }
        const c = card.getBoundingClientRect();
        const gap = 8;
        const baseTop = ui.offsetTop; // 10px do topo do mapa
        const room = Math.max(0, c.height - baseTop - ui.offsetHeight - 28); // não cobre a atribuição
        const dy = Math.round(Math.min(room, Math.max(0, top + gap - (c.top + baseTop))));
        if (dy !== last) {
          last = dy;
          card.style.setProperty("--map-ui-dy", `${dy}px`);
        }
      }
      if (onScreen) raf = requestAnimationFrame(tick);
    };
    const io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver((es) => {
            onScreen = es.some((e) => e.isIntersecting);
            if (onScreen && !raf) raf = requestAnimationFrame(tick);
          })
        : null;
    const watch = () => {
      const card = root.querySelector(".map-card");
      if (card && io) io.observe(card);
    };
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(root, { childList: true, subtree: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", aoRolar);
      io?.disconnect();
      mo.disconnect();
      probe.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Assinatura curta da 1ª página (texto/adesivos) para remontar a cena quando ela muda. */
function pageKey(page: unknown) {
  if (!page) return "";
  const raw = JSON.stringify(page);
  let h = 0;
  for (let i = 0; i < raw.length; i++) h = (h * 31 + raw.charCodeAt(i)) | 0;
  return `${raw.length}:${h}`;
}

export const DeliveryJourney = forwardRef<DeliveryJourneyHandle, Props>(function DeliveryJourney(
  { letter, allowDownload = false, allowSimulate = false, onDelivered, onOpened, replyHref, firstArrival = false },
  ref,
) {
  const slotRef = useRef<HTMLDivElement>(null);
  const letterRef = useRef(letter);
  const deliveredRef = useRef(onDelivered);
  const openedRef = useRef(onOpened);
  const openReadRef = useRef<() => void>(() => {});
  const pendingOpen = useRef(false);
  letterRef.current = letter;
  const allowSimulateRef = useRef(allowSimulate);
  allowSimulateRef.current = allowSimulate;
  useEffect(() => {
    // O papel de "login de teste" chega depois do mount: mostra/esconde o botão sem remontar a cena.
    const btn = slotRef.current?.querySelector<HTMLButtonElement>("#skip");
    if (btn && !allowSimulate) btn.hidden = true;
    if (btn && allowSimulate && !letterProgress(letterRef.current).arrived) btn.hidden = false;
  }, [allowSimulate]);
  deliveredRef.current = onDelivered;
  openedRef.current = onOpened;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [mapOnly, setMapOnly] = useState(false);
  const fallbackRef = useRef<HTMLDivElement>(null);
  useStickyMapUi(slotRef, [ready, mapOnly]);
  useStickyMapUi(fallbackRef, [mapOnly]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pagesEl, setPagesEl] = useState<HTMLElement | null>(null);
  const [overlayEl, setOverlayEl] = useState<HTMLElement | null>(null);
  const [opened, setOpened] = useState(false);
  const playedRef = useRef(false);
  const ends = letterEndpoints(letter);
  const animalId = messengerModelId(letter.messengerId);
  const mountKey = [
    letter.id,
    animalId,
    geoKey(ends.from.lat),
    geoKey(ends.from.lng),
    geoKey(ends.to.lat),
    geoKey(ends.to.lng),
    ends.from.label,
    ends.to.label,
    letter.designId ?? "classico",
    letter.envelopeId ?? "",
    letter.sealId ?? "",
  ].join("|");

  useImperativeHandle(ref, () => ({
    openRead() {
      const flat = fallbackRef.current?.querySelector(".carta-sem-3d");
      if (flat) return flat.scrollIntoView({ block: "start" });
      if (openReadRef.current) openReadRef.current();
      else pendingOpen.current = true;
    },
  }));

  useEffect(() => {
    const slotEl = slotRef.current;
    if (!slotEl) return;
    const slot: HTMLDivElement = slotEl;
    const host = document.createElement("div") as DeliveryHost;
    host.className = "delivery-preview";
    slot.appendChild(host);
    let dead = false;
    let dispose = () => {};
    let foto: ReturnType<typeof journeySnapshot> | null = null;
    let fotoEm = 0;
    setReady(false);
    setError("");
    setMapOnly(false);
    setLoadFailed(false);
    setPagesEl(null);
    setOpened(false);
    playedRef.current = false;

    async function waitLayout() {
      for (let i = 0; i < 12; i++) {
        if (dead) return false;
        if (slot.clientWidth >= 80 && slot.clientHeight >= 80) return true;
        await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      }
      return slot.clientWidth > 0;
    }

    async function boot(attempt: number) {
      const ok = await waitLayout();
      if (dead) return;
      if (!ok && attempt === 0) {
        await new Promise((r) => window.setTimeout(r, 80));
      }
      // O import do engine (three + leaflet) falha quando o arquivo some (deploy novo com a aba
      // aberta) ou a rede cai. O navegador guarda essa falha até recarregar, então tentar de novo
      // aqui não adianta: recarrega uma vez; se já recarregou, mostra o mapa sem 3D.
      let letraDe: (typeof import("./envelope3d.js"))["letraDe"] = () => "♥";
      let mountDeliveryPreview: (typeof import("./engine.js"))["mountDeliveryPreview"] | undefined;
      try {
        [{ mountDeliveryPreview }, { letraDe }] = await Promise.all([import("./engine.js"), import("./envelope3d.js")]);
      } catch (err) {
        mountDeliveryPreview = undefined;
        console.error("[delivery-load]", err);
      }
      if (dead) return;
      if (typeof mountDeliveryPreview !== "function") {
        if (reloadOnceForStaleChunks()) return;
        setLoadFailed(true);
        setMapOnly(true);
        setError("");
        setReady(true);
        return;
      }
      try {
        const place = letterEndpoints(letterRef.current);
        const design = getDesign(letterRef.current.designId);
        const cleanup = await mountDeliveryPreview(host, {
          animalId: messengerModelId(letterRef.current.messengerId),
          from: place.from,
          to: place.to,
          scene: journeyScene(letterRef.current),
          get allowSimulate() {
            return allowSimulateRef.current;
          },
          // O mensageiro leva e entrega exatamente o envelope, o selo e a carta escolhidos.
          escolha: {
            envelopeId: letterRef.current.envelopeId,
            sealId: letterRef.current.sealId,
            letra: letraDe(letterRef.current.toName),
          },
          corPapel: design.ink === "light" ? "#232a45" : undefined,
          paintSheet: sheetPainterFrom(
            () => host.querySelector<HTMLElement>('[data-letter-page="1"]'),
            () => Boolean(realEffect(letterRef.current.effectId)) && !playedRef.current,
          ),
          paintNames: (c: HTMLCanvasElement, ink?: { nome: string; menor: string }) =>
            paintEnvelopeNames(
              c,
              letterRef.current.toName?.trim() || "Meu amor",
              shownFromName(letterRef.current, "public")?.trim() || "",
              ink,
            ),
          // O motor pergunta a cada quadro: a posição é sempre a de agora; o texto (datas por extenso) só muda 4 vezes por segundo.
          getJourney: () => {
            const agora = Date.now();
            const { progress, arrived } = letterProgress(letterRef.current, agora);
            if (!foto || foto.arrived !== arrived || agora - fotoEm > 250) {
              foto = journeySnapshot(letterRef.current, agora);
              fotoEm = agora;
            }
            return { ...foto, progress };
          },
          getLetter: () => letterOverlay(letterRef.current),
          onDelivered: () => deliveredRef.current?.(),
          onOpened: () => {
            setOpened(true);
            openedRef.current?.();
          },
          firstArrival,
          // iOS derrubou o WebGL (memória): sem tela de erro — mostra o mapa/cena estático.
          onContextLost: () => {
            if (dead) return;
            console.warn("[delivery] webgl context lost → mapa estático");
            try {
              dispose();
            } catch {
              /* ignore */
            }
            dispose = () => {};
            loseHostWebgl(host);
            host.replaceChildren();
            setMapOnly(true);
            setError("");
            setReady(true);
          },
        });
        if (typeof cleanup !== "function") return;
        if (dead) {
          cleanup();
          return;
        }
        dispose = cleanup;
        openReadRef.current = () => host.__openRead?.();
        const pages = host.querySelector("#letterPages");
        if (pages instanceof HTMLElement) setPagesEl(pages);
        const overlay = host.querySelector("#letter");
        if (overlay instanceof HTMLElement) setOverlayEl(overlay);
        if (pendingOpen.current) {
          pendingOpen.current = false;
          host.__openRead?.();
        }
        setReady(true);
      } catch (err) {
        console.error("[delivery]", err);
        if (dead) return;
        try {
          dispose();
        } catch {
          /* ignore */
        }
        dispose = () => {};
        loseHostWebgl(host);
        host.replaceChildren();
        if (attempt < 2) {
          await new Promise((r) => window.setTimeout(r, 280 + attempt * 220));
          if (!dead) await boot(attempt + 1);
          return;
        }
        // Em vez da tela vermelha: mapa Leaflet com os pins do endereço.
        setMapOnly(true);
        setError("");
        setReady(true);
      }
    }

    void boot(0);

    return () => {
      dead = true;
      dispose();
      host.remove();
      openReadRef.current = () => {};
      setPagesEl(null);
      setOverlayEl(null);
    };
  }, [mountKey]);

  // A folha dentro do envelope é sempre o papel escrito: quando o texto chega (na hora da entrega) ou
  // muda, só a folha é pintada de novo. A cena continua, sem cortar a chegada do animal.
  const sheetKey = pageKey(letter.pages?.[0]);
  useEffect(() => {
    if (!pagesEl) return;
    const t = window.setTimeout(() => (pagesEl.closest(".delivery-preview") as DeliveryHost | null)?.__pintaFolha?.(), 60);
    return () => window.clearTimeout(t);
  }, [sheetKey, pagesEl]);

  const overlay = letterOverlay(letter);

  if (mapOnly) {
    return (
      <div ref={fallbackRef} className="delivery-slot" aria-label="Viagem do mensageiro">
        <MapOnlyFallback letter={letter} loadFailed={loadFailed} />
        {letterProgress(letter).arrived && !letter.sealed ? (
          <div className="carta-sem-3d">
            <LetterDocument
              designId={letter.designId ?? "classico"}
              fromName={shownFromName(letter, "public")}
              toName={letter.toName}
              body={letter.body}
              pages={letter.pages}
              kind={letter.kind}
              drawingDataUrl={letter.drawingDataUrl}
              date={overlay.date}
              allowDownload={allowDownload}
              shareHref={shareUrl(letter.id)}
              shareText="Uma carta está a caminho. Acompanhe:"
              music={letter.music}
              montage={letter.montage}
              aberta
            />
            {replyHref ? <ReplyButton href={replyHref} /> : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div ref={slotRef} className="delivery-slot" aria-label="Viagem do mensageiro">
      {!ready && !error ? <p className="delivery-loading">Preparando o mensageiro…</p> : null}
      {error ? <p className="delivery-error">{error}</p> : null}
      {pagesEl
        ? createPortal(
            <LetterDocument
              designId={letter.designId ?? "classico"}
              fromName={shownFromName(letter, "public")}
              toName={letter.toName}
              body={letter.body}
              pages={letter.pages}
              kind={letter.kind}
              drawingDataUrl={letter.drawingDataUrl}
              date={overlay.date}
              allowDownload={allowDownload}
              shareHref={shareUrl(letter.id)}
              shareText="Uma carta está a caminho. Acompanhe:"
              effectId={letter.effectId}
              effectOn={opened}
              music={letter.music}
              montage={letter.montage}
              aberta={opened}
              onEffectDone={() => {
                playedRef.current = true;
              }}
            />,
            pagesEl,
          )
        : null}
      {/* Tela cheia da carta: botão fixo embaixo (só para quem recebeu). Sai da tela cheia e abre a resposta. */}
      {replyHref && overlayEl
        ? createPortal(
            <ReplyButton
              dock
              href={replyHref}
              onClick={(e) => {
                e.preventDefault();
                overlayEl.querySelector<HTMLButtonElement>("#close")?.click();
                window.setTimeout(() => window.location.assign(replyHref), 260);
              }}
            />,
            overlayEl,
          )
        : null}
    </div>
  );
});
