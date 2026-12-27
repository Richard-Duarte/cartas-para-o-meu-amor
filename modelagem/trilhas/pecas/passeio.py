"""Passeio a dois: composição própria, alegre, com violões, piano, contrabaixo, palmas e cordas."""
import numpy as np
from arranjo import forca, mistura, no_tempo
from instrumentos import IDIO, arcos, bate, bumbo, dedilha
from interprete import Andamento, curva, linha, toca_em
import piano

FICHA = dict(id="passeio", nome="Passeio a Dois", autor="Trilha da casa", clima="Alegre, de mãos dadas", estilo="alegre",
             credito="Passeio a Dois, composição e interpretação próprias. Violões: Universidade de Iowa, no pacote tonejs-instruments, de Nicholaus Brosowsky (CC BY 3.0). Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0). Contrabaixo e cordas: VSCO 2 Community Edition (CC0). Palmas, chocalho e sininhos: VCSL (CC0).")
ACO = dict(G="G2 D3 G3 B3 D4 G4", Bm="B2 F#3 B3 D4 F#4 B4", C="C3 G3 C4 E4 G4 C5", D="D3 A3 D4 F#4 A4 D5", Em="E2 B2 G3 B3 E4 G4", Am="A2 E3 G3 C4 E4 A4", GB="B2 D3 G3 B3 D4 G4", F="F2 C3 A3 C4 E4 A4")
V, R = "G Bm C D G Em Am D ", "C D Bm Em C D G G "
HARM = ("G C G D " + V + R + "Em C GB D " + R + "C G G").split()
CV = "-:.5 D5 D5 E5 D5:1 B4 | D5:1.5 B4:.5 F#4:2 | -:.5 E5 E5 F#5 G5:1 E5 | D5:2.5 -:.5 B4 C5 | D5:1 G5 F#5:.5 E5 D5:1 | E5:1.5 B4:.5 G4:1 B4 | C5:1 B4:.5 A4 C5:1 E5 | D5:3 -:1 | "
CR = "E5:1 G5:1.5 E5:.5 G5:1 | A5:1.5 F#5:.5 D5:2 | B5:1 A5:.5 F#5 D5:1 F#5 | G5:3 D5:.5 E5 | G5:1 E5:.5 G5 C6:1 B5 | A5:1.5 F#5:.5 A5:1 F#5 | G5:3 -:1 | -:4 | "
PONTE = "G4:2 B4:1 E5 | E5:1.5 D5:.5 C5:2 | D5:2 G4:1 B4 | A4:3 -:1 | "


