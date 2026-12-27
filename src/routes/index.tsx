import { createFileRoute, Link } from "@tanstack/react-router";
import { AnonymousSection } from "@/components/home/AnonymousSection";
import { InstallAppSection } from "@/components/home/InstallAppSection";
import { JornadaCeuTerra } from "@/components/home/JornadaCeuTerra";
import { MessengerShowcase } from "@/components/home/MessengerShowcase";
import { Perguntas } from "@/components/home/Perguntas";
import { StickyWriteCta } from "@/components/home/StickyWriteCta";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ClotheslineSection } from "@/components/letters/ClotheslineGallery";
import { AmorPromoBanner } from "@/components/promo/AmorPromo";
import { ANONYMOUS_MODE } from "@/lib/anonymous-mode";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [
      { rel: "preload", as: "image", href: "/jornada/inicio-d.webp", media: "(min-aspect-ratio: 1001/1000)", fetchPriority: "high" },
      { rel: "preload", as: "image", href: "/jornada/inicio-m.webp", media: "(max-aspect-ratio: 1/1)", fetchPriority: "high" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <div className="home-jornada min-h-dvh">
      <SiteHeader className="is-ghost" />
      <main>
        <JornadaCeuTerra />
        <div className="depois-da-viagem">
          <AmorPromoBanner />
          <div id="mensageiros">
            <MessengerShowcase />
          </div>
          <ClotheslineSection className="border-y border-line bg-paper/50" />
          {ANONYMOUS_MODE ? <AnonymousSection /> : null}
          <Perguntas />
          <InstallAppSection />
          <section className="closing-cta">
            <h2>
              A saudade tem endereço.
              <br />A carta também.
            </h2>
            <p>Escreva hoje. Escolha o bicho. Deixe o mapa contar o resto.</p>
            <Link to="/escrever" className="closing-cta-btn">
              Escrever minha carta
            </Link>
          </section>
        </div>
      </main>
      <StickyWriteCta />
    </div>
  );
}
