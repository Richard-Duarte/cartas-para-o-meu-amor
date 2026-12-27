"""Domingo no mar: bossa própria para violão, contrabaixo, escovinhas, vibrafone e flauta."""
import numpy as np
from arranjo import forca, mistura, no_tempo
from instrumentos import arcos, bateria, bumbo, dedilha
from interprete import Andamento, altura, curva, linha, toca_em

FICHA = dict(id="bossa", nome="Domingo no Mar", autor="Trilha da casa", clima="Bossa leve, de bem", estilo="alegre",
             credito="Domingo no Mar, composição e interpretação próprias. Violão: Universidade de Iowa, no pacote tonejs-instruments, de Nicholaus Brosowsky (CC BY 3.0). Contrabaixo e flauta: VSCO 2 Community Edition (CC0). Vibrafone: VCSL (CC0). Escovinhas: FluidR3 GM, de Frank Wen (MIT).")
# fundamental, quinta e o acorde do violão
ACO = dict(C="C3 G2 G3 B3 E4", C9="C3 G2 G3 B3 D4", Dm="D3 A2 F3 C4 D4", G="G2 D3 F3 B3 E4", G9="G2 D3 F3 Ab3 B3", Em="E2 B2 G3 B3 D4", A="A2 E2 G3 Bb3 C#4", F="F2 C3 A3 C4 E4",
           Fm="F2 C3 Ab3 C4 D4", D="D3 A2 F#3 C4 E4", Cf="C3 G2 E3 A3 D4")
FA, FA2, FB = "C C9 Dm G Em A Dm G", "C C9 Dm G Em A Dm G9", "F Fm Em A D D Dm G9"
HARM = f"C C9 Dm G {FA} {FA2} {FB} {FA2} C Fm C Fm Cf Cf".split()
A1 = """-:.5 G4 E5:1.5 D5:.5 B4:1 | B4:1.5 G4:2.5 | -:.5 A4 F5:1.5 E5:.5 C5:1 | D5:1.5 B4:2.5 | -:.5 B4 G5:1.5 D5:.5 E5:1 | C#5:1.5 Bb4 A4:1 | A4:.5 C5 F5:1.5 E5:.5 D5:1 |"""
A = A1 + " B4:1.5 D5:1.5 G4:1 | "
A2 = """-:.5 G4 E5:1.5 D5:.5 G5:1 | B4:1.5 G4:2 B4:.5 | A4:.5 A4 F5:1.5 E5:.5 C5:1 | D5:1.5 E5 B4:1 | -:.5 B4 G5:1.5 D5:.5 E5:1 | C#5:1.5 E5 A4:1 | A4:.5 C5 F5:1.5 E5:.5 D5:1 | B4:1.5 D5:2 B4:.5 | """
BB = "A5:3 G5:.5 E5 | Ab5:3 F5:1 | G5:1.5 E5:.5 B4:2 | C#5:1 E5 G5:1.5 F5:.5 | F#5:3 E5:.5 D5 | A4:1.5 C5 E5:1 | F5:1.5 D5:.5 A4:2 | B4:1 D5 F5 Ab5 |"
CODA = "C5:1.5 G4:.5 E5:2 | D5:1.5 C5:.5 Ab4:2 | G4:1.5 B4:.5 E5:2 | D5:1.5 C5:.5 Ab4:2 | G4:4 |"


