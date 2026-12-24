"""Nuvens em volume -> sprites com luz de seis direcoes.
Cada nuvem e um volume de densidade (cumulo de esferas corroido por ruido celular). Como as seis luzes sao alinhadas
aos eixos, a sombra dentro da nuvem sai de somas acumuladas; o site mistura os seis canais conforme o sol.
Saida: public/env/nuvens_a.webp (RGB = luz da direita, de cima, da frente; A = opacidade)
       public/env/nuvens_b.webp (RGB = luz da esquerda, de baixo, de tras)
Uso: python modelagem/nuvens.py public/env      (numpy, scipy, pillow)"""
import sys, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import gaussian_filter, zoom
from scipy.spatial import cKDTree
from PIL import Image
NX, NY, NZ = 384, 384, 176; LADO = 512; COLS, LINS = 4, 2
def celular(rng, cel, fm):  # 1 - distancia ao ponto mais proximo (meia resolucao, depois ampliado)
    n = (NX // 2, NY // 2, NZ // 2); g = np.stack(np.meshgrid(*[np.linspace(-1, 1, k) for k in n], indexing='ij'), -1).astype(np.float32); g[..., 2] *= NZ / NX
    m = int(2 * cel + 3); p = (np.stack(np.meshgrid(range(m), range(m), range(m), indexing='ij'), -1).reshape(-1, 3) + rng.random((m ** 3, 3)) - 1.5) / cel - 1
    d, _ = cKDTree(p).query(g.reshape(-1, 3), workers=2); d = (d * cel).reshape(n).astype(np.float32); return np.clip(1 - d / fm, 0, 1)
def nuvem(v):
    rng = np.random.default_rng(100 + v * 7); x, y, z = np.meshgrid(np.linspace(-1, 1, NX, dtype=np.float32), np.linspace(-1, 1, NY, dtype=np.float32), np.linspace(-NZ / NX, NZ / NX, NZ, dtype=np.float32), indexing='ij')
    tipo = ['cumulo', 'cumulo', 'cumulo', 'torre', 'larga', 'larga', 'fofa', 'fiapo'][v]; base = {'cumulo': -.5, 'torre': -.72, 'larga': -.26, 'fofa': -.44, 'fiapo': -.16}[tipo]; f = np.full(x.shape, -9., np.float32)
    n = {'cumulo': 64, 'torre': 62, 'larga': 74, 'fofa': 40, 'fiapo': 46}[tipo]; larg = {'cumulo': .74, 'torre': .5, 'larga': .82, 'fofa': .62, 'fiapo': .82}[tipo]; alt = {'cumulo': .92, 'torre': 1.3, 'larga': .46, 'fofa': .72, 'fiapo': .26}[tipo]
    picos = rng.uniform(-.55, .55, 3); fp = rng.uniform(.7, 1, 3)  # corcovas do topo
    for i in range(n):
        u = rng.uniform(-1, 1); u = np.sign(u) * abs(u) ** .85; h = max(np.exp(-((u - c) / .42) ** 2) * k for c, k in zip(picos, fp)) * (1 - abs(u) ** 2.4); q = rng.random() ** .85
        r = rng.uniform(.13, .27) * (1.12 - .5 * abs(u)) * (1.2 - .42 * q) * {'larga': .78, 'fiapo': .55, 'fofa': 1.28}.get(tipo, 1)
        cx, cy, cz = u * larg, base + r * .62 + q * max(0, alt * h - r * .5), rng.uniform(-.24, .24) * (1 - .4 * abs(u)) * (1 - .3 * q)
        if i < 11: u = -1 + 2 * (i + .5) / 11; cx = u * larg * .96; cy = base + .09; r = (.21 - .09 * abs(u)) * {'larga': .85, 'fiapo': .6}.get(tipo, 1); cz = rng.uniform(-.12, .12)
        f = np.maximum(f, 1 - np.sqrt((x - cx) ** 2 + ((y - cy) * 1.04) ** 2 + (z - cz) ** 2) / r)
    f = gaussian_filter(f, 2.2); esc = (NX / (NX // 2), NY / (NY // 2), NZ / (NZ // 2))
    ru = sum(w * zoom(celular(rng, c, .95), esc, order=1)[:NX, :NY, :NZ] for c, w in [(3.4, .5), (7.2, .32), (15.5, .2)]); det = zoom(rng.random((48, 48, 24)).astype(np.float32), (NX / 48, NY / 48, NZ / 24), order=1)[:NX, :NY, :NZ]
    amp = {'cumulo': 1.05, 'torre': 1.05, 'larga': 1.15, 'fofa': .8, 'fiapo': 1.7}[tipo]; campo = f + amp * (ru - .52) + .16 * (det - .5); campo *= 1.; topo = np.clip((y - base) / .5, 0, 1)
    dens = np.clip(campo * (3.2 + 2.6 * topo) + .12, 0, 1); dens *= 1 / (1 + np.exp(-(y - base - .012 - .05 * (det - .5)) * 60))  # base quase plana
    margem = np.clip((1 - np.maximum(abs(x), abs(y))) / .06, 0, 1); dens *= margem * margem * (3 - 2 * margem); dens = gaussian_filter(dens, .55)
    ds = 2 / NX; sig = {'fiapo': 8., 'larga': 21.}.get(tipo, 27.); od = dens * sig * ds
    m2 = od[:NX // 2 * 2, :NY // 2 * 2, :NZ // 2 * 2].reshape(NX // 2, 2, NY // 2, 2, NZ // 2, 2).mean((1, 3, 5)) * 2  # a luz e suave: meia resolucao basta
    def luz(eixo, inv):  # profundidade otica ate a luz + espalhamento multiplo aproximado em 5 ordens
        a = np.flip(m2, eixo) if inv else m2; t = np.cumsum(a, eixo, dtype=np.float32) - a * .5; t = np.flip(t, eixo) if inv else t
        k = {0: (1, 2.5, 2.5), 1: (2.5, 1, 2.5), 2: (2.5, 2.5, 1)}[eixo]; t = .6 * t + .4 * gaussian_filter(t, k); L = np.zeros_like(t); am, bm = 1., 1.
        for _ in range(5): L += am * np.exp(-bm * t); am *= .62; bm *= .3
        return zoom(L / 2.42, 2, order=1)
    T = np.exp(-(np.flip(np.cumsum(np.flip(od, 2), 2, dtype=np.float32), 2) - od * .5)); peso = od * T  # camera em +z
    alfa = 1 - np.exp(-od.sum(2)); W = peso.sum(2) + 1e-6; out = [alfa]
    for eixo, inv in [(0, True), (1, True), (2, True), (0, False), (1, False), (2, False)]:  # direita, cima, frente, esquerda, baixo, tras
        c = (peso * luz(eixo, inv)).sum(2) / W; m = alfa > .02; num, den = gaussian_filter(np.where(m, c, 0), 9), gaussian_filter(m.astype(np.float32), 9); c = np.where(m, c, num / (den + 1e-4)); out.append(np.clip(c, 0, 1))
    return [np.rot90(o).astype(np.float32) for o in out]
if __name__ == '__main__':
    with ProcessPoolExecutor(5) as ex: S = list(ex.map(nuvem, range(COLS * LINS)))
    A = np.zeros((LINS * LADO, COLS * LADO, 4), np.uint8); B = A.copy()
    for i, o in enumerate(S):
        o = [np.asarray(Image.fromarray(c).resize((LADO, LADO), Image.LANCZOS)) for c in o]; y0, x0 = (i // COLS) * LADO, (i % COLS) * LADO; q = lambda c: np.clip(c * 255 + .5, 0, 255).astype(np.uint8)
        for M, idx in ((A, (1, 2, 3)), (B, (4, 5, 6))):
            for k, j in enumerate(idx): M[y0:y0 + LADO, x0:x0 + LADO, k] = q(o[j])
            M[y0:y0 + LADO, x0:x0 + LADO, 3] = q(o[0])
    Image.fromarray(A).save(sys.argv[1] + '/nuvens_a.webp', quality=86, method=6, exact=True); Image.fromarray(B).convert('RGB').save(sys.argv[1] + '/nuvens_b.webp', quality=84, method=6)
    pre = np.zeros((LINS * LADO, COLS * LADO, 3), np.float32); a = A[..., 3:] / 255; fundo = np.array([.62, .74, .9]); a_, b_ = A[..., :3] / 255, B[..., :3] / 255
    cor = a_[..., 0:1] * np.array([1.0, .86, .72]) * .75 + a_[..., 1:2] * np.array([.75, .85, 1.]) * .5 + b_[..., 2:3] * np.array([1., .8, .7]) * .5 + .08; Image.fromarray((np.clip(fundo * (1 - a) + cor * a, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2] if len(sys.argv) > 2 else '/dev/null', format='PNG')
