"""Cegonha: texturas limpas e asa fechada em fileiras de penas. Uso e contexto em cegonha.mjs.
   python modelagem/cegonha.py <pasta>   (numpy scipy pillow)"""
import sys, json, math
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter, grey_closing
D = sys.argv[1]; le = lambda n, t=np.float32, k=3: np.fromfile(f'{D}/{n}', t).reshape(-1, k)
p, n, F, uv = le('parada_pos.f32'), le('parada_nor.f32'), le('ix.u32', np.uint32), le('uv.f32', k=2)
# pose de modelagem: asas abertas, nada empilhado. A cor dos vizinhos é procurada nela (parada, as asas de voo encolhem e as cores se misturam)
pm, voo = le('base_pos.f32'), le('voo_pos.f32'); aresta = lambda q: np.linalg.norm(q[F[:, 0]] - q[F[:, 1]], axis=1); pm = pm * np.median(aresta(voo) / np.maximum(aresta(pm), 1e-9)); print('base', pm.min(0).round(2), pm.max(0).round(2))
tex = lambda f: np.asarray(Image.open(f'{D}/{f}.png').convert('RGB')).astype(float) / 255
T0, NM, OR = tex('cor'), tex('normal'), tex('orm'); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def raster(N):  # posição 3D e normal de cada texel
    P = np.full((N, N, 9), np.nan); u = uv * N - .5; A = np.concatenate([p, n, pm], 1)
    for f in F:
        a, b, c = u[f]; mn = np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int).clip(0, N - 1); mx = np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int).clip(0, N - 1); den = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(den) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(mn[0], mx[0] + 1), np.arange(mn[1], mx[1] + 1)); s = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / den; t = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / den; ok = (s > -.03) & (t > -.03) & (s + t < 1.03)
        P[Y[ok], X[ok]] = A[f[0]] * (1 - s[ok] - t[ok])[:, None] + A[f[1]] * s[ok][:, None] + A[f[2]] * t[ok][:, None]
    return P
# ---------- cor: cada ponto fica com a cor da maioria dos vizinhos no próprio corpo (não na textura) ----------
P1 = raster(1024); ok1 = ~np.isnan(P1[..., 0]); p1 = P1[ok1][:, :3]; m1 = P1[ok1][:, 6:]; c1 = T0[ok1]; mx, mn = c1.max(1), c1.min(1); sat = (mx - mn) / np.maximum(mx, 1e-3)
rosa = (sat > .2) & (c1[:, 2] > c1[:, 1] * .8); laranja = (sat > .2) & ~rosa; preto = ~rosa & ~laranja & (c1.mean(1) < .5); K = np.where(rosa, 2, np.where(laranja, 3, np.where(preto, 1, 0)))
eyes = json.load(open('public/models/stork_eyes.json'))['eyes']; cab = preto & (p1[:, 1] > .6); OL = []
for lado in (1, -1):
    q = cab & (p1[:, 0] * lado > 0); c = np.median(p1[q], 0); nn = P1[ok1][:, 3:6][q].mean(0); OL.append((c, nn / np.linalg.norm(nn))); K[q & (np.linalg.norm(p1 - c, axis=1) < .035)] = 0
RAIO = .0172; N2 = 2048; P2 = raster(N2); ok2 = ~np.isnan(P2[..., 0]); p2 = P2[ok2][:, :3]; tr = cKDTree(m1); d, i = tr.query(P2[ok2][:, 6:], k=64, workers=-1); w = np.exp(-(d / .0052) ** 2) + 1e-9
fr = np.stack([(w * (K[i] == k)).sum(1) for k in range(4)], 1); fr /= fr.sum(1, keepdims=True); fr = fr ** 5; fr /= fr.sum(1, keepdims=True); base = np.array([[.984, .976, .957], [.082, .078, .082]])
def local(k): m = w * (K[i] == k); return (m[..., None] * c1[i]).sum(1) / np.maximum(m.sum(1), 1e-9)[:, None]
novo = fr[:, :1] * base[0] + fr[:, 1:2] * base[1] + fr[:, 2:3] * local(2) + fr[:, 3:4] * local(3)
def olho(q):  # distância ao centro no plano do olho, em raios
    r = np.full(len(q), 9.); e = np.zeros((len(q), 2))
    for c, nn in OL:
        dd = q - c; up = np.array([0, 1., 0]) - nn * nn[1]; up /= np.linalg.norm(up); rt = np.cross(up, nn); a = np.stack([dd @ rt, dd @ up], 1) / RAIO; k = np.where(np.linalg.norm(dd, axis=1) < .05, np.hypot(a[:, 0], a[:, 1] * .94), 9.); m = k < r; r[m] = k[m]; e[m] = a[m]
    return r, e
