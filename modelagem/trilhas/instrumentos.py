"""Os outros instrumentos: arcos, cordas dedilhadas, vibrafone, sininhos, percussão e a caixinha de música.
Todos devolvem um barramento seco, estéreo, a partir de notas já em segundos (n.t, n.s, n.p, n.v)."""
import glob, os, re, subprocess, tempfile
from functools import lru_cache
import numpy as np
from scipy.signal import oaconvolve
from interprete import altura
from motor import BANCOS, SR, amostra, ataque, db, eq, hz, lin, passa, pondera_k, rampa, soma

VSCO, IDIO = "vsco/Strings/", "vcsl/Idiophones/Struck Idiophones/"
# pasta/arquivo de cada banco, oitavas a somar no nome e as camadas (fraca, forte)
BANCO = dict(
    violinos=(VSCO + "Violin Section/susVib/VlnEns_susVib_{n}_{c}.wav", 1, ("v1", "v2")),
    violas=(VSCO + "Viola Section/susvib/ViolaEns_susvib_{n}_{c}_1.wav", 1, ("v1", "v2")),
    celos=(VSCO + "Cello Section/susvib/susvib_{n}_{c}_1.wav", 1, ("v1", "v3")),
    contrabaixos=(VSCO + "Solo Contrabass/SusVib/BKCtbss_SusVib_{n}_{c}_rr1.wav", 1, ("v1", "v3")),
    violino=(VSCO + "Solo Violin/Arco Vib/LLVln_ArcoVib_{n}_{c}.wav", 0, ("p", "f")),
    flauta=("vsco/Woodwinds/Flute/susvib/LDFlute_susvib_{n}_{c}_1.wav", 1, ("v1",)),
    violao=("tonejs/samples/guitar-acoustic/{n}.wav", 0, ("",)),
    harpa=(VSCO + "Harp/KSHarp_{n}_{c}.wav", 0, ("mf",)),
    baixo=(VSCO + "Solo Contrabass/Pizz/BKCtbss_Pizz_{n}_{c}_rr1.wav", 1, ("v1",)),
    pizz_violinos=(VSCO + "Violin Section/Pizz/VlnEns_Pizz_{n}_{c}_rr1.wav", 1, ("v1",)),
    pizz_celos=(VSCO + "Cello Section/pizzT/pizzT_{n}_{c}_RR1.wav", 1, ("v1",)),
    vibrafone=(IDIO + "Vibraphone/Soft Mallets/Vibes_soft_{n}_{c}_rr1_Main.wav", 0, ("v2",)),
    sinos=(IDIO + "Glockenspiel/glock_medium_{n}_01.wav", 0, ("",)),
)


@lru_cache(None)
def raizes(nome):
    """[(altura MIDI, nome escrito no arquivo)] do banco."""
    padrao, oit, cam = BANCO[nome]
    a, z = padrao.replace("{c}", cam[0]).split("{n}")
    r = {}
    for f in glob.glob(glob.escape(os.path.join(BANCOS, a)) + "*" + z):
        n = os.path.basename(f)[len(os.path.basename(a)) : len(os.path.basename(f)) - len(z)]
        if re.fullmatch(r"[A-G][#s]?-?\d", n):
            r[altura(n.replace("s", "#")) + 12 * oit] = n
    if nome == "baixo":  # amostras com outra corda soando junto
        for p in (40, 42, 44, 49, 56):
            r.pop(p, None)
    return sorted(r.items())


@lru_cache(None)
def desafino(nome, camada, r, n):
    """Quantos cents a amostra está fora do lá 440 (pelos primeiros harmônicos)."""
    x = amostra(BANCO[nome][0].format(n=n, c=camada)).mean(1)
    o = ataque(x[:, None])
    x = x[o + int(0.08 * SR) : o + int(1.7 * SR)]
    N = 1 << 19
    A = np.abs(np.fft.rfft(x * np.hanning(len(x)), N))
    c, w = [], []
    for k in (1, 2, 3):
        f = hz(r) * k
        i, j = int(f * 2 ** (-0.6 / 12) * N / SR), int(f * 2 ** (0.6 / 12) * N / SR) + 1
        m = i + int(A[i:j].argmax())
        c.append(1200 * np.log2(m * SR / N / f))
        w.append(A[m] * (1 if k == 1 else 0.5))
    k = int(np.argmax(w))
    return float(np.clip(c[k], -60, 60))


