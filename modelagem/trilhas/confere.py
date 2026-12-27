"""Confere uma trilha pronta sem ouvidos: python confere.py <id>... Mede no arquivo final e grava uma imagem em saida/."""
import json, os, subprocess, sys
import numpy as np
from motor import SAIDA, SR, le_audio
from scipy.signal import stft

PUBLICO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/trilhas")
NOMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def novidade(m, hop=128, n=1024):
    """Curva de ataques: quanto o espectro cresce a cada 2,9 ms."""
    f, t, Z = stft(m, SR, nperseg=n, noverlap=n - hop, padded=False, boundary=None)
    L = np.log10(1e-5 + np.abs(Z[2:300]))
    d = np.maximum(0, L[:, 4:] - L[:, :-4]).sum(0)
    return t[4:] - 2 * hop / SR, d


def alinhamento(m, tempos):
    t, d = novidade(m)
    r, lim = [], np.percentile(d, 80)
    for c in tempos:
        s = (t > c - 0.09) & (t < c + 0.09)
        if s.any() and d[s].max() > lim:
            r.append(1000 * (t[s][np.argmax(d[s])] - c))
    return np.array(r)


def alturas(m, notas):
    """Compara o que soa com a partitura: croma medido x croma esperado, e notas fortes que ninguém escreveu."""
    n, hop = 16384, 8192
    f, t, Z = stft(m, SR, nperseg=n, noverlap=n - hop, padded=False, boundary=None)
    A = np.abs(Z)
    ps = np.arange(33, 100)
    S = np.zeros((len(ps), len(t)))
    for i, p in enumerate(ps):
        f0 = 440 * 2 ** ((p - 69) / 12)
        b = np.abs(f - f0) < max(f0 * 0.022, 1.6)
        S[i] = A[b].max(0)
    E = np.zeros_like(S)
    for a, d, p, v, *_ in notas:
        q = (t > a - 0.12) & (t < a + max(d, 0.5) + 3.0)
        for k, w in ((1, 1), (2, 0.6), (3, 0.4), (4, 0.3), (5, 0.25), (6, 0.2), (7, 0.15), (8, 0.15), (9, 0.1), (10, 0.1)):
            j = int(round(p + 12 * np.log2(k))) - 33
            if 0 <= j < len(ps):
                E[j, q] = np.maximum(E[j, q], w * max(v, 60))
    cm = np.array([[S[ps % 12 == c, j].sum() for c in range(12)] for j in range(len(t))])
    ce = np.array([[E[ps % 12 == c, j].sum() for c in range(12)] for j in range(len(t))])
    cor = np.array([np.corrcoef(x, y)[0, 1] if y.max() > 0 and x.max() > 0 else np.nan for x, y in zip(cm, ce)])
    intrusas = []
    for j in range(len(t)):
        ref = S[:, j].max()
        for i in range(1, len(ps) - 1):
            if S[i, j] > 0.30 * ref and E[i, j] == 0 and S[i, j] > S[i - 1, j] * 1.5 and S[i, j] > S[i + 1, j] * 1.5 and ref > S.max() * 0.03:
                intrusas.append((round(float(t[j]), 1), f"{NOMES[ps[i] % 12]}{ps[i] // 12 - 1}", round(float(S[i, j] / ref), 2)))
    return cor, intrusas


def confere(id_):
    info = json.load(open(os.path.join(SAIDA, id_ + ".json")))
    arq = os.path.join(PUBLICO, id_ + ".m4a")
    x = le_audio(arq)
    m = x.mean(1)
    er = alinhamento(m, info["compassos"])
    cor, intr = alturas(m, info["notas"])
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", arq, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    eb = {l.split(":")[0].strip(): l.split(":")[1].strip() for l in r[r.rfind("Summary") :].splitlines() if ":" in l and l.split(":")[1].strip()}
    print(f"{id_}: ffmpeg I={eb.get('I')} LRA={eb.get('LRA')} pico={eb.get('Peak')} | compassos medidos {len(er)}/{len(info['compassos'])} erro médio {np.mean(er):+.0f} ms, maior {np.abs(er).max():.0f} ms"
          f" | croma mediana {np.nanmedian(cor):.2f}, pior 5% {np.nanpercentile(cor, 5):.2f} | intrusas {len(intr)} {intr[:10]}")
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(4, 1, figsize=(16, 13), gridspec_kw={"height_ratios": [1, 2.4, 2.2, 1]})
    t = np.arange(len(m)) / SR
    ax[0].plot(t[::20], x[::20, 0], lw=0.3, color="#4c6a8a")
    ax[0].plot(t[::20], x[::20, 1] * 0.6, lw=0.3, color="#e85a7a", alpha=0.6)
    ax[0].set_xlim(0, t[-1])
    ax[0].set_ylim(-1, 1)
    f, tt, Z = stft(m, SR, nperseg=4096, noverlap=3072)
    ax[1].pcolormesh(tt[::2], f[1:1500], 20 * np.log10(np.abs(Z[1:1500, ::2]) + 1e-7), vmin=-100, vmax=-25, cmap="magma", shading="auto")
    ax[1].set_yscale("log")
    ax[1].set_ylim(40, 16000)
    cores = {}
    for a, d, p, v, voz in info["notas"]:
        cor_ = cores.setdefault(voz, f"C{len(cores)}")
        ax[2].plot([a, a + d], [p, p], color=cor_, lw=0.6 + v / 28, alpha=0.75, solid_capstyle="butt")
    for c in info["compassos"]:
        ax[2].axvline(c, color="#0002", lw=0.6)
    ax[2].set_xlim(0, t[-1])
    ax[2].legend([plt.Line2D([], [], color=c) for c in cores.values()], cores.keys(), loc="upper right", fontsize=8)
    k = int(0.4 * SR)
    e = [10 * np.log10((x[i : i + k] ** 2).mean() + 1e-9) for i in range(0, len(x) - k, k // 4)]
    ax[3].plot(np.arange(len(e)) * 0.1, e, color="#1a1410")
    ax[3].set_xlim(0, t[-1])
    ax[3].set_ylim(-50, -5)
    ax[3].grid(alpha=0.3)
    c = np.array(info["compassos"])
    b = ax[3].twinx()
    b.plot(c[:-1], 1 / np.diff(c), color="#e85a7a", lw=1.2)
    fig.tight_layout()
    fig.savefig(os.path.join(SAIDA, id_ + ".png"), dpi=70)
    plt.close(fig)


if __name__ == "__main__":
    for i in sys.argv[1:]:
        confere(i)
