# Pagamentos: Mercado Pago (Checkout Bricks)

**Por que Payment Brick:** o PIX e o cartão ficam dentro do `/pagar`, sem redirecionamento, com cara de app no celular. O Brick só tokeniza o cartão (a parte PCI fica com o MP); quem cria o pagamento, com o valor **calculado no servidor**, é o nosso backend.

## Modo
- `PAYMENTS_MODE=test` (ou vazio): o fluxo antigo, sem cobrança.
- `PAYMENTS_MODE=mercadopago` + `MERCADOPAGO_ACCESS_TOKEN`: PIX e cartão reais para todo mundo.
- `PAYMENT_BYPASS_EMAILS=richard.duarte.silva@gmail.com`: só essas contas veem "Avançar sem pagamento (teste)".
  - O servidor confere o e-mail do usuário logado e só libera se o e-mail for verificado ou vier de login Google/X, para ninguém criar uma conta com e-mail/senha usando o e-mail do dono.
  - O `checkoutLetter` confere o e-mail da sessão **no servidor**. Os demais recebem "Pagamento necessário".
  - Envio por bypass grava `paid_brl=0` e `method=bypass`, sem comissão de afiliado e **sem Purchase**.

## Variáveis
| Variável | Lado | Formato |
|---|---|---|
| `PAYMENTS_MODE` | servidor (runtime / Functions) | exatamente `mercadopago` para PIX e cartão. Qualquer outro valor, ou vazio, deixa o modo teste. |
| `MERCADOPAGO_ACCESS_TOKEN` | servidor (sensível, runtime / Functions) | Access token de **produção** (`APP_USR-…` longo, com um miolo de 32 hex). Não é a chave pública. Sem ele o modo cai para teste. |
| `MERCADOPAGO_PUBLIC_KEY` | servidor (runtime / Functions). É pública, mas o Brick só a recebe depois que o servidor confirma o formato. | Chave pública de **produção**: `APP_USR-` + UUID (`APP_USR-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`). Teste: `TEST-` + UUID. Não cole o access token aqui. |
| `VITE_MERCADOPAGO_PUBLIC_KEY` | opcional. Se existir no runtime, serve de reserva da anterior. No build do Vite ela entra no JavaScript; na Netlify isso só acontece com a variável no escopo **Builds**. | O mesmo valor da chave pública. |
| `MERCADOPAGO_WEBHOOK_SECRET` | servidor (sensível): a assinatura secreta do webhook no painel. Opcional: com ela o webhook exige `x-signature` válido; sem ela aceita a notificação, mas sempre reconsulta o pagamento na API do MP e confia só nesse status. | A "assinatura secreta" copiada do painel, sem aspas. |
| `MERCADOPAGO_NOTIFICATION_URL` | servidor (opcional) | `https://…`. Vazio usa `https://cartaparaomeuamor.com.br/api/mercadopago/webhook`. Se apontar para `cartas-para-o-meu-amor.vercel.app`, o código troca pelo domínio principal (esse host responde 402, deploy desligado). |
| `PAYMENT_BYPASS_EMAILS` | servidor | e-mails separados por vírgula. Veem "Avançar sem pagamento (teste)" e, se passarem pelo Brick, pagam R$ 1,00. Não é envio ilimitado. |
| `MERCADOPAGO_CLIENT_ID` / `MERCADOPAGO_CLIENT_SECRET` | servidor; o código não usa hoje | — |

O checkout **não usa URL de retorno** (`back_urls` / `auto_return`). O Brick fica dentro de `/pagar`: cartão aprova na hora, PIX mostra o QR e o navegador consulta o status. O aviso de "pago" chega pelo webhook.

## Envios ilimitados gratuitos

Coluna `profiles.unlimited_free` (migração `0016_unlimited_free.sql`). Só o admin muda, no painel **Usuários**: o botão **Ativar envios grátis** / **Desativar envios grátis** (também na ficha da conta). A lista mostra o selo **Envios grátis**.

