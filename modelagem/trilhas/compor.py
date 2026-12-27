#!/usr/bin/env python3
"""Trilhas próprias da Carta para o meu amor: compostas e tocadas por código, sem gravação nem amostra de terceiros.
    python compor.py [id ...]   (precisa de numpy, scipy e ffmpeg)
Grava public/trilhas/<id>.m4a e src/lib/trilhas-dados.ts (duração, compassos e onda de cada uma)."""
import json, re, subprocess, sys, tempfile, zlib
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR, RAIZ = 44100, Path(__file__).resolve().parents[2]
TOM = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(s): m = re.fullmatch(r'([A-G])([#b]?)(\d)', s); return TOM[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)
def acorde(s): return [midi(x) for x in s.split()]
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def passa(tipo, f, y, ordem=2): return sosfilt(butter(ordem, f, tipo, fs=SR, output='sos'), y)

# ---------- instrumentos: cada um devolve [esquerda, direita]
def parciais(f, amp, tau, n, rng, ataque=.002):
    y = np.zeros(n)
    for fk, a, tk in zip(f, amp, tau):
        if fk > 15000 or abs(a) < 2e-4: continue
        m = min(n, int(tk * 7 * SR)); t = np.arange(m) / SR; y[:m] += a * np.exp(-t / tk) * np.sin(2 * np.pi * fk * t + rng.uniform(-.4, .4))
    k = max(2, int(ataque * SR)); y[:k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2; return y
def solta(y, dur, rel):
    i = int(dur * SR)
    if i < len(y): y[i:] *= np.exp(-np.arange(len(y) - i) / (rel * SR))
    return y
def ruido(n, tau, faixa, rng): return passa('bandpass', faixa, rng.normal(0, 1, n)) * np.exp(-np.arange(n) / (tau * SR))
def abre(y, pan): a = (pan + 1) * np.pi / 4; return np.stack([y * np.cos(a), y * np.sin(a)]) * 1.2

def piano(m, v, dur, rng, pan=0):  # piano de feltro: escuro, perto, com o barulhinho do martelo
    f = hz(m); n = int((dur + .9) * SR); k = np.arange(1, int(min(26, 7500 / f)) + 1); B = .00024 * 2 ** ((m - 60) / 15); fk = f * k * np.sqrt(1 + B * k * k)
    a = k ** -(1.35 + 1.15 * (1 - v)) * (np.abs(np.sin(np.pi * k * .12)) * 1.5 + .12) * np.exp(-fk / (2100 + 3600 * v)); a /= np.abs(a).max(); T = 2.4 * 2 ** (-(m - 60) / 19) / (1 + .16 * (k - 1) ** 1.1)
    lados = []
    for d in (-.45, .5):
        c = 2 ** (d / 1200); lados.append(.7 * parciais(fk * c, a, T * .55, n, rng, .005) + .36 * parciais(fk * c * 1.00012, a, T * 2.1, n, rng, .006))
    bate = ruido(n, .014, [70, 900], rng) * .05 * v + ruido(n, .05, [180, 420], rng) * .008
    y = np.stack([solta(l + bate, dur, .13) for l in lados]) * v ** 1.25; g = np.array([[1 - max(0, pan) * .5], [1 + min(0, pan) * .5]]); return y * g * .5

def corda_dedo(f, v, dur, rng, beta, T0, corte, kmax=36, perda=.03, ataque=.0016):
    n = int((dur + .25) * SR); k = np.arange(1, int(min(kmax, 12000 / f)) + 1); fk = f * k * np.sqrt(1 + 4e-5 * k * k)
    return n, parciais(fk, np.sin(np.pi * k * beta) / k * np.exp(-fk / (corte * (.55 + .8 * v))), T0 / (1 + perda * k ** 1.7), n, rng, ataque)
def violao(m, v, dur, rng, pan=0):
    n, y = corda_dedo(hz(m), v, dur, rng, .21, 1.9 * 2 ** (-(m - 45) / 26), 2600)
    y += ruido(n, .006, [900, 5200], rng) * .055 * v; y = y + .55 * passa('bandpass', [88, 122], y, 1) + .45 * passa('bandpass', [185, 245], y, 1) + .2 * passa('bandpass', [380, 520], y, 1)
    return abre(solta(y, dur, .07) * v ** 1.2 * .6, pan)
def ukulele(m, v, dur, rng, pan=0):
    n, y = corda_dedo(hz(m), v, dur, rng, .27, .62 * 2 ** (-(m - 67) / 22), 3600, 24, .05); y += ruido(n, .005, [1500, 7000], rng) * .07 * v; y += .5 * passa('bandpass', [300, 430], y, 1); return abre(solta(y, dur, .05) * v ** 1.2 * .5, pan)
def harpa(m, v, dur, rng, pan=0):
    n, y = corda_dedo(hz(m), v, dur + 1.4, rng, .43, 2.3 * 2 ** (-(m - 57) / 24), 2300, 24, .05, .003); return abre(y * v ** 1.2 * .55, pan)
def baixo(m, v, dur, rng, pan=0):
    n, y = corda_dedo(hz(m), v, dur, rng, .33, .95, 700, 14, .1, .006); y += ruido(n, .012, [120, 700], rng) * .05 * v; return abre(solta(y, dur, .08) * v * .85, pan)
def lamina(razoes, amps, taus, estalo=0):
    def toca(m, v, dur, rng, pan=0):
        f = hz(m); n = int(3.2 * SR); y = parciais(f * np.array(razoes) * (1 + rng.normal(0, .0004)), np.array(amps) * [1] * v ** np.linspace(1, 1.8, len(amps)), np.array(taus) * 2 ** (-(m - 76) / 24), n, rng, .0009); return abre((y + ruido(n, .003, [2500, 9000], rng) * estalo * v) * .4, pan)
    return toca
caixinha = lamina([1, 2.003, 3.01, 6.27, 11.2], [1, .16, .07, .2, .05], [1.25, .6, .35, .13, .05], .05)
sininho = lamina([1, 2.756, 5.404, 8.93], [1, .3, .12, .04], [1.1, .42, .16, .07], .03)

def tabela(f, queda, topo): x = np.arange(4096) / 4096; k = np.arange(1, max(2, int(min(48, topo / f))) + 1); y = (np.sin(2 * np.pi * np.outer(k, x)) * (k ** -queda)[:, None]).sum(0); return y / np.abs(y).max()
def sustenta(m, dur, rng, vozes, desafina, vib, atq, rel, tab, soltura, abertura):
    n = int((dur + rel * 4) * SR); t = np.arange(n) / SR; f = hz(m); y = np.zeros((2, n)); x = np.arange(4097) / 4096; tab = np.append(tab, tab[0])
    for i in range(vozes):
        entra = rng.uniform(0, soltura); c = rng.normal(0, desafina) if vozes > 2 else (-1, 1)[i] * desafina
        deriva = np.interp(t, np.arange(0, dur + rel * 4 + 1, .5), rng.normal(0, 1, len(np.arange(0, dur + rel * 4 + 1, .5)))) * desafina * .35
        w = vib * np.clip((t - .22) / .7, 0, 1) * np.sin(2 * np.pi * rng.uniform(4.9, 5.9) * t + rng.uniform(0, 6)); fase = np.cumsum(f * 2 ** ((c + deriva + w) / 1200)) / SR + rng.random()
        e = np.clip((t - entra) / atq, 0, 1); e = e * e * (3 - 2 * e); i1 = int(dur * SR); e[i1:] *= np.exp(-np.arange(n - i1) / (rel * SR)); a = (np.clip((i / max(1, vozes - 1) * 2 - 1) * abertura, -1, 1) + 1) * np.pi / 4
        s = np.interp(fase % 1, x, tab) * e; y += np.stack([s * np.cos(a), s * np.sin(a)])
    return y / vozes ** .6
def cordas(m, v, dur, rng, pan=0, vozes=8, solo=False):
    f = hz(m); y = sustenta(m, dur, rng, 3 if solo else vozes, 2.5 if solo else 6, 17 if solo else 9, .16 if solo else .42, .2 if solo else .34, tabela(f, 1.15, 6500), .02 if solo else .09, .35 if solo else .9)
    y = passa('lowpass', 1500 + 2300 * v, y); y = y + .5 * passa('bandpass', [260, 340], y, 1) + .35 * passa('bandpass', [900, 1300], y, 1); n = y.shape[1]; arco = passa('bandpass', [1800, 6000], rng.normal(0, 1, (2, n))) * .006 * np.minimum(1, np.abs(y).max(0) * 4); return (y + arco) * v ** 1.1 * (.34 if solo else .3)
def violino(m, v, dur, rng, pan=0): return cordas(m, v, dur, rng, pan, solo=True)
def sanfona(m, v, dur, rng, pan=0):
    y = sustenta(m, dur, rng, 2, 6.5, 2.5, .045, .06, tabela(hz(m), .85, 7000), .004, .4); n = y.shape[1]; fole = 1 + .07 * np.sin(2 * np.pi * .9 * np.arange(n) / SR); y = passa('lowpass', 3400, passa('highpass', 170, y)); return (y + .5 * passa('bandpass', [600, 1100], y, 1)) * fole * v * .25

# percussão: o tom é ignorado
def batida(f0, f1, tau, seco=.0):
    def toca(m, v, dur, rng, pan=0):
        n = int(.5 * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / .028); return abre((np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) + ruido(n, .006, [300, 2500], rng) * seco) * v * .8, pan)
    return toca
