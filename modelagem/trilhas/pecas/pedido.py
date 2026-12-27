"""O pedido: composição própria para piano e cordas, para a hora do sim."""
import piano
from arranjo import forca, mistura, no_tempo
from instrumentos import arcos, dedilha
from interprete import Andamento, curva, freia, linha, pedais, toca_em

FICHA = dict(id="pedido", nome="O Pedido", autor="Trilha da casa", clima="Para a hora do sim", estilo="cordas",
             credito="O Pedido, composição e interpretação próprias. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0). Cordas e harpa: VSCO 2 Community Edition (CC0).")
A = "C5:1.5 A4:.5 F4:1 G4 | A4:3 C5:1 | D5:1.5 C5:.5 Bb4:1 F4 | G4:3 F4:.5 G4 | A4:1.5 C5:.5 F5:2 | Eb5:1 D5:2 C5:1 | Bb4:1.5 A4:.5 G4:1 D5 | C5:2 Bb4:1 G4 | "
BB = "F5:1.5 E5:.5 D5:2 | E5:1.5 D5:.5 C5:2 | D5:1 F5 Bb4:2 | C5:3 A4:1 | Bb4:1 D5 G5:1.5 F5:.5 | F5:1.5 E5:.5 D5:2 | G5:2 F5:1 Eb5 | F5:2 E5:1 G5 | "
CC = "C6:1.5 A5:.5 F5:1 G5 | A5:3 C6:1 | D6:1.5 C6:.5 Bb5:1 F5 | Db6:2 Bb5:1 G5 | A5:1.5 C6:.5 F6:2 | Eb6:1 D6:2 C6:1 | Bb5:1 A5 G5 D5 | C5:2 E5:1 G4 | "
FIM = "F4:1 A4 C5:2 | Bb4:1 G4 Db5:2 | "
# baixo e as notas do meio do arpejo
ACO = dict(F="F2 C3 A3 C4", FA="A2 F3 C4 F4", Bb="Bb2 F3 D4 F4", Bbm="Bb2 F3 Db4 G4", FC="C3 F3 A3 C4", DF="F#2 D3 A3 C4", Gm="G2 D3 Bb3 D4", C7="C3 G3 Bb3 E4", Dm="D3 A3 D4 F4", AmC="C3 A3 C4 E4",
           DmF="F2 D3 A3 D4", Eb="Eb2 Bb2 G3 Bb3", Cs="C3 G3 Bb3 F4")
H1, H2 = "F FA Bb Bbm FC DF Gm C7 ", "Dm AmC Bb FA Gm DmF Eb Cs "
HARM = ("F Bbm " + H1 + H2 + H1 + "F Bbm F").split()
C2 = {k: v for k, v in dict(
    violinos="A4:4 | G4 | F4 | G4 | F5 | F#5 | G5 | E5 | F5 | E5 | D5 | C5 | D5 | F5 | G5 | F5:2 E5 | " + CC + "C5:4 | Db5 | C5",
    violinos2="-:4 | -:4 | -:4 | -:4 | C5 | C5 | Bb4 | Bb4 | D5 | C5 | F4 | F4 | Bb4 | A4 | Bb4 | Bb4 | A5 | F5 | F5 | F5 | C5 | A5 | D5 | Bb4 | A4 | G4 | A4",
    violas="F4:4 | F4 | D4 | Db4 | A4 | A4 | G4 | G4 | A4 | A4 | F4 | F4 | G4 | F4 | G4 | G4 | F4 | C5 | D5 | Bb4 | A4 | F#4 | G4 | G4 | F4 | F4 | F4",
    celos="F3:4 | A2 | Bb2 | Bb2 | C3 | F#3 | G3 | C3 | D3 | C3 | Bb2 | A2 | G2 | F3 | Eb3 | C3 | F3 | A3 | Bb3 | Bb3 | C3 | F#3 | G3 | C3 | F2 | Bb2 | F2").items()}


