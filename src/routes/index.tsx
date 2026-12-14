import { createFileRoute, Link } from "@tanstack/react-router";
import { AnonymousSection } from "@/components/home/AnonymousSection";
import { CinematicHero } from "@/components/home/CinematicHero";
import { InstallAppSection } from "@/components/home/InstallAppSection";
import { MessengerMarquee } from "@/components/home/MessengerMarquee";
import { MessengerShowcase } from "@/components/home/MessengerShowcase";
import { RitualSteps } from "@/components/home/RitualSteps";
import { StickyWriteCta } from "@/components/home/StickyWriteCta";
import { StoryFilm } from "@/components/home/StoryFilm";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ChristmasBanner } from "@/components/christmas/ChristmasTheme";
import { AmorPromoBanner } from "@/components/promo/AmorPromo";
import { ClotheslineSection } from "@/components/letters/ClotheslineGallery";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <div className="min-h-dvh">
      <div className="home-top">
        <SiteHeader className="is-ghost" />
        <CinematicHero />
      </div>
      <main>
        <ChristmasBanner variant="home" />
        <AmorPromoBanner />
        {/* Primeiro o "como funciona", logo depois do vídeo de abertura. */}
        <RitualSteps />
        <MessengerMarquee />
        <StoryFilm />
        <div id="mensageiros">
          <MessengerShowcase />
        </div>
        <AnonymousSection />
        <ClotheslineSection className="border-y border-line bg-paper/50" />
        <InstallAppSection />
        <section className="closing-cta">
          <p className="section-kicker">Agora</p>
          <h2>A saudade tem endereço. A carta também.</h2>
          <p>
            Escreva hoje. Escolha o bicho. Deixe o mapa contar o resto — até pousar
            nas mãos certas.
          </p>
          <Link to="/escrever" className="closing-cta-btn">
            Escrever uma carta
          </Link>
        </section>
      </main>
      <StickyWriteCta />
    </div>
  );
}
