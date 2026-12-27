"""Cânone em Ré, de Johann Pachelbel (c. 1680), em arranjo próprio para cordas, piano e harpa: oito giros do baixo e o final."""
import piano
from arranjo import forca, mistura, no_tempo
from instrumentos import arcos, dedilha
from interprete import Andamento, freia, linha, pedais, toca_em

FICHA = dict(id="canone", nome="Cânone em Ré", autor="Johann Pachelbel", clima="Emoção de casamento", estilo="cordas",
             credito="Cânone em Ré, de Johann Pachelbel, em domínio público. Arranjo próprio. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0). Cordas e harpa: VSCO 2 Community Edition, da Versilian Studios (CC0).")
V = 8  # um giro do baixo
BAIXO = "D3:1 A2 B2 F#2 G2 D2 G2 A2"
TEMA = "F#5:1 E5 D5 C#5 B4 A4 B4 C#5"
TERCAS = "D5:1 C#5 B4 A4 G4 F#4 G4 E4"
COLCHEIAS = "D4:.5 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4"
CORRIDA = "F#4:.5 D4 E4 C#5 D5 F#5 A5 A4 B4 G4 A4 F#4 D4 D5 D5:.75 C#5:.25"
SEMI = "D5:.25 C#5 D5 D4 C#4 A4 E4 F#4 D4 D5 C#5 B4 C#5 F#5 A5 B5 G5 F#5 E5 G5 F#5 E5 D5 C#5 B4 A4 G4 F#4 E4 G4 F#4 E4"
FAMOSA = """A5:.25 F#5:.125 G5 A5:.25 F#5:.125 G5 A5 A4 B4 C#5 D5 E5 F#5 G5 F#5:.25 D5:.125 E5 F#5:.25 F#4:.125 G4 A4 B4 A4 G4 A4 F#4 G4 A4
G4:.25 B4:.125 A4 G4:.25 F#4:.125 E4 F#4 E4 D4 E4 F#4 G4 A4 B4 G4:.25 B4:.125 A4 B4:.25 C#5:.125 D5 A4 B4 C#5 D5 E5 F#5 G5 A5"""
LARGA = "A5:1.5 G5:.5 F#5:1.5 E5:.5 D5:1.5 F#5:.5 B5:1 A5:1"  # o canto aberto do ponto alto
ARP = "D3:.25 A3 D4 F#4 | A2 E3 A3 C#4 | B2 F#3 B3 D4 | F#2 C#3 F#3 A3 | G2 D3 G3 B3 | D3 A3 D4 F#4 | G2 D3 G3 B3 | A2 E3 A3 C#4"
ACORDES = "D4+F#4 C#4+E4 D4+F#4 C#4+F#4 B3+D4 D4+F#4 B3+D4 C#4+E4"


