"""Base de áudio das trilhas: amostras, sala (reverberação), equalização, compressão, limitador e medição.
Tudo em numpy, 44,1 kHz, estéreo (n, 2)."""
import os, shutil, subprocess
from functools import lru_cache
import numpy as np, soundfile as sf, soxr
from numba import njit
from scipy.ndimage import minimum_filter1d
from scipy.signal import butter, lfilter, oaconvolve, sosfilt, sosfiltfilt

SR = 44100
AQUI = os.path.dirname(os.path.abspath(__file__))
BANCOS = os.environ.get("TRILHAS_BANCOS", os.path.join(AQUI, "bancos"))
SAIDA = os.environ.get("TRILHAS_SAIDA", os.path.join(AQUI, "saida"))

db = lambda g: 20 * np.log10(np.maximum(np.abs(g), 1e-12))
lin = lambda d: 10 ** (np.asarray(d) / 20)
hz = lambda p: 440.0 * 2 ** ((np.asarray(p) - 69) / 12)


# ---------- amostras ----------
@lru_cache(maxsize=4000)
def amostra(caminho, cents=0.0, dur=12.0):
    """Lê do banco, já em 44,1 kHz e deslocada em altura. Devolve sempre estéreo."""
    x, sr = sf.read(os.path.join(BANCOS, caminho), always_2d=True, dtype="float32")
    x = x[: int(dur * sr * 1.3)]
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    r = sr * 2 ** (cents / 1200)
    if abs(r - SR) > 0.01:
        x = soxr.resample(x, r, SR, "HQ")
    return x[: int(dur * SR)].astype(np.float64)


def ataque(x, frac=0.05, janela=0.8):
    """Índice em que o som começa (para o tempo da nota bater com o tempo escrito)."""
    m = np.abs(x).max(1)
    pico = m[: int(janela * SR)].max()
    return int(np.argmax(m > pico * frac))


def soma(b, t, x, g=1.0):
    """Mistura x no barramento b a partir do instante t (s)."""
    i = int(round(t * SR))
    if i < 0:
        x, i = x[-i:], 0
    n = min(len(x), len(b) - i)
    if n > 0:
        b[i : i + n] += g * x[:n]


def rampa(n, ini=0.0, fim=0.0):
    """Janela com entrada e saída suaves (s)."""
    e = np.ones(n)
    a, z = min(int(ini * SR), n), min(int(fim * SR), n)
    if a:
        e[:a] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    if z:
        e[n - z :] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(z) / z)
    return e[:, None]


# ---------- filtros ----------
def passa(x, f, tipo, ordem=2):
    return sosfilt(butter(ordem, f, tipo, fs=SR, output="sos"), x, axis=0)


def eq(x, *bandas):
    """Bandas: ('sino', f, dB, Q), ('grave', f, dB) e ('agudo', f, dB). Fórmulas do Audio EQ Cookbook."""
    for tipo, f, g, *q in bandas:
        A, w = 10 ** (g / 40), 2 * np.pi * f / SR
        c, s = np.cos(w), np.sin(w)
        if tipo == "sino":
            al = s / (2 * (q[0] if q else 1.0))
            b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
        else:
            al, r = s / 2 * np.sqrt(2.0), 2 * np.sqrt(A)
            k = 1 if tipo == "grave" else -1
            b = [A * ((A + 1) - k * (A - 1) * c + r * al), 2 * k * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - r * al)]
            a = [(A + 1) + k * (A - 1) * c + r * al, -2 * k * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - r * al]
        x = lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)
    return x


