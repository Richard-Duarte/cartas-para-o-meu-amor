# Trilhas da casa

Dez músicas para tocar na carta e para ficar gravadas no vídeo que a pessoa baixa. As gravações são nossas: cada uma foi
gerada por `modelagem/trilhas/` a partir de partituras livres ou de composições próprias. Nenhuma gravação de terceiros foi usada.

## As peças

| id | Música | Obra | De onde vieram as notas |
| --- | --- | --- | --- |
| `gymnopedie` | Gymnopédie nº 1 (1ª parte) | Erik Satie, morto em 1925: domínio público | Mutopia Project, CC0 |
| `luar` | Clair de Lune (c. 1 a 8 e 59 a 72) | Claude Debussy, morto em 1918: domínio público | Mutopia Project, CC0 |
| `noturno` | Noturno op. 9 nº 2 (c. 1 a 4, 9 a 16 e final) | Frédéric Chopin, morto em 1849: domínio público | Primeira edição transcrita pelo Instituto Chopin, **CC BY 4.0** |
| `canone` | Cânone em Ré | Johann Pachelbel, morto em 1706: domínio público | Arranjo próprio |
| `manha-de-amor` | Manhã de Amor | Chiquinha Gonzaga, morta em 1935: domínio público no Brasil desde 1/1/2006 | OpenScore Lieder Corpus, CC0; arranjo próprio, sem a letra |
| `entardecer`, `bossa`, `caixinha`, `pedido`, `passeio` | Entardecer, Domingo no Mar, Valsa da Caixinha, O Pedido, Passeio a Dois | Composições próprias | Escritas em `modelagem/trilhas/pecas/` |

## Os instrumentos

| Banco | Onde toca | Licença |
| --- | --- | --- |
| [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano), de Alexander Holm | `gymnopedie`, `luar`, `noturno`, `canone`, `pedido`, `passeio` | **CC BY 3.0** |
| [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), de Nicholaus Brosowsky (violão da Universidade de Iowa) | `manha-de-amor`, `entardecer`, `bossa`, `passeio` | **CC BY 3.0** |
| [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), da Versilian Studios (cordas, harpa, contrabaixo, flauta) | todas, menos os três pianos solo | CC0 |
| [VCSL](https://github.com/sgossner/VCSL), da Versilian Studios (vibrafone, sininhos, palmas, chocalho) | `bossa`, `passeio` | CC0 |
| FluidR3 GM, de Frank Wen (escovinhas) | `bossa` | MIT |
| Síntese própria (caixinha de música, bumbo, sala) | `caixinha`, `bossa`, `passeio` | nossa |

As licenças CC BY permitem uso comercial e gravação no vídeo, desde que o crédito apareça. Ele precisa estar na página de
créditos do site; a linha de cada música também está no campo `credito` de `src/lib/trilhas.ts`.

## Texto pronto para a página de créditos

> **Músicas.** As trilhas da casa são interpretações e composições próprias, feitas com estes instrumentos e partituras, adaptados por nós:
>
> - Piano: Salamander Grand Piano, de Alexander Holm (https://github.com/sfzinstruments/SalamanderGrandPiano), licença CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/).
> - Violão: tonejs-instruments, de Nicholaus Brosowsky (https://github.com/nbrosowsky/tonejs-instruments), com amostras da Universidade de Iowa, licença CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/).
> - Partitura do Noturno op. 9 nº 2: First Editions of Fryderyk Chopin's Music; Copyright 2017-2021 The Fryderyk Chopin Institute (https://nifc.pl); https://chopinscores.org; https://github.com/pl-wnifc/humdrum-chopin-first-editions; licença CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Usamos um trecho.
> - Cordas, flauta, harpa e percussão: VSCO 2 Community Edition e VCSL, da Versilian Studios (CC0). Escovinhas: FluidR3 GM, de Frank Wen (MIT).
> - Outras partituras: Mutopia Project e OpenScore Lieder Corpus (CC0).

## O que foi conferido

Volume, pico, alinhamento dos compassos, estalos, perda em mono e notas fora da partitura foram medidos por programa
(`confere.py`). Isso não substitui ouvido: escute as dez, no celular e com fone, antes de publicar.

## Trilhas da casa

Além das trilhas acima, o catálogo tem sete composições próprias, tocadas por código em `modelagem/trilhas/compor.py`, sem gravação nem amostra de terceiros: Primeira carta, Abraço, Varanda, Caixinha de música (`lembranca`), Domingo de sol, Valsa para dois e Xote do reencontro. Os números de cada uma (duração, compassos e onda) ficam em `src/lib/trilhas-dados.ts`, e a lista, no fim de `src/lib/trilhas.ts`. O `gera.py` escreve as duas partes.
