"""Vozes do gato e do Spitz, sintetizadas (fonte glotal + formantes que se movem + sopro). Sem amostras de terceiros.
Uso: python modelagem/vozes.py public/snd   (precisa de numpy, scipy e ffmpeg)"""
import sys, subprocess, numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR = 44100; rng = np.random.default_rng(7); saida = sys.argv[1]
def env(t, pts): x, y = zip(*pts); return np.interp(t, x, y)
def formante(x, f, bw):
    """ressoador de 2a ordem com frequencia variavel, em blocos curtos com estado"""
    y = np.zeros_like(x); z = np.zeros(2); B = 64
    for i in range(0, len(x), B):
        fc = f[min(i, len(f) - 1)]; b_ = bw if np.isscalar(bw) else bw[min(i, len(bw) - 1)]; r = np.exp(-np.pi * b_ / SR); w = 2 * np.pi * fc / SR
        y[i:i + B], z = lfilter([1 - r], [1, -2 * r * np.cos(w), r * r], x[i:i + B], zi=z)
    return y
def glote(f0, aberto=.6, jit=.004):
    f = f0 * (1 + jit * np.cumsum(rng.standard_normal(len(f0))) / np.sqrt(np.arange(1, len(f0) + 1)) * .3); ph = np.cumsum(f / SR) % 1
    p = np.where(ph < aberto, .5 - .5 * np.cos(np.pi * ph / aberto * 1.0), np.cos(np.pi / 2 * (ph - aberto) / (1 - aberto)) ** 2 * (1 - (ph - aberto) / (1 - aberto))); return np.diff(p, prepend=p[0])
def sopro(n, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), rng.standard_normal(n))
def sala(x, dur=.35, umido=.13):
    n = int(SR * dur); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 14); ir = sosfilt(butter(1, 4200, 'low', fs=SR, output='sos'), ir); r = fftconvolve(x, ir)[:len(x) + n]; r /= np.abs(r).max() + 1e-9; y = np.zeros(len(r)); y[:len(x)] = x; return y + umido * r
def norma(x, pico=.82): return x / (np.abs(x).max() + 1e-9) * pico
def miado(dur, notas, abre=1., rouco=.0, nasal=.25):
    n = int(SR * dur); t = np.arange(n) / SR / dur; f0 = env(t, notas) * (1 + .012 * np.sin(2 * np.pi * 6.2 * t * dur) * np.clip(t * 3 - .6, 0, 1))
    g = glote(f0, .62, .006); g = g / np.abs(g).max() + .012 * sopro(n, 2500, 9000)
    b = env(t, [(0, 0), (.16, .15), (.42, abre), (.68, .8 * abre), (1, .12)])  # boca: m-iiii-aaa-uuu
    F1 = 420 + 760 * b; F2 = env(t, [(0, 1500), (.18, 2650), (.45, 2050), (.75, 1350), (1, 950)]); F3 = env(t, [(0, 3100), (.3, 3900), (.7, 3300), (1, 2900)])
    y = 1.0 * formante(g, F1, 120) + .75 * formante(g, F2, 190) + .34 * formante(g, F3, 260) + .12 * formante(g, F3 * 1.55, 420) + nasal * formante(g, np.full(n, 330.), 90) * (1 - b)
    if rouco: y *= 1 + rouco * np.sin(2 * np.pi * 27 * t * dur)
    return y * env(t, [(0, 0), (.07, .5), (.3, 1), (.7, .85), (.93, .25), (1, 0)])
def ronrom(dur):
    n = int(SR * dur); t = np.arange(n) / SR; T = 1.05; fase = (t % T) / T; insp = fase < .46; f = np.where(insp, 27.5, 24.)
    ph = np.cumsum(f / SR) % 1; pulso = np.exp(-ph * 9) * (1 - np.exp(-ph * 90)); base = sopro(n, 60, 520) * .9 + .22 * sopro(n, 600, 1900)
    y = pulso * base + .5 * np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * pulso * .35; a = np.sin(np.pi * np.where(insp, fase / .46, (fase - .46) / .54)) ** .5 * np.where(insp, 1., .78)
    return y * a * env(t, [(0, 0), (.18, 1), (dur - .3, 1), (dur, 0)])