def toca():
    B = lambda c: 4.0 * c
    N = len(HARM) - 1  # o último é o acorde final
    v1, v2, bx, gol, pal, bum, sin = [], [], [], [], [], [], []
    for c, h in enumerate(HARM):
        q = ACO[h].split()
        if c == N:
            v1 += linha("+".join(q) + ":4", B(c), 1, "violao")
            bx += linha(q[0] + ":4", B(c), 1, "baixo")
            continue
        ponte, refrao = 20 <= c < 24, 12 <= c < 20 or c >= 24
        fig = [q[0], q[3], q[2], q[4], q[1], q[3], q[2], q[4]] if c % 2 == 0 else [q[0], q[2], q[4], q[3], q[1], q[4], q[2], q[3]]
        for i, x in enumerate(fig):
            n = linha(x, B(c) + i * .5, 1, "violao")
            n[0].d = min(1.6, 4 - i * .5)  # ninguém invade o acorde seguinte
            v1 += n
        if refrao:  # rasgueado leve no contratempo
            for t, d in ((0, .9), (1, .4), (1.5, .4), (2.5, .4), (3, .4), (3.5, .4)):
                v2 += linha("+".join(q[2:]) + f":{d}", B(c) + t, 1, "rasgueio")
        if c >= 4 and not ponte:
            bx += linha(f"{q[0]}:1.4 -:.1 {q[0]}:.4 -:.1 {q[1]}:1 {q[0]}:.9", B(c), 1, "baixo")
        elif ponte:
            bx += linha(f"{q[0]}:3.8", B(c), 1, "baixo")
        if (c >= 6 and not ponte) or c == 23:
            gol += [(B(c) + i * .5, (0, -7, -3, -7, -1, -7, -3, -6)[i]) for i in range(8)]
            bum += [(B(c), 0), (B(c) + 2, -1)] + ([(B(c) + 1.5, -5)] if refrao else [])
        if refrao:
            pal += [(B(c) + 1, 0), (B(c) + 3, 0)]
    canto = linha(CV, B(4), 1, "canto", 4) + linha(CR, B(12), 1, "canto", 4) + linha(PONTE, B(20), 1, "canto", 4) + linha(CR, B(24), 1, "canto", 4)
    canto += linha("E5:1 G5:1.5 E5:.5 C5:1 | B4:1.5 D5:.5 G5:2 | G5:4", B(32), 1, "canto", 4)
    sin = linha("-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | B4:.5 D5 G5:3 | B4:.5 D5 G5 B5:2.5", B(12), 1, "sinos") + linha("-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | B4:.5 D5 G5:3 | B4:.5 D5 G5 B5:2.5", B(24), 1, "sinos") + linha("G4:.5 D5 B4 D5 G5:2", B(2), 1, "sinos")
    ut = []  # assobio de cordas no segundo refrão
    cor = dict(violinos="G5:4 | F#5 | F#5 | G5 | G5 | F#5 | G5 | G5 | G5 | G5 | G5", violas="E4:4 | F#4 | F#4 | G4 | E4 | F#4 | D4 | D4 | E4 | D4 | D4", celos="C3:4 | D3 | B2 | E3 | C3 | D3 | G2 | G2 | C3 | G2 | G2")
    tempo = Andamento(106, B(N + 2), [(0, .98), (16, 1), (78, .99), (82, .95), (94, .96), (97, 1.01), (B(N) - 4, 1), (B(N), .78)], [(48, .03), (80, .06), (96, .10), (B(N), .15)], deriva=.004, comeco=.1, semente=121)
    onda = curva([(0, -3), (16, 0), (44, 3), (48, 8), (76, 8), (80, -4), (92, 2), (96, 10), (126, 10), (B(N), 2)])
    acento = lambda b: 4 if b % 4 == 0 else 1 if b % 1 == 0 else -4
    for i, (q, f, ab) in enumerate(((v1, 76, .008), (v2, 70, .009), (bx, 80, 0), (canto, 72, .008), (sin, 76, .01))):
        toca_em(q, tempo, i + 1, abre=ab, solto=.006, liga=0)
        forca(q, f, onda, acento if i != 3 else (lambda b: 2 if b % 1 == 0 else -2), sobe=2 if i == 3 else 0, semente=i)
    dur = float(tempo(B(N))) + 5.5
    rng = np.random.default_rng(3)
    em = lambda L, s=.005: [(max(0, float(tempo(b)) + rng.normal(0, s)), g) for b, g in L]
    # canto: piano com a oitava de baixo no refrão, dobrado por violão
    pn = [(n.t, n.s, n.p, n.v) for n in canto] + [(n.t + .008, n.s, n.p - 12, n.v - 12) for n in canto if n.b >= B(12) and not B(20) <= n.b < B(24)]
    ped = [(0.0, 0.0)] + [x for c in range(N + 1) for k in (0, 2) for x in ((float(tempo(B(c) + k)) + .0, 0.0), (float(tempo(B(c) + k)) + .16, .75))]
    p = piano.toca(pn, piano.Pedal(dur, ped), dur, toque=.12)
    dobra = [type(n)(n.b, n.d, n.p, "dobra", n.v + 6, n.t + .006, n.s) for n in canto if n.p <= 78]
    g1 = dedilha("violao", v1, dur, pan=-.4, brilho=0, cordas=(40, 45, 50, 55, 59, 64), semente=1)
    g2 = dedilha("violao", v2, dur, pan=.5, brilho=-1, cala=.04, semente=2)
    g3 = dedilha("violao", dobra, dur, pan=.12, brilho=1, semente=3)
    b = dedilha("baixo", bx, dur, cala=.05, brilho=2, semente=4)
    st = 0
    arco = no_tempo(tempo, [(80, .1), (96, .5), (112, .62), (126, .65), (136, .4), (140, .1)])
    todas = []
    for i, (k, v) in enumerate(cor.items()):
        q = linha(v, B(24), 1, k, 4)
        toca_em(q, tempo, 30 + i, solto=.008)
        st = st + arcos(k, q, arco, dur, (-.35, .2, .4)[i], semente=i)
        todas += q
    pz = linha("G4:.5 B4 D5 B4 G4:2 | -:4", B(4), 1, "pizz") + [n for c in range(8, 12) for n in linha("+".join(ACO[HARM[c]].split()[3:5]) + ":.5", B(c) + 1.5, 1, "pizz") + linha("+".join(ACO[HARM[c]].split()[3:5]) + ":.5", B(c) + 3.5, 1, "pizz")]
    toca_em(pz, tempo, 40)
    forca(pz, 78, semente=6)
    z = dedilha("pizz_violinos", pz, dur, pan=.35, cala=.1, semente=6)
    sh = bate([IDIO + f"Shaker, Small/Mid_ShakerHighFaster_{d}_rr{i}.wav" for d in ("Down", "Up") for i in (1, 2)], em(gol, .004), dur, .3, corta=.16, semente=1)
    pa = bate([IDIO + f"Claps/Clap_rr{i}.wav" for i in range(1, 7)], em(pal, .006), dur, -.1, corta=.35, semente=2)
    bb = bumbo(em(bum, .003), dur)
    si = dedilha("sinos", sin, dur, pan=.3, cala=.4, brilho=-3, semente=5)
    x = mistura([(p, -20.5, -14), (g3, -24, -13), (g1, -22.5, -15), (g2, -25.5, -15), (b, -23, -26), (st, -26, -9), (z, -31, -11), (sh, -41, -18), (pa, -30, -12), (bb, -29, -30), (si, -33, -10)], rt=1.3, brilho=1.1)
    return dict(audio=x, notas=v1 + v2 + bx + canto + todas + pz + sin, tempo=tempo, compassos=[B(c) for c in range(N + 1)], eqs=[("sino", 250, -2, 1), ("sino", 3000, -1.5, .9)])
