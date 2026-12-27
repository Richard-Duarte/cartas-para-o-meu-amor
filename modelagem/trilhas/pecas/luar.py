"""Clair de Lune, de Claude Debussy (1905). Trecho: compassos 1 a 8 e a volta do tema até o fim (59 a 72)."""
import piano
from interprete import Andamento, curva, freia, le_midi, recorta, toca_em
from motor import reverbera

FICHA = dict(id="luar", nome="Clair de Lune", autor="Claude Debussy", clima="Noite calma, lua cheia", estilo="piano",
             credito="Clair de Lune, de Claude Debussy, em domínio público. Interpretação própria. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).")
C = 4.5  # 9/8, contado em semínimas
em = lambda comp, colcheia=0: (comp - 1) * C + colcheia / 2


def toca():
    M = le_midi("luar.mid")
    # o compasso 58 repete a harmonia do 8: a emenda é a do próprio Debussy
    N = recorta(M, 0, em(9)) + recorta(M, em(59), em(73), em(9))
    for n in N:
        col = round((n.b % C) * 2, 1)
        comp = int(n.b / C + 1e-6) + 1
        juntas = [m for m in N if abs(m.b - n.b) < 1e-3]
        topo = n.p == max(m.p for m in juntas)
        if comp <= 8:
            n.voz = ("canto" if topo else "terca") if n.voz == "d" and not (comp >= 5 and n.d >= 3 and not topo) else "fundo"
            if n.voz == "canto" and comp >= 5 and col in (0, 6) and n.d >= 3:
                n.voz = "fundo"
        elif comp <= 15:
            n.voz = "baixo" if n.p < 50 and col in (0, 3) else "canto" if topo and n.p >= 60 and not (col == 1 and n.d > 2) else "fundo"
        elif comp <= 20:
            n.voz = ("canto" if topo else "terca") if n.d >= 1.45 and n.p >= 64 else "baixo" if n.d >= 1.45 else "arpejo"
        elif comp == 21:
            n.voz = ("canto" if topo else "terca") if n.p >= 77 and col == 0 else "baixo" if n.d >= 1.45 and n.p < 60 else "arpejo"
        else:
            n.voz = "canto" if topo else "terca"

    fator = [(em(1), 0.86), (em(1, 6), 0.95), (em(2, 3), 0.98), (em(3), 0.96), (em(3, 7), 1.0), (em(4, 5), 0.95), (em(5), 1.02), (em(5, 5), 1.08), (em(6), 1.03), (em(7), 1.0),
             (em(7, 5), 1.05), (em(8), 0.96), (em(8, 6), 0.84), (em(9), 0.94), (em(9, 6), 1.0), (em(11), 1.03), (em(12), 1.06), (em(13), 1.05), (em(14), 1.09), (em(14, 7), 1.05),
             (em(15), 0.98), (em(15, 7), 0.88), (em(16), 1.02), (em(17), 1.05), (em(18), 1.04), (em(19), 1.0), (em(20), 0.94)] + [(b, 0.92 * v) for b, v in freia(em(20, 3), em(22, 1), 0.55)]
    respiros = [(em(1, 2), 0.05), (em(5), 0.10), (em(9), 0.28), (em(10), 0.06), (em(13), 0.08), (em(16), 0.22), (em(18), 0.08), (em(20, 6), 0.08), (em(21), 0.14), (em(22), 0.30)]
    tempo = Andamento(73, em(23), fator, respiros, deriva=0.012, comeco=-0.36, semente=7)

    canto = curva([(em(1, 2), 66), (em(1, 6), 60), (em(2, 2), 67), (em(2, 3), 61), (em(3, 2), 65), (em(3, 4.5), 74), (em(3, 7.5), 63), (em(4, 2), 64), (em(4, 3), 58),
                   (em(5, 2), 63), (em(5, 4), 80), (em(5, 6), 70), (em(6, 2), 68), (em(6, 6), 63), (em(7, 2), 62), (em(7, 4), 71), (em(7, 7), 60), (em(8, 2), 58), (em(8, 6), 51),
                   (em(9, 2), 60), (em(9, 6), 63), (em(10, 2), 70), (em(11, 2), 72), (em(11, 6), 78), (em(12, 2), 76), (em(13, 2), 77), (em(13, 6), 76), (em(14, 2), 82), (em(14, 6), 86), (em(15, 3), 80), (em(15, 6), 70),
                   (em(16), 66), (em(17, 3), 68), (em(17, 6), 73), (em(18), 68), (em(19, 3), 70), (em(19, 6), 73), (em(20, 3), 68), (em(20, 6), 71), (em(21), 64), (em(22), 50)])
    fundo = curva([(em(1), 50), (em(2), 46), (em(4), 43), (em(5, 4), 48), (em(8), 38), (em(9), 41), (em(11), 47), (em(13), 50), (em(14, 4), 58), (em(15, 6), 47), (em(16), 45),
                   (em(17, 4), 49), (em(18), 46), (em(19), 49), (em(20), 46), (em(21), 42), (em(22), 38)])
    for i, n in enumerate(N):
        f, c = float(fundo(n.b)), float(canto(n.b))
        n.v = {"canto": c + 6, "terca": c - 7, "fundo": f - 3, "baixo": f + 5, "arpejo": f - 1 + 2.5 * ((n.p - 60) / 24)}[n.voz]
        n.v += ((i * 7919) % 11 - 5) * 0.35
    toca_em(N, tempo, 5, canto=("canto",), adianta=0.016, abre=0.009, solto=0.007, liga=0.05)

    # acordes largos (c. 60, 62 e o último) se abrem como harpa
    for b, passo in ((em(10, 1), 0.022), (em(12, 1), 0.020), (em(22), 0.085)):
        g = sorted((n for n in N if abs(n.b - b) < 1e-3), key=lambda n: n.p)
        t0 = float(tempo(b)) - 0.02
        for i, n in enumerate(g):
            n.t = t0 + i * passo * (1 + 0.03 * i)
    fim = float(tempo(em(22))) + 9.0

    trocas = [em(c, k) for c, ks in {1: (0,), 2: (0, 3), 3: (0, 3), 4: (0, 3), 5: (0, 3, 6), 6: (0, 3, 6), 7: (0, 3, 6), 8: (0, 3, 6), 9: (0,), 10: (0, 3), 11: (0, 3, 6), 12: (0, 3, 6), 13: (0, 3, 6),
              14: (0, 3, 6), 15: (0, 3, 6), 16: (0, 3, 6), 17: (0, 3), 18: (0, 3, 6), 19: (0, 3), 20: (0, 6), 21: (0,), 22: (0,)}.items() for k in ks]
    leve = {em(10, 3): .5, em(11, 3): .5, em(11, 6): .5, em(12, 3): .5, em(12, 6): .45,
            em(13, 3): .5, em(13, 6): .5, em(15, 3): .5, em(20): .3, em(20, 6): .5, em(22): .55}
    r = []
    for b in trocas:
        t = float(tempo(b))
        r += [(max(0.0, t + 0.01), leve.get(b, 0.0)), (t + (0.14 if b in leve else 0.2), 1.0)]
    r.append((fim - 1.5, 0.0))
    seco = piano.toca([(n.t, n.s, n.p, n.v) for n in N], piano.Pedal(fim, r), fim, toque=0.04, semente=8)
    x = seco + reverbera(seco, -12.0, rt=2.5, brilho=0.9)
    return dict(audio=x, notas=N, tempo=tempo, compassos=[0.5] + [em(c) for c in range(2, 23)], eqs=[("sino", 320, -1.0, 0.9), ("agudo", 5000, 1.5)])
