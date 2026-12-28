import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { authClient, authEnabled } from "@/lib/auth/client";
import { SocialSignInButtons } from "@/components/auth/SocialButtons";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { emailDeSenhaPronto } from "@/lib/auth/providers-config";
import { CONTACT_EMAIL } from "@/lib/empresa";
import { queueEvent } from "@/lib/tracking";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): { next?: string; error?: string } => {
    const out: { next?: string; error?: string } = {};
    if (typeof s.next === "string" && s.next.startsWith("/") && !s.next.startsWith("//")) out.next = s.next;
    if (typeof s.error === "string" && s.error) out.error = s.error.slice(0, 60);
    return out;
  },
  component: Login,
});

function authErrorPt(message?: string | null) {
  const raw = (message ?? "").toLowerCase();
  if (!raw) return null;
  if (raw.includes("invalid email or password") || raw.includes("invalid_email")) {
    return "E-mail ou senha não conferem.";
  }
  if (raw.includes("user already exists") || raw.includes("already exists")) {
    return "Esse e-mail já tem conta. Entre com a senha.";
  }
  if (raw.includes("invalid origin") || raw.includes("invalid redirect")) {
    return "O login não voltou para este endereço. Tente de novo nesta mesma página.";
  }
  return message;
}

function Login() {
  const { next, error: oauthError } = Route.useSearch();
  const after = next || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState(() =>
    oauthError
      ? /state/i.test(oauthError)
        ? "O login com o Google não terminou (a página de retorno abriu em outra aba ou app). Toque em “Continuar com Google” de novo nesta mesma tela."
        : "O login com o Google não terminou. Tente de novo."
      : "",
  );
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);

  /** A resposta é a mesma com ou sem conta: ninguém descobre por aqui quem usa o site. */
  async function onForgot() {
    if (!emailRef.current?.reportValidity()) return;
    setBusy(true);
    setError("");
    setAviso("");
    if (!(await emailDeSenhaPronto().catch(() => true))) {
      setBusy(false);
      setError(`A troca de senha por e-mail está fora do ar. Escreva para ${CONTACT_EMAIL}.`);
      return;
    }
    const { error: err } = await authClient.requestPasswordReset({ email, redirectTo: "/nova-senha" });
    setBusy(false);
    if (err) setError(err.status === 429 ? "Muitos pedidos seguidos. Espere um minuto e tente de novo." : "Não deu para pedir agora. Tente de novo.");
    else setAviso(`Se ${email} tem conta, o link para criar uma senha nova chega em alguns minutos. Olhe também o spam.`);
  }
  const formRef = useRef<HTMLFormElement>(null);
  // Voltou com erro do Google mas a sessão já existe (ex.: o callback chegou duas
  // vezes e só o 2º falhou): o login deu certo, então segue em frente.
  const { user: sessionUser } = useCurrentUserState();
  useEffect(() => {
    if (oauthError && sessionUser) window.location.replace(after);
  }, [oauthError, sessionUser, after]);

  async function onEmail(next: "in" | "up") {
    if (!formRef.current?.reportValidity()) return;
    setMode(next);
    setBusy(true);
    setError("");
    const { error: err } =
      next === "up"
        ? await authClient.signUp.email({ email, password, name: email.split("@")[0] })
        : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (err) setError(authErrorPt(err.message) ?? "Não foi possível entrar");
    else {
      // Cadastro novo por e-mail: o evento sai na próxima página (o redirect cortaria o envio).
      if (next === "up") queueEvent("CompleteRegistration", { method: "email" });
      window.location.href = after;
    }
  }

  return (
    <div className="min-h-dvh">
      <SiteHeader fecha titulo="Entrar" />
      <main className="mx-auto grid max-w-md gap-6 px-5 pb-16 pt-8 sm:py-16">
        <p className="text-xs uppercase tracking-widest text-rose">Conta</p>
        <h1 className="font-logo text-4xl italic sm:text-5xl">Entre para lacrar a carta.</h1>
        <p className="text-muted">
          As cartas que você envia e recebe ficam guardadas na sua conta.
        </p>
        {authEnabled ? (
          <>
            <SocialSignInButtons
              callbackURL={after}
              onError={(message) => setError(message)}
            />
            <p className="text-center text-xs uppercase tracking-widest text-muted">ou e-mail</p>
            <form
              ref={formRef}
              className="pay-card-form"
              onSubmit={(e) => {
                e.preventDefault();
                void onEmail("in");
              }}
            >
              <label>
                E-mail
                <input
                  ref={emailRef}
                  type="email"
                  name="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              <label>
                Senha (8 caracteres ou mais)
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  enterKeyHint="go"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </label>
              <button type="button" className="login-forgot" disabled={busy} onClick={() => void onForgot()}>
                Esqueci minha senha
              </button>
              {error ? <p role="alert" className="text-sm text-rose">{error}</p> : null}
              {aviso ? (
                <p role="status" className="login-aviso">
                  {aviso} Não chegou? Escreva para <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
                </p>
              ) : null}
              <button type="submit" className="pay-submit" disabled={busy}>
                {busy && mode === "in" ? "Entrando…" : "Entrar"}
              </button>
              <button
                type="button"
                className="login-create"
                disabled={busy}
                onClick={() => void onEmail("up")}
              >
                {busy && mode === "up" ? "Criando…" : "Criar conta"}
              </button>
              <p className="login-legal">
                Ao criar a conta ou entrar com o Google, você confirma que tem 18 anos ou mais (ou autorização do
                responsável) e aceita os <Link to="/termos">Termos de Uso</Link>. Seus dados seguem a{" "}
                <Link to="/privacidade">Política de Privacidade</Link>.
              </p>
            </form>
          </>
        ) : (
          <p className="text-muted">Entrar ainda não está ligado neste preview.</p>
        )}
        <Link to="/" className="hidden min-h-11 items-center text-sm text-muted underline-offset-4 hover:underline md:inline-flex">
          Voltar ao início
        </Link>
      </main>
    </div>
  );
}
