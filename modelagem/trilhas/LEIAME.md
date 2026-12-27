# Trilhas

Tudo o que toca em `public/trilhas/` nasce aqui, por código. Origem e licenças: `docs/trilhas.md`.

```sh
sh baixa_bancos.sh             # amostras, uma vez só
python gera.py luar            # uma trilha (ou "tudo"): som, medidas e src/lib/trilhas.ts
python confere.py luar         # LUFS, pico, compassos, notas intrusas e uma imagem em saida/
python capas.py luar           # capa
```

`pecas/` tem uma peça por arquivo (notas, andamento, dinâmica e mistura). `piano.py` e `instrumentos.py` tocam,
`interprete.py` humaniza, `arranjo.py` mistura e `motor.py` cuida da sala e do acabamento (−16 LUFS, pico até −1,5 dBTP).
Gere uma trilha por vez: cada uma usa alguns GB de memória.
