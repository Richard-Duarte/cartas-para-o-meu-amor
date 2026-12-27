"""Capas das trilhas em papel recortado: python capas.py [id ...]. Escreve public/trilhas/<id>.webp (400x400).
Tudo desenhado aqui, em SVG, com as cores do site; cada camada ganha a sombra do papel de cima."""
import io, math, os, sys
import numpy as np
from PIL import Image, ImageFilter

PUBLICO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/trilhas")
CREME, PAPEL, BLUSH, ROSA, QUEIMADO, VINHO = "#f6ede4", "#fbf6f0", "#f4c3cb", "#dd8f98", "#c2606c", "#6f2438"
OURO, OUROCLARO, NOITE, NOITE2, NOITE3, FOLHA, FOLHA2 = "#c4a35a", "#e6cf95", "#232c4d", "#33406d", "#4d5d92", "#6d7c5c", "#93a07e"
S = 2  # desenha no dobro e reduz


def pinta(corpo, defs=""):
    import cairosvg

    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="{400 * S}" height="{400 * S}"><defs>{defs}</defs>{corpo}</svg>'
    return Image.open(io.BytesIO(cairosvg.svg2png(svg.encode()))).convert("RGBA")


def monta(fundo, camadas, defs="", semente=1):
    """fundo: SVG; camadas: [(svg, altura da sombra)]"""
    img = pinta(fundo, defs)
    for c in camadas:
        svg, alto = c if isinstance(c, tuple) else (c, 3)
        f = pinta(svg, defs)
        if alto:
            a = f.getchannel("A").filter(ImageFilter.GaussianBlur(alto * S * 0.9)).point(lambda v: int(v * 0.34))
            s = Image.new("RGBA", f.size, (52, 24, 30, 0))
            s.putalpha(a)
            d = Image.new("RGBA", f.size, (0, 0, 0, 0))
            d.paste(s, (0, int(alto * S * 0.8)))
            img = Image.alpha_composite(img, d)
        img = Image.alpha_composite(img, f)
    x = np.asarray(img.convert("RGB").resize((400, 400), Image.LANCZOS)).astype(float)
    # fibra do papel bem de leve e canto um pouco mais escuro
    rng = np.random.default_rng(semente)
    g = np.asarray(Image.fromarray((rng.random((100, 100)) * 255).astype(np.uint8)).resize((400, 400), Image.BICUBIC)).astype(float) / 255 - 0.5
    yy, xx = np.mgrid[0:400, 0:400] / 199.5 - 1
    x *= (1 + 0.018 * g - 0.045 * np.clip(xx**2 + yy**2 - 0.7, 0, 2))[..., None]
    return Image.fromarray(np.clip(x, 0, 255).astype(np.uint8))


# ---------- peças de papel ----------
def estrela(x, y, r, cor=OUROCLARO, pontas=4, dentro=0.26, gira=0.0, op=1):
    p = []
    for i in range(pontas * 2):
        a = math.pi * i / pontas - math.pi / 2 + gira
        q = r if i % 2 == 0 else r * dentro
        p.append(f"{x + q * math.cos(a):.1f},{y + q * math.sin(a):.1f}")
    return f'<polygon points="{" ".join(p)}" fill="{cor}" opacity="{op}"/>'


def coracao(x, y, r, cor=QUEIMADO, gira=0):
    return (f'<path transform="translate({x},{y}) rotate({gira}) scale({r / 10})" fill="{cor}" '
            'd="M0,9.5 C-3.2,6.2 -10,2.2 -10,-3.4 C-10,-7 -7.4,-9 -4.9,-9 C-2.6,-9 -0.9,-7.6 0,-5.7 C0.9,-7.6 2.6,-9 4.9,-9 C7.4,-9 10,-7 10,-3.4 C10,2.2 3.2,6.2 0,9.5 Z"/>')


def folha(x, y, tam, ang, cor=FOLHA, larg=0.34, nervura=None):
    n = f'<path d="M0,0 L{tam * 0.86},0" stroke="{nervura}" stroke-width="1.1" opacity=".7"/>' if nervura else ""
    return f'<g transform="translate({x},{y}) rotate({ang})"><path fill="{cor}" d="M0,0 Q{tam * 0.45},{-tam * larg} {tam},0 Q{tam * 0.45},{tam * larg} 0,0 Z"/>{n}</g>'


