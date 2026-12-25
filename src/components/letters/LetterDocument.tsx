import type React from "react";
import { ANONYMOUS_MODE } from "@/lib/anonymous-mode";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { BlocoVivo } from "@/components/midia/BlocoVivo";
import { FotoDaCarta } from "@/components/midia/FotoDaCarta";
import type { Montagem, Som } from "@/lib/midia";
import { realEffect } from "@/lib/envelopes";
import { ensureLetterFonts } from "@/lib/letter-fonts";
import { getDesign, type DesignId } from "@/lib/designs";
import { downloadLetterPng } from "@/lib/download-letter";
import { blockFontSize, fitMaxWidth, isLive, type LetterPage } from "@/lib/pages";
import { cn } from "@/lib/utils";

const TocadorCarta = lazy(() => import("@/components/musica/TocadorCarta"));
const MontagemNaCarta = lazy(() => import("@/components/montagem/MontagemNaCarta"));

type Props = {
  designId: DesignId;
  fromName: string;
  toName: string;
  body: string;
  pages?: LetterPage[];
  drawingDataUrl?: string;
  kind?: "text" | "drawing";
  date?: string;
  className?: string;
  allowDownload?: boolean;
  shareHref?: string;
  shareText?: string;
  /** Quem recebeu pode responder (anônimo ou não). */
  replyHref?: string;
  /** Efeito de abertura escolhido: a folha chega em branco e se constrói. */
  effectId?: string;
  /** false = envelope ainda fechado: segura a folha em branco até a carta aparecer. */
  effectOn?: boolean;
  onEffectDone?: () => void;
  /** Música que começa quando a carta abre (`aberta`). */
  music?: Som | null;
  /** Vídeo de fotos, logo depois da carta. */
  montage?: Montagem | null;
  aberta?: boolean;
};