r, e = olho(p2); mix = lambda a, b, k: a * (1 - k[:, None]) + np.asarray(b) * k[:, None]
novo = mix(novo, base[0], sm(2.3, 1.7, r)); novo = mix(novo, [.80, .62, .60], .55 * sm(1.34, 1.04, r)); novo = mix(novo, [.060, .045, .048], sm(1.05, .97, r)); novo = mix(novo, [.20, .13, .12], .7 * sm(.75, .2, np.hypot(e[:, 0] * .8, e[:, 1] + .62)) * sm(1., .9, r))
novo = mix(novo, [1, 1, .99], sm(.29, .23, np.hypot((e[:, 0] + .30) * 1.05, (e[:, 1] - .36) * .9))); novo = mix(novo, [.93, .93, .93], sm(.14, .10, np.hypot(e[:, 0] - .34, e[:, 1] + .36)))
out = np.zeros((N2, N2, 3)); out[ok2] = novo; ii = distance_transform_edt(~ok2, return_distances=False, return_indices=True); out = out[tuple(ii)]; salva = lambda a, f: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{D}/{f}.png'); salva(out, 'cor_nova')
r1, _ = olho(p1); a = OR[ok1]; a[:, 1] = a[:, 1] * (1 - sm(1.12, 1., r1)) + .10 * sm(1.12, 1., r1); k = sm(1.5, 1.1, r1); a[:, 0] = a[:, 0] * (1 - k) + k; OR[ok1] = a; salva(OR, 'orm_nova'); b = NM[ok1]; NM[ok1] = mix(b, [.5, .5, 1], sm(1.9, 1.3, r1)); salva(NM, 'normal_nova')
# ---------- asa fechada: penas brancas sobre o ombro, acompanhando o corpo ----------
ESC = 700; Z0, Z1, Y0, Y1 = -.40, .26, .16, .64; W, H = int((Z1 - Z0) * ESC), int((Y1 - Y0) * ESC); X = np.zeros((H, W))
for f in F:
    t3 = p[f]
    if t3[:, 0].max() < 0: continue
    q = np.stack([(t3[:, 2] - Z0) * ESC, (Y1 - t3[:, 1]) * ESC], 1); lo = np.maximum(np.floor(q.min(0)).astype(int), 0); hi = np.minimum(np.ceil(q.max(0)).astype(int), [W - 1, H - 1])
    if (hi < lo).any(): continue
    xs, ys = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); den = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
    if abs(den) < 1e-9: continue
    s = ((xs - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (ys - q[0, 1])) / den; t = ((q[1, 0] - q[0, 0]) * (ys - q[0, 1]) - (xs - q[0, 0]) * (q[1, 1] - q[0, 1])) / den; ok = (s >= 0) & (t >= 0) & (s + t <= 1); v = t3[0, 0] * (1 - s - t) + t3[1, 0] * s + t3[2, 0] * t; X[ys[ok], xs[ok]] = np.maximum(X[ys[ok], xs[ok]], v[ok])
X = grey_closing(X, footprint=np.hypot(*np.mgrid[-34:35, -34:35]) <= 34); X = gaussian_filter(X, 5)
def sup(z, y):  # ponto e normal na lateral do corpo
    def g(z, y): a = np.clip((z - Z0) * ESC, 0, W - 1.01); b = np.clip((Y1 - y) * ESC, 0, H - 1.01); i, j = b.astype(int), a.astype(int); u, v = a - j, b - i; return (X[i, j] * (1 - u) + X[i, j + 1] * u) * (1 - v) + (X[i + 1, j] * (1 - u) + X[i + 1, j + 1] * u) * v
    e = .006; x = g(z, y); nn = np.stack([np.ones_like(x), -(g(z, y + e) - g(z, y - e)) / (2 * e), -(g(z + e, y) - g(z - e, y)) / (2 * e)], -1); return np.stack([x, y, z], -1), nn / np.linalg.norm(nn, axis=-1, keepdims=True)
DIV = np.array([[.100, .405], [.04, .428], [-.02, .440], [-.075, .436], [-.135, .412], [-.21, .384], [-.285, .352]])[::-1]  # divisa branco/preto na lateral: (z, y)
rnd = np.random.default_rng(4); VS, NS, FS, o = [], [], [], 0
def pena(tz, ty, L, larg, ang, alt, nu=13, nv=12):
    global o
    dz, dy = -math.cos(ang), -math.sin(ang); u = np.linspace(0, 1, nu)[:, None]; th = np.linspace(0, 2 * math.pi, nv, endpoint=False)[None]; hw = larg * np.where(u < .55, .5 + .5 * np.clip(u / .55, 0, 1) ** .8, np.sqrt(np.clip(1 - ((u - .55) / .452) ** 2, .0004, 1)))
    s = np.sin(th) * hw; z = tz - dz * L * (1 - u) + s * -dy; y = ty - dy * L * (1 - u) + s * dz; P, Nn = sup(z, y); v = np.sin(th); gord = .0058 * np.sqrt(np.clip(np.sin(np.pi * np.clip(u * .93 + .07, 0, 1)), .02, 1)); h = alt * (.45 + .55 * u) + gord * np.cos(th) * (1 + .25 * np.exp(-(v / .22) ** 2) * (np.cos(th) > 0)) - .0035 * v ** 2 * u
    V = (P + Nn * h[..., None]).reshape(-1, 3); a = (np.arange(nu - 1)[:, None] * nv + np.arange(nv)[None]).ravel(); b = (np.arange(nu - 1)[:, None] * nv + (np.arange(nv)[None] + 1) % nv).ravel(); f = np.concatenate([np.stack([a, a + nv, b], 1), np.stack([b, a + nv, b + nv], 1)])
    fn = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]); nn = np.zeros_like(V)
    for k in range(3): np.add.at(nn, f[:, k], fn)
    if ((V - V.mean(0)) * nn).sum(1).mean() < 0: nn = -nn; f = f[:, ::-1]
    VS.append(V); NS.append(nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12)); FS.append(f + o); o += len(V)