def onda(y, amp, per, fase=0.0, base=410, passo=8):
    p = " ".join(f"L{x},{y + amp * math.sin(2 * math.pi * x / per + fase):.1f}" for x in range(-8, 417, passo))
    return f"M-8,{base} {p} L416,{base} Z"


def flor(x, y, r, cor=PAPEL, miolo=OURO, n=5, gira=0):
    p = "".join(f'<ellipse cx="0" cy="{-r * 0.62}" rx="{r * 0.40}" ry="{r * 0.56}" fill="{cor}" transform="rotate({360 / n * i + gira})"/>' for i in range(n))
    return f'<g transform="translate({x},{y})">{p}<circle r="{r * 0.26}" fill="{miolo}"/></g>'


# ---------- capas ----------
def gymnopedie():
    xs = [78, 127, 176, 224, 273, 322]
    gomos = ""
    for i in range(5):
        a, b = xs[i], xs[i + 1]
        cor = QUEIMADO if i % 2 == 0 else ROSA
        ra, rb = abs(a - 200), abs(b - 200)
        gomos += f'<path fill="{cor}" d="M200,62 A{ra},122 0 0 {0 if a < 200 else 1} {a},184 Q{(a + b) / 2},164 {b},184 A{rb},122 0 0 {1 if b < 200 else 0} 200,62 Z"/>'
    chuva = "".join(f'<path d="M{x},{y} l-5,17" stroke="{NOITE3}" stroke-width="3" stroke-linecap="round" opacity=".5"/>' for x, y in
                    [(40, 60), (74, 118), (28, 168), (62, 236), (120, 34), (292, 30), (352, 76), (372, 150), (338, 216), (376, 262), (30, 300), (322, 100 - 60)])
    cabo = f'<g transform="rotate(-10 200 180)"><path d="M200,60 L200,296 a19,19 0 0 0 38,0" fill="none" stroke="{OURO}" stroke-width="7" stroke-linecap="round"/><path d="M200,48 L200,66" stroke="{OURO}" stroke-width="7" stroke-linecap="round"/></g>'
    return monta(f'<rect width="400" height="400" fill="{CREME}"/><circle cx="222" cy="176" r="140" fill="{BLUSH}" opacity=".55"/>{chuva}',
                 [(f'<path d="{onda(340, 7, 420, 0.6)}" fill="{PAPEL}"/>', 3), (cabo, 2), (f'<g transform="rotate(-10 200 180)">{gomos}</g>', 5),
                  (f'<path d="{onda(366, 6, 380, 2.4)}" fill="{BLUSH}"/>' + coracao(300, 342, 9, QUEIMADO, 10) + coracao(322, 330, 6, ROSA, -12), 2)])


def luar():
    ceu = f'<radialGradient id="c" cx=".5" cy=".36" r=".8"><stop offset="0" stop-color="#46558c"/><stop offset=".55" stop-color="{NOITE2}"/><stop offset="1" stop-color="{NOITE}"/></radialGradient>'
    est = "".join(estrela(x, y, r) for x, y, r in [(52, 62, 9), (104, 128, 5), (338, 54, 8), (364, 132, 5), (300, 24, 4), (150, 28, 4), (30, 178, 5), (370, 206, 6), (84, 206, 3.5), (312, 168, 4)])
    lua = f'<circle cx="200" cy="138" r="78" fill="{OUROCLARO}"/><circle cx="176" cy="118" r="13" fill="{OURO}" opacity=".28"/><circle cx="222" cy="160" r="19" fill="{OURO}" opacity=".24"/><circle cx="228" cy="106" r="8" fill="{OURO}" opacity=".26"/><circle cx="170" cy="164" r="7" fill="{OURO}" opacity=".22"/>'
    reflexo = "".join(f'<path d="M{200 - w},{y} h{2 * w}" stroke="{OUROCLARO}" stroke-width="4" stroke-linecap="round" opacity="{o}"/>' for y, w, o in [(268, 58, .75), (282, 36, .6)])
    barco = (f'<path d="M118,318 L282,318 L252,352 L148,352 Z" fill="{PAPEL}"/><path d="M118,318 L200,318 L176,352 L148,352 Z" fill="{CREME}"/>'
             f'<path d="M200,262 L246,318 L200,318 Z" fill="{CREME}"/><path d="M200,262 L154,318 L200,318 Z" fill="{PAPEL}"/>{coracao(214, 336, 8)}')
    return monta('<rect width="400" height="400" fill="url(#c)"/><circle cx="200" cy="138" r="118" fill="#e6cf95" opacity=".10"/><circle cx="200" cy="138" r="98" fill="#e6cf95" opacity=".13"/>' + est,
                 [(lua, 3), (f'<path d="{onda(250, 3, 200)}" fill="{NOITE2}"/>' + reflexo, 3), (f'<path d="{onda(308, 5, 170, 1)}" fill="{NOITE3}" opacity="1"/>', 3), (barco, 3),
                  (f'<path d="{onda(346, 6, 190, 2.4)}" fill="{NOITE}"/>', 4)], ceu)


