# Colocar à venda

O que só o dono do projeto pode fazer, na ordem. O código já lê tudo isto; nada precisa ser programado.

## 1. Hospedagem

O projeto publica na **Netlify** (`netlify.toml`) ou na **Vercel** (`vercel.json`). Escolha uma, ligue o repositório e use a branch `main`. O comando é `npm run build`, com Node 24.

O aviso diário das cartas já está agendado nos dois lugares (meio-dia de Brasília).

## 2. Banco de dados

Um Postgres (Supabase, Neon ou outro) em `DATABASE_URL`. Na publicação, `npm run build` roda sozinho as migrações que faltam. Esta versão traz quatro novas:

| Migração | O que faz |
|---|---|
| `0016` | gato frajola, Spitz Alemão e velocidades revistas |
| `0017` | papéis, envelopes e efeitos novos |
| `0018` | sessões do painel (**quem estiver no painel entra de novo**) |
| `0019` | música, recado de voz, carrossel e vídeo de fotos |
| `0020` | o Spitz Alemão passa a se chamar Valentino |

**Fotos e áudios das cartas ficam no banco.** Acompanhe o espaço usado: uma carta com vídeo de 20 fotos e áudio próprio pode passar de 15 MB.

## 3. Variáveis

| Para quê | Variáveis | Sem elas |
|---|---|---|
| Entrar na conta | `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | o login com Google não funciona no seu domínio ([auth.md](auth.md)) |
| Receber pagamento | `PAYMENTS_MODE=mercadopago`, `MERCADOPAGO_ACCESS_TOKEN`, `VITE_MERCADOPAGO_PUBLIC_KEY`, `MERCADOPAGO_WEBHOOK_SECRET` | **nada é cobrado**: o site fica no modo de teste ([pagamentos.md](pagamentos.md)) |
| Avisar por e-mail | `RESEND_API_KEY`, `MAIL_FROM` | ninguém recebe o aviso de chegada por e-mail |
| Avisar por WhatsApp | `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE` | sem aviso por WhatsApp; carta anônima continua "Em breve" |
| Endereço do site | `VITE_SITE_URL` | vale `https://cartaparaomeuamor.com.br` ([dominio.md](dominio.md)) |
| Quem vende | `VITE_EMPRESA_NOME`, `VITE_EMPRESA_DOCUMENTO`, `VITE_EMPRESA_ENDERECO`, `VITE_ENCARREGADO_NOME` | o rodapé não mostra os dados que a lei pede ([juridico.md](juridico.md)) |
| Medir anúncios | `VITE_META_PIXEL_ID`, `META_CAPI_TOKEN`, `VITE_TIKTOK_PIXEL_ID`, `TIKTOK_EVENTS_TOKEN` | sem medição ([tracking.md](tracking.md)) |

## 4. Preços

Confira antes de abrir. Os que entraram nesta versão são **sugestões**: gato R$ 7,90, Valentino R$ 8,90, música R$ 2,00 e vídeo de fotos R$ 19,90. Recado de voz e carrossel saem de graça. Mudam no painel do administrador ou no banco ([precos-e-cupom-amor.md](precos-e-cupom-amor.md)).

## 5. Contratos de terceiros

- **Mapa:** no mapa da viagem, as ruas vêm do OpenFreeMap (dados do OpenStreetMap) e o relevo, do Terrain Tiles. A Esri fica de reserva quando eles falham e ainda desenha o mapa do pino e os mapas simples. Os endereços vêm do Nominatim (OpenStreetMap). Esri e Nominatim têm regras para uso comercial e de volume. Confirme um plano ou troque o fornecedor em `src/components/delivery/liveMap.js`, `src/components/delivery/StaticRouteMap.tsx`, `src/components/delivery/MapOnlyFallback.tsx` e `src/lib/address.ts`.
- **CEP:** ViaCEP, gratuito e sem garantia de disponibilidade.
- **Jurídico:** a lista para o advogado está em [juridico.md](juridico.md).

## 6. Antes de anunciar

1. Faça uma compra de verdade, de valor baixo, com PIX e outra com cartão, e estorne no painel do Mercado Pago.
2. Abra o link da carta em um iPhone e em um Android que não sejam seus.
3. Escute as trilhas da casa e os sons do gato e do Valentino: foram sintetizados e conferidos só por medição.
4. Grave um recado de voz pelo celular, com o microfone de verdade.

## Testar neste Mac

`sh scripts/servidor-mac.sh` liga o site em `http://localhost:8080`. O banco de teste fica em `~/.cartas-local/banco`, fora do projeto e do GitHub, e continua lá quando o Mac reinicia. Na primeira vez que o site liga em cada dia, uma cópia vai para `~/.cartas-local/copias/auto` (ficam as sete últimas). Só um servidor pode usar esse banco por vez.
