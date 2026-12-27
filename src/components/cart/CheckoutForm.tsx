"use client";

import { useState } from "react";
import { Segmentado } from "@/components/app/Segmentado";
import { formatBrl, pixDemoCode } from "@/lib/cart";

type Method = "pix" | "card";

type Props = {
  total: number;
  busy: boolean;
  onPay: (method: Method) => void;
  messengerName?: string;
};

export function CheckoutForm({ total, busy, onPay, messengerName = "mensageiro" }: Props) {
  const [method, setMethod] = useState<Method>("pix");
  const [copied, setCopied] = useState(false);
  const [card, setCard] = useState({ name: "", number: "", expiry: "", cvv: "" });
  const pix = pixDemoCode(total);
  const animal = messengerName.trim() || "mensageiro";
  const cardOk =
    card.name.trim().length > 3 &&
    card.number.replace(/\s/g, "").length >= 16 &&
    /^\d{2}\/\d{2}$/.test(card.expiry) &&
    card.cvv.length >= 3;

  async function copyPix() {
    try {
      await navigator.clipboard.writeText(pix);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="pay-card">
      <p className="cart-kicker">Pagamento</p>
      <h2>Antes que {animal.toLowerCase()} saia</h2>
      <p className="pay-note">
        O link só nasce depois do lacre. Papel livre não entra na conta — só o
        mensageiro e o papel presente.
      </p>

      <Segmentado
        className="mt-4"
        rotulo="Forma de pagamento"
        valor={method}
        onMudar={setMethod}
        opcoes={[
          { id: "pix", nome: "PIX" },
          { id: "card", nome: "Cartão" },
        ]}
      />

      {method === "pix" ? (
        <div className="pay-pix">
          <div className="pay-qr" aria-hidden="true">
            {Array.from({ length: 81 }, (_, i) => (
              <i
                key={i}
                style={{
                  opacity: ((i * 7 + Math.round(total * 10)) % 5) ? 1 : 0.18,
                }}
              />
            ))}
          </div>
          <code>{pix}</code>
          <button type="button" onClick={copyPix} className="pay-ghost">
            {copied ? "Código copiado" : "Copiar código PIX"}
          </button>
          <button
            type="button"
            disabled={busy}
            className="pay-submit"
            onClick={() => onPay("pix")}
          >
            {busy ? "Confirmando…" : `Já paguei ${formatBrl(total)}`}
          </button>
        </div>
      ) : (
        <form
          className="pay-card-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (cardOk && !busy) onPay("card");
          }}
        >
          <label>
            Nome no cartão
            <input
              value={card.name}
              onChange={(e) => setCard({ ...card, name: e.target.value })}
              autoComplete="cc-name"
              autoCapitalize="characters"
              enterKeyHint="next"
            />
          </label>
          <label>
            Número
            <input
              inputMode="numeric"
              value={card.number}
              onChange={(e) =>
                setCard({
                  ...card,
                  number: e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 16)
                    .replace(/(\d{4})(?=\d)/g, "$1 "),
                })
              }
              autoComplete="cc-number"
              placeholder="0000 0000 0000 0000"
              enterKeyHint="next"
            />
          </label>
          <div className="pay-row">
            <label>
              Validade
              <input
                value={card.expiry}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setCard({
                    ...card,
                    expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d,
                  });
                }}
                autoComplete="cc-exp"
                inputMode="numeric"
                enterKeyHint="next"
                placeholder="MM/AA"
              />
            </label>
            <label>
              CVV
              <input
                inputMode="numeric"
                value={card.cvv}
                onChange={(e) =>
                  setCard({ ...card, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) })
                }
                autoComplete="cc-csc"
                enterKeyHint="done"
                placeholder="123"
              />
            </label>
          </div>
          <button type="submit" disabled={!cardOk || busy} className="pay-submit">
            {busy ? "Processando…" : `Pagar ${formatBrl(total)}`}
          </button>
        </form>
      )}

      <p className="pay-fine">
        Demonstração neste preview. No produto, PIX e cartão abrem o lacre de verdade.
      </p>
    </section>
  );
}
