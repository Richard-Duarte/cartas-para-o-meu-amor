"""Gymnopédie nº 1, de Erik Satie (1888). Primeira parte completa (compassos 1 a 39)."""
import piano
from interprete import Andamento, curva, freia, le_midi, pedais, recorta, toca_em
from motor import reverbera

FICHA = dict(id="gymnopedie", nome="Gymnopédie nº 1", autor="Erik Satie", clima="Calma, para ler devagar", estilo="piano",
             credito="Gymnopédie nº 1, de Erik Satie, em domínio público. Interpretação própria. Piano: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).")
C = 3  # tempos por compasso
em = lambda comp, tempo=1.0: (comp - 1) * C + tempo - 1


def toca():
    N = recorta(le_midi("gymnopedie.mid"), 0, em(40))
    for n in N:
        tempo = n.b % C
        if n.voz == "d" and (n.p >= 66 and not (tempo == 1 and n.d == 2)) and em(5) <= n.b < em(38):
            n.voz = "canto"
        elif tempo == 0 and n.p <= 45:
            n.voz = "baixo"
        else:
            n.voz = "acorde"
    # Fá#4 da melodia (c. 9 e 37) divide a altura com o acorde: a melodia é a nota longa do primeiro tempo
    for n in N:
        if n.voz == "acorde" and n.b % C == 0 and n.b in (em(9), em(19), em(37)):
            n.voz = "canto"
    ultima = em(38)
    for n in N:
        if n.b >= ultima:
            n.voz = "canto" if n.p in (72, 74) else "acorde" if n.p > 45 else "baixo"

    fim_b = em(40)
    fator = [(em(1), 0.93), (em(2), 0.99), (em(4), 1.0), (em(5), 0.97), (em(6, 2), 1.05), (em(8), 1.0), (em(9), 0.96), (em(11), 1.0), (em(12, 3), 0.95),
             (em(13, 2), 0.98), (em(14, 2), 1.06), (em(16), 1.02), (em(18), 0.98), (em(19), 0.95), (em(21, 3), 0.92),
             (em(22), 0.96), (em(23), 1.05), (em(25), 1.03), (em(26, 3), 1.03), (em(28), 1.08), (em(29), 1.02), (em(31), 0.99), (em(32), 0.94), (em(33), 0.93),
             (em(34), 0.98), (em(35), 0.99), (em(36), 0.95)] + [(b, 0.93 * v) for b, v in freia(em(36, 3), em(39, 3), 0.62)]
    respiros = [(em(13, 2), 0.10), (em(22), 0.16), (em(32), 0.12), (em(38), 0.10), (em(39), 0.16)]
    tempo = Andamento(75, fim_b, fator, respiros, deriva=0.011, comeco=0.10, semente=11)

    canto = curva([(em(5, 2), 58), (em(5, 3), 66), (em(6), 71), (em(6, 3), 66), (em(7, 3), 67), (em(8), 62), (em(9), 55),
                   (em(13, 2), 60), (em(13, 3), 68), (em(14), 74), (em(15), 68), (em(16), 66), (em(17), 70), (em(18), 74), (em(19), 57),
                   (em(22), 60), (em(23), 74), (em(24), 72), (em(25), 68), (em(26, 3), 66), (em(27, 3), 78), (em(28), 82), (em(29), 74), (em(30), 68), (em(31, 3), 66),
                   (em(32), 80), (em(33), 74), (em(34), 63), (em(35), 66), (em(36), 63), (em(37), 54), (em(38), 50), (em(39), 45)])
    fundo = curva([(em(1), 43), (em(3), 48), (em(5), 44), (em(7), 47), (em(9), 45), (em(12), 41), (em(15), 47), (em(18), 52), (em(21), 41), (em(23), 48), (em(28), 60), (em(31), 48),
                   (em(32), 54), (em(35), 46), (em(37), 39), (em(39), 36)])
    for i, n in enumerate(N):
        if n.voz == "canto":
            n.v = 9 + float(canto(n.b)) + (2.5 if n.d >= 2 else 0)
        elif n.voz == "baixo":
            n.v = float(fundo(n.b)) + 5
        else:
            n.v = float(fundo(n.b)) - 7 + (n.p - 60) * 0.12
        n.v += ((i * 7919) % 11 - 5) * 0.35
    toca_em(N, tempo, 3, canto=("canto",), adianta=0.018, abre=0.008, solto=0.007, liga=0.06)
    # os dois últimos acordes se abrem devagar, de baixo para cima
    for comp, passo in ((38, 0.045), (39, 0.075)):
        g = sorted((n for n in N if n.b == em(comp)), key=lambda n: n.p)
        t0 = min(n.t for n in g)
        for i, n in enumerate(g):
            n.t = t0 + i * passo
            n.s = 3.4 if comp == 39 else n.s
    fim = float(tempo(fim_b)) + 6.5
    ped = pedais(tempo, [em(c) for c in range(1, 40)], float(tempo(fim_b)) + 2.4, baixa=0.22)
    seco = piano.toca([(n.t, n.s, n.p, n.v) for n in N], piano.Pedal(fim, ped), fim, toque=0.06, semente=4)
    x = seco + reverbera(seco, -13.0, rt=2.3, brilho=0.85)
    return dict(audio=x, notas=N, tempo=tempo, compassos=[em(c) for c in range(1, 40)],
                eqs=[("sino", 300, -1.5, 0.9), ("agudo", 5000, 1.5)])
