"use client";

import { ChristmasHat, ChristmasLights } from "@/components/christmas/ChristmasTheme";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { CHRISTMAS_COPY, isChristmasTheme } from "@/lib/christmas";

export function CinematicHero() {
  const christmas = isChristmasTheme();
  return (
    <div className={christmas ? "cinematic-hero is-christmas" : "cinematic-hero"}>
      <video
        className="cinematic-hero-video"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster="/media/fundo-poster.jpg"
        aria-hidden="true"
      >
        <source src="/media/fundo.mp4" type="video/mp4" />
      </video>
      <div className="cinematic-hero-shade" />
      <div className="cinematic-hero-grain" />
      <ChristmasLights />
      <div className="cinematic-hero-copy">
        <p className="cinematic-kicker">O correio mais lento. O recado mais certo.</p>
        {christmas ? (
          <p className="cinematic-xmas">
            {CHRISTMAS_COPY.headline} <span aria-hidden="true">🎄</span>
          </p>
        ) : null}
        <h1 className="env-title cinematic-title">
          {christmas ? (
            <>
              <span className="xmas-title-c">
                <ChristmasHat />C
              </span>
              {"arta para o meu amor"}
            </>
          ) : (
            "Carta para o meu amor"
          )}
        </h1>
        <p className="cinematic-lede">
          Há quem mande mensagem. Você manda alguém — pombo, jegue, tartaruga ou avião —
          até o endereço do coração.
        </p>
        <div className="cinematic-actions">
          <MagneticButton to="/escrever">Escrever uma carta</MagneticButton>
          <MagneticButton to="/acompanhar" variant="paper">
            Acompanhar no mapa
          </MagneticButton>
        </div>
      </div>
    </div>
  );
}
