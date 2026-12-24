# Do céu à terra: landing 3D, mapa ao vivo e chegadas

Documento de trabalho da branch `landing-3d-gato-cachorro-mapa-vivo`: o que foi pedido, o que está pronto, o que falta e as decisões já tomadas. Pode ser apagado quando tudo estiver publicado.

## O que foi pedido

- Landing com rolagem 3D. Começa no céu, os animais voadores aparecem um a um, depois passa para a terra com o cavalo e os outros. O que é o Carta para o meu amor vai surgindo durante a rolagem.
- Dois mensageiros novos: gato frajola igual ao da foto do dono e cachorro Spitz Alemão.
- Pelos e penas mais reais, mantendo a fofura. 3D melhor em todos os animais.
- Mapa com o trajeto em tempo real, no espírito do FSD da Tesla.
- Transição animada do mapa para o palco em que o animal entrega a carta, e uma chegada única para cada animal.
- Velocidades reais de locomoção, pesquisadas (`docs/velocidades.md`).
- Animações, texturas, usabilidade e textos melhores. Um projeto pronto para vender, "algo único", com a máxima qualidade possível, sem pressa.
- No fim, autoavaliação e depois sub-agentes avaliadores com autoridade para pedir mudanças, rigorosos com 3D, pelagem, animação, animais, mapas, cenas, transições e efeitos.

Os avaliadores olham o site rodando, no computador e no celular, uma área por avaliador. O que reprovarem é corrigido e volta para avaliação. O que não ficar 100% é dito ao dono com clareza.

## Regras de trabalho

- Commits e envios só nesta branch. A `main` não muda e nenhum pull request é aberto sem o dono pedir.
- Falar com o dono em português. Não usar créditos pagos de geração de imagem ou vídeo.
- Não inventar depoimento, número nem prazo. Só prometer na página o que o código faz (ver "Fatos do produto").
- Nada encosta no banco de produção. `scripts/migrate.mjs` não migra mais em prévia da Vercel ou da Netlify.
- O `AGENTS.md` foi escrito para outro ambiente (`/workspace`). Continuam valendo: manter `grokPwaPlugin`, `PreviewHostBridge`, `public/__grok/`, `server/` e o selo da plataforma; nada de `og:*` em `__root.tsx`; nunca criar `.env`; não recriar `vite.config.ts` nem `tsconfig.json`; `npm run build` e `npm run typecheck` precisam passar; celular em 390×844 sem rolagem lateral; conferir no servidor de desenvolvimento e na versão compilada.

## Estado

| Etapa | Situação |
| --- | --- |
| 1. Estudar projeto e técnicas | pronta |
| 2. Pelos e penas | pronta |
| 3. Gato, Spitz e velocidades | pronta, com pendências listadas abaixo |
| 4. Acabamento novo nos nove | pronta, com pendências listadas abaixo |
| 5. Landing 3D do céu à terra | cena 3D pronta em `src/components/mundo/`; falta a página em React, os textos e a integração |
| 6. Trajeto ao vivo e transição para o palco | só o desenho |
| 7. Chegada única por animal | só o desenho |
| 8. Textos e usabilidade | a fazer |
| 9. Testes no computador e no celular | a fazer |
| 10. Autoavaliação e avaliadores | a fazer |
| 11. Aplicar o que eles pedirem | a fazer |

### Pendências das etapas 3 e 4

- `migrations/0016_gato_spitz_velocidades.sql` ainda não foi vista rodando no PGlite. Conferir também se as velocidades com casa decimal (tartaruga 0,3) entram na coluna.
- Ver em movimento as chegadas e entregas do gato e do Spitz.
- `src/components/home/MessengerShowcase.tsx:231` e `:241` ainda dizem "sete"; o certo é nove.
- As pálpebras de `src/components/delivery/engine.js` passaram para `src/components/animals3d/palpebras.js`. A página de entrega ainda não foi revista com os nove.
- O envelope do Spitz mudou de lugar no modelo, de `(0, .368, .262)` para `(0, .365, .2535)`. O trecho de entrega em `engine.js` pode ainda usar o ponto antigo.
- Subir `VERSAO_MODELOS` para 4 em `src/components/mundo/bichos.js`, e a versão equivalente em `engine.js`, porque gato, Spitz e cegonha mudaram.
- As camadas de pena de cegonha, cisne e pombo (`cam` em `PELO`, `src/components/animals3d/pelagem.js`) devem subir de 14 para 20 a 22: a silhueta mostra riscos de pente.
- Tirar a penugem dos pontos rosados na base do bico da cegonha (`REGRAS.stork` em `modelagem/pelagem.mjs`).
- Refazer a mídia dos nove (`modelagem/midia.mjs`) quando modelos e pelagem estiverem fechados e, em seguida, os selos (`modelagem/ferramentas/selos.mjs`).
- Olhar de perto cavalo, jegue, tartaruga e avião com o novo tom de pelo claro.
- Os sons do gato e do Spitz foram sintetizados e ninguém ouviu ainda.