@lru_cache(150)
def som(nome, p, c=0, dur=12.0, pula=0):
    """Amostra afinada na altura p, com volume igualado. `pula` usa a raiz vizinha (engrossa um naipe)."""
    padrao, _, cam = BANCO[nome]
    R = sorted(raizes(nome), key=lambda q: abs(q[0] - p))
    r, n = R[min(pula, len(R) - 1)]
    c = cam[min(c, len(cam) - 1)]
    x = amostra(padrao.format(n=n, c=c), round(100.0 * (p - r) - desafino(nome, c, r, n), 1), dur)
    o = ataque(x)
    x = x[max(0, o - int(0.004 * SR)) :]
    m, s = x.mean(1, keepdims=True), (x[:, :1] - x[:, 1:]) / 2
    x = np.concatenate([m + 0.7 * s, m - 0.7 * s], 1)
    x = passa(x, max(25, hz(p) * 0.6), "high")
    k = pondera_k(x[: int(1.2 * SR)])
    x = x * lin(-24) / np.sqrt((k**2).mean() + 1e-12)
    x[: int(0.003 * SR)] *= np.linspace(0, 1, int(0.003 * SR))[:, None]
    return x


def lado(x, pan):
    """Põe no palco: -1 esquerda, 1 direita (potência constante)."""
    a = (pan + 1) * np.pi / 4
    return x * np.array([np.cos(a), np.sin(a)]) * 2**0.5


# ---------- arcos ----------
@lru_cache(40)
def _liso(nome, p, c, pula):
    """Nota sustentada sem as ondas de volume do músico que gravou: quem conduz a dinâmica é a peça."""
    x = som(nome, p, c, 13.0, pula)
    w = np.hanning(int(0.5 * SR))
    e = np.sqrt(oaconvolve((x**2).mean(1), w / w.sum(), "same").clip(1e-10))
    alvo = np.median(e[int(0.4 * SR) : int(4 * SR)])
    return x * np.clip(alvo / np.maximum(e, alvo * 0.12), 0.3, 4)[:, None] ** 0.9


def arcos(nome, notas, expr, dur, pan=0.0, naipe=True, solta=0.16, semente=0):
    """Uma voz de cordas. expr(t) de 0 a 1 é o arco: cruza as camadas fraca/forte e dá o volume. Notas coladas são ligadas."""
    rng = np.random.default_rng(semente)
    b = np.zeros((int(dur * SR), 2))
    notas = sorted(notas, key=lambda n: n.t)
    sai = solta
    for i, n in enumerate(notas):
        ant = notas[i - 1] if i else None
        solta = 1.6 if i == len(notas) - 1 else sai  # a última nota se despede devagar
        ligada = ant is not None and n.t - (ant.t + ant.s) < 0.09
        for q, (g, dt, cents) in enumerate([(1.0, 0, 0)] + ([(0.6, 0.012, 0)] if naipe else [])):
            sf_, fo = _liso(nome, n.p, 0, q), _liso(nome, n.p, 1, q)
            pre = int((0.13 if ligada else 0.0) * SR)
            entra = 0.075 if ligada else 0.11
            m = min(int((n.s + solta) * SR), len(sf_) - pre, len(fo) - pre)
            if m < 2000:
                continue
            t = n.t - entra * 0.45 + dt + rng.normal(0, 0.006)
            e = np.interp(np.arange(m), np.arange(0, m + 512, 512), np.clip(expr(np.maximum(0, t) + np.arange(0, m + 512, 512) / SR), 0, 1))
            forma = np.minimum(1, 0.62 + np.arange(m) / (0.35 * SR) * 0.38) if not ligada else 1.0
            y = sf_[pre : pre + m] * np.cos(e * np.pi / 2)[:, None] + fo[pre : pre + m] * np.sin(e * np.pi / 2)[:, None]
            y = y * (lin(-17 + 19 * e) * forma)[:, None] * rampa(m, entra, solta)
            soma(b, t, lado(y, pan + (0.12 if q else 0)), g * lin((n.v - 80) * 0.12) if n.v else g)
    return b