export function LetterDocument({
  designId,
  fromName,
  toName,
  body,
  pages,
  drawingDataUrl,
  kind = "text",
  date,
  className,
  allowDownload = false,
  shareHref,
  shareText = "Uma carta está a caminho.",
  replyHref,
  effectId,
  effectOn = true,
  onEffectDone,
  music,
  montage,
  aberta = false,
}: Props) {
  const packRef = useRef<HTMLDivElement>(null);
  const design = getDesign(designId);
  const sheets = pages?.length ? pages : [null];
  const effect = realEffect(effectId);
  const fx = useLetterEffect(packRef, effect, effectOn, onEffectDone);
  const fontsKey = [design.fontFamily, ...(pages ?? []).flatMap((p) => p.blocks.map((b) => b.fontFamily ?? ""))].join("|");
  useEffect(() => {
    void ensureLetterFonts(fontsKey.split("|"));
  }, [fontsKey]);
  const from = fromName || "Você";
  const to = toName || "Meu amor";
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  async function download() {
    const node = packRef.current;
    if (!node || !allowDownload) return;
    fx.skip();
    setDownloadError("");
    setDownloading(true);
    try {
      await downloadLetterPng(node, to);
    } catch {
      setDownloadError("Não deu para gerar o arquivo. Tente de novo.");
    } finally {
      setDownloading(false);
    }
  }

  function printLetter() {
    if (!allowDownload) return;
    window.print();
  }

  async function copyLink() {
    if (!shareHref) return;
    try {
      await navigator.clipboard.writeText(shareHref);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  async function nativeShare() {
    if (!shareHref || !navigator.share) return;
    try {
      await navigator.share({
        title: "Carta para o meu amor",
        text: shareText,
        url: shareHref,
      });
    } catch {
      /* cancelled */
    }
  }

  const wa = shareHref
    ? `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareHref}`)}`
    : "";
  const showActions = allowDownload || Boolean(shareHref);

  return (
    <div className={cn("letter-read", className)}>
      {music ? (
        <Suspense fallback={null}>
          <TocadorCarta som={music} aberta={aberta} />
        </Suspense>
      ) : null}
      <div ref={packRef} className="letter-pack" data-letter-ui="document">
        {/* A folha é a mesma do editor, então a data e a despedida ficam do lado de fora dela. */}
        {date && pages?.length ? <p className="letter-data">{date}</p> : null}
        {sheets.map((page, i) => (
          <article
            key={page?.id ?? "body"}
            data-letter-page={i + 1}
            aria-label={sheets.length > 1 ? `Página ${i + 1} de ${sheets.length}` : undefined}
            className={cn("letter-sheet", page && "is-pagina", design.ink === "light" && "is-light", fx.blank(i) && "is-blank")}
            style={{
              fontFamily: design.fontFamily,
              backgroundImage: `url(${design.src})`,
            }}
          >
            <div className="letter-sheet-inner">
              {date && !page ? <p className="letter-sheet-date">{date}</p> : null}
              {/* De/Para ficam no envelope; sem número de página nem nome do papel na carta. */}
              {page ? (
                <div className="letter-sheet-stage">
                  {page.blocks.map((b) =>
                    b.kind === "sticker" && b.src ? (
                      <FotoDaCarta
                        key={b.id}
                        src={b.src}
                        alt=""
                        data-flip={b.flipX ? "1" : undefined}
                        className="letter-sheet-abs letter-sheet-sticker"
                        style={{
                          left: `${b.x}%`,
                          top: `${b.y}%`,
                          width: `${Math.max(b.w, 1)}%`,
                          height: `${Math.max(b.h, 1)}%`,
                          objectFit: "contain",
                          transform: `rotate(${b.rotate || 0}deg) scaleX(${b.flipX ? -1 : 1})`,
                        }}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : b.kind === "sticker" ? null : isLive(b) ? (
                      <div
                        key={b.id}
                        className="letter-sheet-abs letter-sheet-vivo"
                        style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, transform: `rotate(${b.rotate || 0}deg)` }}
                      >
                        <BlocoVivo block={b} />
                      </div>
                    ) : (
                      <p
                        key={b.id}
                        className="letter-sheet-abs"
                        style={{
                          left: `${b.x}%`,
                          top: `${b.y}%`,
                          ...(b.fit
                            ? { width: "max-content", maxWidth: `${fitMaxWidth(b)}%`, padding: "0.2em 0.35em" }
                            : { width: `${b.w}%`, minHeight: `${b.h}%` }),
                          // Relativo à largura da folha: fica onde foi colocado em qualquer tela.
                          fontSize: blockFontSize(b.size),
                          fontFamily: b.fontFamily || design.fontFamily,
                          fontWeight: b.weight || 400,
                          fontStyle: b.italic ? "italic" : "normal",
                          textDecoration: b.underline ? "underline" : "none",
                          textAlign: b.align || "left",
                          color: b.color || undefined,
                          lineHeight: b.lineHeight || 1.35,
                          letterSpacing: `${b.letterSpacing || 0}em`,
                          transform: `rotate(${b.rotate || 0}deg)`,
                        }}
                      >
                        {b.text}
                      </p>
                    ),
                  )}
                </div>
              ) : kind === "drawing" && drawingDataUrl ? (
                <img src={drawingDataUrl} alt="" className="letter-sheet-draw" />
              ) : (
                <p className="letter-sheet-body">{body.trim()}</p>
              )}
              {!page ? (
                <p className="letter-sheet-sign">
                  Com todo o carinho,
                  <br />
                  <em>{from}</em>
                </p>
              ) : null}
            </div>
          </article>
        ))}
        {pages?.length ? (
          <p className="letter-assina">
            Com todo o carinho,
            <br />
            <em>{from}</em>
          </p>
        ) : null}
      </div>
      {montage ? (
        <Suspense fallback={null}>
          <MontagemNaCarta montagem={montage} nomes={{ de: from, para: to }} podeBaixar={allowDownload} />
        </Suspense>
      ) : null}
      {effect && effectOn ? (
        <div className="letter-effect-bar" data-letter-ui="effect">
          {fx.done ? (
            <button type="button" onClick={fx.replay}>
              Ver a abertura de novo
            </button>
          ) : (
            <button type="button" onClick={fx.skip}>
              Mostrar a carta inteira
            </button>
          )}
        </div>
      ) : null}
      {replyHref ? <ReplyButton href={replyHref} /> : null}
      {showActions ? (
        <div className="share-bar letter-actions">
          {allowDownload ? (
            <button type="button" className="letter-download" disabled={downloading} onClick={() => void download()}>
              {downloading ? "Preparando…" : "Baixar carta"}
            </button>
          ) : null}
          {allowDownload ? (
            <button type="button" onClick={printLetter}>
              Imprimir
            </button>
          ) : null}
          {shareHref ? (
            <button type="button" onClick={() => void copyLink()}>
              {copied ? "Link copiado" : "Copiar link"}
            </button>
          ) : null}
          {shareHref ? (
            <a href={wa} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          ) : null}
          {shareHref && canShare ? (
            <button type="button" onClick={() => void nativeShare()}>
              Compartilhar
            </button>
          ) : null}
        </div>
      ) : null}
      {downloadError ? <p className="letter-action-error">{downloadError}</p> : null}
    </div>
  );
}

/**
 * Efeito de abertura, página por página, quando cada uma entra na tela. Quem pede menos
 * movimento vê a carta direto. Se algo falhar, a carta aparece inteira.
 */
type Run = { pular: () => unknown };
function useLetterEffect(
  pack: React.RefObject<HTMLDivElement | null>,
  effect: string | undefined,
  on: boolean,
  onDone?: () => void,
) {
  const [shown, setShown] = useState<Set<number>>(() => new Set());
  const [all, setAll] = useState(false);
  const [turn, setTurn] = useState(0);
  const running = useRef(new Map<number, Run>());
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    setShown(new Set());
    setAll(false);
  }, [effect]);

  useEffect(() => {
    const root = pack.current;
    if (!on) {
      // Envelope fechado de novo (estúdio): a próxima abertura começa do branco.
      setShown(new Set());
      setAll(false);
      return;
    }
    if (!effect || !root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAll(true);
      doneRef.current?.();
      return;
    }
    let dead = false;
    const started = new Set<number>();
    const pages = [...root.querySelectorAll<HTMLElement>("[data-letter-page]")];
    const reveal = (i: number) => {
      if (dead) return;
      running.current.delete(i);
      setShown((s) => new Set(s).add(i));
      if (started.size === pages.length && running.current.size === 0) {
        setAll(true);
        doneRef.current?.();
      }
    };
    const start = async (el: HTMLElement, i: number) => {
      if (started.has(i)) return;
      started.add(i);
      try {
        const { tocarEfeito } = await import("./letterEffects.js");
        if (dead) return;
        running.current.set(i, { pular: () => reveal(i) } as Run);
        const run = await tocarEfeito(el, effect, { aoFim: () => reveal(i), vivo: () => !dead });
        if (running.current.has(i)) running.current.set(i, run);
      } catch (err) {
        console.warn("[carta] efeito", err);
        reveal(i);
      }
    };
    // Espera a carta terminar de crescer na tela antes da primeira palavra.
    const timer = window.setTimeout(() => {
      if (dead) return;
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            io.unobserve(e.target);
            void start(e.target as HTMLElement, pages.indexOf(e.target as HTMLElement));
          }
        },
        { threshold: 0.18 },
      );
      pages.forEach((p) => io.observe(p));
      stop = () => io.disconnect();
    }, 650);
    let stop = () => {};
    const live = running.current;
    return () => {
      dead = true;
      window.clearTimeout(timer);
      stop();
      live.clear();
      root.querySelectorAll(".letter-effect").forEach((c) => c.remove());
    };
  }, [pack, effect, on, turn]);

  const skip = useCallback(() => {
    for (const r of [...running.current.values()]) r.pular();
    running.current.clear();
    setAll(true);
    doneRef.current?.();
  }, []);
  const replay = useCallback(() => {
    setShown(new Set());
    setAll(false);
    setTurn((t) => t + 1);
  }, []);
  return { blank: (i: number) => Boolean(effect) && !all && !shown.has(i), done: all, skip, replay };
}

/** Botão rosa com brilho e faíscas ✨ (só transform/opacity; parado com movimento reduzido). */
export function ReplyButton({
  href,
  label = "Enviar resposta",
  onClick,
  dock = false,
}: {
  href: string;
  label?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  /** Fixo embaixo, no centro, na carta em tela cheia. */
  dock?: boolean;
}) {
  return (
    <div className={dock ? "reply-cta-wrap is-dock" : "reply-cta-wrap"}>
      <a className="reply-cta" href={href} data-testid="reply-cta" onClick={onClick}>
        <span className="reply-cta-shine" aria-hidden="true" />
        <span className="reply-cta-label">{label}</span>
        <span className="reply-cta-sparks" aria-hidden="true">
          <i>✨</i>
          <i>✨</i>
          <i>✨</i>
          <i>✨</i>
        </span>
      </a>
      {dock ? null : <p className="reply-cta-note">{ANONYMOUS_MODE ? "Você escolhe se vai com seu nome ou anônima." : "Vai com o seu nome (resposta anônima em breve)."}</p>}
    </div>
  );
}