bumbo, zabumba = batida(120, 48, .13, .05), batida(150, 66, .17, .16)
def chiado(faixa, tau, nivel): return lambda m, v, dur, rng, pan=0: abre(ruido(int(.3 * SR), tau, faixa, rng) * v * nivel, pan)
ganza, bacalhau = chiado([5200, 13000], .028, .11), chiado([1700, 5200], .016, .26)
def palma(m, v, dur, rng, pan=0):
    n = int(.4 * SR); y = np.zeros(n)
    for d in (0, .009, .019, .027): i = int((d + rng.uniform(0, .003)) * SR); y[i:] += ruido(n - i, .007 if d < .02 else .05, [900, 3400], rng)
    return abre(y * v * .2, pan)
def triangulo(m, v, dur, rng, pan=0): r = np.array([1, 1.51, 2.03, 2.71, 3.4]) * 2950; return abre(parciais(r, [.5, .8, .6, .45, .3], np.array([1, .9, .7, .5, .4]) * (.42 if dur > .3 else .035), int(1.3 * SR), rng, .0006) * v * .085, pan)

def sala(rt, brilho, rng):
    n = int(rt * 1.25 * SR); t = np.arange(n) / SR; y = np.zeros((2, n))
    for faixa, k in (([60, 400], 1.1), ([400, 2500], 1), ([2500, 9000], .5)): y += passa('bandpass', faixa, rng.normal(0, 1, (2, n))) * np.exp(-6.9 * t / (rt * k)) * (1 if faixa[0] < 2500 else brilho)
    y *= np.clip(t / .03, 0, 1); 
    for _ in range(12): i = int(rng.uniform(.011, .075) * SR); y[rng.integers(0, 2), i] += rng.choice([-1, 1]) * 9 * np.exp(-i / SR / .05)
    return y / np.sqrt((y ** 2).sum(1, keepdims=True))

