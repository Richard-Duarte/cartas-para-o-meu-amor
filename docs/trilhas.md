# Trilhas da casa

Sete músicas próprias, livres para tocar na carta e para ficar gravadas no vídeo que a pessoa baixa. Não há gravação de terceiros: cada nota é escrita em [`modelagem/trilhas/compor.py`](../modelagem/trilhas/compor.py) e cada instrumento é sintetizado ali mesmo, com numpy e scipy.

| Trilha | Clima | Instrumentos |
|---|---|---|
| Primeira carta | Para ler devagar | Piano |
| Abraço | Para emocionar | Cordas e harpa |
| Varanda | Fim de tarde | Violão de bossa |
| Caixinha de música | Lembrança | Caixinha |
| Domingo de sol | Para sorrir | Ukulele e palmas |
| Valsa para dois | Para dançar junto | Piano e cordas |
| Xote do reencontro | Festa | Sanfona, triângulo e zabumba |

## Refazer ou criar uma

```bash
python modelagem/trilhas/compor.py            # todas
python modelagem/trilhas/compor.py varanda    # só uma
```

Precisa de Python com `numpy` e `scipy`, e de `ffmpeg`. Sai:

- `public/trilhas/<id>.m4a`: AAC estéreo, por volta de 1 MB, volume nivelado em -16 LUFS;
- `src/lib/trilhas-dados.ts`: duração, batidas por compasso, início de cada compasso e a onda desenhada na tela. O vídeo de fotos usa isso para trocar de foto **no tempo da música**.

Para uma trilha nova: escreva a música no script, inclua o nome em `src/lib/trilhas.ts` e a capa em `public/trilhas/<id>.webp` (quadrada).

## Outras fontes de música

- **YouTube**: toca pelo player oficial (visível, como o YouTube exige). Não entra no vídeo baixado, e o site avisa isso antes.
- **Áudio da pessoa**: cortado e nivelado no próprio aparelho antes de subir.
