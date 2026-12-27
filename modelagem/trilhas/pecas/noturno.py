"""Noturno op. 9 nº 2, de Frédéric Chopin (1832). Compassos 1 a 4, 9 a 16 e os dois últimos.
Notas pela primeira edição (Kistner, 1832), na transcrição do Instituto Chopin (CC-BY 4.0), com os erros de imprensa corrigidos."""
import piano
from interprete import Andamento, Nota, altura, curva, freia, linha, toca_em
from motor import reverbera

FICHA = dict(id="noturno", nome="Noturno op. 9 nº 2", autor="Frédéric Chopin", clima="Apaixonada, para dançar juntinho", estilo="piano",
             credito="Noturno op. 9 nº 2, de Frédéric Chopin, em domínio público. Interpretação própria a partir da primeira edição transcrita pelo Instituto Fryderyk Chopin (CC BY 4.0). Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).")
C = 6.0  # 12/8, contado em semínimas (12 colcheias)
em = lambda comp, colcheia=0: 0.5 + (comp - 1) * C + colcheia / 2

CANTO = """G5:4 F5:1 G5 F5:3 Eb5:2 Bb4:1 | G5:2 C5:1 C6:2 G5:1 Bb5:3 Ab5:2 G5:1 | F5:3 G5:2 D5:1 Eb5:3 C5 |
Bb4:1 D6 C6 Bb5:.5 Ab5 G5 Ab5 C5 D5 Eb5:4 D5:1 Eb5 |
F5:3 G5:2 F5:1 F5:3 C5 | Eb5:1 Eb5 Eb5 Eb5 D5:.5 Eb5 F5:.75 Eb5:.25 Eb5:3 Bb4 | Bb5:3 A5:2 G5:1 F5:3 D5 |
Eb5:3 D5:1 C5 D5 Bb4 B4 B4 C5 C5 D5 |
G5:2 A4:.5 Bb4 Cb5 Bb4 C#5 D5 G5:.75 F5:.25 F5:2 Eb5:1.5 F5:.5 Eb5 D5 Eb5 F5 | G5:.5 B4 C5 Db5 C5 F5 E5 Ab5 G5 Db6 C6 G5 Bb5:3 Ab5:2 G5:1 |
F5:3 G5:1 G5 D5 Eb5:3 C5 | Bb4:1 D6 C6 C6:3/13 B5 Bb5 A5 Ab5 F5 D5 Cb5 Bb4 D5 G5 F5 Eb5 Eb5:6 |"""
# vozes de dentro da mão direita (c. 11 e 12 da peça)
DENTRO = {(7, 6): "A4:3", (7, 9): "Bb4:3", (8, 0): "G4:3", (8, 3): "A4:1 A4 A4 F4 F#4 E4 E4+Bb4 F4+A4 Ab4"}
# mão esquerda: baixo e dois acordes por tempo
ESQUERDA = """Eb2 G3+Eb4 Bb3+Eb4+G4 Eb3 Ab3+D4 Cb4+D4+Ab4 Eb2 G3+Eb4 Bb3+Eb4+G4 D2 G3+Eb4 Bb3+Eb4+G4 |
C2 G3+E4 Bb3+E4+G4 C3 G3+E4 C4+E4+Bb4 F2 F3+Db4 Bb3+Db4+E4 F2 F3+C4 Ab3+C4+F4 |
Bb2 F3+D4 Bb3+D4+Ab4 B2 G3+F4 D4+F4+G4 C3 G3+Eb4 C4+Eb4+G4 A2 Gb3+Eb4 C4+Eb4+Gb4 |
Bb2 F3+Eb4 Bb3+Eb4+Ab4 Bb1 F3+D4 Bb3+Ab4 Eb2 G3+Eb4 Bb3+Eb4+G4 Eb3 G3+Eb4 Bb3+Eb4+G4 |
Bb2 F3+D4 Bb3+D4+F4 Bb2 F3+D4 Bb3+D4+F4 A2 F3+C4 C4+F4 A2 F3+C4 C4+F4 |
Ab2 Eb3+C4 Ab3+C4+Eb4 Ab1 Eb3+Cb4 Ab3+Cb4+Eb4 Eb2 G3+Eb4 Bb3+Eb4+G4 Eb3 G3+Eb4 Bb3+Eb4+G4 |
E2 E3+Db4 Bb3+Db4+G4 E2 E3+C4 Bb3+C4+G4 F2 F3+Eb4 C4+Eb4+F4 G2 G3+Db4 Bb3+Db4+G4 |
C2 G3+Eb4 C4+Eb4+G4 F2 F3+Eb4 C4+Eb4+F4 Bb3+D4 A3+D#4 G#3 G3 F3+C4+Eb4 Bb3+F4 |
Eb2 G3+Eb4 Bb3+Eb4+G4 Eb3 Ab3+D4 Bb3+D4+Ab4 Eb3 G3+Eb4 Bb3+Eb4+G4 D3 G3+Eb4 Bb3+Eb4+G4 |
C3 G3+E4 Bb3+E4+G4 C3 G3+E4 C4+E4+Bb4 F2 F3+Db4 Bb3+Db4+E4 F2 F3+C4 Ab3+C4+F4 |
Bb2 F3+D4 Bb3+D4+Ab4 B2 G3+F4 D4+F4+G4 C3 G3+Eb4 C4+Eb4+G4 A2 Gb3+Eb4 C4+Eb4+Gb4 |
Bb2 F3+Eb4 Bb3+Eb4+Ab4 Bb1 F3+D4 Bb3+D4+Ab4 Eb2 G3+Eb4 Bb3+Eb4+G4 Eb3 G3+Eb4 Bb3+Eb4+G4 |
Eb2 Bb3:2 Eb3:1 Bb3:2 Eb2:1 Bb3:2 Eb3:1 Bb3:2 |"""