## Etapa 5: landing

Direção de arte: mundo de feltro e algodão. A cena é uma função pura da rolagem `p` (0 a 1) e do tempo. `criarJornada(canvas, { baixo, dpr, aoCarregar })`, em `src/components/mundo/jornada.js`, devolve `quadro(p, t, dt, peso)`, `tamanho(w, h)`, `detalhe(k)`, `dpr`, `carregar`, `ceuPronto` e `dispose`. `capitulos.js` guarda os trechos e pode ser lido pela página sem baixar o 3D.

| Trecho | p | Texto | Cena |
| --- | --- | --- | --- |
| início | 0 a .07 | esquerda | céu, carta |
| avião | .07 a .17 | esquerda | desenha um coração de algodão e a câmera passa por dentro |
| pombo | .17 a .27 | direita | voo |
| cegonha | .27 a .37 | esquerda | voo |
| cisne | .37 a .525 | direita | nuvem branca em .43, o vale aparece, pouso no lago perto de .49 |
| terra | .525 a .565 | centro | "Nem toda carta tem pressa." |
| cavalo | .565 a .645 | esquerda | caminho |
| jegue | .645 a .715 | direita | caminho |
| Spitz | .715 a .79 | esquerda | corre pelo campo |
| gato | .79 a .86 | direita | anda no muro de pedra, varal de cartas atrás |
| tartaruga | .86 a .925 | esquerda | fim de tarde |
| fim | .925 a 1 | esquerda | casa ao anoitecer, a carta chega e abre |

### O que falta construir

1. Conferir de novo as imagens da jornada em pé (390×844) e deitada: o enquadramento da tartaruga e da carta final (`abre` em `jornada.js`) e a cor das pedrinhas foram ajustados e ainda não foram vistos. A tartaruga pede mais luz.
2. `src/components/home/JornadaCeuTerra.tsx` e o CSS:
   - Tela 3D fixa em altura cheia; as seções de texto são DOM de verdade, na ordem de leitura, com altura proporcional ao trecho (11 a 12 alturas de tela no total). Um único laço de animação calcula `p`.
   - Início: texto direto no céu. h1 "Carta para o meu amor", "Você escreve uma carta. Um bicho leva. Quem você ama acompanha no mapa até ela chegar.", botão "Escrever minha carta", link para a demonstração (`/acompanhar/demo`) e "Pular a viagem".
   - Demais trechos: um bilhete de papel de carta (creme, fibra, sombra macia, leve inclinação, costura) que entra com o vento. Cada um leva o selo do mensageiro (`/messengers/selo/<id>.webp`) com nome, velocidade e preço, e um recorte diferente do produto: avião = escrever; pombo = escolher quem leva; cegonha = a mesma carta São Paulo a Rio nos nove tempos, calculada por `estimateDelivery`; cisne = mapa; cavalo = chegada; jegue = resposta por link; Spitz = dia e hora marcados; gato = os 14 papéis no varal; tartaruga = lentidão e preços a partir de R$ 4,90; fim = chamada final.
   - Trilho lateral costurado com as paradas (a partir de 1024 px) e barra fina no celular. No celular o bilhete fica embaixo, até 46% da altura, e o animal em cima.
   - Imagem parada do início para a primeira pintura; o 3D entra por cima. Sem WebGL ou com movimento reduzido: versão parada com os recortes.
   - Qualidade adaptável pelo tempo de quadro (`S.dpr` e `S.detalhe(k)`, dpr até 1.5 ou 1.75). Pausa fora da tela ou com a aba escondida.
3. Integrar em `src/routes/index.tsx`: a jornada substitui `CinematicHero`, `RitualSteps`, `MessengerMarquee` e `StoryFilm`. Ficam `MessengerShowcase` (`#mensageiros`), o varal de papéis, a seção anônima (condicional) e `InstallAppSection` (`#app`). Entram perguntas frequentes e a chamada final.
4. Ajustar o que dependia das seções antigas: `SiteHeader.tsx` procura `.marquee` para esconder o menu e usa cores claras sobre fundo escuro (o céu novo é claro); `StickyWriteCta.tsx` observa `.cinematic-hero`.

Texto: frase normal (sem caixa alta), voz ativa, sem rótulo pequeno em cima de cada título, sem 01/02/03 decorativo, sem seta em botão, sem cartões idênticos.

## Etapa 6: mapa ao vivo e transição

**Mapa** (`src/components/delivery/liveMap.js`, usado por `engine.js` quando há endereço): renderizador próprio, câmera que segue o animal, peças do mapa da Esri em árvore de detalhe, com a peça mãe enquanto a filha carrega. Relevo real dos Terrain Tiles da AWS (`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`; conferir CORS e pôr o crédito). Estilos "Papel" (padrão) e "Satélite". Rota como fita de cetim rosa com setas em movimento e costura dourada no trecho percorrido. Câmera: caminho suavizado, velocidade constante, direção para um ponto adiante, inclinação lateral até .13 rad, olhar uns 14° para baixo. Painel com velocidade, quilômetros que faltam, chegada prevista e porcentagem. Botões "Ao vivo" e "Rota inteira", arrastar e zoom. Nuvens para quem voa, mato para quem anda. Sem prédios inventados e sem dizer que segue ruas. Se o WebGL falhar, volta ao mapa Leaflet atual. A origem das peças fica em uma única constante.

