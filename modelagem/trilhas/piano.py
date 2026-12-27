"""Piano de cauda a partir das amostras Salamander (Alexander Holm, CC-BY 3.0): 16 intensidades, abafadores,
pedal contínuo (inclusive meio pedal), ressonância por simpatia e ruídos do mecanismo."""
import os, re
import numpy as np, soundfile as sf
from scipy.interpolate import PchipInterpolator
from scipy.signal import butter, firwin, lfilter, oaconvolve, sosfilt
from motor import BANCOS, SR, amostra, ataque, db, hz, lin, pondera_k, soma

PASTA = "salamander/Samples/"
NOMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
RAIZES = list(range(21, 109, 3))
nome = lambda p: f"{NOMES[p % 12]}{p // 12 - 1}"
LIM = [26, 34, 36, 43, 46, 50, 56, 64, 72, 80, 88, 96, 104, 112, 120, 127]  # maior velocidade de cada camada
CENTRO = np.array([14, 30, 35.5, 40, 45, 48.5, 53.5, 60, 68, 76, 84, 92, 100, 108, 116, 124.0])


def _afinacao():
    t = open(os.path.join(BANCOS, "salamander/Data/tune_ret.txt")).read()
    return [float(v) for _, v in sorted(re.findall(r"TUNE(\d+) (-?\d+)", t))]


def _junta_graves(x, p):
    """Os dois microfones ficam colados nas cordas e, em várias notas, chegam em oposição: no celular (mono) a nota
    sumiria. O corpo do som passa a vir de um microfone só, espalhado pela posição da tecla; o brilho segue estéreo."""
    f = float(np.clip(4 * hz(p), 520, 2300))
    n = 255
    h = firwin(n, f, fs=SR)
    lo = np.stack([np.convolve(x[:, c], h, "same") for c in (0, 1)], 1)
    hi = x - lo
    e = (lo[: SR] ** 2).sum(0)
    c = int(np.argmax(e))
    a = np.pi / 4 * (1 + 0.42 * (p - 64) / 44)  # graves à esquerda, agudos à direita, como quem está sentado ao piano
    g = np.sqrt(e.sum() / e[c]) * np.array([np.cos(a), np.sin(a)]) * 0.94
    return lo[:, [c]] * g + hi


_tabela = None


def tabela():
    """Volume medido de cada amostra e a correção para o teclado soar parelho."""
    global _tabela
    if _tabela is None:
        arq = os.path.join(BANCOS, "piano_niveis.npy")
        if os.path.exists(arq):
            M = np.load(arq)
        else:
            M = np.zeros((30, 16))
            for i, p in enumerate(RAIZES):
                for j in range(16):
                    x, sr = sf.read(os.path.join(BANCOS, PASTA, f"{nome(p)}v{j + 1}.flac"), always_2d=True, frames=int(0.9 * 48000))
                    x = _junta_graves(x, p)
                    o = ataque(x)
                    k = pondera_k(x)[o : o + int(0.35 * sr)]
                    M[i, j] = 10 * np.log10((k**2).sum(1).mean())
            np.save(arq, M)
        q = np.maximum.accumulate((M - M.mean(1, keepdims=True)).mean(0))
        q = np.convolve(np.pad(q, 2, "edge"), [0.1, 0.2, 0.4, 0.2, 0.1], "valid")
        r = np.arange(30)
        P = np.polyval(np.polyfit(r, M.mean(1), 4), r)
        _tabela = (M, P, PchipInterpolator(CENTRO, q, extrapolate=True))
    return _tabela


_afina = None


def nota(p, v, toque=0.0, dur=11.0):
    """Som completo (sem abafar) da tecla p com força v. toque < 0 escolhe um timbre mais macio no mesmo volume."""
    global _afina
    _afina = _afina or _afinacao()
    i = int(np.clip(round((p - 21) / 3), 0, 29))
    vt = float(np.clip(v * (1 + toque), 1, 127))
    j = int(np.searchsorted(LIM, vt))
    M, P, Q = tabela()
    x, o = _pronta(p, i, j, dur)
    alvo = P[i] + float(Q(np.clip(v, 8, 124))) + 0.55 * db(0.27 + 0.73 * (v / 127) ** 2)
    g = float(np.clip(alvo - (M[i, j] + 0.15 * (P[i] + float(Q(CENTRO[j])) - M[i, j])), -14, 14))
    return x * lin(g), o


_prontas = {}


