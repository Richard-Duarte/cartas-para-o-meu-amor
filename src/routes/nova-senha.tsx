import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { authClient } from "@/lib/auth/client";

export const Route = createFileRoute("/nova-senha")({
  validateSearch: (s: Record<string, unknown>): { token?: string } => (typeof s.token === "string" && s.token ? { token: s.token.slice(0, 200) } : {}),
  head: () => ({ meta: [{ title: "Criar uma senha nova" }, { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }] }),
  component: NovaSenha,
});

/** Chega pelo link do e-mail de "Esqueci minha senha". */
function NovaSenha() {
  const { token } = Route.useSearch();
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [vencido, setVencido] = useState(!token);

  async function salvar() {
    if (!token) return;
    setBusy(true);
    setErro("");
    const { error } = await authClient.resetPassword({ newPassword: senha, token });
    setBusy(false);
    if (!error) setPronto(true);
    else if (/token/i.test(`${error.code} ${error.message}`)) setVencido(true);
    else setErro("Não deu para salvar a senha agora. Tente de novo.");
  }

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto grid max-w-md gap-6 px-5 py-16">
        <h1 className="font-logo text-4xl italic sm:text-5xl">
          {pronto ? "Senha trocada." : vencido ? "Este link venceu." : "Crie uma senha nova."}
        </h1>
        {pronto || vencido ? (
          <>
            <p className="text-muted">{pronto ? "Entre com ela para ver as suas cartas." : "Ele vale por 1 hora e só uma vez. Peça outro na tela de entrar."}</p>
            <Link to="/login" className="pay-submit nao-achou-acao">
              {pronto ? "Entrar" : "Pedir outro link"}
            </Link>
          </>
        ) : (
          <form
            className="pay-card-form"
            onSubmit={(e) => {
              e.preventDefault();
              void salvar();
            }}
          >
            <label>
              Senha nova (8 letras ou números, no mínimo)
              <input type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={senha} onChange={(e) => setSenha(e.target.value)} />
            </label>
            {erro ? (
              <p role="alert" className="text-sm text-rose">
                {erro}
              </p>
            ) : null}
            <button type="submit" className="pay-submit" disabled={busy}>
              {busy ? "Salvando…" : "Salvar a senha"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