# ---------- partitura
class Musica:
    def __init__(s, id, bpm, tempos, compassos, rit=2, balanco=0):
        s.rng = np.random.default_rng(zlib.crc32(id.encode())); s.tp, s.n, s.bal, s.notas = tempos, compassos, balanco, []
        dur = np.full(int(compassos * tempos * 24), 60 / bpm / 24); q = int(rit * tempos * 24)
        if q: dur[-q:] *= 1 + np.linspace(0, 1, q) ** 1.6 * .75
        dur = dur * (1 + .012 * np.sin(np.arange(len(dur)) / 24 / tempos / 4 * 2 * np.pi)); s.mapa = np.concatenate([[0], np.cumsum(dur)]); s.comeco = .12
    def t(s, b):
        if s.bal: i = np.floor(b); r = b - i; b = i + (r * 2 * s.bal if r < .5 else s.bal + (r - .5) * 2 * (1 - s.bal))
        return s.comeco + float(np.interp(b * 24, np.arange(len(s.mapa)), s.mapa))
    def nota(s, inst, b, m, v, d, pan=0, solto=.007): t0 = s.t(b); s.notas.append((inst, max(0, t0 + s.rng.normal(0, solto)), m, float(np.clip(v * (1 + s.rng.normal(0, .06)), .05, 1)), s.t(b + d) - t0, pan))
    def linha(s, inst, compasso, texto, v=.6, oitava=0, pan=0, ligado=1.0, forma=True):
        b = compasso * s.tp; ini = b; tudo = sum(float(x.split(':')[1]) for x in texto.split()); 
        for x in texto.split():
            n, d = x.split(':'); d = float(d)
            if n != 'r': arco = .9 + .2 * np.sin(np.pi * (b - ini) / tudo) if forma else 1; s.nota(inst, b, midi(n) + 12 * oitava, v * arco * (1.06 if (b % s.tp) == 0 else 1), d * ligado, pan)
            b += d
        assert abs((b - ini) % s.tp) < 1e-6, (texto, b - ini)
    def toca(s, volume, rt=2.1, molhado=.22, brilho=.55, cauda=2.6):
        N = int((s.t(s.n * s.tp) + cauda + rt) * SR); buses = {}
        for inst, t0, m, v, d, pan in s.notas: y = inst(m, v, max(.05, d), s.rng, pan); i = int(t0 * SR); b = buses.setdefault(inst, np.zeros((2, N))); e = min(N, i + y.shape[1]); b[:, i:e] += y[:, :e - i]
        seco = sum(b * volume.get(k, (1, 1))[0] for k, b in buses.items()); manda = sum(b * volume.get(k, (1, 1))[0] * volume.get(k, (1, 1))[1] for k, b in buses.items()); ir = sala(rt, brilho, s.rng)
        eco = np.stack([fftconvolve(manda[c], ir[c])[:N] for c in (0, 1)]); y = passa('highpass', 32, seco + eco * molhado / max(1e-6, np.sqrt((eco ** 2).mean()) / np.sqrt((manda ** 2).mean()))); y /= np.abs(y).max(); y = np.tanh(y * 1.35) / np.tanh(1.35)
        f = int(1.6 * SR); y[:, -f:] *= np.linspace(1, 0, f) ** 2; return y

