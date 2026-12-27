import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";

export { CONTACT_EMAIL } from "@/lib/empresa";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader titulo={title} />
      <main className="legal-page">
        <h1>{title}</h1>
        <p className="legal-updated">Atualizado em {updated}</p>
        {children}
      </main>
    </>
  );
}