for fila, (sobe, L, larg, passo, z0, z1, alt) in enumerate(((0, .088, .0245, .0315, .112, -.262, .0075), (.036, .080, .0235, .031, .092, -.205, .0105), (.070, .070, .0220, .030, .062, -.140, .0135), (.100, .058, .0200, .029, .030, -.085, .0165))):
    z = z0 - (.5 * passo if fila % 2 else 0); k = 0
    while z > z1:
        y = np.interp(z, DIV[:, 0], DIV[:, 1]) - .016 + sobe; pena(z + rnd.normal() * .002, y + rnd.normal() * .002, L * (1 + rnd.normal() * .05), larg * (1 + rnd.normal() * .04), .62 + rnd.normal() * .05 + .10 * (z - z1) / (z0 - z1), alt + .0012 * (k % 2)); z -= passo; k += 1
V, Nn, Fi = np.concatenate(VS), np.concatenate(NS), np.concatenate(FS); fw = json.load(open(f'{D}/dados.json'))['fw']
for k, lado in (('FoldWing_L', 1), ('FoldWing_R', -1)):  # do espaço da pose parada para o do osso
    M = np.array(fw[k]).reshape(4, 4).T; I = np.linalg.inv(M); q = V * [lado, 1, 1]; m = Nn * [lado, 1, 1]; v2 = q @ I[:3, :3].T + I[:3, 3]; n2 = m @ I[:3, :3].T; n2 /= np.linalg.norm(n2, axis=1, keepdims=True); f = Fi if lado * np.sign(np.linalg.det(I[:3, :3])) > 0 else Fi[:, ::-1]
    v2.astype(np.float32).tofile(f'{D}/{k}_pos.f32'); n2.astype(np.float32).tofile(f'{D}/{k}_nor.f32'); f.astype(np.uint32).tofile(f'{D}/{k}_ix.u32')
print('penas', len(VS), 'vértices por lado', len(V), 'olhos', [np.round(c, 3).tolist() for c, _ in OL])