def noturno():
    def petalas(n, r, tam, cor, gira):
        return "".join(f'<g transform="translate(200,160) rotate({360 / n * i + gira}) translate(0,{-r})"><path fill="{cor}" d="M{-tam},{tam * .62} C{-tam * 1.15},{-tam * .55} {-tam * .45},{-tam * .95} 0,{-tam * .74} C{tam * .45},{-tam * .95} {tam * 1.15},{-tam * .55} {tam},{tam * .62} C{tam * .5},{tam * 1.0} {-tam * .5},{tam * 1.0} {-tam},{tam * .62} Z"/></g>' for i in range(n))

    haste = f'<path d="M200,210 C204,270 192,318 206,392" fill="none" stroke="{OURO}" stroke-width="7" stroke-linecap="round"/>' + folha(201, 300, 84, -34, OURO, 0.3, OUROCLARO) + folha(199, 334, 78, 208, OURO, 0.3, OUROCLARO)
    miolo = f'<circle cx="200" cy="160" r="23" fill="{VINHO}"/><path d="M200,160 m-14,3 a14,14 0 1 1 15,12 a10,10 0 1 1 7,-15" fill="none" stroke="{ROSA}" stroke-width="4.5" stroke-linecap="round"/>'
    fundo = '<rect width="400" height="400" fill="url(#v)"/>' + "".join(f'<path d="M{x},{y} q6,-10 0,-20 q-6,10 0,20" fill="#8c3a50" opacity=".5"/>' for y in range(30, 430, 50) for x in range(25 + (y // 50 % 2) * 25, 420, 50))
    lua = f'<path d="M346,40 a38,38 0 1 0 14,62 a32,32 0 1 1 -14,-62 Z" fill="{OUROCLARO}"/>'
    return monta(fundo, [(lua, 2), (haste, 3), (petalas(5, 56, 50, "#b04f5e", 12), 4), (petalas(5, 38, 42, QUEIMADO, 48), 4), (petalas(4, 23, 31, ROSA, 20), 3), (petalas(3, 11, 21, "#e9aab2", 0), 3), (miolo, 2)],
                 f'<radialGradient id="v" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#83304a"/><stop offset="1" stop-color="#571a2c"/></radialGradient>')


def canone():
    ramo = lambda x, y, s: f'<g transform="translate({x},{y}) scale({s},1)"><path d="M0,0 C-40,-60 -46,-130 -14,-200" fill="none" stroke="{FOLHA}" stroke-width="4"/>' + "".join(
        folha(-22 - 12 * math.sin(i / 5 * 3), -22 - 30 * i, 46, a, FOLHA if i % 2 else FOLHA2) for i in range(6) for a in (-150, -28)) + flor(-14, -204, 17, PAPEL, OURO) + flor(-40, -86, 15, BLUSH, OURO) + "</g>"
    anel = lambda x, extra="": f'<circle cx="{x}" cy="196" r="62" fill="none" stroke="{OURO}" stroke-width="15" {extra}/><circle cx="{x}" cy="196" r="65" fill="none" stroke="{OUROCLARO}" stroke-width="4" {extra}/>'
    return monta(f'<rect width="400" height="400" fill="{BLUSH}"/><circle cx="200" cy="200" r="158" fill="{CREME}"/>', [
        (ramo(196, 372, 2.1) + ramo(204, 372, -2.1), 3), (anel(162), 3), (anel(238), 3),
        ('<path d="M200,147 A62,62 0 0 1 222.8,182" fill="none" stroke="%s" stroke-width="15"/><path d="M201.7,144.6 A65,65 0 0 1 225.6,181.5" fill="none" stroke="%s" stroke-width="4"/>' % (OURO, OUROCLARO), 0), (coracao(200, 344, 20), 3)])


def manha_de_amor():
    raios = "".join(f'<path d="M200,262 L{200 + 420 * math.cos(a - .075):.0f},{262 + 420 * math.sin(a - .075):.0f} L{200 + 420 * math.cos(a + .075):.0f},{262 + 420 * math.sin(a + .075):.0f} Z" fill="{OUROCLARO}" opacity=".55"/>' for a in [math.pi * (1 + i / 11) for i in range(12)])
    def passaro(x, y, s, cor, peito):
        return (f'<g transform="translate({x},{y}) scale({s},{abs(s)})"><path d="M-46,20 L-14,-2 C-10,-26 10,-34 24,-26 L38,-20 L26,-14 C28,8 10,24 -10,20 Z" fill="{cor}"/><path d="M22,-12 C24,6 10,20 -4,19 C4,8 8,-6 22,-12 Z" fill="{peito}"/>'
                f'<path d="M-24,8 C-12,-8 4,-6 8,2 C-2,14 -14,14 -24,8 Z" fill="{NOITE3}"/><circle cx="20" cy="-20" r="2.4" fill="{PAPEL}"/></g>')
    galho = f'<path d="M-10,330 C90,300 250,322 410,286" fill="none" stroke="{VINHO}" stroke-width="8" stroke-linecap="round"/>' + "".join(folha(x, y, 40, a, c) for x, y, a, c in [(60, 312, -60, FOLHA), (92, 308, 50, FOLHA2), (300, 306, -52, FOLHA), (336, 300, 48, FOLHA2), (372, 293, -70, FOLHA)]) + flor(34, 312, 17, PAPEL) + flor(352, 288, 17, BLUSH)
    return monta(f'<rect width="400" height="400" fill="#f7dccb"/>{raios}', [(f'<circle cx="200" cy="262" r="84" fill="{OURO}"/>', 3), (f'<path d="{onda(262, 16, 460, .4)}" fill="{ROSA}"/>', 3), (f'<path d="{onda(312, 12, 330, 2.6)}" fill="{QUEIMADO}"/>', 3),
                 (galho, 3), (passaro(154, 288, 1.25, NOITE, ROSA) + passaro(252, 288, -1.25, NOITE2, OUROCLARO), 3), (coracao(203, 214, 13), 2)])


def entardecer():
    ceu = '<linearGradient id="e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d4560"/><stop offset=".45" stop-color="#dd8f98"/><stop offset=".72" stop-color="#f0c79a"/></linearGradient>'
    palma = "".join(f'<g transform="translate(330,70) rotate({a})"><path d="M0,0 Q{t * .5},-26 {t},6 Q{t * .5},-6 0,0 Z" fill="{NOITE}"/></g>' for a, t in [(200, 130), (168, 118), (232, 112), (136, 112), (100, 96), (-20, 96), (28, 100), (62, 90)])
    brilho = "".join(f'<path d="M{190 - w},{y} h{2 * w}" stroke="{OUROCLARO}" stroke-width="5" stroke-linecap="round" opacity="{o}"/>' for y, w, o in [(292, 56, .9), (310, 40, .75), (328, 26, .6), (346, 14, .5)])
    return monta('<rect width="400" height="400" fill="url(#e)"/><circle cx="190" cy="222" r="112" fill="#f6e3b5" opacity=".22"/>', [(f'<circle cx="190" cy="222" r="78" fill="{OUROCLARO}"/>', 2),
                 (f'<path d="M-10,276 C20,250 40,150 72,148 C96,150 100,190 116,204 C136,186 160,222 214,276 Z" fill="{VINHO}"/>', 3), (f'<rect x="-5" y="272" width="410" height="140" fill="{NOITE3}"/>{brilho}', 2),
                 (f'<path d="M322,410 C330,290 338,170 326,68 L338,68 C352,180 350,300 350,410 Z" fill="{NOITE}"/>{palma}', 4), (f'<path d="{onda(372, 7, 420, 1.0)}" fill="{NOITE}"/>', 3)], ceu)


def bossa():
    faixas = []
    for i in range(4):
        y = 236 + i * 46
        cima = " ".join(f"L{x},{y + 17 * math.sin(2 * math.pi * x / 134):.1f}" for x in range(-8, 417, 6))
        baixo = " ".join(f"L{x},{y + 25 + 17 * math.sin(2 * math.pi * x / 134 + .55):.1f}" for x in range(416, -9, -6))
        faixas.append(f'<path d="M-8,{y} {cima} {baixo} Z" fill="{NOITE}"/>')
    sol = "".join(f'<path d="M206,112 L{206 + 84 * math.cos(a):.1f},{112 + 84 * math.sin(a):.1f} A84,84 0 0 1 {206 + 84 * math.cos(a + math.pi / 5):.1f},{112 + 84 * math.sin(a + math.pi / 5):.1f} Z" fill="{QUEIMADO if i % 2 else PAPEL}"/>' for i in range(10) for a in [i * math.pi / 5 + .2])
    return monta(f'<rect width="400" height="400" fill="#f0c9a4"/><circle cx="60" cy="60" r="24" fill="{OUROCLARO}"/>', [(f'<path d="{onda(216, 17, 134)}" fill="{PAPEL}"/>', 3), ("".join(faixas), 0), (sol + f'<circle cx="206" cy="112" r="7" fill="{OURO}"/>', 5)])


def caixinha():
    fundo = f'<rect width="400" height="400" fill="{BLUSH}"/><circle cx="200" cy="160" r="142" fill="{CREME}" opacity=".7"/>'
    renda = "".join(f'<circle cx="{98 + 17 * i}" cy="272" r="9" fill="{PAPEL}"/>' for i in range(13))
    est = "".join(estrela(x, y, r, OURO) for x, y, r in [(70, 92, 12), (330, 80, 13), (104, 40, 7), (300, 34, 7), (44, 176, 7), (358, 170, 8)])
    manivela = f'<path d="M318,312 h26 v-34 h16" fill="none" stroke="{OURO}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="364" cy="278" r="10" fill="{VINHO}"/>'
    return monta(fundo + est, [(f'<path d="M96,262 L112,96 Q200,62 288,96 L304,262 Z" fill="{VINHO}"/>', 4), (f'<path d="M118,250 L130,114 Q200,88 270,114 L282,250 Z" fill="{NOITE2}"/>' + "".join(estrela(x, y, 5) for x, y in [(152, 134), (246, 128), (142, 196), (260, 190)]), 0),
                 (f'<path d="M200,262 V196" stroke="{OURO}" stroke-width="6"/><circle cx="200" cy="254" r="15" fill="{OURO}"/>', 2), (coracao(200, 172, 34, ROSA), 4), (manivela, 2),
                 (f'<rect x="80" y="262" width="240" height="96" rx="10" fill="{QUEIMADO}"/>', 4), (renda + f'<rect x="80" y="258" width="240" height="13" rx="6" fill="{OURO}"/>', 2), (flor(200, 318, 25, PAPEL) + folha(222, 320, 52, -8, FOLHA2) + folha(178, 320, 52, 188, FOLHA2), 2)])


def pedido():
    raios = "".join(f'<path d="M{200 + 58 * math.cos(a):.0f},{118 + 58 * math.sin(a):.0f} L{200 + r * math.cos(a):.0f},{118 + r * math.sin(a):.0f}" stroke="{OUROCLARO}" stroke-width="5" stroke-linecap="round"/>' for i in range(9) for a in [math.pi * (1.02 + i * .12)] for r in [84 if i % 2 else 98])
    gema = f'<path d="M172,106 L186,90 H214 L228,106 L200,138 Z" fill="#dfe8f5"/><path d="M186,90 L193,106 L200,138 L172,106 Z" fill="#b9c8e4"/><path d="M193,106 H207 L200,138 Z" fill="#ffffff"/>'
    pet = "".join(folha(x, y, 26, a, c, .5) for x, y, a, c in [(48, 70, 30, ROSA), (340, 60, 110, QUEIMADO), (62, 196, 80, QUEIMADO), (346, 178, 20, ROSA), (92, 356, -20, ROSA), (318, 366, 200, QUEIMADO)])
    return monta('<rect width="400" height="400" fill="url(#p)"/>' + raios, [(pet, 2), (f'<rect x="102" y="150" width="196" height="120" rx="30" fill="{NOITE}"/><rect x="118" y="166" width="164" height="100" rx="20" fill="{CREME}"/>', 4),
                 (f'<circle cx="200" cy="196" r="56" fill="none" stroke="{OURO}" stroke-width="13"/><circle cx="200" cy="196" r="58" fill="none" stroke="{OUROCLARO}" stroke-width="4"/>', 3), (gema, 2),
                 (f'<path d="M92,246 H308 L298,340 Q296,350 284,350 H116 Q104,350 102,340 Z" fill="{NOITE2}"/><rect x="86" y="238" width="228" height="18" rx="9" fill="{OURO}"/>', 4), (coracao(200, 302, 17, ROSA), 2)],
                 '<radialGradient id="p" cx=".5" cy=".3" r=".85"><stop offset="0" stop-color="#8b3a50"/><stop offset="1" stop-color="#571a2c"/></radialGradient>')


def passeio():
    roda = lambda x: f'<circle cx="{x}" cy="282" r="56" fill="none" stroke="{NOITE}" stroke-width="8"/>' + "".join(f'<path d="M{x},282 L{x + 52 * math.cos(a):.0f},{282 + 52 * math.sin(a):.0f}" stroke="{OURO}" stroke-width="2"/>' for a in [i * math.pi / 5 for i in range(10)]) + f'<circle cx="{x}" cy="282" r="7" fill="{OURO}"/>'
    quadro = f'<g fill="none" stroke="{QUEIMADO}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M112,282 L156,204 L250,204 L190,282 Z M156,204 L190,282 M250,204 L282,282"/></g><path d="M150,190 L156,204 M250,204 L242,168 H270" fill="none" stroke="{NOITE}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M128,186 Q152,176 176,188 Q152,200 128,186 Z" fill="{VINHO}"/>'
    cesta = flor(286, 160, 19, BLUSH, OURO) + flor(314, 154, 21, PAPEL, OURO) + flor(338, 164, 17, ROSA, OUROCLARO) + folha(300, 168, 34, -110, FOLHA) + f'<path d="M270,172 H354 L342,220 H282 Z" fill="{OURO}"/><path d="M274,188 H350 M278,204 H346" stroke="{OUROCLARO}" stroke-width="3"/>'
    bal = f'<path d="M112,182 C104,140 96,120 88,102 M116,182 C122,140 128,110 138,84" fill="none" stroke="{TINTA}" stroke-width="1.8" opacity=".6"/>' + coracao(84, 74, 32, QUEIMADO, -8) + coracao(142, 52, 28, ROSA, 8)
    return monta(f'<rect width="400" height="400" fill="#dbe3ea"/><circle cx="312" cy="78" r="38" fill="{OUROCLARO}"/>', [(f'<path d="{onda(250, 14, 420, 2)}" fill="{FOLHA2}"/>', 3), (f'<path d="{onda(330, 5, 420, .5)}" fill="{CREME}"/>', 3), (bal, 3), (roda(112) + roda(282), 2), (quadro, 2), (cesta, 3)])


TINTA = "#1a1410"
TODAS = {"gymnopedie": gymnopedie, "luar": luar, "noturno": noturno, "canone": canone, "manha-de-amor": manha_de_amor, "entardecer": entardecer, "bossa": bossa, "caixinha": caixinha, "pedido": pedido, "passeio": passeio}


if __name__ == "__main__":
    for id_ in sys.argv[1:] or TODAS:
        img = TODAS[id_]()
        for q in (90, 86, 82, 78, 74, 70, 64, 58):
            b = io.BytesIO()
            img.save(b, "WEBP", quality=q, method=6)
            if b.tell() <= 25000:
                break
        open(os.path.join(PUBLICO, id_ + ".webp"), "wb").write(b.getvalue())
        print(id_, b.tell(), "q", q)
