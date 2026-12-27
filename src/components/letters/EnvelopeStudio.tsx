"use client";

import { useRef, useState } from "react";
import { EnvelopeLetter, type EnvelopeApi } from "@/components/delivery/EnvelopeLetter";
import { formatBrl } from "@/lib/cart";
import { formatDateBr } from "@/lib/dates";
import { EFFECTS, ENVELOPES, SEALS, extraPrice, getExtra, type Extra, type StudioKind } from "@/lib/envelopes";
import { pagesPlainText, type LetterPage } from "@/lib/pages";
import { cn } from "@/lib/utils";
import "./envelope-studio.css";

type Props = {
  envelopeId: string;
  sealId: string;
  effectId: string;
  onEnvelope: (id: string) => void;
  onSeal: (id: string) => void;
  onEffect: (id: string) => void;
  designId: string;
  pages: LetterPage[];
  fromName: string;
  toName: string;
};

const TABS: { kind: StudioKind; label: string; list: Extra[]; folder: string }[] = [
  { kind: "envelope", label: "Envelope", list: ENVELOPES, folder: "envelopes" },
  { kind: "selo", label: "Selo", list: SEALS, folder: "selos" },
  { kind: "efeito", label: "Abertura", list: EFFECTS, folder: "efeitos" },
];

/** Passo "Envelope": o que se vê girando aqui é o que o mensageiro carrega e entrega. */
export function EnvelopeStudio(props: Props) {
  const { envelopeId, sealId, effectId, onEnvelope, onSeal, onEffect, designId, pages, fromName, toName } = props;
  const [kind, setKind] = useState<StudioKind>("envelope");
  const api = useRef<EnvelopeApi | null>(null);
  const tab = TABS.find((t) => t.kind === kind) ?? TABS[0];
  const value = { envelope: envelopeId, selo: sealId, efeito: effectId }[kind];
  const pick = { envelope: onEnvelope, selo: onSeal, efeito: onEffect }[kind];
  const effect = getExtra("efeito", effectId);

  function onKeys(e: React.KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.findIndex((t) => t.kind === kind) + step + TABS.length) % TABS.length];
    setKind(next.kind);
    document.getElementById(`estudio-${next.kind}`)?.focus();
  }

  return (
    <section className="estudio" data-tour="envelope">
      <div className="estudio-cabeca">
        <p className="text-sm uppercase tracking-widest text-muted">Envelope</p>
        <h2 className="mt-1 font-display text-3xl">Feche do seu jeito.</h2>
        <p className="mt-2 max-w-xl text-muted">O envelope, o selo e a carta que você vê aqui são os que o mensageiro entrega.</p>
      </div>
      <div className="estudio-palco">
        <EnvelopeLetter
          mode="read"
          studio
          apiRef={api}
          designId={designId}
          envelopeId={envelopeId}
          sealId={sealId}
          effectId={effectId}
          fromName={fromName}
          toName={toName}
          body={pagesPlainText(pages)}
          pages={pages}
          date={`Hoje, ${formatDateBr(new Date())}`}
          allowDownload={false}
        />
        <div className="estudio-ver">
          <button type="button" onClick={() => api.current?.open()}>
            Ver como vai abrir
          </button>
          <p>{effect.id === "nenhum" ? "A carta sai escrita do envelope." : `Abertura: ${effect.name}. A folha sai em branco e a carta se constrói.`}</p>
        </div>
      </div>
      <div className="estudio-lado">
        <div className="estudio-abas" role="tablist" aria-label="O que personalizar" onKeyDown={onKeys}>
          {TABS.map((t) => (
            <button
              key={t.kind}
              id={`estudio-${t.kind}`}
              type="button"
              role="tab"
              aria-selected={t.kind === kind}
              aria-controls="estudio-lista"
              tabIndex={t.kind === kind ? 0 : -1}
              onClick={() => setKind(t.kind)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div id="estudio-lista" role="tabpanel" aria-labelledby={`estudio-${kind}`} className="estudio-lista" key={kind}>
          {tab.list.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === value} className={cn("estudio-item", x.id === value && "is-on")} onClick={() => pick(x.id)}>
              <img src={`/${tab.folder}/${x.id}.webp`} alt="" width={240} height={180} loading="lazy" decoding="async" />
              <span className="estudio-nome">
                {x.name}
                <b>{formatBrl(extraPrice(kind, x.id))}</b>
              </span>
              <span className="estudio-frase">{x.tagline}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
