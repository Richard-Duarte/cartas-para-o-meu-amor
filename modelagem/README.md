# Modelagem

Ferramentas que geram os modelos 3D, a mídia e as imagens de teste. Nada daqui entra no site.

## Instalar

Rode na raiz do projeto, depois do `npm install` normal:

```bash
npm install --prefix modelagem
```

```bash
python3 -m venv modelagem/.venv && modelagem/.venv/bin/pip install -r modelagem/requirements.txt
```

`midia.mjs` e `vozes.py` também precisam do `ffmpeg`. No Linux, o navegador dos testes vem de `npx playwright install chromium`.

## Visor

```bash
node node_modules/vite/bin/vite.js --config modelagem/vite.config.mjs
```

Abre em `http://localhost:5199`: `visor.html` mostra um modelo, `lab.html` a jornada da landing em qualquer ponto da rolagem e `campo.html` só o campo. Os testes de imagem e `midia.mjs` precisam dele ligado.

## Modelos

| Arquivo | O que faz |
| --- | --- |
| `pets.py <cat\|dog> <saída.cru.glb>` | esculpe e anima o gato e o Spitz |
| `pelagem.mjs <id> <entrada.glb> <saída.glb>` | grava comprimento, direção e mechas do pelo e comprime |
| `cegonha.mjs` e `cegonha.py` | consertam a cegonha a partir do modelo original (passos no topo do arquivo) |
| `nuvens.py` | gera `public/env/nuvens_{a,b}.webp`; leva mais de dois minutos |
| `vozes.py` | sintetiza os sons do gato e do Spitz |
| `midia.mjs <ids> [fotos\|videos\|miniaturas\|tudo]` | recortes, prévias em vídeo, imagens de mapa e figurinhas |

Exemplo, do gato até o site:

```bash
modelagem/.venv/bin/python -I modelagem/pets.py cat /tmp/cat.cru.glb && node modelagem/pelagem.mjs cat /tmp/cat.cru.glb public/models/cat.glb
```

O modelo original da cegonha, de antes do conserto, está na `main`:

```bash
git show origin/main:public/models/stork.glb > /tmp/stork.glb
```

## Testes de imagem

Ficam em `ferramentas/` e rodam a partir da raiz do projeto.

| Arquivo | Uso |
| --- | --- |
| `lab.mjs` | `saida.png '[[p,t,"js opcional"],…]' largura altura colunas consulta dpr pagina` |
| `hd.mjs` | igual, na densidade real do aparelho: `saida.png '[…]' largura altura densidade colunas consulta pagina` |
| `furo.mjs` | modelos no visor: `saida.png lado colunas '[["/models/x.glb","js antes",[clipe,t,az,el,dist,y]],…]' densidade` |
| `multi.mjs` | várias poses lado a lado: `saida.png colunas lado '[["url",[clipe,t,az,el,dist,y,palpebra]],…]'` |
| `palco.mjs` | página de entrega: `saida.png cat,dog '[["js",espera,"seletor\|page"],…]' largura altura 'chegou=1' densidade` |
| `shot.mjs` | uma página: `url saida.png [largura altura] [js] [espera]` |
| `folha.mjs`, `recorte.mjs` | juntam imagens e recortam: `entrada saida x y largura altura escala` |
| `malhas.mjs <ids>`, `pernas.mjs <arquivo.glb>` | listam malhas e materiais; ângulos das pernas da cegonha por animação |
| `traj.mjs`, `passada.mjs` | caminho e passada dos animais |
| `selos.mjs` | refaz `public/messengers/selo/` a partir dos recortes |

No Linux sem placa de vídeo o navegador desenha por software: a imagem é a mesma, mas demora bem mais.