def braco(s, inst, compasso, notas, desenho, passo, v, dur=None, pan=0):  # acorde quebrado
    for i, k in enumerate(desenho): s.nota(inst, compasso * s.tp + i * passo, notas[k % len(notas)], v * (1.12 if i == 0 else .82 + .1 * (i % 2 == 0)), dur or s.tp - i * passo, pan)
def cheio(s, inst, compasso, notas, v, dur, em=0, espalha=0, pan=0):
    for i, m in enumerate(notas): s.nota(inst, compasso * s.tp + em, m, v, dur, pan, .004); s.notas[-1] = (inst, s.notas[-1][1] + i * espalha, *s.notas[-1][2:])

def primeira_carta():
    s = Musica('primeira-carta', 74, 4, 22, 2.5); A = {'D': 'D2 A2 D3 F#3', 'A': 'C#2 A2 E3 A3', 'Bm': 'B1 F#2 B2 D3', 'G': 'G1 D2 B2 D3', 'Em': 'E2 B2 E3 G3', 'As': 'A1 E2 A2 D3', 'Ad': 'A1 E2 A2 C#3', 'GD': 'D2 B2 D3 G3'}
    for c, k in enumerate('D G D A Bm G D A Em Ad D A Bm G Bm G Em As D GD D D'.split()): braco(s, piano, c, acorde(A[k]), [0, 1, 2, 3, 2, 1, 2, 3] if c < 20 else [0, 1, 2, 3], .5, .3 + .1 * (10 <= c < 18), None, -.25)
    s.linha(piano, 0, 'r:3 A5:1 F#5:2 D5:2', .3, 0, .3)
    for c, l in enumerate(['F#4:1.5 A4:.5 D5:2', 'C#5:1.5 B4:.5 A4:2', 'B4:1.5 D5:.5 F#5:2', 'E5:1 D5:1 B4:2', 'A4:1.5 D5:.5 F#5:1.5 E5:.5', 'E5:1.5 C#5:.5 A4:2', 'G4:1 B4:1 E5:1 D5:1', 'C#5:2 B4:1 A4:1', 'F#5:1.5 A5:.5 D6:1.5 C#6:.5', 'C#6:1 B5:.5 A5:2.5', 'B5:1 A5:.5 F#5:.5 D5:2', 'E5:1 G5:1 B5:1 A5:1', 'F#5:1.5 E5:.5 D5:1 C#5:1', 'B4:1 D5:1 G5:1.5 F#5:.5', 'E5:1 G5:1 F#5:1 E5:1', 'D5:2 C#5:2', 'D5:3 r:1', 'B4:1 D5:1 F#5:2', 'A5:4']): s.linha(piano, c + 2, l, .56 + .1 * (8 <= c < 15), 0, .2)
    for c, l in [(2, 'D4:2 F#4:2'), (4, 'F#4:2 D5:2'), (10, 'D5:2 F#5:2'), (12, 'F#5:2 F#4:2'), (14, 'D5:2 F#4:2'), (16, 'G4:2 A4:2'), (18, 'F#4:4')]: s.linha(piano, c, l, .32, 0, .1)
    cheio(s, piano, 21, acorde('D3 A3 F#4 D5'), .34, 4, 0, .07)
    for c, k in [(10, 'D3 A3 F#4'), (11, 'C#3 A3 E4'), (12, 'B2 F#3 D4'), (13, 'G2 D3 B3'), (14, 'B2 F#3 D4'), (15, 'G2 D3 B3'), (16, 'E3 B3 G4'), (17, 'A2 E3 C#4'), (18, 'D3 A3 F#4'), (19, 'D3 B3 G4'), (20, 'D3 A3 F#4')]: cheio(s, cordas, c, acorde(k), .26, 4.1)
    return s, s.toca({piano: (1, 1), cordas: (.5, 1.6)}, 2.4, .24)
