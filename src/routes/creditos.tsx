import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { LegalPage } from "@/components/legal/LegalPage";
import { shareMeta } from "@/lib/share-meta";
import { TRILHAS } from "@/lib/trilhas";

const TITLE = "Créditos · Carta para o meu amor";
const DESCRIPTION = "De onde vêm as músicas, os instrumentos e as partituras das trilhas da casa, com as licenças.";

export const Route = createFileRoute("/creditos")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: TITLE, description: DESCRIPTION, path: "/creditos" }),
    ],
  }),
  component: CreditosPage,
});

const Fora = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);
const BY3 = <Fora href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</Fora>;

/** Obrigatória pelas licenças CC BY. O texto vem de docs/trilhas.md: mudou lá, mude aqui. */
function CreditosPage() {
  return (
    <LegalPage title="Créditos" updated="27 de dezembro de 2026">
      <h2>Músicas</h2>
      <p>As trilhas da casa são interpretações e composições próprias, feitas com estes instrumentos e partituras, adaptados por nós:</p>
      <ul>
        <li>
          <strong>Piano:</strong> <Fora href="https://github.com/sfzinstruments/SalamanderGrandPiano">Salamander Grand Piano</Fora>, de Alexander Holm, licença {BY3}.
        </li>
        <li>
          <strong>Violão:</strong> <Fora href="https://github.com/nbrosowsky/tonejs-instruments">tonejs-instruments</Fora>, de Nicholaus Brosowsky, com amostras da Universidade de Iowa,
          licença {BY3}.
        </li>
        <li>
          <strong>Partitura do Noturno op. 9 nº 2:</strong> First Editions of Fryderyk Chopin's Music; Copyright 2017-2021 The Fryderyk Chopin Institute (
          <Fora href="https://nifc.pl">nifc.pl</Fora>); <Fora href="https://chopinscores.org">chopinscores.org</Fora>;{" "}
          <Fora href="https://github.com/pl-wnifc/humdrum-chopin-first-editions">humdrum-chopin-first-editions</Fora>; licença{" "}
          <Fora href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Fora>. Usamos um trecho.
        </li>
        <li>
          <strong>Cordas, flauta, harpa e percussão:</strong> VSCO 2 Community Edition e VCSL, da Versilian Studios (CC0). Escovinhas: FluidR3 GM, de Frank Wen (MIT).
        </li>
        <li>
          <strong>Outras partituras:</strong> Mutopia Project e OpenScore Lieder Corpus (CC0).
        </li>
      </ul>
      <h2>Música por música</h2>
      <ul>
        {TRILHAS.map((t) => (
          <li key={t.id}>{t.credito}</li>
        ))}
      </ul>
    </LegalPage>
  );
}
