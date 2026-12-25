# Publicar o site na Netlify

Guia para o dono do site. Os nomes entre aspas são os botões da Netlify, que está em inglês.

## Como funciona

- O site oficial é uma cópia pronta do branch `main`. Quando a `main` muda, a Netlify monta uma versão nova e a coloca no ar sozinha.
- **Se algo der errado na montagem, o site antigo continua no ar.** Ninguém vê página quebrada.
- Antes de trocar, a montagem atualiza o banco e confere se ele ficou em dia. Se o banco não respondeu, ela para.

## Antes de publicar: as configurações

Ficam em "Project configuration" → "Environment variables". São os segredos e ajustes que não podem estar no código.

**Novas nesta versão (ainda não existem lá):**

| Nome | O que faz | Precisa? |
|---|---|---|
| `ADMIN_PASSWORD` | Senha do painel `/admin` (usuário `admin`). Mínimo de 10 letras. | Sim, se você entra no painel por senha. A senha antiga deixou de valer. |
| `VITE_EMPRESA_NOME`, `VITE_EMPRESA_DOCUMENTO`, `VITE_EMPRESA_ENDERECO` | Nome, CNPJ ou CPF e endereço de quem vende, no rodapé. A lei do comércio pela internet pede. | Recomendado |
| `VITE_ENCARREGADO_NOME` | Quem responde pelos dados pessoais, na página de privacidade. | Recomendado |

**Sem estas o site não funciona (já devem estar lá):**

| Nome | O que faz |
|---|---|
| `DATABASE_URL` | Endereço do banco, onde ficam contas e cartas. |
| `BETTER_AUTH_URL` | O endereço do site, com `https://`. Sem ela ninguém entra na conta. |
| `BETTER_AUTH_SECRET` | Protege o login. Se mudar, todo mundo precisa entrar de novo. |

**Cobrança:**

| Nome | O que faz |
|---|---|
| `PAYMENTS_MODE` | Com `mercadopago`, cobra de verdade. Vazia, as cartas saem **sem cobrar**. |
| `MERCADOPAGO_ACCESS_TOKEN` | Chave secreta do Mercado Pago. |
| `VITE_MERCADOPAGO_PUBLIC_KEY` | Chave pública. Sem ela o cartão não abre. |
| `MERCADOPAGO_WEBHOOK_SECRET` | Confere se o aviso de pagamento veio mesmo do Mercado Pago. |
| `PAYMENT_BYPASS_EMAILS` | Seus e-mails de teste: pagam R$ 1,00 e podem avançar sem pagar. |
| `MERCADOPAGO_NOTIFICATION_URL` | Só se o aviso de pagamento tiver que ir para outro endereço. |

**Entrar com Google e painel:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `ADMIN_EMAILS` (e-mails que abrem o painel pelo Google).