# ---------- sala ----------
@lru_cache(maxsize=16)
def sala(rt=2.0, brilho=1.0, tamanho=1.0, semente=3):
    """Resposta de uma sala de concerto pequena: primeiras reflexões (fontes-imagem) + cauda difusa por oitava.
    Devolve [2 fontes][2 ouvidos][n]."""
    rng = np.random.default_rng(semente)
    n = int(SR * (rt * 1.35 + 0.15))
    t = np.arange(n) / SR
    dim = np.array([17.0, 11.5, 7.5]) * tamanho
    ouv = [np.array([x, 6.6 * tamanho, 1.6]) for x in (dim[0] / 2 - 0.35, dim[0] / 2 + 0.35)]
    fontes = [np.array([dim[0] / 2 + dx, 2.4 * tamanho, 1.3]) for dx in (-1.1, 1.1)]
    ir = np.zeros((2, 2, n))
    for fi, s in enumerate(fontes):
        diretos = [np.linalg.norm(s - o) for o in ouv]
        d0 = min(diretos)
        for nx in range(-2, 3):
            for ny in range(-2, 3):
                for nz in range(-1, 2):
                    ordem = abs(nx) + abs(ny) + abs(nz)
                    if not 1 <= ordem <= 3:
                        continue
                    im = np.array([k * D + (p if k % 2 == 0 else D - p) for k, D, p in zip((nx, ny, nz), dim, s)])
                    im = im + rng.normal(0, 0.12, 3)  # paredes de verdade não são espelhos perfeitos
                    for o in range(2):
                        d = np.linalg.norm(im - ouv[o])
                        i, g = (d - d0) / 343 * SR, d0 / d * 0.72**ordem
                        j = int(i)
                        if j + 1 < n:
                            ir[fi, o, j] += g * (1 - (i - j))
                            ir[fi, o, j + 1] += g * (i - j)
    ir = sosfilt(butter(1, 5200 * brilho, "low", fs=SR, output="sos"), ir, axis=-1)
    # cauda: ruído com decaimento próprio em cada oitava; graves mais coerentes entre os ouvidos (não some em mono)
    centros = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 15000]
    rts = np.array([1.0, 1.06, 1.05, 1.0, 0.95, 0.82, 0.62, 0.42, 0.28]) * rt
    rts[5:] *= brilho**0.5
    cauda = np.zeros((2, 2, n))
    for c, r in zip(centros, rts):
        lo, hi = c / 2**0.5, min(c * 2**0.5, SR * 0.49)
        sos = butter(2, [lo, hi], "band", fs=SR, output="sos")
        coer = 0.75 if c < 200 else 0.45 if c < 400 else 0.12
        for fi in range(2):
            comum = rng.standard_normal(n)
            for o in range(2):
                x = np.sqrt(coer) * comum + np.sqrt(1 - coer) * rng.standard_normal(n)
                cauda[fi, o] += sosfilt(sos, x) * 10 ** (-3 * t / r) * (0.8 if c > 5000 else 1.0)
    sobe = np.clip((t - 0.012) / 0.055, 0, 1) ** 1.5  # a cauda cresce enquanto as reflexões se misturam
    cauda *= sobe
    cedo = np.sqrt((ir**2).sum(-1).mean())
    cauda *= cedo / np.sqrt((cauda**2).sum(-1).mean()) * 1.25
    ir += cauda
    return ir / np.sqrt((ir**2).sum(-1).sum(1).mean())


def reverbera(x, molhado_db=-14.0, rt=2.0, brilho=1.0, tamanho=1.0, corta=170, pre=0.014, semente=3):
    """Só o sinal molhado, na mesma duração de x (some ao seco)."""
    ir = sala(rt, brilho, tamanho, semente)
    e = passa(x, corta, "high", 1)
    y = np.stack([oaconvolve(e[:, 0], ir[0, o]) + oaconvolve(e[:, 1], ir[1, o]) for o in range(2)], 1)
    d = int(pre * SR)
    y = np.concatenate([np.zeros((d, 2)), y])[: len(x)]
    return y * lin(molhado_db)


# ---------- dinâmica ----------
@njit(cache=True)
def _segue(x, a, r):
    y, v = np.empty_like(x), x[0]
    for i in range(len(x)):
        c = a if x[i] > v else r
        v += c * (x[i] - v)
        y[i] = v
    return y


def pondera_k(x):
    """Filtro K da BS.1770 a 44,1 kHz (o ouvido pesa menos os graves)."""
    y = eq(x, ("agudo", 1500.0, 4.0))
    return passa(y, 38.0, "high", 2)


def comprime(x, limiar=-22.0, razao=1.8, joelho=10.0, at=0.03, rel=0.28, mistura=1.0):
    """Compressor de barramento suave: joelho largo, os dois canais juntos, detector ponderado."""
    e = np.sqrt(_segue((pondera_k(x) ** 2).mean(1), 1 - np.exp(-1 / (at * SR)), 1 - np.exp(-1 / (rel * SR))) + 1e-12)
    d = db(e) - limiar
    ganho = np.where(d <= -joelho / 2, 0, np.where(d >= joelho / 2, d, (d + joelho / 2) ** 2 / (2 * joelho))) * (1 / razao - 1)
    g = lin(ganho)
    return x * (mistura * g + (1 - mistura))[:, None]


def nivela(x, alvo, razao=1.35, janela=2.2, maximo=5.0):
    """Mão no volume: aproxima devagar os trechos fracos dos fortes, sem achatar o ataque."""
    k = (pondera_k(x) ** 2).mean(1)
    n = int(janela * SR)
    w = np.hanning(n)
    e = db(np.sqrt(np.maximum(oaconvolve(k, w / w.sum(), "same"), 1e-12)))
    g = np.clip((alvo - np.maximum(e, alvo - 18)) * (1 - 1 / razao), -maximo, maximo)
    g = oaconvolve(np.pad(g, n, "edge"), w / w.sum(), "same")[n:-n]
    return x * lin(g)[:, None]


