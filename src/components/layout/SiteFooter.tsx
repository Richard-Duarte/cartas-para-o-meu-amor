"use client";

import { Link, useRouterState } from "@tanstack/react-router";
import { openConsent } from "@/lib/consent";
import { CONTACT_EMAIL, EMPRESA } from "@/lib/empresa";
import { LogoMark } from "@/components/layout/LogoMark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-row">
        <Link to="/" className="site-footer-brand">
          <LogoMark className="h-9 w-10" />
          <span>Carta para o meu amor</span>
        </Link>
        <nav className="site-footer-nav" aria-label="Informações">
          <Link to="/" hash="app">
            Baixe o app
          </Link>
          <Link to="/termos">Termos de Uso</Link>
          <Link to="/privacidade">Privacidade</Link>
          <Link to="/cookies">Cookies</Link>
          <Link to="/creditos">Créditos</Link>
          <button type="button" onClick={openConsent}>
            Preferências de cookies
          </button>
          <a href="mailto:contato.cartaparaomeuamor@gmail.com">Contato</a>
        </nav>
      </div>
      <p className="site-footer-note">Papel, selo e um bicho a caminho.</p>
      {EMPRESA.nome || EMPRESA.documento ? (
        <p className="site-footer-empresa">
          {[EMPRESA.nome, EMPRESA.documento, EMPRESA.endereco, CONTACT_EMAIL].filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </footer>
  );
}

/** Rodapé em todas as páginas (o painel /admin tem layout próprio). */
export function GlobalFooter() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (path.startsWith("/admin")) return null;
  return <SiteFooter />;
}