Sem endereço: trocar o desenho 2D de `journeyScene.js` por céu e campo 3D do mesmo kit.

**Transição**: a câmera desce até o animal; o palco aparece por uma máscara de coração que cresce da posição dele na tela (já existe em `pos.js`: `iris`, `irisEm`, `irisCor`, `opaco`); a chegada toca no tamanho do mapa e depois o quadro viaja até o lugar do palco em `.arrival`, enquanto a página rola e o cartão do envelope entra. O mapa passa para "rota inteira". Se o mapa estiver fora da tela, só rola até o palco.

## Etapa 7: chegadas

Câmera e efeitos próprios sobre a animação `Arrive` de cada modelo:

- Pombo: penas, câmera descendo do céu com ele. Avião: coração de fumaça. Cegonha: espiral de pétalas. Cisne: rastro dourado na água.
- Cavalo: poeira, empina, a câmera treme. Jegue: derrapa. Tartaruga: flores nascem por onde passa.
- Gato: pegadas de luz e salto sobre a floreira. Spitz: entra correndo, derrapa e persegue o rabo.

Os nove palcos (`src/components/delivery/scenes.js`) devem ganhar o acabamento do kit `mundo/`: reescrever `grassTufts`, `tree`, `bush`, `puffCloud`, `skyDome`, `hills`, `flowerField` e `groundMesh` com as mesmas assinaturas e usar `criarPos` no palco. A grama de `terreno.js` está presa ao relevo da landing e precisa receber altura e máscara por parâmetro.

## Fatos do produto

- Escrever (`/escrever`): nomes; editor com texto, adesivos e foto da galeria (não há desenho livre nessa tela); mensageiro; endereço por CEP ou rua, com "Chegar assim que puder" ou "Escolher dia e hora" (+ R$ 9,90); pagamento.
- 14 papéis: cinco grátis e nove pagos (`src/lib/designs.ts`).
- Preços: avião 19,90; cisne 14,90; cegonha 12,90; cavalo 9,90; Spitz 8,90 (provisório); gato 7,90 (provisório); pombo 6,90; jegue 5,90; tartaruga 4,90.
- Quem tem o link vê o mapa sem fazer login.
- Envio anônimo está desligado por padrão ("em breve"). Só aparece como disponível se a variável dele estiver ligada.
- Comentários estão desligados. Responder é escrever uma carta nova, e só quem recebeu pode.
- Não foi confirmado no código se o conteúdo fica escondido até a chegada: não prometer "carta lacrada" sem conferir.
- Cupom AMOR: a segunda carta sai de graça, uma vez por conta.

## Etapa 9: conferências

- `npm run build`, `npm run typecheck`, `npm run lint` e `npm test`.
- Em 24/12/2026 `build` e `typecheck` passaram. Em `npm test`, os testes de `src/lib` passaram (92) e 16 de `scripts/` falharam; os mesmos 16 falham na `main` limpa (prévia de link e PWA, e a pasta `.grok` que não existe). `lint` não foi rodado.
- `src/lib/schedule-time.test.ts` falha quando rodado sozinho por causa de um import sem extensão; conferir se já era assim na `main`.
- Navegador no computador e em 390×844, só com teclado, com movimento reduzido, em desenvolvimento e na versão compilada.
- Demonstrações: `/acompanhar/demo?mensageiro=<id>`, com `&chegou=1`, `&anonimo=1&progresso=0.5` ou `&resposta=1`.
- Medidas de desempenho só valem com placa de vídeo de verdade. Sem ela o 3D roda por software: serve para ver a imagem, não para medir fluidez.

## Entrega final ao dono

Resposta em português com o nome da branch, os preços provisórios, as velocidades e prazos que mudaram (com as fontes de `docs/velocidades.md`), o que ninguém conferiu, e a lista do que ele precisa configurar para vender: pagamento, login, banco e migrations, avisos por e-mail e WhatsApp, endereço do site e licença do provedor de mapas. Conferir cada item em `docs/`.

## Armadilhas já conhecidas

- Trechos de GLSL colados antes de um shader precisam terminar em quebra de linha. O bloco `AR` (`ceu.js`) já declara `uSolDir`, `uAlto`, `uMeio`, `uVeu`, `uBaixo`, `uSolCor` e `uHalo`.
- `trilha()` devolve sempre o mesmo vetor: copie antes de guardar.
- Serrilhado nos animais vinha do desfoque de `pos.js`; já corrigido.
- Pelos usam cobertura por amostra e precisam de MSAA.
- Na cegonha parada as asas de voo encolhem para dentro do corpo; `modelagem/cegonha.py` procura cores na pose de modelagem por isso.