def abraco():
    s = Musica('abraco', 58, 4, 15, 2); H = dict(F='F2 C3 A3 C4', CE='E2 C3 G3 C4', Dm='D2 A2 F3 D4', Bb='Bb1 F2 D3 Bb3', FA='A2 C3 F3 C4', Gm='G2 D3 F3 Bb3', C='C2 G2 E3 C4')
    ordem = 'F Bb F CE Dm Bb FA Bb Gm C Dm Bb Gm F F'.split()
    for c, k in enumerate(ordem):
        f = .34 + .2 * np.sin(np.pi * min(1, c / 13)); cheio(s, cordas, c, acorde(H[k]), f, 4.15); up = acorde(H[k])[1:]; up = up + [m + 12 for m in up]
        if c < 14: braco(s, harpa, c, up, [0, 1, 2, 3, 4, 3, 2, 1], .5, .3 + .12 * (6 <= c < 12), 1.2, .35)
    for c, l in enumerate(['A4:3 G4:.5 A4:.5', 'C5:2 G4:2', 'F4:1 A4:1 D5:1.5 C5:.5', 'Bb4:3 A4:1', 'C5:2 F5:2', 'E5:.5 D5:1.5 D5:1 C5:1', 'Bb4:1 D5:1 G5:1.5 F5:.5', 'F5:2 E5:2', 'D5:1 E5:1 F5:2', 'D5:2 Bb4:1 C5:1', 'A4:1 Bb4:1 G4:2', 'F4:4']): s.linha(violino, c + 2, l, .55 + .16 * (4 <= c < 9), 0, 0, 1.06)
    for c, l in enumerate(['F4:2 A4:2', 'G4:2 Bb4:2', 'G4:2 G4:2', 'A4:1 C5:1 A4:2', 'F4:2 G4:2']): s.linha(cordas, c + 6, l, .34)
    cheio(s, harpa, 14, acorde('F2 C3 F3 A3 C4 F4 A4'), .42, 3, 0, .09, .2); return s, s.toca({cordas: (1, 1.2), violino: (.95, 1.3), harpa: (.62, 1.1)}, 2.9, .32, .5)
def varanda():
    s = Musica('varanda', 88, 4, 23, 1.5); G = dict(G=('G2 D3', 'B3 D4 F#4'), Em=('E2 B2', 'B3 D4 G4'), Am=('A2 E3', 'C4 E4 G4'), D=('D3 A2', 'C4 E4 F#4'), Bm=('B2 F#3', 'A3 D4 F#4'), C=('C3 G2', 'B3 E4 G4'), Cm=('C3 G2', 'A3 Eb4 G4'))
    for c, k in enumerate('G G G Em Am D Bm Em Am D C Cm Bm Em Am D G D G Cm G G G'.split()):
        b, a = map(acorde, G[k])
        if c > 21: continue
        s.nota(violao, c * 4, b[0], .62, 2, -.15); s.nota(violao, c * 4 + 2, b[1], .5, 2, -.15)
        if c < 21:
            for q in ([0, 1.5, 3] if c % 2 == 0 else [1, 2.5]): cheio(s, violao, c, a, .36, 1, q, .006, -.3)
            if c > 1: s.nota(baixo, c * 4, b[0] - (12 if b[0] > 44 else 0), .5, 1.8); s.nota(baixo, c * 4 + 2, b[1] - (12 if b[1] > 44 else 0), .4, 1.6)
            if c > 1:
                for i in range(8): s.nota(ganza, c * 4 + i / 2, 0, .34 if i % 2 else .2 + .12 * (i in (2, 6)), .1, .45)
    for c, l in enumerate(['r:.5 D5:.5 B4:1 A4:.5 B4:1.5', 'G4:2.5 r:.5 A4:.5 B4:.5', 'C5:1.5 B4:.5 A4:1 E5:1', 'D5:1.5 C5:.5 A4:2', 'D5:1 F#5:1.5 E5:.5 D5:1', 'B4:2.5 r:.5 G4:.5 B4:.5', 'E5:1 D5:.5 C5:1 B4:.5 A4:1', 'F#4:1 A4:1 C5:2', 'E5:1.5 G5:.5 B5:2', 'A5:1 G5:.5 Eb5:2.5', 'D5:1.5 F#5:.5 A5:1.5 F#5:.5', 'G5:1.5 E5:.5 B4:2', 'C5:1 E5:1 G5:1 F#5:.5 E5:.5', 'F#5:1.5 E5:.5 D5:1 C5:1', 'B4:3 r:1', 'A4:.5 B4:.5 C5:.5 D5:.5 E5:1 F#5:1', 'G5:2 D5:2', 'Eb5:2 C5:2', 'B4:4']): s.linha(violao, c + 2, l, .7, 0, .3, 1.15)
    cheio(s, violao, 21, acorde('G2 D3 B3 D4 F#4 B4'), .5, 6, 0, .055); return s, s.toca({violao: (1, .9), baixo: (.55, .3), ganza: (.8, .6)}, 1.5, .15, .5, 2.2)