def toca():
    B = lambda c: 4.0 * c
    vio, bx, gol, bum = [], [], [], []
    for c, h in enumerate(HARM):
        r, q, *ac = ACO[h].split()
        prox = ACO[HARM[min(c + 1, len(HARM) - 1)]].split()[0]
        if c == len(HARM) - 1:
            break
        if c == len(HARM) - 2:
            vio += linha("+".join(ac) + ":5", B(c), 1, "violao")
            bx += linha(f"{r}:5", B(c), 1, "baixo")
            continue
        # batida de dois compassos, sincopada
        for t, d in (((0, 1.2), (1.5, 1.2), (3, .9)) if c % 2 == 0 else ((.5, .5), (1, 1.2), (2.5, 1.2))):
            vio += linha("+".join(ac) + f":{d}", B(c) + t, 1, "violao")
        if c >= 2:
            bx += linha(f"{r}:1.4 -:.1 {q}:.5 {q}:1.4 -:.1 {prox}:.5", B(c), 1, "baixo")
    n_f = len(HARM) - 2
    for c in range(4, n_f):
        for i in range(8):
            gol.append((B(c) + i * .5, 42 if i % 2 == 0 else 38, (50, 30, 42, 34, 52, 30, 42, 38)[i]))
        gol += [(B(c) + 1, 44, 48), (B(c) + 3, 44, 50)]
        gol += [(B(c) + t, 37, 44) for t in ((0, 1.5, 3) if c % 2 == 0 else (1, 2.5))]
        bum += [(B(c) + t, g) for t, g in ((0, 0), (1.5, -7), (2, -1), (3.5, -7))]
    vib = linha(A + A2, B(4), 1, "vibrafone", 4) + linha(A2, B(28), 1, "vibrafone", 4) + linha(CODA, B(36), 1, "vibrafone", 4)
    fl = linha(BB, B(20), 1, "flauta", 4) + linha("-:2 G5:2 | F5:1 E5:3 | -:4 | -:4 | -:2 B5:2 | A5:1 G5:3 | -:4 | -:4 | E5:4 | F5:4 | E5:4 | F5:4 | E5:4", B(28), 1, "flauta", 4)
    cama = {k: linha(v, B(20), 1, k, 4) for k, v in dict(
        violinos="C5:4 | C5 | B4 | Bb4 | C5 | C5 | C5 | B4 | B4 | B4 | C5 | B4 | B4 | Bb4 | A4 | Ab4 | G4 | Ab4 | G4 | Ab4 | G4",
        violas="A4:4 | Ab4 | G4 | G4 | F#4 | F#4 | F4 | F4 | G4 | G4 | F4 | D4 | G4 | G4 | F4 | F4 | E4 | F4 | E4 | F4 | E4").items()}
    tempo = Andamento(126, B(n_f + 2), [(0, .97), (8, 1), (B(35), 1), (B(38), .97), (B(39.5), .85), (B(41), .8)], [(B(40), .1)], deriva=.004, comeco=.1, semente=91)
    toca_em(vio, tempo, 1, abre=.007, solto=.006, liga=-.02)
    toca_em(bx, tempo, 2, solto=.006, liga=-.01)
    toca_em(vib, tempo, 3, solto=.011, liga=.15)
    toca_em(fl, tempo, 4, solto=.012, liga=.02)
    for n in vib:
        n.t += .012  # o canto senta um pouquinho atrás do tempo
    onda = curva([(0, -4), (16, 0), (46, 1), (80, 5), (110, 4), (112, 1), (140, 3), (146, -2), (162, -8)])
    forca(vio, 76, onda, lambda b: 2 if b % 2 == 0 else -1, semente=1)
    forca(bx, 80, onda, lambda b: 3 if b % 4 == 0 else -5 if b % 1 else 0, semente=2)
    forca(vib, 82, onda, lambda b: -3 if b % 1 else 2, sobe=3, semente=3)
    forca(fl, 80, semente=4)
    dur = float(tempo(B(n_f))) + 7
    rng = np.random.default_rng(5)
    g = [(max(0, float(tempo(b)) + rng.normal(0, .004) + (.008 if b % 1 else 0)), n, v + .8 * float(onda(b)) + rng.normal(0, 3)) for b, n, v in gol]
    esc = bateria(g, dur, 40)
    bb = bumbo([(float(tempo(b)), q + rng.normal(0, .6)) for b, q in bum], dur)
    v = dedilha("violao", vio, dur, pan=.32, brilho=-2, cala=.05, semente=1)
    c = dedilha("baixo", bx, dur, pan=0, cala=.06, brilho=1, semente=2)
    vb = dedilha("vibrafone", vib, dur, pan=-.2, cala=.22, semente=3)
    sopro = no_tempo(tempo, [(80, .45), (84, .7), (90, .5), (98, .75), (108, .55), (112, .35), (140, .35), (150, .3), (164, .1)])
    f = arcos("flauta", fl, sopro, dur, -.08, naipe=False, solta=.09, semente=4)
    arco = no_tempo(tempo, [(80, .15), (96, .4), (112, .3), (128, .4), (144, .25), (164, .1)])
    cm = 0
    for i, (k, q) in enumerate(cama.items()):
        toca_em(q, tempo, 10 + i, solto=.01)
        cm = cm + arcos(k, q, arco, dur, (-.45, .45)[i], semente=i)
    x = mistura([(v, -21.5, -15), (c, -22.5, -24), (vb, -20.5, -11), (f, -24.5, -10), (esc, -33, -15), (bb, -34, -30), (cm, -28.5, -8)], rt=1.4, brilho=1.1)
    return dict(audio=x, notas=vio + bx + vib + fl + sum(cama.values(), []), tempo=tempo, compassos=[B(i) for i in range(n_f + 1)], eqs=[("sino", 240, -1.5, 1), ("sino", 3000, -1, .9)])
