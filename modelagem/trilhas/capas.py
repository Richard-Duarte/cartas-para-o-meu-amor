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


TODAS = dict(gymnopedie=gymnopedie, luar=luar, noturno=noturno)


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
