"""Da partitura para a execução: lê as notas, conduz andamento e dinâmica e devolve instantes em segundos."""
import os
from dataclasses import dataclass, replace
import numpy as np
from scipy.interpolate import PchipInterpolator

PARTITURAS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "partituras")


@dataclass
class Nota:
    b: float  # início, em tempos (batidas) desde o começo
    d: float  # duração escrita, em tempos
    p: int  # altura MIDI
    voz: str = ""
    v: float = 0.0  # força (1 a 127)
    t: float = 0.0  # início tocado (s)
    s: float = 0.0  # duração tocada (s)
    arte: str = ""


# ---------- leitura ----------
def le_midi(arquivo, trilhas=("d", "e")):
    """Notas de um MIDI do LilyPond: uma trilha por pauta. Devolve voz 'd' (mão direita) ou 'e' (esquerda)."""
    import mido

    m = mido.MidiFile(os.path.join(PARTITURAS, arquivo))
    nomes, r = list(trilhas), []
    for tr in m.tracks:
        t, on, N = 0, {}, []
        for e in tr:
            t += e.time
            if e.type == "note_on" and e.velocity:
                on.setdefault((e.channel, e.note), []).append(t)
            elif e.type in ("note_off", "note_on") and on.get((e.channel, e.note)):
                i = on[(e.channel, e.note)].pop(0)
                N.append((i / m.ticks_per_beat, (t - i) / m.ticks_per_beat, e.note))
        if N:
            v = nomes.pop(0)
            r += [Nota(round(b * 96) / 96, d, p, v) for b, d, p in N]
    r = sorted(r, key=lambda n: (n.b, n.p))
    # uníssonos escritos em duas vozes viram uma nota só, com a maior duração
    u = {}
    for n in r:
        k = (round(n.b * 96), n.p)
        if k in u:
            u[k].d = max(u[k].d, n.d)
        else:
            u[k] = n
    return sorted(u.values(), key=lambda n: (n.b, n.p))


SEMITONS = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def altura(nome):
    """'Eb4' -> 63 (C4 = 60)."""
    p = SEMITONS[nome[0]] + nome.count("#") - nome[1:].count("b")
    return p + 12 * (int(nome.lstrip("ABCDEFG#b")) + 1)


def linha(texto, b=0.0, u=1.0, voz="", compasso=None):
    """Escreve notas em texto: 'G5:4 F5 G5 | -:2 Eb3+G3:1'. O número é a duração em unidades `u` (vale até mudar),
    '-' é pausa, '+' junta acorde, '~' no fim marca nota destacada. Com `compasso`, cada '|' confere a conta."""
    r, d, ini = [], 1.0, b
    for x in texto.split():
        if x == "|":
            q = (b - ini) / compasso if compasso else 0
            assert abs(q - round(q)) < 1e-6, f"compasso torto antes de '|' na batida {b}: {texto[:60]}"
            continue
        arte = "stac" if x.endswith("~") else ""
        x = x.rstrip("~")
        if ":" in x:
            x, n = x.split(":")
            d = float(eval(n, {}))
        if x != "-":
            r += [Nota(b, d * u, altura(k), voz, arte=arte) for k in x.split("+")]
        b += d * u
    return r


def recorta(notas, ini, fim, para=0.0):
    """Notas que começam em [ini, fim), levadas para a batida `para`."""
    return [replace(n, b=n.b - ini + para) for n in notas if ini - 1e-6 <= n.b < fim - 1e-6]


# ---------- curvas ----------
def curva(pontos):
    """Curva suave (sem passar do ponto) por uma lista [(batida, valor), ...]."""
    b, y = map(np.array, zip(*sorted(dict(pontos).items())))
    if len(b) == 1:
        return lambda q: np.full_like(np.asarray(q, float), y[0])
    f = PchipInterpolator(b, y)
    return lambda q: f(np.clip(q, b[0], b[-1]))