def latido(dur, f_ini, f_fim, forca=1., seco=.0):
    n = int(SR * dur); t = np.arange(n) / SR / dur; f0 = env(t, [(0, f_ini * .74), (.16, f_ini), (.5, f_ini * .82), (1, f_fim)])
    g = glote(f0, .5, .02); g = np.tanh(2.2 * g / np.abs(g).max()) + (.16 + seco) * sopro(n, 900, 7000)
    b = env(t, [(0, .1), (.22, 1), (.55, .8), (1, .15)]); y = formante(g, 620 + 640 * b, 170) + .85 * formante(g, 1550 + 620 * b, 260) + .4 * formante(g, np.full(n, 3300.), 380) + .16 * formante(g, np.full(n, 5200.), 600)
    return forca * y * env(t, [(0, 0), (.05, 1), (.42, .8), (.75, .22), (1, 0)])
def ganido(dur, f):
    n = int(SR * dur); t = np.arange(n) / SR / dur; f0 = env(t, [(0, f * .85), (.35, f * 1.18), (1, f * .7)]); g = glote(f0, .7, .004); g /= np.abs(g).max(); return (formante(g, np.full(n, 900.), 150) + .5 * formante(g, np.full(n, 2300.), 240)) * env(t, [(0, 0), (.2, 1), (.6, .7), (1, 0)])
def arfar(dur, taxa=5.2):
    n = int(SR * dur); t = np.arange(n) / SR; f = (t * taxa) % 1; ex = np.exp(-((f - .25) / .13) ** 2); ins = .55 * np.exp(-((f - .72) / .12) ** 2); a, b = sopro(n, 700, 2600), sopro(n, 1500, 4800); return (ex * a + ins * b) * env(t, [(0, 0), (.1, 1), (dur - .2, .9), (dur, 0)])
def sino(dur, f=3150):
    n = int(SR * dur); t = np.arange(n) / SR; y = sum(a * np.sin(2 * np.pi * f * k * t + p) * np.exp(-t * d) for k, a, d, p in [(1, 1, 9, 0), (1.51, .5, 13, 1), (2.32, .32, 18, 2), (2.98, .2, 24, .4)]); return y
def papel(dur):
    n = int(SR * dur); t = np.arange(n) / SR; g = np.repeat(rng.random(n // 420 + 1) ** 3, 420)[:n]; return sopro(n, 1800, 9000) * sosfilt(butter(1, 60, 'low', fs=SR, output='sos'), g) * env(t, [(0, 0), (.04, 1), (dur * .6, .5), (dur, 0)])
def junta(total, *p):
    y = np.zeros(int(SR * total))
    for t0, x, v in p: i = int(SR * t0); m = min(len(x), len(y) - i); y[i:i + m] += v * x[:m]
    return y
N = norma
faixas = {
    'cat_arrive': junta(2.5, (.0, N(sino(.5)), .1), (.32, N(sino(.5, 3300)), .07), (.55, N(miado(.95, [(0, 520), (.2, 760), (.5, 720), (.8, 560), (1, 430)])), .85), (1.62, N(sino(.4)), .05)),
    'cat_deliver': junta(1.7, (.0, N(papel(.4)), .16), (.3, N(miado(.36, [(0, 420), (.4, 640), (1, 700)], .45, .35, .5)), .6), (.86, N(miado(.55, [(0, 600), (.3, 800), (1, 520)], .8)), .75)),
    'cat_pet': junta(2.6, (.0, N(ronrom(2.5)), .9), (.1, N(miado(.24, [(0, 480), (.5, 620), (1, 660)], .25, .5, .6)), .22)),
    'dog_arrive': junta(2.1, (.0, N(latido(.17, 830, 520)), .9), (.3, N(latido(.16, 900, 560)), .95), (.82, N(latido(.18, 860, 500)), .8), (1.2, N(arfar(.85)), .15)),
    'dog_deliver': junta(1.7, (.0, N(ganido(.34, 980)), .42), (.4, N(papel(.35)), .16), (.78, N(latido(.16, 880, 540)), .85), (1.05, N(arfar(.6)), .12)),
    'dog_pet': junta(1.7, (.0, N(arfar(1.6, 5.6)), .42), (.5, N(ganido(.26, 1080)), .3), (1.1, N(ganido(.2, 1180)), .22)),
}
for n_, y in faixas.items():
    y = norma(sala(sosfilt(butter(2, 90, 'high', fs=SR, output='sos'), y))); pcm = (y * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '64k', f'{saida}/{n_}.mp3'], input=pcm, check=True); print(n_, round(len(y) / SR, 2), 's')