def _pronta(p, i, j, dur):
    k = (p, j)
    if k not in _prontas:
        r = RAIZES[i]
        x = amostra(PASTA + f"{nome(r)}v{j + 1}.flac", 100.0 * (p - r) + _afina[i], dur)
        x = _junta_graves(x, p)
        x = sosfilt(butter(2, max(22, hz(p) * 0.55), "high", fs=SR, output="sos"), x, axis=0)  # ruído de sala abaixo da nota
        o = ataque(x)
        ini = max(0, o - int(0.006 * SR))
        x = x[ini:].copy()
        m = int(0.003 * SR)
        x[:m] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(m) / m))[:, None]
        z = min(int(0.6 * SR), len(x) // 3)
        x[-z:] *= (0.5 + 0.5 * np.cos(np.pi * np.arange(z) / z))[:, None]
        _prontas[k] = (x, o - ini)
    return _prontas[k]


TAU = lambda p: float(np.interp(p, [21, 36, 48, 60, 72, 84, 89, 90, 108], [0.20, 0.125, 0.085, 0.058, 0.045, 0.040, 0.045, 9.0, 9.0]))
PASSO = 64  # taxa de controle do pedal


class Pedal:
    """Posição do pedal ao longo do tempo: 1 = embaixo (cordas soltas), 0 = solto, 0.5 = meio pedal."""

    def __init__(self, dur, pontos=()):
        self.n = int(dur * SR / PASSO) + 2
        t = np.arange(self.n) * PASSO / SR
        self.y = np.zeros(self.n)
        self.pontos = sorted(pontos)
        if pontos:
            ts, ys = zip(*self.pontos)
            i = np.searchsorted(ts, t, side="right") - 1
            self.y = np.where(i >= 0, np.array(ys)[np.maximum(i, 0)], 0.0)
        k = np.hanning(int(0.045 * SR / PASSO) | 1)
        self.y = np.convolve(np.pad(self.y, len(k) // 2, "edge"), k / k.sum(), "valid")[: self.n]


def _cordas_soltas(dur=3.6, semente=5):
    """Resposta das cordas livres quando o pedal está embaixo: um halo afinado, bem baixo."""
    rng = np.random.default_rng(semente)
    t = np.arange(int(dur * SR)) / SR
    y = np.zeros((len(t), 2))
    for p in range(24, 97):
        for k in range(1, 7):
            f = hz(p) * k * np.sqrt(1 + 3.5e-4 * 2 ** ((p - 60) / 12) * k * k)
            if f > 7000:
                break
            t60 = np.interp(f, [40, 120, 500, 1500, 4000, 8000], [9, 8, 5, 2.6, 1.2, 0.6])
            s = np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-6.9 * t / t60) * k**-1.1
            a = rng.uniform(0.25, 1.32)
            y[:, 0] += s * np.cos(a)
            y[:, 1] += s * np.sin(a)
    m = int(0.02 * SR)
    y[:m] *= np.linspace(0, 1, m)[:, None]
    return y / np.sqrt((y**2).sum())


_halo = None


def toca(notas, pedal, dur, toque=0.0, halo_db=-23.0, mecanica_db=0.0, semente=1):
    """notas: [(inicio_s, duracao_tecla_s, altura, força)]. Devolve o piano seco, estéreo."""
    global _halo
    rng = np.random.default_rng(semente)
    b = np.zeros((int(dur * SR), 2))
    for t, d, p, v in notas:
        x, o = nota(p, v, toque)
        c0 = int(t * SR / PASSO)
        nc = min(len(x) // PASSO + 2, pedal.n - c0)
        if nc < 4:
            continue
        cima = 1 - pedal.y[c0 : c0 + nc]
        tecla = np.clip((np.arange(nc) * PASSO / SR - d) / 0.03, 0, 1)
        contato = np.cumsum(cima * tecla) * PASSO / SR / TAU(p)
        e = np.exp(-contato)
        fim = np.argmax(e < 2e-4)
        n = min(len(x), (fim if e[fim] < 2e-4 else nc - 1) * PASSO, len(b) - int(max(t, 0) * SR))
        if n < 100:
            continue
        env = np.interp(np.arange(n), np.arange(nc) * PASSO, e)[:, None]
        y = x[:n]
        lo = lfilter([0.16], [1, -0.84], y, axis=0)  # o feltro abafa primeiro o brilho
        soma(b, t - o / SR, lo * env + (y - lo) * env**1.9)
        # ao soltar: feltro na corda e tecla voltando, bem discretos
        solta = np.argmax(contato > 0.25)
        if solta > 0:
            ts = t + solta * PASSO / SR
            forca = lin(mecanica_db) * (0.3 + 0.7 * (v / 127) ** 2)
            i = int(np.clip(round((p - 21) / 3), 0, 22))
            if 21 <= p <= 87:
                soma(b, ts, amostra(PASTA + f"harmL{nome(RAIZES[i])}.flac", 100.0 * (p - RAIZES[i])), forca * lin(-5 - 5.0 * min(ts - t, 5)))
            soma(b, t + d, amostra(PASTA + f"rel{p - 20}.flac"), forca * lin(-39 - 2 * min(d, 4)))
    if halo_db is not None:
        if _halo is None:
            _halo = _cordas_soltas()
        # cada pisada do pedal tem o seu halo: quando o pé sobe ele morre, e não volta na pisada seguinte
        baixo = pedal.y > 0.2
        muda = np.flatnonzero(np.diff(np.concatenate([[0], baixo.astype(int), [0]])))
        for i, f in zip(muda[::2] * PASSO, muda[1::2] * PASSO):
            f = min(f, len(b))
            if f - i < 0.1 * SR:
                continue
            m = b[i:f].mean(1) * np.interp(np.arange(f - i), np.arange(pedal.n) * PASSO - i, pedal.y)
            n = min(len(b) - i, f - i + int(0.5 * SR))
            r = np.stack([oaconvolve(m, _halo[:, c])[:n] for c in (0, 1)], 1)
            r *= np.exp(-np.maximum(0, np.arange(len(r)) - (f - i)) / (0.06 * SR))[:, None]
            b[i : i + len(r)] += r * lin(halo_db)
    for (t0, y0), (t1, y1) in zip([(-1.0, 0.0)] + pedal.pontos[:-1], pedal.pontos):
        if abs(y1 - y0) > 0.6 and t1 > 0.05:
            f = f"pedal{'D' if y1 > y0 else 'U'}{rng.integers(1, 3)}.flac"
            soma(b, t1, amostra(PASTA + f), lin(-25 + mecanica_db))
    return b