def balanco(n, dp, lento, rng):
    """Variação humana: ruído que caminha devagar (não um tremor branco)."""
    y, v = np.empty(n), 0.0
    for i in range(n):
        v = lento * v + np.sqrt(1 - lento**2) * rng.standard_normal()
        y[i] = v
    return y * dp


class Andamento:
    """Batida -> segundos. `fator` é a velocidade relativa por batida (1 = andamento base); `respiros` são
    pequenas esperas antes de uma batida [(batida, segundos)]."""

    def __init__(self, bpm, fim, fator=((0, 1),), respiros=(), deriva=0.01, comeco=0.12, semente=0):
        rng = np.random.default_rng(semente)
        r = 96
        g = np.arange(0, int((fim + 8) * r) + 1) / r
        f = np.exp(curva([(b, np.log(v)) for b, v in fator])(g))
        nos = np.arange(0, fim + 10)
        f = f * np.exp(PchipInterpolator(nos, balanco(len(nos), deriva, 0.6, rng))(g))
        dt = 60.0 / (bpm * f) / r
        for b, s in respiros:  # a espera se espalha pela meia batida anterior, como quem respira
            w = np.where((g < b) & (g >= b - 0.5), (g - (b - 0.5)) / 0.5, 0) ** 1.5
            if w.sum() > 0:
                dt = dt + s * w / w.sum()
        self.g, self.t = g, comeco + np.concatenate([[0], np.cumsum(dt)[:-1]])

    def __call__(self, b):
        b = np.asarray(b, float)
        antes = (b < 0) * b * (self.t[1] - self.t[0]) * 96
        return np.interp(b, self.g, self.t) + antes


def freia(b0, b1, ate, potencia=2.2, n=8):
    """Ritardando natural (como um corredor que para): pontos de velocidade de 1 até `ate` entre b0 e b1."""
    x = np.linspace(0, 1, n)
    return [(b0 + (b1 - b0) * i, (1 + (ate**potencia - 1) * i) ** (1 / potencia)) for i in x]


def toca_em(notas, tempo, semente=0, canto="", adianta=0.016, abre=0.006, solto=0.006, liga=0.05):
    """Passa as notas para segundos. Quem toca a melodia (`canto`) chega um instante antes; os acordes abrem de baixo
    para cima; cada ataque tem uma folga humana que caminha devagar."""
    rng = np.random.default_rng(semente)
    bs = sorted({round(n.b * 96) for n in notas})
    folga = dict(zip(bs, balanco(len(bs), solto, 0.45, rng)))
    grupos = {}
    for n in notas:
        grupos.setdefault(round(n.b * 96), []).append(n)
    for k, g in grupos.items():
        base = float(tempo(k / 96)) + folga[k]
        acomp = sorted((n for n in g if n.voz not in canto or not canto), key=lambda n: n.p)
        for i, n in enumerate(acomp):
            n.t = base + i * abre * rng.uniform(0.6, 1.5)
        mel = sorted((n for n in g if canto and n.voz in canto), key=lambda n: -n.p)
        for i, n in enumerate(mel):
            n.t = base - (adianta if acomp else 0) * rng.uniform(0.7, 1.3) + i * abre
    for n in notas:
        fim = float(tempo(n.b + n.d))
        n.s = max(0.06, fim - n.t + (liga if "stac" not in n.arte else -0.45 * (fim - n.t)))
        n.t = max(0.0, n.t)
    return notas


def pedais(tempo, trocas, fim, sobe=0.01, baixa=0.2, meio=None):
    """Pedal sincopado: solta quando a harmonia nova entra e pisa logo depois.
    trocas: batidas; `meio`: {batida: posição} para meio pedal na troca."""
    meio, r = meio or {}, []
    for b in trocas:
        t = float(tempo(b))
        r += [(t + sobe, meio.get(b, 0.0)), (t + baixa, 1.0)]
    r.append((fim, 0.0))
    return r