def enfeite(N, b, notas, passo, quem=None):
    """Troca a nota do canto que começa em b por um enfeite de notas rápidas (a última fica com o resto)."""
    n = next(x for x in N if x.voz == "canto" and abs(x.b - b) < 1e-3)
    fim, q = n.b + n.d, []
    for i, (nome, w) in enumerate(notas):
        q.append(Nota(b, w * passo, altura(nome), "canto", arte="enfeite" if i else ""))
        b += w * passo
    q[-1].d = fim - q[-1].b
    N.remove(n)
    N += q


def toca():
    N = [Nota(0, 0.5, altura("Bb4"), "canto")] + linha(CANTO, em(1), 0.5, "canto", C)
    for (c, k), txt in DENTRO.items():
        N += linha(txt, em(c, k), 0.5, "dentro")
    for i, n in enumerate(linha(ESQUERDA, em(1), 0.5, "acorde", C)):
        n.voz = "baixo" if abs(((n.b - 0.5) * 2) % 3) < 1e-3 and not (em(8, 6) <= n.b < em(9)) else "acorde"
        N.append(n)
    # final: o acorde de mi bemol embala e se despede (c. 33 e 34)
    for k in range(4):
        N += linha("Eb5:1 Bb4 G5", em(13, 3 * k), 0.5, "canto") + linha("G4:1", em(13, 3 * k), 0.5, "dentro") + linha("Bb2:1", em(13, 3 * k + 2), 0.5, "acorde")
    N += linha("Eb5:3 Eb6", em(14), 0.5, "canto") + linha("Eb3+Bb3+G4:3 Eb4+Bb4+G5", em(14), 0.5, "acorde") + linha("Eb2+Bb2+G3+Eb4:6", em(14, 6), 0.5, "acorde")
    # grupeto do dó, trinado do fá e mordente do mi bemol
    enfeite(N, em(2, 2), [("C5", 2.2), ("D5", 1), ("C5", 1), ("B4", 1), ("C5", 1.1)], 0.5 / 6.3)
    trino = [("F5", 1.9), ("G5", 1.25), ("F5", 1.1)] + [("G5", 1), ("F5", 1)] * 5 + [("Eb5", 1.15), ("F5", 1.3)]
    enfeite(N, em(11), trino, 1.5 / sum(w for _, w in trino))
    enfeite(N, em(9, 10), [("Eb5", 1), ("F5", 1), ("Eb5", 1.6)], 0.25 / 3.6)

    fim_b = em(15)
    fator = [(0, 0.80), (em(1), 0.88), (em(1, 3), 0.98), (em(1, 9), 0.97), (em(2), 0.95), (em(2, 3), 0.99), (em(2, 6), 1.0), (em(2, 9), 1.04), (em(3), 1.03), (em(3, 6), 1.02), (em(4), 0.96), (em(4, 1), 0.90), (em(4, 3), 0.99), (em(4, 6), 0.95),
             (em(4, 10), 0.98), (em(5), 1.05), (em(5, 6), 1.03), (em(6), 0.99), (em(6, 3), 0.90), (em(6, 5), 0.80), (em(6, 7), 0.92), (em(6, 11), 0.93), (em(7), 1.06), (em(7, 6), 1.08), (em(8), 1.02), (em(8, 5), 0.97), (em(8, 8), 0.88),
             (em(8, 11), 0.74), (em(9), 0.90), (em(9, 3), 1.0), (em(9, 9), 1.03), (em(10), 1.06), (em(10, 4), 1.10), (em(10, 6), 0.99), (em(10, 9), 1.04), (em(11), 0.99), (em(11, 3), 1.0), (em(11, 9), 0.98), (em(12), 0.93), (em(12, 1), 0.86), (em(12, 3), 0.74),
             (em(12, 5), 0.70), (em(12, 6), 0.88), (em(13), 0.98)] + [(b, 0.98 * v) for b, v in freia(em(13, 2), em(14, 6), 0.52)]
    respiros = [(em(2, 3), 0.10), (em(3), 0.05), (em(4, 1), 0.10), (em(5), 0.06), (em(6), 0.05), (em(9), 0.20), (em(10, 6), 0.09), (em(12, 1), 0.14), (em(12, 6), 0.12), (em(13), 0.10), (em(14), 0.12), (em(14, 6), 0.22)]
    tempo = Andamento(62, fim_b, fator, respiros, deriva=0.012, comeco=0.10, semente=21)

    canto = curva([(0, 57), (em(1), 74), (em(1, 4), 66), (em(1, 6), 70), (em(1, 9), 66), (em(1, 11), 60), (em(2), 74), (em(2, 2), 65), (em(2, 3), 86), (em(2, 5), 76), (em(2, 6), 82), (em(2, 9), 75), (em(3), 70), (em(3, 3), 74), (em(3, 6), 68), (em(3, 9), 63),
                   (em(4), 62), (em(4, 1), 82), (em(4, 3), 74), (em(4, 5), 65), (em(4, 6), 68), (em(4, 11), 64), (em(5), 68), (em(5, 3), 73), (em(5, 6), 64), (em(5, 9), 58), (em(6), 60), (em(6, 3), 64), (em(6, 5), 66), (em(6, 6), 60), (em(6, 9), 56),
                   (em(7), 80), (em(7, 3), 78), (em(7, 6), 76), (em(7, 9), 70), (em(8), 68), (em(8, 3), 71), (em(8, 6), 70), (em(8, 9), 78), (em(8, 11), 82), (em(9), 84), (em(9, 2), 68), (em(9, 5), 79), (em(9, 6), 75), (em(9, 9), 71), (em(9, 11), 74),
                   (em(10), 80), (em(10, 1), 72), (em(10, 4), 88), (em(10, 5), 85), (em(10, 6), 92), (em(10, 9), 84), (em(11), 76), (em(11, 4), 77), (em(11, 6), 72), (em(11, 9), 66), (em(12), 64), (em(12, 1), 86), (em(12, 3), 74), (em(12, 4.8), 60),
                   (em(12, 6), 66), (em(13), 55), (em(13, 6), 50), (em(14), 46), (em(14, 3), 42), (em(14, 6), 40)])
    fundo = curva([(0, 38), (em(1), 42), (em(2, 6), 48), (em(3, 9), 42), (em(4), 43), (em(5), 41), (em(6), 38), (em(6, 9), 37), (em(7), 47), (em(7, 9), 45), (em(8, 6), 45), (em(8, 11), 53), (em(9), 47), (em(10), 48), (em(10, 6), 57),
                   (em(11), 48), (em(12), 45), (em(12, 6), 41), (em(13), 38), (em(14), 40), (em(14, 6), 36)])
    for i, n in enumerate(N):
        f, c = float(fundo(n.b)), float(canto(n.b))
        n.v = {"canto": c + 5, "dentro": c - 12, "baixo": f + 7, "acorde": f - 4}[n.voz]
        if n.arte == "enfeite":
            n.v -= 9
        elif n.voz == "canto" and n.d <= 0.26:
            n.v -= 3
        if n.voz == "acorde" and abs(((n.b - 0.5) * 2) % 3 - 2) < 1e-3:
            n.v -= 2.5  # a terceira colcheia é a mais leve
        n.v += ((i * 7919) % 11 - 5) * 0.35
    toca_em(N, tempo, 9, canto=("canto",), adianta=0.020, abre=0.008, solto=0.006, liga=0.06)
    # a corrida do c. 16 começa parada e se solta; o arpejo do c. 13 sobe antes do tempo
    corrida = sorted((n for n in N if n.voz == "canto" and em(12, 3) - 1e-3 <= n.b < em(12, 6) - 1e-3), key=lambda n: n.b)
    t0, t1 = float(tempo(em(12, 3))), float(tempo(em(12, 6)))
    pesos = [2.1, 1.35, 1.05, 0.95, 0.9, 0.9, 0.85, 0.85, 1.0, 0.95, 1.05, 1.2, 1.5]
    a = 0.0
    for n, w in zip(corrida, pesos):
        n.t = t0 + (t1 - t0) * a / sum(pesos)
        a += w
        n.s = (t1 - t0) * w / sum(pesos) + 0.04
    for i, nome in enumerate(("G4", "Bb4", "Eb5")):
        n = Nota(em(9), 0.4, altura(nome), "enfeite", 56 + 4 * i)
        n.t = float(tempo(em(9))) - 0.36 + 0.115 * i
        n.s = 0.42
        N.append(n)
    ult = sorted((n for n in N if abs(n.b - em(14, 6)) < 1e-3), key=lambda n: n.p)
    for i, n in enumerate(ult):
        n.t, n.s = float(tempo(em(14, 6))) + 0.05 * i, 4.0
    fim = float(tempo(em(14, 6))) + 8.0

    r = [(0.0, 1.0)]
    for c in range(1, 14):
        for k in (0, 3, 6, 9):
            t = float(tempo(em(c, k)))
            r += [(t + 0.01, 0.0), (t + 0.19, 1.0)]
            if c < 13:  # como Chopin marcou: o pé alivia na terceira colcheia
                r.append((float(tempo(em(c, k + 2))) + 0.10, 0.45))
    r = [x for x in r if not (float(tempo(em(12, 3))) + 0.2 < x[0] < float(tempo(em(12, 6))))]
    for q in range(1, 6):  # na corrida cromática o pé só vibra
        tq = float(tempo(em(12, 3 + q * 0.5)))
        r += [(tq, 0.25), (tq + 0.07, 0.6)]
    r += [(float(tempo(em(14))) + 0.035, 0.0), (float(tempo(em(14))) + 0.18, 1.0), (float(tempo(em(14, 6))) + 0.03, 0.35), (float(tempo(em(14, 6))) + 0.2, 1.0), (fim - 1.6, 0.0)]
    seco = piano.toca([(n.t, n.s, n.p, n.v) for n in N], piano.Pedal(fim, r), fim, toque=0.05, semente=10)
    x = seco + reverbera(seco, -12.5, rt=2.2, brilho=0.95)
    return dict(audio=x, notas=N, tempo=tempo, compassos=[em(c) for c in range(1, 15)], eqs=[("sino", 320, -1.2, 0.9), ("agudo", 5000, 1.5)])
