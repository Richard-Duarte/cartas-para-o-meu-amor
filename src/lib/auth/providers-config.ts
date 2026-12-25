import { createServerFn } from "@tanstack/react-start";

/** Quais logins diretos (Google / X) estão configurados no servidor. */
export const directAuthProviders = createServerFn({ method: "GET" }).handler(async () => {
  const { directProviders } = await import("./direct-providers.server");
  return directProviders;
});

/** Sem o envio de e-mail configurado, a tela não promete um link que nunca chega. */
export const emailDeSenhaPronto = createServerFn({ method: "GET" }).handler(async () => {
  const e = process.env;
  return import.meta.env.DEV || Boolean(e.RESEND_API_KEY?.trim() && e.MAIL_FROM?.trim());
});