# ---------- cordas dedilhadas e teclas de bater ----------
def dedilha(nome, notas, dur, pan=0.0, cala=0.07, brilho=0.0, cordas=None, vibra=(), semente=0):
    """Notas que nascem e morrem sozinhas. `cordas`: afinação solta; cada corda só toca uma nota por vez.
    `vibra`: vozes com vibrato nas notas longas. pan pode ser função da altura."""
    rng = np.random.default_rng(semente)
    b = np.zeros((int(dur * SR), 2))
    N = sorted(notas, key=lambda n: (n.t, n.p))
    fim = {id(n): n.t + n.s for n in N}
    if cordas:
        ult = {}
        for n in N:
            livres = [c for c in cordas if c <= n.p and not (c in ult and abs(ult[c].b - n.b) < 1e-3)]
            c = max(livres, default=min(cordas))
            if c in ult:
                fim[id(ult[c])] = min(fim[id(ult[c])], n.t - 0.004)
            ult[c] = n
    for n in N:
        x = som(nome, n.p)
        s = max(0.05, fim[id(n)] - n.t)
        m = min(len(x), int((s + 7 * cala) * SR))
        x = x[:m] * np.exp(-np.maximum(0, np.arange(m) / SR - s) / cala)[:, None]
        if n.voz in vibra and s > 0.45:  # o dedo balança a corda depois do ataque
            k = np.arange(m) / SR
            prof = 9 * np.clip((k - 0.18) / 0.3, 0, 1) * np.log(2) / 1200
            dt = prof / (2 * np.pi * 5.1) * (1 - np.cos(2 * np.pi * 5.1 * k + rng.uniform(-0.3, 0.3)))
            x = np.stack([np.interp(k + dt, k, x[:, c]) for c in (0, 1)], 1)
        x = eq(x, ("agudo", 1800, float(np.clip((n.v - 78) * 0.17 + brilho, -10, 6))))
        z = min(300, m)
        x[-z:] *= np.linspace(1, 0, z)[:, None]
        soma(b, n.t, lado(x, pan(n.p) if callable(pan) else pan), lin((n.v - 80) * 0.30 + rng.normal(0, 0.4)))
    return b


# ---------- percussão ----------
def bate(arquivos, golpes, dur, pan=0.0, corta=None, semente=0):
    """golpes: [(t, dB)]; sorteia entre os arquivos sem repetir o anterior."""
    rng = np.random.default_rng(semente)
    b, ant = np.zeros((int(dur * SR), 2)), -1
    X = []
    for f in arquivos:
        x = amostra(f, 0.0, 4.0)
        x = x[max(0, ataque(x, 0.1) - 90) :]
        X.append(x / (np.abs(x).max() + 1e-9) * 0.5)
    for t, g in golpes:
        i = int(rng.integers(len(X)))
        i = (i + 1) % len(X) if i == ant and len(X) > 1 else i
        ant = i
        x = X[i] if corta is None else X[i][: int(corta * SR)] * rampa(min(len(X[i]), int(corta * SR)), 0, corta * 0.6)
        soma(b, t, lado(x, pan), lin(g + rng.normal(0, 0.5)))
    return b