def pico_real(x):
    """Pico verdadeiro (dBTP), com sobreamostragem de 4x."""
    return float(db(np.abs(soxr.resample(x, SR, SR * 4, "HQ")).max()))


@njit(cache=True)
def _solta(g, c):
    v = 1.0
    for i in range(len(g)):
        v = min(g[i], v + (1 - v) * c)
        g[i] = v
    return g


def limita(x, teto=-2.0, antes=0.004, rel=0.14):
    """Limitador de pico verdadeiro com antecipação: o ganho desce antes do pico e volta devagar."""
    p = np.abs(soxr.resample(x, SR, SR * 4, "HQ")).max(1)
    p = np.pad(p, (0, max(0, len(x) * 4 - len(p))))[: len(x) * 4].reshape(-1, 4).max(1)
    g = np.minimum(1.0, lin(teto) / np.maximum(p, 1e-9))
    n = int(antes * SR)
    g = minimum_filter1d(g, 2 * n + 1)
    g = _solta(g.copy(), 1 - np.exp(-1 / (rel * SR)))
    w = np.hanning(2 * n + 1)
    g = np.convolve(np.pad(g, n, "edge"), w / w.sum(), "valid")
    return x * g[:, None], float(db(g.min()))


# ---------- medição ----------
def lufs(x):
    """Volume integrado (BS.1770-4), com as duas portas."""
    k = pondera_k(x)
    n, p = int(0.4 * SR), int(0.1 * SR)
    c = np.concatenate([[0], np.cumsum((k**2).sum(1))])
    i = np.arange(0, len(k) - n, p)
    z = (c[i + n] - c[i]) / n
    L = -0.691 + 10 * np.log10(z + 1e-20)
    m = L > -70
    corte = -0.691 + 10 * np.log10(z[m].mean()) - 10
    return float(-0.691 + 10 * np.log10(z[m & (L > corte)].mean()))


def mestre(x, eqs=(), alvo=-16.0, teto=-2.0, razao=1.7, nivel=1.3, lado=1.0, brilho_max=None):
    """Acabamento: graves em mono, equalização, volume conduzido, compressão leve, −16 LUFS e limitador."""
    x = passa(x, 28, "high", 2)
    m, s = x.mean(1, keepdims=True), (x[:, :1] - x[:, 1:]) / 2
    s = passa(s, 130, "high", 2) * lado
    x = eq(np.concatenate([m + s, m - s], 1), *eqs)
    x = x * lin(-20 - lufs(x))
    if nivel > 1:
        x = nivela(x, -20, nivel)
    x = comprime(x, -19, razao)
    ganho, reducao = 0.0, 0.0
    for _ in range(6):
        ganho += alvo - lufs(x if _ == 0 else y)
        y, reducao = limita(x * lin(ganho), teto)
    return y, reducao


def cauda_final(x, limiar=-62.0, sobra=0.25, saida=1.2):
    """Corta depois que o som morreu e fecha com uma saída suave até o zero absoluto."""
    e = np.sqrt(_segue((x**2).mean(1), 1.0, 1 - np.exp(-1 / (0.08 * SR))) + 1e-15)
    fim = len(e) - int(np.argmax(db(e[::-1]) > limiar)) + int(sobra * SR)
    x = x[: min(fim, len(x))]
    # 0,1 s de silêncio no fim: sem ele o último quadro do AAC termina num estalo
    return np.concatenate([x * rampa(len(x), 0.004, saida), np.zeros((SR // 10, 2))])


def grava_wav(caminho, x):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    sf.write(caminho, x.astype(np.float32), SR, subtype="FLOAT")


def m4a(wav, destino, taxa=128):
    """AAC-LC estéreo com o índice na frente. O fdkaac erra 6 dB menos que o codificador do ffmpeg no mesmo tamanho."""
    if shutil.which("fdkaac"):
        subprocess.run(["fdkaac", "-S", "-p", "2", "-b", str(taxa * 1000), "--moov-before-mdat", "--gapless-mode", "1", "-o", destino, wav], check=True)
        return
    print("aviso: sem fdkaac, usando o AAC do ffmpeg")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-c:a", "aac", "-aac_coder", "twoloop", "-b:a", f"{taxa}k", "-ar", str(SR), "-ac", "2",
                    "-map_metadata", "-1", "-movflags", "+faststart", destino], check=True)


def le_audio(caminho):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", caminho, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(b, "<f4").reshape(-1, 2).astype(np.float64)