**Avisos de carta:** `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e `EVOLUTION_INSTANCE` (WhatsApp); `RESEND_API_KEY` e `MAIL_FROM` (e-mail). Sem elas o aviso não sai, mas o site funciona.

**Anúncios:** `VITE_META_PIXEL_ID`, `META_CAPI_TOKEN`, `VITE_TIKTOK_PIXEL_ID` e `TIKTOK_EVENTS_TOKEN`. Só para testar: `META_TEST_EVENT_CODE` e `TIKTOK_TEST_EVENT_CODE`. `META_PIXEL_ID` e `TIKTOK_PIXEL_ID` fazem o mesmo que as que começam com `VITE_`.

**Quase nunca precisa mexer:** `VITE_SITE_URL`, `VITE_SITE_ORIGIN`, `SITE_URL` (trocam o endereço usado nos links), `VITE_ANONYMOUS_MODE` (carta anônima), `VITE_PUBLIC_TRACKING` (acompanhar sem conta), `VITE_AUTH_ENABLED` (não pode ser `false`), `VITE_STUN_URLS`, `DB_SESSION_POOLER` e `MIGRATE_PREVIEW`.

Três cuidados:

- Ao criar uma variável, deixe "All scopes" e o mesmo valor para todos os contextos. Uma mudança só vale **depois de publicar de novo** ("Deploys" → "Trigger deploy").
- As que começam com `VITE_` aparecem no site: nunca ponha segredo nelas.
- Se marcar "Contains secret values", confira se "Builds" e "Functions" continuam escolhidos.

## Como conferir que publicou

1. Na Netlify, em "Deploys", a primeira linha mostra **"Published"** com a hora de agora. "Failed" quer dizer que o site antigo continua no ar.
2. Quem cuida do código roda o conferidor, que só olha e não mexe em nada:
   ```
   node scripts/confere-publicado.mjs https://cartaparaomeuamor.com.br
   ```
   Ele testa as páginas, o banco, a barreira contra cópia, o som e a versão no ar, e termina com "Tudo certo" ou com a lista do que falhou.

## Os primeiros 10 minutos no site oficial

Use o celular. Se aparecer a versão antiga, feche a aba (ou o aplicativo) e abra de novo.

1. **Página inicial:** os bichos aparecem inteiros e andando, a letra abre bonita e nada fica em branco.
2. **Entrar com o Google.** É o teste mais importante.
3. **Painel:** abra `/admin` e entre **uma vez com a senha nova**. Esse primeiro login apaga a senha antiga do banco. Confira os preços.
4. **Escrever:** escolha papel, envelope e bicho, ponha uma foto sua e, se quiser, música ou recado de voz.
5. **Pagar:** com o e-mail de teste, faça um PIX de R$ 1,00 até o fim.
6. **WhatsApp:** mande o link da carta para você. Tem que aparecer a imagem, e o link tem que abrir.
7. **Quem recebe:** abra o link em outro aparelho, sem entrar na conta. Antes da hora a carta fica fechada e o bicho anda no mapa. Depois, a foto e o som abrem.
8. **Cartas antigas:** abra uma que já existia.
9. **No dia seguinte, depois do meio-dia:** em "Logs & metrics" → "Functions" → `cron-notices`, veja se rodou sem erro. É ele que manda os avisos do dia.

## Como voltar para a versão antiga

**Em um clique (na hora):** "Deploys" → clique na última linha "Published" **antes** da nova → **"Publish deploy"**. Depois clique em "Lock to stop auto publishing", senão a próxima mudança no código põe a versão nova no ar de novo. Para liberar: "Unlock to start auto publishing".

**Pelo branch guardado (se o deploy antigo não estiver mais na lista):** "Project configuration" → "Build & deploy" → "Branches and deploy contexts" → troque "Production branch" de `main` para `versao-antiga-oficial` e publique. Para voltar ao normal, ponha `main`.

O banco não precisa voltar: a versão antiga funciona com ele do jeito que fica, inclusive com as cartas novas. Mas volte só em emergência e por pouco tempo, porque a antiga não tem as proteções novas do painel e das cartas. Na antiga também não aparecem gato, cachorro, fotos do carrossel, música e voz das cartas feitas na nova; eles reaparecem quando a nova voltar.

## O que muda no banco

A montagem faz isto sozinha, uma vez, e **nada das suas cartas e contas é apagado**:

- entram o gato, o cachorro e 14 papéis, e as velocidades que você nunca mexeu são atualizadas (as que você mudou no painel ficam como estão);
- as cartas ganham lugar para envelope, selo, efeito, música e vídeo de fotos;
- as sessões abertas do painel são encerradas: é só entrar de novo.

**Fotos e áudios** ficam no "Blobs" da Netlify (menu "Blobs", loja `midia`), para não encher o banco. Se ele falhar na hora do envio, o arquivo vai para o banco e a pessoa não percebe. **Não apague essa loja nem o projeto na Netlify: as fotos e vozes das cartas estão lá.**

## Se a montagem falhar

Abra o deploy "Failed" e procure `PAREI A PUBLICAÇÃO` no texto. A frase diz o motivo:

| O que diz | O que fazer |
|---|---|
| `falta DATABASE_URL no build` | Na variável `DATABASE_URL`, marque também "Builds". |
| `o banco não respondeu` | Veja se o banco está ligado, espere um pouco e clique em "Retry deploy". |
| `faltou aplicar no banco` | Clique em "Retry deploy". Se repetir, mande o texto para quem cuida do código. |

Erro em `[migrate]`: a mudança do banco é desfeita inteira, não fica pela metade. Se duas montagens rodaram juntas, basta "Retry deploy".

## A barreira contra cópia

- Robôs de inteligência artificial e programas que copiam sites recebem "não autorizado" nas páginas, nos desenhos, nos bichos 3D e no código.
- Outro site não consegue usar os nossos desenhos, sons e bichos direto do nosso endereço.
- WhatsApp, Facebook, Google, TikTok e as pessoas entram normalmente.
- **O limite dela:** tudo que aparece na tela foi parar no aparelho de quem abriu. Um robô que finge ser uma pessoa, ou alguém copiando à mão, ainda consegue. Contra isso vale a lei: guarde provas da autoria e veja `docs/juridico.md`.
- Custo: visita de gente não gasta nada. Só a tentativa barrada conta como uma chamada.

## Para quem cuida do código

- Cabeçalhos e cache: `CABECALHOS` em `vite.config.ts`. Lista de robôs e pastas protegidas: `src/lib/robos.mjs`. Pasta nova em `public/` precisa entrar em `PASTAS_ARTE`, e o `npm test` avisa.
- Barreira: `src/start.ts` cuida das páginas e `netlify/edge-functions/` dos arquivos. A condição `header` decide antes de chamar a função.
- `letter_media.bytes` nulo = o conteúdo está no Blobs, com o mesmo id (`src/lib/server/arquivo.server.ts`).
- Limite da Netlify por envio: 6 MB já codificados, uns 4,5 MB de arquivo. As fotos vão até 900 KB e os áudios até 3,6 MB (`src/lib/midia.ts`).
- Prévia (branch ou pull request) não mexe no banco nem roda a conferência.
- Voltar pelo git, sem forçar: `git restore --source=versao-antiga-oficial --staged --worktree :/`, commit e push na `main`.
