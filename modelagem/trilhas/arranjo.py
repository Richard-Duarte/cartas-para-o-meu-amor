"""Ajudas para as peças de conjunto: volume por nota, curva de dinâmica no tempo e mistura por sonoridade medida."""
import numpy as np
from interprete import curva, toca_em
from motor import lufs, lin, reverbera


def forca(notas, base, curva_=None, tempo_forte=None, sobe=0.0, semente=0):
    """Força de cada nota: base + curva da frase + acento do tempo + um pouco mais para o agudo (`sobe` por oitava)."""
    rng = np.random.default_rng(semente)
    med = np.mean([n.p for n in notas])
    for n in notas:
        n.v = base + (float(curva_(n.b)) if curva_ else 0) + (tempo_forte(n.b) if tempo_forte else 0) + sobe * (n.p - med) / 12 + rng.normal(0, 1.3)
    return notas


def no_tempo(tempo, pontos):
    """Curva de dinâmica escrita em batidas, lida em segundos."""
    f = curva(pontos)
    return lambda t: f(np.interp(t, tempo.t, tempo.g))


def mistura(partes, rt=2.0, brilho=1.0):
    """partes: [(som, LUFS da faixa, reverberação em dB)]. Nivela cada faixa pela medida e soma com a sala."""
    x = envia = 0
    for y, nivel, rev in partes:
        y = y * lin(nivel - lufs(y))
        x = x + y
        envia = envia + y * lin(rev)
    return x + reverbera(envia, 0.0, rt=rt, brilho=brilho)


__all__ = ["forca", "no_tempo", "mistura", "toca_em"]
