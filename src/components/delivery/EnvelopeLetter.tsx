import type React from "react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LetterDocument } from "@/components/letters/LetterDocument";
import { getDesign, type DesignId } from "@/lib/designs";
import { realEffect } from "@/lib/envelopes";
import { sheetPainterFrom } from "@/lib/letter-measure";
import { paintEnvelopeNames, whenStageSettled } from "@/lib/letter-raster";
import type { Montagem, Som } from "@/lib/midia";
import type { LetterPage } from "@/lib/pages";
import "./delivery.css";

type Props = {
  mode: "read" | "close";
  designId: DesignId;
  fromName: string;
  toName: string;
  body: string;
  pages?: LetterPage[];
  drawingDataUrl?: string;
  kind?: "text" | "drawing";
  date?: string;
  allowDownload?: boolean;
  shareHref?: string;
  shareText?: string;
  onClosed?: () => void;
  envelopeId?: string;
  sealId?: string;
  effectId?: string;
  music?: Som | null;
  montage?: Montagem | null;
  /** Estúdio (passo Envelope): troca envelope e selo ao vivo, gira com o dedo e repete a abertura. */
  studio?: boolean;
  apiRef?: React.RefObject<EnvelopeApi | null>;
};

export type EnvelopeApi = {
  open: () => void;
  troca: (e: { envelopeId?: string; sealId?: string; letra: string }) => void;
  refaz: () => void;
  folha: () => void;
};

type EnvelopeHost = HTMLDivElement & { __envelope?: { dispose: () => void } };

export function EnvelopeLetter(props: Props) {
  const slotRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [pagesEl, setPagesEl] = useState<HTMLElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [opened, setOpened] = useState(false);
  const playedRef = useRef(false);
  const apiRef = useRef<(EnvelopeApi & { letraDe: (n: string) => string }) | null>(null);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const host = document.createElement("div") as EnvelopeHost;
    host.className = "envelope-slot-host";
    slot.appendChild(host);
    let dead = false;
    let dispose = () => {};
    setFailed(false);
    setPagesEl(null);
    setOpened(false);
    playedRef.current = false;

    void Promise.all([import("./mountEnvelope.js"), import("./envelope3d.js")])
      .then(([{ mountEnvelope }, { letraDe }]) => {
        if (dead) return;
        const design = getDesign(propsRef.current.designId);
        const api = mountEnvelope(host, {
          intro: propsRef.current.mode === "close" ? "open-then-close" : "closed",
          title: propsRef.current.mode === "close" ? "O envelope fecha" : "A carta",
          girar: propsRef.current.studio,
          onLacrado: () => {
            if (!propsRef.current.studio) return;
            playedRef.current = false;
            setOpened(false);
            apiRef.current?.folha();
          },
          hint: propsRef.current.studio ? "Arraste para girar. Toque no selo para abrir." : propsRef.current.mode === "close" ? "Toque no selo para ler de novo" : "Toque no selo para abrir",
          escolha: { envelopeId: propsRef.current.envelopeId, sealId: propsRef.current.sealId, letra: letraDe(propsRef.current.toName) },
          corPapel: design.ink === "light" ? "#232a45" : undefined,
          onOpened: () => setOpened(true),
          startWhen:
            propsRef.current.mode === "close" ? () => whenStageSettled(host.querySelector<HTMLElement>(".envelope-only") ?? host.querySelector<HTMLElement>(".stage")) : undefined,
          // A folha é copiada da própria carta montada em #letterPages. Quem fecha o envelope é
          // quem escreveu, então vê a carta escrita; quem abre com efeito recebe a folha em branco.
          paintSheet: sheetPainterFrom(
            () => host.querySelector<HTMLElement>('[data-letter-page="1"]'),
            () => propsRef.current.mode !== "close" && Boolean(realEffect(propsRef.current.effectId)) && !playedRef.current,
          ),
          paintNames: (c: HTMLCanvasElement, ink?: { nome: string; menor: string }) =>
            paintEnvelopeNames(c, propsRef.current.toName?.trim() || "Meu amor", propsRef.current.fromName?.trim() || "", ink),
          onClosed: () => propsRef.current.onClosed?.(),
        });
        dispose = () => api.dispose();
        apiRef.current = { open: () => void api.open?.(), troca: (e) => void api.troca?.(e), refaz: () => void api.refaz?.(), folha: () => void api.folha?.(), letraDe };
        if (propsRef.current.apiRef) propsRef.current.apiRef.current = apiRef.current;
        if (host.dataset.envelopeFailed) {
          host.hidden = true;
          setFailed(true);
          return;
        }
        const pages = host.querySelector("#letterPages");
        if (pages instanceof HTMLElement) setPagesEl(pages);
        else setFailed(true);
      })
      .catch(() => {
        if (dead) return;
        setFailed(true);
        propsRef.current.onClosed?.();
      });

    return () => {
      dead = true;
      apiRef.current = null;
      dispose();
      host.remove();
      setPagesEl(null);
    };
  }, [props.mode, props.designId, props.studio ? "" : props.envelopeId, props.studio ? "" : props.sealId]);

  // Estúdio: troca o envelope na hora, sem recriar a cena.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const api = apiRef.current;
    if (propsRef.current.studio && api) api.troca({ envelopeId: props.envelopeId, sealId: props.sealId, letra: api.letraDe(props.toName) });
  }, [props.envelopeId, props.sealId, props.toName]);
  useEffect(() => {
    if (propsRef.current.studio) apiRef.current?.folha();
  }, [props.effectId]);

  const sheet = (
    <LetterDocument
      designId={props.designId}
      fromName={props.fromName}
      toName={props.toName}
      body={props.body}
      pages={props.pages}
      drawingDataUrl={props.drawingDataUrl}
      kind={props.kind}
      date={props.date}
      allowDownload={props.allowDownload}
      shareHref={props.shareHref}
      shareText={props.shareText}
      effectId={props.mode === "close" ? undefined : props.effectId}
      effectOn={opened || failed}
      music={props.mode === "close" ? null : props.music}
      montage={props.mode === "close" ? null : props.montage}
      aberta={opened || failed}
      onEffectDone={() => {
        playedRef.current = true;
      }}
    />
  );

  let fallback: ReactNode = null;
  if (failed) {
    fallback = (
      <div className="envelope-fallback">
        <p>O envelope não abriu neste aparelho. A carta está aqui.</p>
        {sheet}
      </div>
    );
  }

  return (
    <div className="envelope-slot">
      <div ref={slotRef} />
      {!pagesEl && !failed ? <p className="delivery-loading">Preparando o envelope…</p> : null}
      {pagesEl ? createPortal(sheet, pagesEl) : null}
      {fallback}
    </div>
  );
}