def toca():
    B = lambda c: 4.0 * c
    pn = []
    for c, h in enumerate(HARM[:-1]):
        a, b, d, e = ACO[h].split()
        pn += linha(f"{a}:.5 {b} {d} {e} {d} {b} {d} {b}" if c % 2 == 0 else f"{a}:.5 {b} {d} {e} {b} {d} {e} {d}", B(c), 1, "arpejo")
        if 18 <= c < 25:
            x = linha(a, B(c), 1, "baixo")
            x[0].p -= 12
            pn += [n for n in x if n.p >= 24]
    canto = linha(A + BB + CC + FIM, B(2), 1, "canto", 4)
    oitava = []
    for n in canto:
        if B(18) <= n.b < B(25):
            m = type(n)(n.b, n.d, n.p - 12, "oitava")
            if not any(abs(q.b - n.b) < 1e-3 and q.p == m.p for q in pn):
                oitava.append(m)
    pn += canto + oitava + linha("F2+C3+A3+F4+C5+F5:4", B(28), 1, "canto")
    fator = [(0, .9), (4, .96), (8, .95), (14, 1.02), (22, .96), (28, 1.02), (38, .92), (40, 1.0), (56, 1.03), (66, 1.02), (70, .84), (72, .93), (76, 1.02), (90, 1.0), (98, .95), (102, .86), (104, .9)] + [(b, .9 * v) for b, v in freia(105, 112, .58)]
    tempo = Andamento(77, B(29), fator, [(8, .12), (24, .06), (40, .15), (56, .06), (72, .28), (88, .08), (104, .2), (112, .3)], deriva=.01, comeco=.1, semente=111)
    toca_em(pn, tempo, 1, canto=("canto",), adianta=.018, abre=.008, solto=.007, liga=.05)
    g = sorted((n for n in pn if n.b == B(28)), key=lambda n: n.p)
    for i, n in enumerate(g):
        n.t = float(tempo(B(28))) + .07 * i
    onda = curva([(0, 0), (8, 0), (20, 5), (30, 1), (40, 4), (56, 9), (66, 14), (72, 21), (92, 22), (100, 10), (104, 1), (110, -5), (112, -8)])
    frase = curva([(8 + 4 * k, 3 if k % 4 in (1, 2) else -2) for k in range(27)])
    for i, n in enumerate(pn):
        o = float(onda(n.b))
        n.v = {"canto": 64 + float(frase(n.b)) + o, "oitava": 52 + o, "baixo": 50 + .7 * o, "arpejo": 41 + .7 * o + (6 if n.b % 4 == 0 else 0) - (2 if n.b % 1 else 0)}[n.voz] + ((i * 7) % 5 - 2) * .7
    dur = float(tempo(B(28))) + 7.5
    p = piano.toca([(n.t, n.s, n.p, n.v) for n in pn], piano.Pedal(dur, pedais(tempo, [B(c) for c in range(29)] + [B(17) + 2], dur - 1.5)), dur, toque=.05)
    arco = no_tempo(tempo, [(8, .0), (24, .16), (38, .3), (41, .22), (56, .42), (66, .55), (71, .8), (74, .86), (90, .84), (98, .55), (104, .28), (112, .16), (116, .02)])
    S, cor = 0, []
    for i, (k, v) in enumerate(C2.items()):
        q = linha(v, B(2), 1, k, 4)
        toca_em(q, tempo, 20 + i, solto=.01, liga=.03)
        S = S + arcos(k.rstrip("2"), q, arco, dur, (-.42, .1, .3, .42)[i], semente=i)
        cor += q
    gl = linha("C4 E4 G4 Bb4 C5 E5 G5 Bb5", B(18) - .9, .11, "harpa") + linha("F4 A4 C5 F5 A5 C6", B(28) + .7, .14, "harpa")
    toca_em(gl, tempo, 30)
    forca(gl, 74, sobe=5)
    for n in gl:
        n.s = 1.6
    h = dedilha("harpa", gl, dur, pan=-.4, cala=.3)
    x = mistura([(p, -19.5, -12), (S, -20.5, -8), (h, -33, -8)], rt=2.4, brilho=.95)
    return dict(audio=x, notas=pn + cor + gl, tempo=tempo, compassos=[B(c) for c in range(29)], eqs=[("sino", 280, -1.8, .9), ("sino", 3200, -1, 1), ("agudo", 9000, 1)])
