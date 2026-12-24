"""Masteriza os sons dos mensageiros: mesmo volume percebido, sem estalo no começo, sem grave que celular não toca, sem cauda muda.
Uso: python modelagem/mestre.py public/snd   (precisa de numpy, scipy e ffmpeg). Pode rodar de novo: quem já está no alvo não é regravado."""
import sys, glob, os, re, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.signal import butter, sosfiltfilt
SR = 44100; ALVO = -18.0; MANSO = {'cat_pet': -21.0, 'turtle_pet': -19.5, 'swan_pet': -19.5}; PICO = 10 ** (-1.5 / 20)
def le(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def lufs(x):
    e = subprocess.run(['ffmpeg', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode().split('Summary')[-1]
    return float(re.search(r'I:\s+(-?[\d.]+)', e).group(1))
def limita(x):
    """limitador suave: segura so os picos, com 2 ms de antecedencia e 60 ms de soltura"""
    g = np.minimum(1, PICO / np.maximum(np.abs(x), 1e-9)); n = int(.002 * SR); g = np.min(np.lib.stride_tricks.sliding_window_view(np.pad(g, (n, n), constant_values=1), 2 * n + 1), axis=1)
    k = np.exp(-1 / (.06 * SR)); s = np.empty_like(g); a = 1.
    for i, v in enumerate(g): a = v if v < a else 1 - (1 - a) * k if 1 - (1 - a) * k < v else v; s[i] = a
    return x * np.convolve(np.pad(s, (n, n), 'edge'), np.ones(2 * n + 1) / (2 * n + 1), 'valid')
def um(f):
    nome = os.path.basename(f)[:-4]; alvo = MANSO.get(nome, ALVO); x = le(f); a0 = lufs(x)
    if abs(a0 - alvo) < .6 and np.abs(x[:40]).max() < .01: return f'{nome:16} ok {a0:.1f}'
    y = sosfiltfilt(butter(2, 75, 'high', fs=SR, output='sos'), x); on = np.where(np.abs(y) > .004)[0]; y = y[max(0, on[0] - 130):min(len(y), on[-1] + 2200)].copy()
    e, s = int(.004 * SR), int(.05 * SR); y = np.concatenate([np.zeros(60), y]); y[60:60 + e] *= .5 - .5 * np.cos(np.pi * np.arange(e) / e); y[-s:] *= .5 + .5 * np.cos(np.pi * np.arange(s) / s)
    for _ in range(4): y = limita(y * 10 ** ((alvo - lufs(y)) / 20))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', '-write_xing', '1', f], input=y.astype(np.float32).tobytes(), check=True)
    return f'{nome:16} {a0:.1f} -> {lufs(le(f)):.1f}'
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as p: print('\n'.join(p.map(um, sorted(glob.glob(sys.argv[1] + '/*.mp3')))))
