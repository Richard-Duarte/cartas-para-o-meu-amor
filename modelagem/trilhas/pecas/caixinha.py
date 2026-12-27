"""Valsinha da caixinha: composição própria para caixinha de música e cordas ao longe. No fim a corda vai acabando."""
from arranjo import forca, mistura, no_tempo
from instrumentos import arcos, caixinha
from interprete import Andamento, curva, freia, linha, toca_em

FICHA = dict(id="caixinha", nome="Valsa da Caixinha", autor="Trilha da casa", clima="Delicada, de caixinha", estilo="caixinha",
             credito="Valsa da Caixinha, composição e interpretação próprias. Caixinha de música feita por síntese própria. Cordas: VSCO 2 Community Edition (CC0).")
A1 = "B5:2 D6:1 | A5:2 D5:1 | G5:1.5 A5:.5 B5:1 | F#5:3 | E5:1 G5 C6 | B5:2 G5:1 | A5:1.5 B5:.5 C6:1 | A5:3 | "
A2 = "B5:2 D6:1 | A5:2 D6:1 | E6:1.5 D6:.5 B5:1 | D6:3 | C6:1 B5 A5 | G5:1 C6 Eb6 | D6:1 B5 A5 | G5:3 | "
BB = "G5:.5 A5 B5:1 E6 | D6:2 B5:1 | C6:.5 B5 A5:1 E6 | B5:2 D6:1 | C6:.5 D6 E6:1 A5 | B5:2 G5:1 | C#6:1 E6 G6 | F#6:2 D6:1 | "
A3 = "B5:.5 C6 B5:1 D6 | A5:.5 B5 A5:1 D6 | E6:1.5 D6:.5 B5:1 | D6:3 | C6:1 B5 A5 | G5:1 C6 Eb6 | D6:1 B5 A5 | G5:3 | "
CODA = "G5:1 B5 D6 | G5:1 C6 Eb6 | G5:1 B5 D6 | G5:3 |"
ACO = dict(G="G4 B4 D5", DF="F#4 A4 D5", Em="E4 G4 B4", Bm="D4 F#4 B4", C="C4 G4 E5", GB="D4 G4 B4", Am="E4 A4 C5", D="D4 A4 C5", Cm="Eb4 G4 C5", A="E4 G4 C#5", GD="D4 G4 B4")
H1, H2, H3 = "G DF Em Bm C GB Am D ", "G DF Em Bm C Cm GD G ", "Em Bm C GB Am Em A D "
HARM = ("G G " + H1 + H2 + H3 + H2 + "G Cm G G").split()


def toca():
    B = lambda c: 3.0 * c
    canto = linha(A1 + A2 + BB + A3 + CODA, B(2), 1, "canto", 3)
    ac = []
    for c, h in enumerate(HARM[:-1]):
        a, b, d = ACO[h].split()
        ac += linha(f"{a}:1 {b}:.5 {d} {b}:1" if c % 2 else f"{a}:1 {b} {d}", B(c), 1, "acomp")
        if h == "GD":
            ac = [n for n in ac if n.b < B(c) + 1.4] + linha("A4:.5 C5:1", B(c) + 1.5, 1, "acomp")
    fim = B(len(HARM) - 1)
    ac += linha("G4+B4+D5:3", fim, 1, "acomp")
    ult = linha("G5:.8 B5 D6 G6:3", fim + .8, 1, "canto")
    canto = [n for n in canto if n.b < fim] + ult
    fator = [(0, 1), (24, 1.01), (54, 1.0), (60, 1.02), (B(33), 1.0)] + freia(B(33), fim + 2.6, .42)
    tempo = Andamento(100, fim + 6, fator, [(6, .1)], deriva=.003, comeco=.1, semente=101)
    toca_em(canto, tempo, 1, solto=.005)
    toca_em(ac, tempo, 2, abre=.012, solto=.005)
    forca(canto, 84, curva([(0, 0), (30, 2), (54, 3), (74, 5), (100, 0), (fim + 3, -8)]), semente=1)
    forca(ac, 71, None, lambda b: 4 if b % 3 == 0 else 0, semente=2)
    dur = float(tempo(fim + 3.2)) + 5.5
    x1, x2 = caixinha(canto, dur), caixinha(ac, dur)
    linhas = dict(
        violinos="B4:3 | A4 | B4 | D5 | C5 | Eb5 | D5 | B4 | B4 | D5 | E5 | D5 | C5 | B4 | C#5 | D5 | D5 | D5 | E5 | D5 | E5 | Eb5 | D5 | B4 | B4 | C5 | B4 | B4:3",
        violas="G4:3 | F#4 | G4 | F#4 | G4 | G4 | G4 | G4 | G4 | F#4 | G4 | G4 | E4 | G4 | G4 | F#4 | G4 | A4 | G4 | F#4 | G4 | G4 | G4 | G4 | G4 | G4 | G4 | G4:3",
        celos="G3:3 | F#3 | E3 | B2 | C3 | C3 | D3 | G2 | E3 | B2 | C3 | G2 | A2 | E3 | A2 | D3 | G3 | F#3 | E3 | B2 | C3 | C3 | D3 | G2 | G2 | C3 | G2 | G2:3")
    arco = no_tempo(tempo, [(30, .02), (42, .25), (54, .3), (72, .55), (78, .42), (90, .6), (100, .3), (fim, .15), (fim + 3, .02)])
    st = 0
    todas = []
    for i, (k, v) in enumerate(linhas.items()):
        q = linha(v, B(10), 1, k, 3)
        toca_em(q, tempo, 5 + i, solto=.008, liga=.03)
        st = st + arcos(k, q, arco, dur, (-.4, .2, .45)[i], semente=i)
        todas += q
    x = mistura([(x1, -18.5, -11), (x2, -23.5, -11), (st, -25, -7)], rt=2.1, brilho=1.0)
    return dict(audio=x, notas=canto + ac + todas, tempo=tempo, compassos=[B(c) for c in range(len(HARM))], eqs=[("sino", 2800, -2, .8), ("grave", 200, 1.5)])
