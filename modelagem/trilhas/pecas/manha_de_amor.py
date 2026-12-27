"""Manhã de Amor, valsa-canção de Chiquinha Gonzaga (1847-1935), em arranjo próprio para dois violões e violoncelo.
Melodia e harmonia pela edição do OpenScore Lieder Corpus (CC0), um semitom abaixo, em Ré maior."""
from arranjo import forca, mistura, no_tempo
from instrumentos import arcos, dedilha
from interprete import Andamento, curva, freia, linha, toca_em

FICHA = dict(id="manha-de-amor", nome="Manhã de Amor", autor="Chiquinha Gonzaga", clima="Valsa brasileira, bem doce", estilo="violao",
             credito="Manhã de Amor, de Chiquinha Gonzaga, em domínio público. Arranjo próprio a partir da edição OpenScore (CC0). Violões: Universidade de Iowa, no pacote tonejs-instruments, de Nicholaus Brosowsky (CC BY 3.0). Violoncelos: VSCO 2 Community Edition (CC0).")
CANTO = """G4:1 F#4:1.5 G4:.5 | Bb4:1 Bb4:1.5 Eb4:.5 | D4:1 Bb4:1.5 C4:.5 | Bb3:3 | Ab4:1 G4 Ab4 | Bb4:1 C5 D5 | F5:1 Eb5 C5 | Bb4:3 |
G4:1 G4 G4 | G4:1 G4 G4 | G4:3 | G4:2 -:1 | F4:1 D5:1.5 F4:.5 | Eb4:1 C5:1.5 Eb4:.5 | D4:1 Bb4:2 | -:3 |
G4:1 F#4:1.5 G4:.5 | Bb4:1 Bb4:1.5 Eb4:.5 | D4:1 Bb4:1.5 C4:.5 | Bb3:3 | Ab4:1 G4 Ab4 | Bb4:1 C5:1.5 D5:.5 | F5:1 Eb5 C5 | Bb4:2 -:1 |
G4:1 G4 G4 | G4:1 G4 G4 | G4:3 | G4:2 -:1 | Bb4:1 G4 Eb4 | C4:1 D4:1.5 Eb4:.5 | F4:1 Bb4:2 | Eb4:3 |"""
A = "Bb3+Eb4+G4", "Bb3+D4+Ab4", "B3+F4+G4", "C4+Eb4+G4", "Bb3+D4+F4", "A3+Eb4+F4"
# (baixo, acorde) de cada compasso
HARM = [("Eb3", A[0]), ("Bb2", A[0]), ("F3", A[1]), ("Bb2", A[1]), ("F3", A[1]), ("Bb2", A[1]), ("Eb3", A[0]), ("Eb3", A[0]), ("D3", A[2]), ("G2", A[2]), ("C3", A[3]), ("Eb3", A[3]), ("F3", A[4]), ("F2", A[5]), ("Bb2", A[4]), None]
HARM2 = HARM[:12] + [("Bb2", A[0]), ("F2", A[5]), ("Bb2", A[1]), ("Eb2", A[0])]