def bateria(golpes, dur, prog=40):
    """Bateria do FluidR3 (MIT) pelo fluidsynth. golpes: [(t, nota, força)]; prog 40 = escovinhas."""
    import mido

    mid = mido.MidiFile(ticks_per_beat=9600)
    tr = mido.MidiTrack()
    mid.tracks.append(tr)
    tr.append(mido.MetaMessage("set_tempo", tempo=1000000))
    tr.append(mido.Message("program_change", channel=9, program=prog, time=0))
    ev = sorted([(t, 1, n, v) for t, n, v in golpes] + [(t + 0.12, 0, n, 0) for t, n, v in golpes])
    a = 0
    for t, on, n, v in ev + [(dur, 0, 0, 0)]:
        k = int(round(t * 9600))
        tr.append(mido.Message("note_on" if on else "note_off", channel=9, note=n, velocity=int(np.clip(v, 1, 127)) if on else 0, time=max(0, k - a)))
        a = max(a, k)
    with tempfile.TemporaryDirectory() as d:
        mid.save(d + "/b.mid")
        subprocess.run(["fluidsynth", "-ni", "-q", "-R", "0", "-C", "0", "-g", "0.6", "-r", str(SR), "-F", d + "/b.wav", "/usr/share/sounds/sf2/FluidR3_GM.sf2", d + "/b.mid"], check=True, capture_output=True)
        x = amostra.__wrapped__(d + "/b.wav", 0.0, dur)
    b = np.zeros((int(dur * SR), 2))
    b[: min(len(b), len(x))] = x[: len(b)]
    return b


def bumbo(golpes, dur, f=52.0):
    """Bumbo macio, feito por síntese: pele grave que afrouxa e o toque de feltro."""
    b = np.zeros((int(dur * SR), 2))
    t = np.arange(int(0.45 * SR)) / SR
    fase = 2 * np.pi * np.cumsum(f * (1 + 1.4 * np.exp(-t / 0.018))) / SR
    x = np.sin(fase) * np.exp(-t / 0.11) * np.minimum(1, t / 0.002)
    r = np.random.default_rng(2).standard_normal(len(t)) * np.exp(-t / 0.008)
    x = (x + 0.10 * passa(r[:, None], [500, 3000], "band")[:, 0])[:, None].repeat(2, 1) * 0.5 * rampa(len(t), 0, 0.05)
    for q, g in golpes:
        soma(b, q, x, lin(g))
    return b


# ---------- caixinha de música ----------
@lru_cache(200)
def lamina(p, v=0):
    """Lâmina de aço presa numa ponta (1 : 6,27 : 17,5), com a caixa de madeira e o estalinho do pino."""
    rng = np.random.default_rng(p * 7 + v)
    n = int(4.0 * SR)
    t = np.arange(n) / SR
    f, x = float(hz(p)), np.zeros((n, 2))
    t60 = float(np.interp(p, [60, 72, 84, 96, 108], [3.6, 2.9, 2.1, 1.4, 0.9]))
    for k, a, d in ((1, 1.0, 1.0), (2.002, 0.10, 0.6), (3.01, 0.035, 0.4), (6.27, 0.16, 0.16), (17.55, 0.05, 0.05)):
        if f * k < 17000:
            for j in (0, 1):  # duas lâminas quase iguais: o brilho que balança
                ff = f * k * (1 + (j * 2 - 1) * 0.00035 * rng.uniform(0.6, 1.4))
                s = a * 0.5 * np.sin(2 * np.pi * ff * t + rng.uniform(0, 0.6)) * np.exp(-6.9 * t / (t60 * d))
                x[:, 0] += s * (1.15 if j else 0.85)
                x[:, 1] += s * (0.85 if j else 1.15)
    x *= np.minimum(1, t / 0.0012)[:, None]
    pino = rng.standard_normal((n, 1)) * np.exp(-t / 0.0025)[:, None]
    x += 0.05 * passa(pino, [1500, 7000], "band")
    x = x + 0.5 * passa(x, [320, 900], "band") + 0.25 * passa(pino, [250, 700], "band") * 0.6
    return x * rampa(n, 0, 0.4) * 0.25


def caixinha(notas, dur):
    """O pente toca; quando a mesma lâmina é chamada de novo, o abafador a cala um instante antes."""
    b = np.zeros((int(dur * SR), 2))
    N = sorted(notas, key=lambda n: n.t)
    for i, n in enumerate(N):
        x = lamina(n.p, i % 3)
        prox = next((m.t for m in N[i + 1 :] if m.p == n.p), None)
        if prox is not None and prox - n.t < 4:
            k = int(max(0.03, prox - n.t - 0.012) * SR)
            x = x[:k] * rampa(min(k, len(x)), 0, 0.012)
        soma(b, n.t, lado(x, (n.p - 84) / 60), lin((n.v - 80) * 0.25))
    return b
