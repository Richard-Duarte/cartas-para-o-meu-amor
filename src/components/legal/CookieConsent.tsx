"use client";

import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { closeConsent, readConsent, saveConsent, useConsentView } from "@/lib/consent";
import "./consent.css";

/** Aviso de cookies: recusar é tão fácil quanto aceitar, e o site funciona igual nos dois casos. */
export function CookieConsent() {
  const view = useConsentView();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [detail, setDetail] = useState(false);
  const [ads, setAds] = useState(false);
  const boxRef = useRef<HTMLElement>(null);
  const shown = view !== "hidden" && !path.startsWith("/admin");
  const prefs = view === "prefs" || detail;

  useEffect(() => {
    if (view === "prefs") {
      setAds(readConsent()?.ads ?? false);
      boxRef.current?.focus();
    }
    if (view === "hidden") setDetail(false);
  }, [view]);
  useEffect(() => {
    document.body.classList.toggle("has-consent", shown);
    const el = boxRef.current;
    const mede = () => el && document.body.style.setProperty("--consent-space", `${Math.round(window.innerHeight - el.getBoundingClientRect().top)}px`);
    const ro = shown && el ? new ResizeObserver(mede) : null;
    if (el) ro?.observe(el);
    return () => {
      ro?.disconnect();
      document.body.classList.remove("has-consent");
      document.body.style.removeProperty("--consent-space");
    };
  }, [shown]);

  if (!shown) return null;
  return (
    <section
      ref={boxRef}
      tabIndex={-1}
      className={prefs ? "consent" : "consent is-curta"}
      role="region"
      aria-label="Preferências de cookies"
      data-testid="consent"
      onKeyDown={(e) => {
        if (e.key === "Escape" && view === "prefs" && readConsent()) closeConsent();
      }}
    >
      <h2>{prefs ? "Suas preferências de cookies" : "Podemos usar cookies de anúncio?"}</h2>
      {prefs ? (
        <div className="consent-options">
          <div className="consent-option">
            <div>
              <strong>Necessários</strong>
              <p>Login, rascunho da carta, pagamento e segurança. Sem eles o site não funciona.</p>
            </div>
            <span className="consent-always">Sempre ligados</span>
          </div>
          <label className="consent-option">
            <div>
              <strong>Anúncios e medição</strong>
              <p>Pixels da Meta e do TikTok e a campanha que trouxe você. Servem para medir visitas e compras.</p>
            </div>
            <input type="checkbox" role="switch" checked={ads} onChange={(e) => setAds(e.target.checked)} />
          </label>
        </div>
      ) : (
        <p>
          Eles medem quais anúncios trazem visitas e compras.{" "}
          <span className="consent-longo">
            O texto das cartas nunca entra nisso. Você pode mudar de ideia quando quiser, no rodapé.
          </span>
        </p>
      )}
      <p className="consent-more">
        <Link to="/cookies">Política de Cookies</Link>
      </p>
      <div className="consent-actions">
        {prefs ? (
          <>
            <button type="button" onClick={() => saveConsent(ads)}>
              Salvar escolha
            </button>
            <button type="button" onClick={() => (view === "prefs" && readConsent() ? closeConsent() : setDetail(false))}>
              Voltar
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => saveConsent(true)}>
              Aceitar
            </button>
            <button type="button" onClick={() => saveConsent(false)}>
              Recusar
            </button>
            <button type="button" className="is-text" onClick={() => setDetail(true)}>
              Escolher
            </button>
          </>
        )}
      </div>
    </section>
  );
}
