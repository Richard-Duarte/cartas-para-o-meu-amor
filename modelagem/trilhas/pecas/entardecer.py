"""Entardecer: composição própria para violão dedilhado (sexta corda em ré), segundo violão e cordas."""
from arranjo import forca, mistura, no_tempo
from instrumentos import arcos, dedilha
from interprete import Andamento, curva, freia, linha, toca_em

FICHA = dict(id="entardecer", nome="Entardecer", autor="Trilha da casa", clima="Pôr do sol na varanda", estilo="violao",
             credito="Entardecer, composição e interpretação próprias. Violões: Universidade de Iowa, no pacote tonejs-instruments, de Nicholaus Brosowsky (CC BY 3.0). Cordas: VSCO 2 Community Edition (CC0).")
# baixo, segundo baixo e as três cordas de cima
ACO = dict(D="D2 A2 F#3 A3 E4", Bm="B2 F#3 A3 D4 F#4", G="G2 D3 G3 B3 F#4", As="A2 E3 G3 D4 E4", A="A2 E3 G3 C#4 E4", DF="F#2 D3 A3 D4 F#4", Em="E2 B2 G3 D4 E4",
           AG="G2 E3 A3 C#4 E4", Fm="F#2 C#3 A3 C#4 E4", D7="D2 C3 F#3 A3 D4", Gm="G2 D3 Bb3 D4 E4", B7="B2 F#3 A3 D#4 F#4", GD="D2 D3 G3 B3 D4", D0="D2 A2 F#3 A3 D4")
HARM = "D GD D Bm G As DF G Em As G AG Fm Bm Em A D0 D7 G Gm DF B7 Em A D0 GD".split()
CANTO = """F#4:1.5 A4:.5 D5:1.5 C#5:.5 | B4:3 A4:.5 F#4 | G4:1.5 B4:.5 D5:1 B4 | A4:3 -:1 | F#4:1.5 A4:.5 D5:1.5 E5:.5 | D5:1 B4:2 A4:.5 B4 | G4:1.5 F#4:.5 E4:1 G4 | A4:3 F#4:.5 G4 |
B4:2 A4:.5 G4 B4:1 | C#5:1.5 B4:.5 A4:2 | A4:2 G4:.5 F#4 E4:1 | F#4:3 -:.5 F#4 | G4:1.5 A4:.5 B4:1 D5 | C#5:2 B4:.5 A4 G4:1 | F#4:3 A4:1 | C5:2 A4:1 F#4 |
B4:1.5 C#5:.5 D5:2 | E5:1.5 D5:.5 Bb4:2 | A4:2.5 F#4:.5 A4:1 | B4:1 A4 F#4 D#4 | G4:1.5 F#4:.5 E4:1 B4 | A4:2 G4:1 E4 | F#4:4 | B4:1.5 A4:.5 G4:1 E4 | D4:4 |"""
CORDAS = dict(violinos="B4:4 | A4 | C#5 | D5 | B4 | A4 | A4 | C5 | D5 | D5 | D5 | D#5 | B4 | C#5 | A4 | B4 | A4", violas="D4:4 | E4 | E4 | F#4 | G4 | G4 | F#4 | F#4 | D4 | G4 | F#4 | F#4 | G4 | G4 | F#4 | G4 | F#4",
              celos="D3:4 | C#3 | A3 | F#3 | D3 | E3 | D3 | F#3 | D3 | Bb2 | D3 | B2 | B2 | A2 | D3 | D3 | D3")


def toca():
    B = lambda c: 4.0 * c
    ded = []
    for c, h in enumerate(HARM):
        b1, b2, x, y, z = ACO[h].split()
        fig = [b1, x, y, z, b2, y, z, y] if c % 2 == 0 else [b1, x, z, y, b2, x, y, z]
        for i, q in enumerate(fig):
            n = linha(q, B(c) + i * .5, 1, "baixo" if i in (0, 4) else "dedo")
            n[0].d = 4 - i * .5
            ded += n
        if c % 4 == 3:  # uma semicolcheia de vez em quando, como quem brinca
            ded += [m for m in linha(x, B(c) + 3.75, .25, "dedo")]
    ded += linha("D2 A2 D3 F#3 A3 D4 F#4", B(26), .2, "dedo")
    for n in ded:
        if n.b >= B(26):
            n.d = 4
    canto = linha(CANTO, B(2), 1, "canto", 4)
    fator = [(0, .92), (4, 1.0), (8, .97), (20, 1.02), (23, .95), (24, 1), (38, .96), (40, 1.0), (52, 1.04), (62, 1.0), (71, .92), (72, 1.0), (80, 1.02), (88, .98), (94, .92)] + [(b, .92 * v) for b, v in freia(96, 104, .62)]
    tempo = Andamento(76, B(28), fator, [(8, .1), (24, .06), (40, .15), (72, .2), (84, .08), (100, .1), (104, .3)], deriva=.012, comeco=.1, semente=71)
    toca_em(ded, tempo, 72, abre=.01, solto=.007, liga=0)
    toca_em(canto, tempo, 73, solto=.010, liga=.04)
    for n in canto:
        n.t -= .012
    onda = curva([(0, -4), (8, 0), (20, 3), (23, -2), (40, 0), (54, 5), (70, 2), (76, 8), (84, 4), (96, -3), (104, -9)])
    forca(ded, 74, onda, lambda b: 5 if b % 4 == 0 else 2 if b % 4 == 2 else -4, semente=1)
    forca(canto, 84, onda, lambda b: 1.5 if b % 2 == 0 else 0, sobe=4, semente=2)
    dur = float(tempo(B(26))) + 7
    cord = {k: linha(v, B(10), 1, k, 4) for k, v in CORDAS.items()}
    arco = no_tempo(tempo, [(40, .06), (48, .24), (56, .36), (68, .30), (76, .58), (84, .44), (96, .22), (104, .15), (108, .02)])
    S = []
    for i, (k, q) in enumerate(cord.items()):
        toca_em(q, tempo, 80 + i, solto=.012, liga=.03)
        S.append(arcos(k, q, arco, dur, (-.4, .15, .4)[i], semente=i))
    v1 = dedilha("violao", ded, dur, pan=.22, brilho=-.5, cordas=(38, 45, 50, 55, 59, 64), semente=1)
    v2 = dedilha("violao", canto, dur, pan=-.18, brilho=1, vibra=("canto",), semente=2)
    x = mistura([(v1, -20.5, -12), (v2, -19, -11), (sum(S), -25, -8)], rt=2.0)
    return dict(audio=x, notas=ded + canto + sum(cord.values(), []), tempo=tempo, compassos=[B(c) for c in range(27)], eqs=[("sino", 200, -2, 1), ("sino", 3000, -2.5, .8)])