Quem está ligado envia sem PIX, sem cartão, sem o cupom AMOR e sem comissão de afiliado. O servidor zera o valor (`method=ilimitado`). Desligar no painel volta a cobrar, inclusive nas contas do dono: o login não liga de novo sozinho. Esse envio não entra na receita do painel e não dispara Purchase, InitiateCheckout nem AddPaymentInfo.

Já nascem ligadas (a migração, uma vez, e conta nova com o mesmo e-mail ou nome):

- `richard.duarte.silva@gmail.com`
- `contato.cartaparaomeuamor@gmail.com`
- nome exato `Richard Duarte` ou `richard.duarte.silva`

Para outra pessoa: abra a conta no painel e clique em **Ativar envios grátis**. Não há variável de ambiente que force o benefício por cima do painel.

## Fluxo
1. `startPayment`:
   - recalcula o total (mensageiro, papel, anônima, data, cupom e crédito) e recusa se for diferente do que a tela mostrou;
   - confere resposta e data marcada antes de cobrar;
   - grava `payment_intents` com o rascunho e um id de carta reservado;
   - chama `POST /v1/payments` com `X-Idempotency-Key` e `external_reference` = id do intent.
2. **Cartão aprovado:** a carta nasce na hora.
3. **PIX:** a tela mostra o QR e o copia-e-cola e consulta `paymentStatus` a cada 3s. O webhook também libera.
4. **Aprovado:** `applyPayment` confere a referência, o BRL e o valor. Depois chama `placeLetter(..., { letterId })`, que é idempotente: `insert … on conflict do nothing`, e a 2ª vez não repete efeitos. Na 1ª vez (`placed_at`), gasta o crédito e manda o Purchase server-side.
5. A carta só existe, e só parte, **depois** de aprovado: `depart_at` é calculado na aprovação.

**Banco:** `migrations/0011_payments.sql` cria só `payment_intents`. `letters` e `orders` não mudam.

## Webhook
- **URL:** `https://cartaparaomeuamor.com.br/api/mercadopago/webhook` (evento **Pagamentos**).
- O host antigo `https://cartas-para-o-meu-amor.vercel.app/api/mercadopago/webhook` responde **402 DEPLOYMENT_DISABLED**. Se o painel do Mercado Pago ainda aponta para lá, troque para o domínio principal. Cada pagamento também manda `notification_url` para o domínio principal.
- **Onde cadastrar:** Mercado Pago → Suas integrações → app de produção → Webhooks → evento "Pagamentos". Copie a assinatura secreta para `MERCADOPAGO_WEBHOOK_SECRET` (escopo Functions na Netlify).
- **www** redireciona para o apex. O webhook tem de ser o apex, sem redirect.
- **Validação:** `HMAC-SHA256(secret, "id:<data.id>;request-id:<x-request-id>;ts:<ts>;")` comparado com o `v1`. Depois o servidor busca o pagamento na API e não confia no corpo.
- Cada pagamento também leva `notification_url = <SITE_URL>/api/mercadopago/webhook` (padrão `https://cartaparaomeuamor.com.br`; troque por `MERCADOPAGO_NOTIFICATION_URL`).

## Testar com credenciais de teste
1. Num Preview, configure `PAYMENTS_MODE=mercadopago`, `MERCADOPAGO_ACCESS_TOKEN=TEST-…` (o token longo) e `MERCADOPAGO_PUBLIC_KEY=TEST-` + UUID, no escopo **Functions**, e faça o redeploy. `VITE_MERCADOPAGO_PUBLIC_KEY` só é necessária se quiser a chave também no JavaScript do build (escopo Builds).
2. Cartões de teste: Mastercard `5031 4332 1540 6351`, CVV `123`, validade `11/30`, CPF `12345678909`. O nome do titular define o resultado: `APRO` aprova e `OTHE` recusa.
3. **PIX de teste:** fica `pending`; aprove pelo painel com um usuário de teste.