def caixinha_de_musica():
    s = Musica('lembranca', 104, 3, 36, 6); s.comeco = 1.15; H = dict(C='C4 G4 E5', G='B3 G4 D5', Am='A3 E4 C5', Em='E4 B4 G4', F='F4 C5 A4', Dm='D4 A4 F5'); A = 'C G Am Em F C F G Am Em F C Dm G C C'.split(); seq = A + A + ['F', 'G', 'C', 'C']
    mel = ['G5:2 E5:1', 'D5:2 G5:1', 'C6:2 B5:1', 'G5:3', 'A5:1 C6:1 F5:1', 'G5:2 E5:1', 'F5:1 E5:1 C5:1', 'D5:3', 'E5:1 A5:1 C6:1', 'B5:2 G5:1', 'A5:1 G5:1 F5:1', 'E5:2 G5:1', 'F5:1 A5:1 D6:1', 'B5:2 D6:1', 'C6:3', 'r:3']; m2 = mel[:]; m2[3] = 'G5:1 A5:1 B5:1'; m2[6] = 'A5:1 G5:.5 F5:.5 E5:1'; m2[14] = 'C6:2 G5:1'; m2[15] = 'E5:1 G5:1 C6:1'
    for c, k in enumerate(seq[:35]): braco(s, caixinha, c, acorde(H[k]), [0, 1, 2], 1, .42, 2, -.3)
    for c, l in enumerate(mel + m2 + ['A5:1 C6:1 F6:1', 'D6:1 B5:1 G5:1', 'C6:3']): s.linha(caixinha, c, l, .78, 0, .15, 1, False)
    for c in range(16, 31): s.linha(caixinha, c, (mel + m2)[c], .3, 1, .4)
    for c, k in enumerate(seq[:35]):
        if c > 15: cheio(s, cordas, c, [m - 12 for m in acorde(H[k])], .22, 3.1)
    s.nota(caixinha, 105, midi('C5'), .5, 3); s.nota(caixinha, 105, midi('G5'), .4, 3); s.nota(caixinha, 105.6, midi('E6'), .4, 3)
    y = s.toca({caixinha: (1, 1), cordas: (.55, 1.4)}, 2.2, .24, .8)
    for i, t in enumerate([.05, .13, .21, .29, .5, .58, .66, .74]): n = ruido(2600, .004, [1800, 6500], s.rng) * (.1 + .02 * (i % 4)); j = int(t * SR); y[:, j:j + 2600] += n
    return s, y
def domingo():
    s = Musica('domingo', 116, 4, 30, 1); H = dict(C='G4 C4 E4 C5', G='G4 D4 G4 B4', Am='A4 C4 E4 A4', F='A4 C4 F4 A4'); B = dict(C='C2', G='G1', Am='A1', F='F1'); A = 'C G Am F C G F G'.split(); seq = 'C G Am F'.split() + A + 'Am F C G Am F G G'.split() + A[:4] + 'F G F G C C'.split()
    for c, k in enumerate(seq[:29]):
        for i, q in enumerate([0, 1, 1.5, 2.5, 3, 3.5]): cheio(s, ukulele, c, acorde(H[k]) if i in (0, 1, 4) else acorde(H[k])[::-1], .5 if q in (0, 1, 3) else .36, .55, q, .011, -.3)
        if c > 3: [s.nota(baixo, c * 4 + q, midi(B[k]) + (7 if q == 2 else 0) + 12 * (B[k][-1] == '1'), .62, .9) for q in (0, 1.5, 2)]
        if c > 3: [s.nota(ganza, c * 4 + i / 2, 0, .3 + .16 * (i % 2), .1, .4) for i in range(8)]
        if c > 7: s.nota(bumbo, c * 4, 0, .55, .2); s.nota(bumbo, c * 4 + 2, 0, .5, .2); s.nota(palma, c * 4 + 1, 0, .55, .2, .1); s.nota(palma, c * 4 + 3, 0, .62, .2, -.1)
    mel = ['E5:.5 G5:.5 G5:1 A5:.5 G5:1.5', 'D5:.5 G5:.5 B5:1 A5:.5 G5:1.5', 'C6:1 B5:.5 A5:1 E5:1.5', 'A5:1 G5:.5 F5:1 r:1.5', 'E5:.5 G5:.5 C6:1 B5:.5 C6:1.5', 'D6:1 B5:.5 G5:1 A5:.5 B5:1', 'A5:1 C6:1 A5:.5 G5:.5 F5:1', 'G5:1.5 A5:.5 B5:1 r:1', 'A5:1.5 C6:.5 E6:2', 'D6:.5 C6:1.5 A5:2', 'G5:1.5 C6:.5 E6:1 D6:1', 'D6:3 r:1', 'C6:1 C6:.5 B5:.5 A5:1 E5:1', 'F5:1 A5:1 C6:2', 'B5:.5 B5:.5 B5:1 C6:.5 D6:1.5', 'G5:1 A5:1 B5:1 D6:1']; fim = ['A5:1 C6:1 F6:2', 'D6:1 B5:1 G5:2', 'A5:1 C6:1 A5:.5 G5:.5 F5:1', 'G5:1 A5:.5 B5:1.5 r:1', 'C6:1 r:.5 G5:.5 C6:1 r:1']
    for c, l in enumerate(mel + mel[:4] + fim): s.linha(sininho, c + 4, l, .62, 0, .25, 1, False); (c > 7) and s.linha(ukulele, c + 4, l, .55, -1, .3, 1.2)
    cheio(s, ukulele, 28, acorde('G4 C4 E4 C5'), .55, 3, 3, .02); cheio(s, sininho, 28, acorde('C6 E6 G6'), .4, 3, 3); return s, s.toca({ukulele: (1, .7), sininho: (.42, 1.3), baixo: (.8, .15), bumbo: (.6, .1), palma: (.75, .9), ganza: (.8, .5)}, 1.1, .13, .7, 1.4)
