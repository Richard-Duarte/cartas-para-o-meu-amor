# Checklist jurídico

O site já traz Termos de Uso, Política de Privacidade, Política de Cookies e aviso de consentimento. Isto **reduz** o risco, mas não o elimina, e não substitui um advogado. Antes de vender, feche a lista abaixo.

## 1. O que só o dono pode preencher (Vercel → Settings → Environment Variables)

| Variável | O que é |
|---|---|
| `VITE_EMPRESA_NOME` | Razão social ou nome de quem vende |
| `VITE_EMPRESA_DOCUMENTO` | CNPJ ou CPF |
| `VITE_EMPRESA_ENDERECO` | Endereço físico |
| `VITE_ENCARREGADO_NOME` | Quem responde por dados pessoais (encarregado) |

O [Decreto 7.962/2013](https://www.planalto.gov.br/ccivil_03/_Ato2011-2014/2013/Decreto/D7962.htm) pede nome, CPF ou CNPJ e endereço em destaque em sites de venda. **Vazias, o rodapé não mostra nada**, e o site ainda não cumpre essa parte. Faça um redeploy depois de preencher. Não coloque esses dados no repositório, que é público.

## 2. Decisões que o texto já assume (confirme ou peça para mudar)

- **Reembolso em 7 dias**, mesmo com a carta já entregue (Termos, item 8). É a leitura mais segura do art. 49 do CDC. O estorno é feito à mão, no painel do Mercado Pago.
- **Resposta em até 15 dias** a pedidos sobre dados pessoais, por e-mail. Alguém precisa ler a caixa `contato.cartaparaomeuamor@gmail.com`.
- **Exclusão de conta** e **cópia dos dados** também são manuais.
- **Maiores de 18**, ou menores com o responsável.

- **Música do YouTube** toca pelo player oficial, à vista, e nunca entra no vídeo baixado. O áudio que a pessoa envia é responsabilidade dela (Termos, item 6). As trilhas da casa são próprias (ver [trilhas.md](trilhas.md)).

## 3. Perguntas para o advogado

1. **ECA Digital (Lei 15.211/2025)**, [em vigor desde março de 2026](https://www12.senado.leg.br/noticias/materias/2026/03/17/eca-digital-para-protecao-on-line-de-criancas-e-adolescentes-entra-em-vigor): o serviço é "de acesso provável" por adolescentes? Hoje o site só declara a idade nos Termos, sem verificar.
2. **Registros de acesso** (Marco Civil, art. 15): guarda por 6 meses. A hospedagem guarda o suficiente no plano contratado?
3. **Carta anônima**: o fluxo de denúncia e a entrega de dados sob ordem judicial estão adequados?
4. **Dados fora do Brasil** (Vercel, Supabase, Meta, TikTok): os contratos dos fornecedores têm as cláusulas da ANPD?
5. **Fotos, vozes e músicas de terceiros:** a declaração de direitos e permissão nos Termos (item 6) basta, também com crianças nas fotos?
6. **Nota fiscal e regime tributário** da venda digital.

## 4. Licenças para conferir antes de vender

- **Mapa:** as ruas da viagem vêm do OpenFreeMap (OpenStreetMap, com crédito no mapa). A Esri é a reserva e desenha o mapa do pino. O uso comercial dela costuma pedir conta ArcGIS. O relevo (Terrain Tiles, na AWS) é aberto e pede crédito, que já aparece no mapa.
- **Endereços:** o Nominatim público do OpenStreetMap tem limite de uso e não serve para volume alto.
- **Letras:** Google Fonts, com licença aberta.
- **Trilhas da casa:** créditos obrigatórios em `/creditos`; origem e licenças em `docs/trilhas.md`.
- **YouTube:** a música usa o player oficial, à vista, com links para os [Termos do YouTube](https://www.youtube.com/t/terms) e a política do Google. **Risco aberto:** as [políticas para desenvolvedores](https://developers.google.com/youtube/terms/developer-policies) proíbem cobrar para assistir a um vídeo no player incorporado. Os R$ 2 da música, quando ela é do YouTube, podem cair aí: decida com o advogado, ou deixe essa opção grátis.
- **Modelos 3D e sons:** guarde os comprovantes de origem e licença.

## 5. Consentimento de cookies

- Aceitar e Recusar têm o mesmo destaque, como orienta o [guia da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/processo-guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf).
- Pixels e envio pelo servidor só depois do aceite. Detalhes em `docs/tracking.md`.
- Mudou um cookie ou parceiro? Atualize `src/routes/cookies.tsx`, `src/routes/privacidade.tsx` e a versão em `src/lib/consent.ts`, para perguntar de novo.