def toca():
    fim_b = 8 * V + 4
    fator = [(0, .94), (4, 1), (2 * V, 1), (3 * V, 1.02), (5 * V, 1.03), (6 * V - 1, .97), (6 * V, .99), (7 * V, .98)] + [(b, .97 * v) for b, v in freia(8 * V - 5, 8 * V, .60)]
    tempo = Andamento(57, fim_b, fator, [(V, .06), (5 * V, .08), (6 * V, .12), (7 * V, .15), (8 * V, .25)], deriva=.008, comeco=.12, semente=31)
    L = lambda txt, giro, voz, u=1.0: linha(txt, giro * V, u, voz)
    # o cânone: o que o primeiro violino toca, o segundo repete um giro depois, e a viola dois
    v1 = L(TEMA, 1, "v1") + L(TERCAS, 2, "v1") + L(COLCHEIAS.replace("4", "5").replace("B3", "B4"), 3, "v1") + L(SEMI, 4, "v1") + L(FAMOSA, 5, "v1") + L(LARGA, 6, "v1") + L(TEMA, 7, "v1") + linha("D5:4", 8 * V, 1, "v1")
    v2 = L(TEMA, 2, "v2") + L(TERCAS, 3, "v2") + L(COLCHEIAS, 4, "v2") + L(TERCAS, 5, "v2") + L(TEMA, 6, "v2") + L(TERCAS, 7, "v2") + linha("A4:4", 8 * V, 1, "v2")
    va = L(TEMA.replace("5", "4").replace("B4", "B3").replace("A4", "A3").replace("C#4", "C#4"), 3, "va")
    for g in (1, 2, 4, 5, 6, 7):
        va += L(" ".join(a.split("+")[0] + ":1" for a in ACORDES.split()), g, "va")
    va += linha("F#4:4", 8 * V, 1, "va")
    vc = sum((L(BAIXO, g, "vc") for g in range(1, 8)), []) + linha("D3:4", 8 * V, 1, "vc")
    cb = [n for n in vc if n.b >= 3 * V]
    todos = [v1, v2, va, vc]
    for i, q in enumerate(todos):
        toca_em(q, tempo, 40 + i, adianta=0, solto=.008, liga=.03)
        forca(q, 80, semente=i)
    dur = float(tempo(fim_b)) + 6
    ondula = lambda alto: [(g * V + k, alto(g) + (.07 if k == 3.5 else 0)) for g in range(9) for k in (0, 3.5, 7)]
    niv = dict(v1=[0, .30, .40, .46, .58, .66, .84, .46, .30], v2=[0, 0, .30, .40, .46, .55, .72, .40, .28], va=[0, .25, .32, .42, .46, .56, .72, .36, .28], vc=[0, .28, .36, .44, .52, .60, .80, .38, .30])
    E = {k: no_tempo(tempo, ondula(lambda g, v=v: v[g])) for k, v in niv.items()}
    s = {n: arcos(*a, semente=i) for i, (n, a) in enumerate(dict(
        v1=("violinos", v1, E["v1"], dur, -.35), v2=("violinos", v2, E["v2"], dur, .18), va=("violas", va, E["va"], dur, .30), vc=("celos", vc, E["vc"], dur, .38)).items())}
    grave = arcos("contrabaixos", [type(n)(n.b, n.d, n.p - 12 if n.p >= 42 else n.p, "cb", n.v, n.t, n.s) for n in cb], E["vc"], dur, .1, naipe=False)

    pn = []
    for g in range(8):
        a = L(ARP, g, "arpejo")
        if g == 0:  # abre com a mão direita cantando de leve por cima
            a += L("D5:1 C#5 B4 A4 G4 A4 G4 E4", 0, "canto")
        pn += a
    pn += linha("D2+D3+A3+D4+F#4+A4:4", 8 * V, 1, "arpejo")
    toca_em(pn, tempo, 50, canto=("canto",), adianta=.015, abre=.03, solto=.006)
    vol = no_tempo(tempo, [(0, 0), (V - 1, 1), (V, -4), (3 * V, 0), (6 * V, 10), (7 * V - 1, 6), (7 * V, -3), (8 * V, -9)])
    for i, n in enumerate(pn):
        n.v = (68 if n.voz == "canto" else 50) + float(vol(n.t)) + (5 if n.b % 2 == 0 else 0) - (3 if n.b % 1 else 0) + ((i * 7) % 5 - 2) * .7
    p = piano.toca([(n.t, n.s, n.p, n.v) for n in pn], piano.Pedal(dur, pedais(tempo, range(0, 8 * V + 1), dur - 1.5)), dur, toque=.05)
    hp = []
    for g in (5, 6):
        for k, ac in enumerate(ARP.split("|")):
            q = ac.replace(":.25", "").split()
            hp += linha(" ".join(x.replace("3", "5").replace("2", "4") if j < 2 else x.replace("4", "6").replace("3", "5") for j, x in enumerate(q)), g * V + k, .25, "harpa")
    hp += linha("D3 A3 D4 F#4 A4 D5 F#5 A5 D6", 8 * V, .16, "harpa")
    toca_em(hp, tempo, 51, solto=.005)
    forca(hp, 74, semente=9)
    for n in hp:
        n.s = 2.2
    h = dedilha("harpa", hp, dur, pan=-.45, cala=.3)
    x = mistura([(s["v1"], -21.5, -9), (s["v2"], -25, -9), (s["va"], -26, -9), (s["vc"], -24, -11), (grave, -29, -14), (p, -24, -12), (h, -31, -9)], rt=2.3, brilho=.9)
    return dict(audio=x, notas=pn + v1 + v2 + va + vc + hp, tempo=tempo, compassos=list(range(0, 8 * V + 1, 4)), eqs=[("sino", 280, -1.5, .9), ("sino", 3200, -1.0, 1), ("agudo", 9000, 1)])