def valsa():
    s = Musica('valsa', 92, 3, 35, 3); H = dict(Eb='Eb2 G3 Bb3 Eb4', BbD='D2 F3 Bb3 D4', Cm='C2 G3 C4 Eb4', Ab='Ab1 Eb3 Ab3 C4', EbG='G2 Eb3 Bb3 Eb4', Fm='F2 Ab3 C4 Eb4', Bb='Bb1 F3 Ab3 D4', G='D2 F3 G3 B3', CmBb='Bb1 G3 C4 Eb4', Abm='Ab1 F3 Ab3 B3', EbBb='Bb1 G3 Bb3 Eb4'); P = 'Eb BbD Cm Ab EbG Fm Bb Bb'.split(); Q = 'Eb G Cm CmBb Ab Abm EbBb Bb'.split(); seq = P + Q + P + Q + ['Eb', 'Ab', 'Eb']
    p = ['G4:2 Bb4:1', 'F5:2 D5:1', 'Eb5:2 C5:1', 'Ab4:2 C5:1', 'Bb4:2 Eb5:1', 'Eb5:1 D5:1 C5:1', 'D5:2 C5:1', 'Bb4:3']; q = ['G5:2 Eb5:1', 'F5:2 D5:1', 'Eb5:2 G5:1', 'C6:2 Bb5:1', 'Ab5:1 G5:1 Eb5:1', 'F5:2 B4:1', 'G5:1.5 F5:.5 Eb5:1', 'D5:2 F5:1']; mel = p + q + p + q[:7] + ['F5:1 Ab5:1 D5:1', 'Eb5:3', 'C5:1 Eb5:1 Ab5:1', 'G5:3']
    for c, k in enumerate(seq[:34]): a = acorde(H[k]); s.nota(piano, c * 3, a[0], .5, 2.9, -.3); [cheio(s, piano, c, a[1:], .27, .8, x, .004, -.1) for x in (1, 2)]
    for c, l in enumerate(mel): s.linha(piano, c, l, .62, 0, .2); (15 < c < 33) and s.linha(violino, c, l, .5, 0, 0, 1.05)
    for c, k in enumerate(seq): (c > 7) and cheio(s, cordas, c, acorde(H[k])[1:], .24 + .1 * (15 < c < 32), 3.1)
    cheio(s, piano, 34, acorde('Eb2 Bb2 G3 Bb3 Eb4'), .4, 3, 0, .08); return s, s.toca({piano: (1, .9), cordas: (.62, 1.4), violino: (.62, 1.4)}, 2.4, .24)
def xote():
    s = Musica('xote', 92, 4, 24, 1, .6); H = dict(F=('F2 C3', 'A3 C4 F4'), A=('A2 E3', 'G3 C#4 E4'), Dm=('D3 A2', 'A3 D4 F4'), Bb=('Bb2 F2', 'Bb3 D4 F4'), Gm=('G2 D3', 'Bb3 D4 G4'), C=('C3 G2', 'Bb3 C4 E4'), Am=('A2 E3', 'A3 C4 E4')); a = 'F A Dm Bb Gm C F C'.split(); seq = ['F', 'C'] + a + 'Bb C Am Dm Gm C F F'.split() + ['F', 'A', 'Dm', 'Bb', 'C', 'F']
    for c, k in enumerate(seq[:23]):
        b, h = map(acorde, H[k]); s.nota(baixo, c * 4, b[0], .7, 1.4); s.nota(baixo, c * 4 + 2, b[1], .58, 1.2)
        for q in (.5, 1.5, 2.5, 3.5): cheio(s, violao, c, h, .42, .45, q, .007, -.4)
        if c > 1:
            for q, v in ((0, .7), (1.5, .4), (2, .6)): s.nota(zabumba, c * 4 + q, 0, v, .3, -.05)
            for q in (1, 3): s.nota(bacalhau, c * 4 + q, 0, .5, .1, -.05)
            for i in range(8): s.nota(triangulo, c * 4 + i / 2, 0, .75 if i % 2 else .4, .6 if i % 4 == 3 else .1, .4)
    m = ['C5:.5 F5:1 E5:.5 F5:1 A5:1', 'G5:1 E5:.5 C#5:1.5 A4:1', 'D5:.5 F5:1 E5:.5 D5:1 A5:1', 'G5:.5 F5:1.5 D5:2', 'Bb4:.5 D5:1 G5:.5 F5:1 D5:1', 'E5:1 G5:.5 F5:.5 E5:1 C5:1', 'F5:2.5 r:.5 C5:.5 F5:.5', 'E5:1 D5:1 C5:2', 'D5:1 F5:1 Bb5:1 A5:1', 'G5:1.5 F5:.5 E5:1 C5:1', 'C5:1 E5:1 A5:1 G5:1', 'F5:2 D5:1 E5:.5 F5:.5', 'G5:1 F5:.5 D5:1 Bb4:1.5', 'C5:.5 D5:.5 E5:1 G5:1 Bb5:1', 'A5:2 F5:2', 'F5:1 E5:.5 D5:.5 C5:2']
    s.linha(sanfona, 0, 'C5:1 A4:1 F4:2 E4:.5 G4:.5 Bb4:1 C5:2', .5)
    for c, l in enumerate(m + m[:4] + ['E5:1 G5:1 Bb5:.5 A5:.5 G5:1', 'F5:4']): s.linha(sanfona, c + 2, l, .66, 0, .1, .94)
    for c, k in enumerate(seq[:23]): (c > 9) and cheio(s, sanfona, c, acorde(H[k][1]), .2, 3.8, 0, 0, -.2)
    cheio(s, violao, 23, acorde('F2 C3 A3 C4 F4'), .55, 4, 0, .02); cheio(s, sanfona, 23, acorde('A4 C5'), .4, 3.6); return s, s.toca({sanfona: (.8, .9), violao: (.85, .6), baixo: (.8, .15), zabumba: (.62, .3), bacalhau: (.8, .5), triangulo: (.7, .7)}, 1.2, .14, .6, 1.6)