def toca():
    I, n_c = 4, 4 + 32 + 4
    B = lambda c: 3.0 * c
    canto = linha("Bb4:1 Bb4 Eb4 | C4:1 D4:1.5 Eb4:.5 | F4:1 Bb4:2 | Eb4:3 |", 0, 1, "canto", 3) + linha(CANTO, B(I), 1, "canto", 3)
    canto += linha("Bb4:1 G4 Eb4 | C5:1 Ab4 F4 | G4:3 |", B(36), 1, "canto", 3)
    H = HARM2[12:16] + HARM + HARM2 + [("Eb3", A[0]), ("Bb2", A[1]), ("Eb2", A[0])]
    ac = []
    for c, h in enumerate(H):
        if h:
            ult = c == len(H) - 1
            ac += linha(f"{h[0]}:3", B(c), 1, "baixo") + ([] if ult else linha(f"-:1 {h[1]}:1 {h[1]}:.9", B(c), 1, "acorde"))
    ac += linha("C5:.5 Bb4 Ab4 F4", B(I + 14) + 1, 1, "passagem") + linha("D4:.5 Bb3 Ab3 F3 D3 Bb2", B(I + 15), 1, "passagem")
    ac += linha("Bb2 Eb3 G3 Bb3 Eb4 G4", B(38) + .15, .22, "passagem")
    # segunda vez: uma terça acompanha o canto no violão de trás
    terca = linha("Eb4:1 D4:1.5 Eb4:.5 | G4:1 G4:1.5 Bb3:.5 | -:3 | -:3 | F4:1 Eb4 F4 | Ab4:1 Ab4:1.5 Bb4:.5 | D5:1 C5 Ab4 | G4:2 -:1", B(I + 16), 1, "terca", 3)
    ch = linha("G2:3 | G2 | F2 | F2 | Ab2 | Ab2 | Eb3:3 | G2 | F2 | F2 | Eb2 | Eb2 | G2 | F2 | D2 | Eb2 | G2 | F2 | Eb2", B(I + 16), 1, "celo", 3)
    for n in canto + ac + terca + ch:
        n.p -= 1
    fator = [(0, .92), (6, 1.0), (9, .9), (12, .97), (18, 1.03), (33, .97), (36, 1.0), (48, 1.02), (54, .97), (58, .88), (60, .97), (66, 1.04), (81, .98), (84, 1.02), (96, 1.0), (102, .92), (105, .88), (108, .92)] + [(b, .9 * v) for b, v in freia(110, 114, .6)]
    tempo = Andamento(108, B(n_c), fator, [(12, .16), (36, .08), (60, .18), (84, .08), (105, .08), (108, .15), (114, .25)], deriva=.014, comeco=.1, semente=61)
    toca_em(canto + terca, tempo, 62, canto=("canto",), adianta=.02, solto=.009, liga=.03)
    toca_em(ac, tempo, 63, abre=.011, solto=.007, liga=0)
    toca_em(ch, tempo, 64, solto=.005, liga=.02)
    frase = curva([(b0 + k, v) for b0 in (12, 24, 36, 48, 60, 72, 84, 96) for k, v in ((0, -3), (6, 4), (11, -4))] + [(0, -4), (6, 1), (11, -5), (114, -10)])
    forca(canto, 86, frase, sobe=3, semente=1)
    forca(terca, 72, semente=2)
    forca(ac, 72, lambda b: .5 * float(frase(b)), semente=3)
    for n in ac:
        n.v += {"baixo": 5, "acorde": -8 - (2 if n.b % 3 >= 2 else 0), "passagem": 2}[n.voz]
    for n in canto:
        n.s = min(n.s, 3.2)
    dur = float(tempo(B(n_c - 1))) + 6
    v1 = dedilha("violao", canto, dur, pan=-.22, vibra=("canto",), brilho=1.5, semente=1)
    v2 = dedilha("violao", ac, dur, pan=.3, brilho=-1.5, cordas=(38, 45, 50, 55, 59, 64), semente=2)
    v3 = dedilha("violao", terca, dur, pan=.45, vibra=("terca",), brilho=-1, semente=3)
    c = arcos("celos", ch, no_tempo(tempo, [(60, .15), (72, .32), (82, .2), (96, .36), (107, .22), (114, .15), (117, .05)]), dur, .15, semente=4)
    x = mistura([(v1, -19, -12), (v2, -21, -13), (v3, -26, -12), (c, -27.5, -9)], rt=1.6, brilho=1.0)
    return dict(audio=x, notas=canto + ac + terca + ch, tempo=tempo, compassos=[B(c) for c in range(39)], eqs=[("sino", 220, -2, 1), ("sino", 3000, -2.5, .8)])