EQ = ['volume=-6dB,treble=g=5:f=5000:width_type=q:w=0.6,equalizer=f=420:t=q:w=0.8:g=-2', 'volume=-8dB,bass=g=-4:f=190:width_type=q:w=0.6,equalizer=f=330:t=q:w=0.9:g=-2,equalizer=f=3000:t=q:w=0.7:g=6,treble=g=6:f=4500:width_type=q:w=0.6']
TODAS = {'primeira-carta': primeira_carta, 'abraco': abraco, 'varanda': varanda, 'lembranca': caixinha_de_musica, 'domingo': domingo, 'valsa': valsa, 'xote': xote}
def faz(id):
    s, y = TODAS[id](); f = np.nonzero(np.abs(y).max(0) > .0022)[0][-1] + int(.25 * SR); y = y[:, :f]; q = min(f, int(.5 * SR)); y[:, -q:] *= np.linspace(1, 0, q); y = np.pad(y, ((0, 0), (0, int(.05 * SR))))
    with tempfile.TemporaryDirectory() as d:
        w = f'{d}/a.wav'; wavfile.write(w, SR, (y.T * 32000).astype(np.int16)); med = lambda a: float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', a, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
        # clareia para caixinha de celular: menos grave embolado, mais presença
        claro = f'{d}/b.wav'; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', EQ[0 if id == 'lembranca' else 1], claro], check=True); w = claro; g = -16 - med(w); sai = RAIZ / 'public/trilhas' / f'{id}.m4a'; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', f'volume={g:.2f}dB,alimiter=limit=0.84:level=false:attack=4:release=90', '-c:a', 'aac_at', '-b:a', '112k', '-movflags', '+faststart', '-map_metadata', '-1', str(sai)], check=True); lufs = med(str(sai))
    p = np.abs(y).max(0); n = len(p) // 120; pic = np.array([np.sqrt((p[i * n:(i + 1) * n] ** 2).mean()) for i in range(120)]); pic = (pic / pic.max()) ** .8
    return id, dict(duracao=round(len(p) / SR, 2), tempos=s.tp, compassos=[round(s.t(c * s.tp), 2) for c in range(s.n)], picos=[round(float(x), 2) for x in pic]), lufs, sai.stat().st_size
if __name__ == '__main__':
    ids = sys.argv[1:] or list(TODAS); alvo = RAIZ / 'src/lib/trilhas-dados.ts'; dados = json.loads(alvo.read_text().split(' = ')[1].rstrip(';\n')) if alvo.exists() else {}
    with Pool(min(6, len(ids))) as p:
        for id, d, lufs, b in p.imap_unordered(faz, ids): dados[id] = d; print(f"{id:15} {d['duracao']:6.1f} s  {lufs:6.1f} LUFS  {b // 1024} KB")
    alvo.write_text('/** Gerado por modelagem/trilhas/compor.py. */\nexport const DADOS: Record<string, { duracao: number; tempos: number; compassos: number[]; picos: number[] }> = ' + json.dumps({k: dados[k] for k in TODAS if k in dados}, separators=(',', ':')) + ';\n')
