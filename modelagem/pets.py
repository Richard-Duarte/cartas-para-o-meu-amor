"""Esculpe o gato (preto e branco) e o cachorro (Spitz Alemão) (SDF -> malha -> textura -> esqueleto -> animações -> GLB).
uso: python modelagem/pets.py cat|dog saida.glb   (numpy scipy scikit-image xatlas pillow fast-simplification)
Eixos: Y para cima, +Z frente. Altura ~0,62, igual aos outros mensageiros."""
import sys, json, struct, io, math
import numpy as np
from skimage import measure
import xatlas, fast_simplification
from PIL import Image
from scipy.ndimage import distance_transform_edt

KIND, OUT = sys.argv[1], sys.argv[2]
CAT = KIND == 'cat'
A = lambda *v: np.array(v, float)
srgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.

# ---------------------------------------------------------------- esqueleto
B = {}  # nome: (pai, posição global)
def bone(n, p, *pos): B[n] = (p, A(*pos))
bone('Root', None, 0, .22, -.05); bone('Spine_0', 'Root', 0, .23, -.13); bone('Spine_1', 'Root', 0, .25, .02)
bone('Head_0', 'Spine_1', 0, .32, .06); bone('Head_1', 'Head_0', 0, .38, .085)
for s, x in (('L', 1), ('R', -1)):
    bone('Ear_' + s, 'Head_1', *((x * .1, .535, .09) if CAT else (x * .078, .55, .07)))
    bone(f'Front_{s}_0', 'Spine_1', x * .066, .2, .055); bone(f'Front_{s}_1', f'Front_{s}_0', x * .066, .105, .055)
    bone(f'Back_{s}_0', 'Spine_0', x * .072, .2, -.15); bone(f'Back_{s}_1', f'Back_{s}_0', x * .072, .105, -.15)
TAIL = [A(0, .265, -.2), A(0, .285, -.285), A(0, .375, -.335), A(0, .47, -.305), A(0, .54, -.33)] if CAT else [A(0, .3, -.185), A(0, .375, -.235), A(0, .455, -.225), A(0, .485, -.165), A(0, .455, -.11)]
for i in range(4): bone(f'Tail_{i}', 'Spine_0' if i == 0 else f'Tail_{i-1}', *TAIL[i])
NAMES = list(B); IDX = {n: i for i, n in enumerate(NAMES)}

# ---------------------------------------------------------------- formas
def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    return A([cz, -sz, 0], [sz, cz, 0], [0, 0, 1]) @ A([cy, 0, sy], [0, 1, 0], [-sy, 0, cy]) @ A([1, 0, 0], [0, cx, -sx], [0, sx, cx])
def ell(c, r, R=None):
    c, r = A(*c), A(*r)
    def f(p):
        q = p - c
        if R is not None: q = q @ R
        k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    return f
def cap(a, b, ra, rb, flat=None):
    a, b = A(*a), A(*b); d = b - a; L = d @ d
    def f(p):
        t = np.clip(((p - a) @ d) / L, 0, 1); q = p - a - t[..., None] * d
        if flat is not None: q = q / A(*flat)
        return (np.linalg.norm(q, axis=-1) - (ra + (rb - ra) * t)) * (min(flat) if flat is not None else 1)
    return f
def torus(c, R0, r, R=None, sq=(1, 1)):
    c = A(*c)
    def f(p):
        q = p - c
        if R is not None: q = q @ R
        a = np.hypot(q[..., 0], q[..., 2] / sq[0]) - R0
        return np.hypot(a, q[..., 1] / sq[1]) - r
    return f
P = []  # (nome, sdf, k, pesos(p)->{osso:w})
def part(n, f, k, w): P.append((n, f, k, (lambda p, w=w: w) if isinstance(w, dict) else w))
def grad(a, b, y0, y1):  # passa de a (em cima) para b (embaixo)
    def g(p): t = np.clip((y0 - p[..., 1]) / (y0 - y1), 0, 1); t = t * t * (3 - 2 * t); return {a: 1 - t, b: t}
    return g
def spine(p): t = np.clip((p[..., 2] + .13) / .13, 0, 1); t = t * t * (3 - 2 * t); return {'Spine_0': 1 - t, 'Spine_1': t}

part('corpo', ell((0, .235, -.065), (.108, .102, .16) if CAT else (.132, .125, .165)), .0, spine)
part('peito', ell((0, .258, .035), (.098, .108, .092) if CAT else (.14, .138, .125)), .05, {'Spine_1': 1})
part('pescoco', cap((0, .3, .045), (0, .385, .085), .078 if CAT else .115, .08 if CAT else .115), .04, lambda p: {'Spine_1': np.clip((.36 - p[..., 1]) / .06, 0, 1), 'Head_0': 1 - np.clip((.36 - p[..., 1]) / .06, 0, 1)})
part('cabeca', ell((0, .462, .095), (.168, .137, .137) if CAT else (.142, .124, .126)), .03, {'Head_1': 1})
for x in (1, -1): part('bochecha', ell((x * .075, .425, .13), (.07, .058, .075)) if CAT else ell((x * .105, .418, .085), (.072, .074, .075)), .05, {'Head_1': 1})
if CAT:
    for x in (1, -1): part('focinho', ell((x * .021, .417, .214), (.033, .026, .026)), .016, {'Head_1': 1})
    part('queixo', ell((0, .398, .205), (.024, .018, .02)), .018, {'Head_1': 1})
    part('nariz', ell((0, .436, .238), (.0095, .0062, .006)), .004, {'Head_1': 1})
    for x in (1, -1): part('orelha', cap((x * .09, .545, .088), (x * .131, .658, .076), .06, .0085, (1, 1, .58)), .03, {('Ear_L' if x > 0 else 'Ear_R'): 1})
else:
    part('focinho', cap((0, .425, .16), (0, .423, .232), .052, .034), .028, {'Head_1': 1})
    part('queixo', ell((0, .398, .205), (.03, .02, .034)), .02, {'Head_1': 1})
    part('nariz', ell((0, .443, .262), (.015, .011, .0095)), .005, {'Head_1': 1})
    for x in (1, -1): part('orelha', cap((x * .08, .545, .072), (x * .113, .632, .062), .047, .009, (1, 1, .6)), .024, {('Ear_L' if x > 0 else 'Ear_R'): 1})
    # juba, bochechas e calções: volumes lisos, o pelo longo faz os tufos
    part('juba', ell((0, .332, .05), (.146, .088, .124)), .05, {'Spine_1': .62, 'Head_0': .38})
    part('juba', ell((0, .262, .062), (.122, .078, .112)), .05, {'Spine_1': 1})
    for x in (1, -1): part('bochecha', ell((x * .112, .432, .062), (.052, .064, .056)), .045, {'Head_1': 1})
    for x in (1, -1): part('coxa', ell((x * .072, .165, -.188), (.046, .062, .046)), .035, {f"Back_{'L' if x > 0 else 'R'}_0": 1})
for s, x in (('L', 1), ('R', -1)):
    r = .038 if CAT else .034
    part('pata', cap((x * .066, .21, .055), (x * .068, .045, .058), r + .008, r), .03, grad(f'Front_{s}_0', f'Front_{s}_1', .13, .08))
    part('pe', ell((x * .068, .03, .073), (r + .006, .031, .05)), .014, {f'Front_{s}_1': 1})
    part('coxa', ell((x * .076, .185, -.145), (.052, .075, .07) if CAT else (.062, .082, .078)), .035, {f'Back_{s}_0': 1})
    part('pata', cap((x * .074, .16, -.15), (x * .074, .045, -.148), r + .01, r), .025, grad(f'Back_{s}_0', f'Back_{s}_1', .13, .08))
    part('pe', ell((x * .074, .03, -.133), (r + .007, .031, .052)), .014, {f'Back_{s}_1': 1})
tr = [.034, .034, .033, .031, .028] if CAT else [.045, .062, .07, .062, .03]
def curva_rabo(s):  # Catmull-Rom pelos nós do rabo, s em 0..4
    i = min(3, int(s)); t = s - i; q = [TAIL[max(0, i - 1)], TAIL[i], TAIL[i + 1], TAIL[min(4, i + 2)]]
    return .5 * (2 * q[1] + (q[2] - q[0]) * t + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * t * t + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * t ** 3)
RS = np.linspace(0, 4, 17); RP = np.array([curva_rabo(s) for s in RS]); RR = np.interp(RS, range(5), tr)
def pesos_rabo(p):
    a, d = RP[:-1], RP[1:] - RP[:-1]; q = p[..., None, :] - a; t = np.clip((q * d).sum(-1) / (d * d).sum(-1), 0, 1); k = np.linalg.norm(q - t[..., None] * d, axis=-1).argmin(-1)
    s = (k + np.take_along_axis(t, k[..., None], -1)[..., 0]) / 4.; w = [np.clip(1 - np.abs(np.clip(s, .5, 3.5) - (i + .5)), 0, 1) for i in range(4)]; return {f'Tail_{i}': w[i] for i in range(4)}
for i in range(16): part('rabo%d' % i, cap(RP[i], RP[i + 1], RR[i], RR[i + 1]), .03 if i == 0 else .012, pesos_rabo)
if not CAT:  # pluma do rabo, aberta sobre as costas
    part('rabo2', ell((0, .43, -.19), (.058, .098, .098)), .04, {'Tail_1': .5, 'Tail_2': .5})
if CAT: part('coleira', torus((0, .338, .068), .082, .0125, rot(.32), (1.0, 1.45)), .002, lambda p: {'Spine_1': .45, 'Head_0': .55})
if CAT: part('guizo', ell((0, .305, .162), (.02, .02, .02)), .001, {'Spine_1': .45, 'Head_0': .55})

def vn(p):
    i = np.floor(p).astype(np.int64); f = p - i; f = f * f * (3 - 2 * f)
    def H(a): s = (a[..., 0] * 73856093) ^ (a[..., 1] * 19349663) ^ (a[..., 2] * 83492791); s = (s ^ (s >> 13)) * 1274126177 & 0x7fffffff; return ((s ^ (s >> 16)) & 0xffff) / 65535.
    r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + H(i + A(a, b, c).astype(np.int64)) * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
    return r * 2 - 1
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def boca(p):  # risco do sorriso
    ax = np.abs(p[..., 0])
    if CAT: y = .409 - .012 * np.sin(np.clip(ax / .036, 0, 1) * math.pi) + .004 * (ax / .03); lim = .036
    else: y = .413 - .011 * np.cos(np.clip(ax / .034, 0, 1) * math.pi / 2); lim = .034
    d = np.hypot(p[..., 1] - y, np.maximum(ax - lim, 0)); d = np.where(p[..., 2] > .19, d, 9.)
    fio = np.hypot(ax, np.maximum(np.abs(p[..., 1] - (.419 if CAT else .42)) - (.012 if CAT else .014), 0)); return np.minimum(d, np.where(p[..., 2] > .19, fio, 9.))
def sdf(p, each=False):
    d = None; ds = []
    for n, f, k, w in P:
        v = f(p); ds.append(v); d = v if d is None else smin(d, v, k)
    d = np.maximum(d, d + .0042 * np.exp(-(boca(p) / .0032) ** 2) * 1.0)
    # dedinhos
    for x in (1, -1):
        for z0, cx in ((.118, .068), (-.086, .074)):
            for o in (-.014, .014): d = d + .004 * np.exp(-(((p[..., 0] - x * cx - o) / .0032) ** 2) - ((p[..., 2] - z0) / .02) ** 2 - ((p[..., 1] - .03) / .02) ** 2)
    if not CAT:  # sulcos macios da pelagem, como argila penteada
        corpo = sm(.06, .1, p[..., 1]) * (1 - sm(.12, .19, p[..., 2]) * (p[..., 1] > .36)) * (1 - sm(.5, .56, p[..., 1]) * (p[..., 2] > .02)); q = p + .02 * np.stack([vn(p * 16), vn(p * 16 + 7), vn(p * 16 + 13)], -1); d = d - .0035 * corpo * vn(q * A(30, 14, 22))
    return (d, np.stack(ds)) if each else d

# ---------------------------------------------------------------- malha
h = .0046; lo, hi = A(-.25, -.02, -.4), A(.25, .69, .32); n = np.ceil((hi - lo) / h).astype(int)
G = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1)
vol = np.concatenate([sdf(G[i:i + 12]) for i in range(0, n[0], 12)]); V, F, _, _ = measure.marching_cubes(vol, 0, spacing=(h,) * 3); V += lo; F = F[:, ::-1]
import trimesh
m = trimesh.Trimesh(V, F); m = max(m.split(only_watertight=False), key=lambda q: len(q.faces)) if len(m.split(only_watertight=False)) > 1 else m
V, F = fast_simplification.simplify(np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.int32), target_count=26000 if CAT else 34000)
def normal(p, e=.0015):
    g = np.stack([sdf(p + e * np.eye(3)[i]) - sdf(p - e * np.eye(3)[i]) for i in range(3)], -1); return g / np.linalg.norm(g, axis=-1, keepdims=True)
V = V.astype(float)
for _ in range(2): V -= sdf(V)[:, None] * normal(V)
if (np.einsum('ij,ij->i', np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), normal(V[F].mean(1)))).mean() < 0: F = F[:, ::-1]
vm, Fi, UV = xatlas.parametrize(V.astype(np.float32), F.astype(np.uint32), normal(V).astype(np.float32)); V = V[vm]; F = Fi.astype(int); N = normal(V)
print(KIND, 'vértices', len(V), 'triângulos', len(F))

# ---------------------------------------------------------------- olhos
EX, EY = (.067, .468) if CAT else (.052, .472); ER = A(.0325, .037, .021) if CAT else A(.0285, .033, .019)
def surf(x, y):
    z = .4
    for _ in range(80): z -= float(sdf(A(x, y, z)[None])[0]) * .9
    return A(x, y, z)
EYE = []
for x in (1, -1):
    c = surf(x * EX, EY); nn = normal(c[None], .02)[0]; nn = nn * A(.8, .55, 1); nn /= np.linalg.norm(nn); rt = np.cross(A(0, 1, 0), nn); rt /= np.linalg.norm(rt); up = np.cross(nn, rt)
    EYE.append((c - nn * (.0095 if CAT else .008), np.stack([rt, up, nn], 1)))

# ---------------------------------------------------------------- textura
def pelo(p): # tufos macios penteados para trás
    q = p + .012 * np.stack([vn(p * 22), vn(p * 22 + 9), vn(p * 22 + 31)], -1)
    return vn(q * A(210, 120, 60)) * .6 + vn(q * A(95, 60, 34) + 5) * .9 + vn(p * 420) * .22
def cor(p, nrm):
    d, ds = sdf(p, True); who = ds.argmin(0); nm = np.array([q[0] for q in P])[who]; ax = np.abs(p[:, 0]); x, y, z = p.T
    wob = .012 * vn(p * 30) + .005 * vn(p * 80)
    if CAT: base, dark, cream = srgb('#342e2c'), srgb('#292422'), srgb('#fbf3ea')
    else: base, dark, cream = srgb('#e2904a'), srgb('#bd6526'), srgb('#fbe6c8')
    c = np.repeat(base[None], len(p), 0); mix = lambda c, k, t: c * (1 - np.clip(t, 0, 1)[:, None]) + k * np.clip(t, 0, 1)[:, None]
    c = mix(c, dark, .30 * sm(.1, .45, vn(p * 9)) )
    if CAT:  # frajola da foto: faixa branca entre os olhos, bigodinho preto no nariz, colar e peito brancos
        fio = wob * .55 + .0035 * vn(p * A(160, 40, 160)); bco = np.zeros(len(p)); head = (y > .385) & (z > .0)
        larg = .007 + .062 * sm(.525, .425, y) ** 1.5; bco = np.maximum(bco, np.where(head & (z > .08), sm(larg + .004, larg - .004, ax + fio) * sm(.545, .53, y + fio), 0))
        bco = np.maximum(bco, np.where((y > .3) & (z > .02), sm(.436, .424, y + .32 * np.maximum(ax - .055, 0) + fio), 0))
        gola = sm(.05, .036, np.abs(y - .345 + fio)) * sm(-.035, .0, z); bco = np.maximum(bco, gola)
        bco = np.maximum(bco, sm(.07, .055, ax + fio * 1.4) * sm(.03, .07, z) * sm(.12, .16, y) * (y < .4)); bco = np.maximum(bco, sm(.172, .15, y + fio) * (ax < .1) * sm(.055, .075, y))
        bco = np.maximum(bco, sm(.092, .078, y + fio)); bco = np.maximum(bco, np.where(np.char.startswith(nm, 'rabo'), sm(.52, .535, y + fio), 0)); c = mix(c, cream, bco)
        man = np.minimum(np.hypot((x - .017) / .03, (y - .431) / .017), np.hypot((x + .019) / .021, (y - .43) / .0135)); man = np.minimum(man, np.hypot((x - .03) / .019, (y - .419) / .013)); c = mix(c, base, np.where(z > .19, sm(1.12, .9, man + wob * 5), 0))
    else:  # Spitz: laranja com peito, focinho, calções e pluma creme
        fio = wob + .006 * vn(p * A(70, 25, 70)); c = mix(c, dark, .5 * sm(.3, .4, y + fio) * sm(.02, -.06, z) * (~np.char.startswith(nm, 'rabo')))
        tail = np.char.startswith(nm, 'rabo'); c = mix(c, cream, np.where(tail, .85 * sm(.07, .11, np.hypot(y - .43, z + .19) + fio), 0)); c = mix(c, cream, .85 * sm(.115, .07, ax + fio) * sm(.05, .11, z) * sm(.385, .34, y))
        c = mix(c, cream, .8 * sm(.2, .14, y + fio)); c = mix(c, cream, np.where(nm == 'coxa', .6 * sm(-.17, -.2, z + fio), 0)); c = mix(c, cream, .28 * np.where(nm == 'bochecha', sm(.10, .17, ax + fio), 0))
        mz = np.sqrt((x / .062) ** 2 + ((y - .412) / .04) ** 2) + wob * 2; c = mix(c, cream, np.where(z > .14, sm(1.15, .85, mz), 0)); c = mix(c, cream, np.where(z > .1, .75 * np.exp(-(((ax - .036) / .016) ** 2 + ((y - .522) / .011) ** 2)), 0))
    # bochecha corada
    bl = np.exp(-(((ax - .108) / .027) ** 2 + ((y - .418) / .021) ** 2)) * (z > .08); c = mix(c, srgb('#f0787f'), bl * (.42 * bco if CAT else .5))
    # sobrancelha
    bx = (ax - (EX + .004)) / .02; brow = np.abs(y - (EY + ER[1] + .021 - .007 * bx * bx - .002 * bx)); c = mix(c, srgb('#6b3b1e'), (0 if CAT else 1) * sm(.0052, .003, brow) * sm(1.05, .85, np.abs(bx)) * (z > .08) * .9)
    # partes de outra cor
    if 1:
        t = np.clip((y - .545) / (.118 if CAT else .0873), 0, 1); cxm = (.09 + .041 * t) if CAT else (.08 + .033 * t); w = (.034 if CAT else .027) * (1 - t) + .004
        c = mix(c, srgb('#f3ab97') if CAT else srgb('#eab596'), np.where((nm == 'orelha') & (nrm[:, 2] > .2), sm(1.05, .8, np.abs(ax - cxm) / w) * sm(.96 if CAT else .94, .84 if CAT else .82, t) * sm(.548, .56, y), 0)); c[nm == 'nariz'] = srgb('#1c1716') if CAT else srgb('#2c1f1b')
    dl = np.minimum(np.linalg.norm((p - EYE[0][0]) / (ER * A(1.25, 1.25, 3)), axis=1), np.linalg.norm((p - EYE[1][0]) / (ER * A(1.25, 1.25, 3)), axis=1)); c = mix(c, srgb('#120f0e' if CAT else '#5b3216'), sm(1.0 if CAT else .93, .9 if CAT else .85, dl) * (.96 if CAT else .7))  # contorno natural dos olhos
    bo = boca(p); c = mix(c, srgb('#7a4a40' if CAT else '#5a3021'), sm(.003, .0014, bo) * .8)
    pano = (nm == 'coleira') | (nm == 'bandana'); c[pano & (ds[[i for i, q in enumerate(P) if q[0] == 'coleira'][0]] < .0022 if CAT else pano)] = srgb('#d94a6c'); hard = pano | (nm == 'guizo') | (nm == 'nariz')
    c[nm == 'guizo'] = srgb('#e0ae48'); c = mix(c, srgb('#7a5418'), np.where(nm == 'guizo', sm(.0032, .002, np.minimum(np.abs(y - (.302 if CAT else .309)), 9)), 0))
    f = pelo(p); c = c * (1 + np.where(hard, .01, .035)[:, None] * f[:, None])
    ao = np.ones(len(p))
    for i, e in enumerate((.008, .018, .036, .07)): ao -= .5 / 1.7 ** i * np.clip(e - sdf(p + nrm * e), 0, 1) / e * .55
    ao = np.clip(ao, .35, 1); c = c * (.42 + .58 * ao)[:, None] * A(1, 1, 1)
    rough = np.where(nm == 'nariz', .28, np.where(nm == 'guizo', .3, np.where(pano, .82, .8))); metal = np.where(nm == 'guizo', .75, 0)
    ao_e = np.minimum(np.linalg.norm((p - EYE[0][0]) / (ER * A(1.25, 1.25, 3)), axis=1), np.linalg.norm((p - EYE[1][0]) / (ER * A(1.25, 1.25, 3)), axis=1))
    # canal R = onde pode nascer pelo (olhos, boca, nariz, coleira e fita ficam livres)
    dc = np.min([ds[i] for i, q in enumerate(P) if q[0] in ('coleira', 'guizo')], 0) if CAT else np.full(len(p), 9.); comp = sm(.8, .97, ao_e) * sm(.0015, .007, bo) * ~hard * sm(.005, .02, dc)
    if CAT: comp = comp * (1 - .85 * sm(.021, .013, np.abs(z + .085)) * (y > .1) * (y < .37) * (ax < .125))
    global PELO_R; PELO_R = comp
    return np.clip(c, 0, 1), np.where(hard, .12, 1.), rough, metal
S = 1024; T = np.full((S, S), -1); bar = np.zeros((S, S, 2)); uvp = UV * (S - 1)
for i, f in enumerate(F):
    a, b, c = uvp[f]; mn = np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int).clip(0, S - 1); mx = np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int).clip(0, S - 1)
    X, Y = np.meshgrid(np.arange(mn[0], mx[0] + 1), np.arange(mn[1], mx[1] + 1)); den = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(den) < 1e-9: continue
    u = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / den; v = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / den
    ok = (u > -.12) & (v > -.12) & (u + v < 1.12); ins = (u >= 0) & (v >= 0) & (u + v <= 1); ok &= ins | (T[Y, X] < 0); T[Y[ok], X[ok]] = i; bar[Y[ok], X[ok]] = np.stack([u[ok], v[ok]], -1)
ys, xs = np.nonzero(T >= 0); f = F[T[ys, xs]]; u, v = bar[ys, xs].T; wt = np.stack([1 - u - v, u, v], -1); pos = (V[f] * wt[..., None]).sum(1); vn0 = (N[f] * wt[..., None]).sum(1); vn0 /= np.linalg.norm(vn0, axis=1, keepdims=True)
alb = np.zeros((S, S, 3)); nmap = np.zeros((S, S, 3)); nmap[..., 2] = 1; orm = np.ones((S, S, 3)); orm[..., 2] = 0
e1, e2 = V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]; d1, d2 = UV[f[:, 1]] - UV[f[:, 0]], UV[f[:, 2]] - UV[f[:, 0]]; r = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; r = np.where(np.abs(r) < 1e-12, 1e-12, r)
tg = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / r[:, None]; tg -= vn0 * (tg * vn0).sum(1, keepdims=True); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-12; bt = np.cross(vn0, tg) * np.sign(r)[:, None]
for i in range(0, len(pos), 60000):
    q = slice(i, i + 60000); c, fur, ro, me = cor(pos[q], normal(pos[q])); alb[ys[q], xs[q]] = c; orm[ys[q], xs[q], 0] = PELO_R; orm[ys[q], xs[q], 1] = ro; orm[ys[q], xs[q], 2] = me
    e = .0008; g = np.stack([pelo(pos[q] + e * np.eye(3)[k]) - pelo(pos[q] - e * np.eye(3)[k]) for k in range(3)], -1) / (2 * e); nn = normal(pos[q]); nn = nn - (g - (g * nn).sum(1, keepdims=True) * nn) * (.0009 * fur)[:, None]; nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    nmap[ys[q], xs[q]] = np.stack([(nn * tg[q]).sum(1), (nn * bt[q]).sum(1), (nn * vn0[q]).sum(1)], -1)
hole = T < 0; ii = distance_transform_edt(hole, return_distances=False, return_indices=True)
def img(a, fmt='WEBP', q=90): b = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(b, fmt, quality=q, method=6); return b.getvalue()
fill = lambda a: a[tuple(ii)]
IM = [img(fill(alb)), img(fill(nmap) * .5 + .5, q=88), img(fill(orm), q=80)]

# ---------------------------------------------------------------- pesos
def pesos(p):
    _, ds = sdf(p, True); w = np.exp(-(ds - ds.min(0)) / .011); W = np.zeros((len(p), len(NAMES)))
    for (n_, f_, k_, g), wi in zip(P, w):
        for b, a in g(p).items(): W[:, IDX[b]] += wi * a
    o = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o, 1); w4 /= w4.sum(1, keepdims=True); return o.astype(np.uint8), w4.astype(np.float32)
MESH = []  # (nome, pos, nor, uv, cor, idx, joints, weights, material, morphs)
J, W4 = pesos(V); MESH.append(('Cat' if CAT else 'Dog', V, N, UV, None, F, J, W4, 0, None))
rig = lambda k, b: (np.tile(np.array([IDX[b], 0, 0, 0], np.uint8), (k, 1)), np.tile(np.array([1, 0, 0, 0], np.float32), (k, 1)))
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def join(ms):
    o = 0; out = [[], [], [], []]
    for v, n_, c, f_ in ms: out[0].append(v); out[1].append(n_); out[2].append(c); out[3].append(f_ + o); o += len(v)
    return [np.concatenate(q) for q in out]
def sphere(nu=40, nv=24):
    th, ph = np.meshgrid(np.linspace(0, math.pi, nv + 1), np.linspace(0, 2 * math.pi, nu + 1), indexing='ij'); v = np.stack([np.sin(th) * np.sin(ph), np.cos(th), np.sin(th) * np.cos(ph)], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(nv), np.arange(nu), indexing='ij'); a = (i * (nu + 1) + j).ravel(); f_ = np.concatenate([np.stack([a, a + nu + 1, a + 1], 1), np.stack([a + 1, a + nu + 1, a + nu + 2], 1)]); return v, f_
U, UF = sphere(48, 32); eyes = []; euv = []
for c, R in EYE:
    v = c + (U * ER) @ R.T; nn = (U / ER) @ R.T; nn /= np.linalg.norm(nn, axis=1, keepdims=True); eyes.append((v, nn, np.ones((len(v), 3)), UF)); euv.append(np.where((U[:, 2] > 0)[:, None], U[:, :2] * .5 + .5, .5 + .5 * U[:, :2] / np.maximum(np.linalg.norm(U[:, :2], axis=1, keepdims=True), 1e-6)))
v, n_, c_, f_ = join(eyes); MESH.append(('Eyes', v, n_, np.concatenate(euv), None, f_, *rig(len(v), 'Head_1'), 1, None))
# pálpebras com 4 estágios (25, 50, 75, 100%)
skin = alb[tuple((lambda k: (k[1], k[0]))((UV[np.argmin(np.linalg.norm(V - (EYE[0][0] + A(0, .052, 0)), axis=1))] * (S - 1)).astype(int)))]
NA, NB = 28, 12
def lid(k, R, c):
    ph = np.linspace(-1.62, 1.62, NA + 1); t = np.linspace(0, 1, NB + 1); out = []
    for tt in t:
        lat = .12 + tt * (.25 + 2.42 * k - (.22 * np.cos(ph) * k)); out.append(np.stack([np.sin(lat) * np.sin(ph), np.cos(lat), np.sin(lat) * np.cos(ph)], -1))
    u_ = np.concatenate(out); nn = (u_ / ER) @ R.T; return c + (u_ * (ER * 1.075 + A(.001, .001, .0012))) @ R.T, nn / np.linalg.norm(nn, axis=1, keepdims=True)
lf = []
for i in range(NB):
    for j in range(NA): a = i * (NA + 1) + j; lf += [[a, a + NA + 1, a + 1], [a + 1, a + NA + 1, a + NA + 2]]
for i, (c, R) in enumerate(EYE):
    b0, n0 = lid(0, R, c); mor = [lid(k, R, c)[0] - b0 for k in (.25, .5, .75, 1)]; cl = np.repeat(lin(skin)[None], len(b0), 0); cl[-(NA + 1) * 2:] = lin(srgb('#0f0c0b' if CAT else '#5b3018')); MESH.append((f'Lid_{i}', b0, n0, None, cl, np.array(lf), *rig(len(b0), 'Head_1'), 2, mor))
# bigodes
if CAT:
    ws = []
    def fio_(p0, d, comp, cai, r0, n_=14):
        d = d / np.linalg.norm(d); pts = np.array([p0 + d * comp * t + A(0, -cai * comp * t * t, -.16 * comp * t * t) for t in np.linspace(0, 1, n_)]); rad = r0 * (1 - .82 * np.linspace(0, 1, n_) ** 1.4); vs, ns, fs = [], [], []
        for a, (q, r_) in enumerate(zip(pts, rad)):
            tg_ = pts[min(a + 1, n_ - 1)] - pts[max(a - 1, 0)]; tg_ /= np.linalg.norm(tg_); u_ = np.cross(tg_, A(0, 1, 0)); u_ /= np.linalg.norm(u_); w_ = np.cross(u_, tg_)
            for b in range(5): an = b / 5 * 6.2832; d_ = u_ * math.cos(an) + w_ * math.sin(an); vs.append(q + d_ * r_); ns.append(d_)
        for a in range(n_ - 1):
            for b in range(5): p0_ = a * 5 + b; p1 = a * 5 + (b + 1) % 5; fs += [[p0_, p0_ + 5, p1], [p1, p0_ + 5, p1 + 5]]
        ws.append((np.array(vs), np.array(ns), np.repeat(lin(srgb('#fff6ea'))[None], len(vs), 0), np.array(fs)))
    for x in (1, -1):
        for dy, ry, rz, c_, cai in ((.012, .30, .10, .150, .30), (.006, .16, .02, .168, .26), (0, .02, -.04, .172, .20), (-.006, -.12, .04, .156, .14), (-.012, -.27, .14, .128, .08)):
            fio_(surf(x * (.036 + .3 * abs(dy)), .4185 + dy) - A(0, 0, .003), A(x, ry, rz), c_, cai, .00125)
        for ex, ry, c_ in ((.052, 1.25, .062), (.062, 1.0, .07), (.073, .8, .058)): fio_(surf(x * ex, .528) - A(0, 0, .002), A(x * .62, ry, .28), c_, .42, .0009, 9)
    v, n_, c_, f_ = join(ws); MESH.append(('Whiskers', v, n_, None, c_, f_, *rig(len(v), 'Head_1'), 2, None))
# nariz: peça lisa e úmida, triângulo de cantos redondos com as duas narinas
def nariz_(c0_, rx, ry, rz, cor_, inclina):
    v, f_ = sphere(56, 40); y_ = v[:, 1]; k = .74 + .34 * sm(-1, .55, y_); q = np.stack([v[:, 0] * k, y_ - .10 * v[:, 0] ** 2 * (y_ > 0), v[:, 2]], -1)
    fr = v[:, 2] > 0; nar = np.exp(-(((np.abs(v[:, 0]) - .47) / .17) ** 2 + ((y_ + .12 + .35 * (np.abs(v[:, 0]) - .47)) / .15) ** 2)) * fr; meio = np.exp(-(v[:, 0] / .07) ** 2) * sm(.15, -.5, y_) * fr
    q[:, 2] -= .30 * nar + .13 * meio; R_ = rot(inclina); w_ = (q * A(rx, ry, rz)) @ R_.T + A(*c0_); tri = w_[f_]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); nn = np.zeros_like(w_)
    for i in range(3): np.add.at(nn, f_[:, i], fn)
    liso = (v / A(rx, ry, rz)) @ R_.T; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12; bad = ((nn * (w_ - A(*c0_))).sum(1) <= 0) | (np.abs(v[:, 1]) > .999); nn[bad] = liso[bad]; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12; nu_ = 57
    for i in range(41): nn[i * nu_ + 56] = nn[i * nu_]  # costura
    MESH.append(('Nariz', w_, nn, None, lin(cor_)[None] * (1 - .8 * np.clip(nar * 1.3 + meio * .5, 0, 1))[:, None], f_, *rig(len(w_), 'Head_1'), 5, None))
nariz_((0, .4365, .2395), .0152, .0102, .0088, srgb('#2a2122'), -.28) if CAT else nariz_((0, .4435, .2625), .0222, .0162, .0148, srgb('#2b201e'), -.22)
# envelope: nas costas do gato (preso por fita) e na boca do cachorro
def boxr(w, h_, d, r=.35):
    v, f_ = sphere(32, 16); s_ = np.sign(v) * np.abs(v) ** r; s_ /= np.abs(s_).max(0); nn = v ** 3; return s_ * A(w, h_, d) / 2, nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9), f_
def heart(sz, dp):
    t = np.linspace(0, 2 * math.pi, 41)[:-1]; o = np.stack([16 * np.sin(t) ** 3, 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)], 1) / 17 * sz; v = [[0, 0, dp]]; 
    for k, z in ((.55, dp * .9), (.9, dp * .5), (1, 0)): v += [[a * k, b * k, z] for a, b in o]
    f_ = [[0, 1 + i, 1 + (i + 1) % 40] for i in range(40)]
    for r_ in range(2): f_ += [q for i in range(40) for q in ([1 + r_ * 40 + i, 41 + r_ * 40 + i, 1 + r_ * 40 + (i + 1) % 40], [1 + r_ * 40 + (i + 1) % 40, 41 + r_ * 40 + i, 41 + r_ * 40 + (i + 1) % 40])]
    v = np.array(v, float); f_ = np.array(f_)[:, ::-1]; nn = v * A(.8, .8, 0) + A(0, 0, sz * .6); return v, nn / np.linalg.norm(nn, axis=1, keepdims=True), f_
w, hh, dd = (.15, .102, .013) if CAT else (.132, .09, .012); paper, fold, rosa = lin(srgb('#f8efdf')), lin(srgb('#d9c4a0')), lin(srgb('#e0486b')); es = []
v, n_, f_ = boxr(w, hh, dd, .22); es.append((v, n_, np.repeat(paper[None], len(v), 0), f_))
def strip(a, b, r_=.0017):
    a, b = A(*a), A(*b); d_ = (b - a) / np.linalg.norm(b - a); s1 = np.cross(d_, A(0, 0, 1)); v = [q + s1 * r_ * math.cos(t) + A(0, 0, 1) * r_ * math.sin(t) for q in (a, b) for t in np.linspace(0, 6.2832, 7)[:-1]]; nn = [s1 * math.cos(t) + A(0, 0, 1) * math.sin(t) for _ in (0, 1) for t in np.linspace(0, 6.2832, 7)[:-1]]
    return np.array(v), np.array(nn), np.repeat(fold[None], 12, 0), np.array([q for i in range(6) for q in ([i, i + 6, (i + 1) % 6], [(i + 1) % 6, i + 6, (i + 1) % 6 + 6])])
z = dd / 2 + .0002
for a, b in (((-w / 2 + .004, hh / 2 - .004, z), (0, -.004, z)), ((w / 2 - .004, hh / 2 - .004, z), (0, -.004, z)), ((-w / 2 + .004, -hh / 2 + .004, z), (-.022, .008, z)), ((w / 2 - .004, -hh / 2 + .004, z), (.022, .008, z))): es.append(strip(a, b))
v, n_, f_ = heart(.0175, .0075); es.append((v + A(0, -.002, z), n_, np.repeat(rosa[None], len(v), 0), f_)); v, n_, c_, f_ = join(es)
if CAT: M = rot(-1.2, 0, .0) ; c0 = A(0, .357, -.105); bn = 'Spine_0'
else: M = rot(.10, 0, 0); c0 = A(0, .365, .2535); bn = 'Head_1'
MESH.append(('Envelope', v @ M.T + c0, n_ @ M.T, None, c_, f_, *rig(len(v), bn), 2, None))
if CAT:  # fita em volta do corpo
    t = np.linspace(0, 2 * math.pi, 49)[:-1]; vs, ns, fs = [], [], []
    for i, a in enumerate(t):
        d_ = A(math.sin(a), math.cos(a), 0); r_ = .2
        for _ in range(60): r_ -= float(sdf((A(0, .24, -.085) + d_ * r_)[None])[0]) * .8
        r_ = max(r_ + .003, (.113 / max(d_[1], .01) if abs(d_[0] / max(d_[1], 1e-3)) < .62 and d_[1] > 0 else 0))
        for dz in (-.011, .011): vs.append(A(0, .24, -.085 + dz) + d_ * r_); ns.append(d_)
    for i in range(48): a, b = i * 2, (i + 1) % 48 * 2; fs += [[a, a + 1, b], [b, a + 1, b + 1]]
    v = np.array(vs); MESH.append(('Ribbon', v, np.array(ns), None, np.repeat(rosa[None], len(v), 0), np.array(fs), *pesos(v), 3, None))
else:
    ls = []; cl = A(0, .301, .2175)
    def malha_uv(fn_, nu=44, nv=36):  # superfície fechada em v
        u_, w_ = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 2 * math.pi, nv + 1), indexing='ij'); v, tom = fn_(u_, w_); v = v.reshape(-1, 3); i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing='ij'); a = (i * (nv + 1) + j).ravel()
        f_ = np.concatenate([np.stack([a, a + nv + 1, a + 1], 1), np.stack([a + 1, a + nv + 1, a + nv + 2], 1)]); fn = np.cross(v[f_[:, 1]] - v[f_[:, 0]], v[f_[:, 2]] - v[f_[:, 0]]); nn = np.zeros_like(v)
        for q in range(3): np.add.at(nn, f_[:, q], fn)
        nn = nn.reshape(nu + 1, nv + 1, 3); nn[:, 0] = nn[:, -1] = nn[:, 0] + nn[:, -1]; nn = nn.reshape(-1, 3); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12; cen = v.mean(0)
        if ((v - cen) * nn).sum(1).mean() < 0: nn = -nn; f_ = f_[:, ::-1]
        return v, nn, lin(srgb('#ea4a72'))[None] * tom.reshape(-1, 1), f_
    for x in (1, -1):
        def gomo(u_, w_, x=x):  # gordinho por fora, franzido no nó
            boj = np.sin(np.pi * np.clip(.13 + .87 * u_, 0, 1)) ** .62 * (1 - .12 * u_); pr = np.cos(w_ * 5 + .6) * np.exp(-u_ * 4.2); alt_ = .0325 * boj * (1 + .10 * pr); prof = .0135 * boj * (1 + .22 * pr)
            X = .066 * np.sin(u_ * np.pi / 2) ** .85; Y = np.sin(w_) * alt_ + .005 * u_; Z = np.cos(w_) * prof - .026 * u_ ** 2 + .004; tom = .62 + .38 * np.clip(u_ * 2.6, 0, 1) + .06 * pr
            return np.stack([x * X, Y, Z], -1), tom
        ls.append(malha_uv(gomo))
        def ponta(u_, w_, x=x):  # rabicho com corte em V
            larg = .0078 + .0085 * u_; q = np.sin(w_); corte = .010 * (1 - np.abs(q)) * u_ ** 6; L_ = u_ * .06 - corte; X = x * (.008 + .023 * u_) + q * larg; Y = -.010 - L_; Z = np.cos(w_) * .0026 + .010 + .006 * np.sin(u_ * 4.2) + .004 * u_
            return np.stack([X, Y, Z], -1), .72 + .22 * u_
        ls.append(malha_uv(ponta, 30, 24))
    kv, kf = sphere(32, 22); no_ = kv * A(.0145, .0155, .0135) * (1 + .05 * np.cos(np.arctan2(kv[:, 2], kv[:, 0]) * 6))[:, None] + A(0, 0, .007); ls.append((no_, kv, np.repeat(lin(srgb('#e23f68'))[None], len(kv), 0), kf)); v, n_, c_, f_ = join(ls); MESH.append(('Bow', v + cl, n_, None, c_, f_, *rig(len(v), 'Spine_1'), 3, None))
    kv, kf = sphere(28, 18); MESH.append(('Bell', kv * .0165 + cl + A(0, -.0335, .021), kv, None, np.repeat(lin(srgb('#e3ae45'))[None], len(kv), 0) * (1 - .75 * np.exp(-((kv[:, 1] + .12) / .07) ** 2))[:, None], kf, *rig(len(kv), 'Spine_1'), 4, None))
    v, f_ = sphere(24, 14); nn = v; MESH.append(('Tongue', v * A(.0145, .006, .024) + A(0, .392, .236), nn, None, np.repeat(lin(srgb('#ef7f8d'))[None], len(v), 0), f_, *rig(len(v), 'Head_1'), 2, None))

# ---------------------------------------------------------------- animações
FPS = 30; sin, cos, pi = math.sin, math.cos, math.pi
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a)))) if b != a else float(x >= a)
bump = lambda a, b, x: sin(pi * min(1, max(0, (x - a) / (b - a)))) ** 2
def base():
    q = {n: [0., 0., 0.] for n in NAMES}; q['pos'] = [0., 0., 0.]; q['yaw'] = 0.; q['sc'] = 1.; return q
LEGS = [('Front_L', 0), ('Back_R', 0), ('Front_R', pi), ('Back_L', pi)]
def passo(q, ph, amp=1., lift=1.):
    for n_, o in LEGS:
        s_ = sin(ph + o); q[n_ + '_0'][0] += .52 * amp * s_; q[n_ + '_1'][0] += .75 * lift * max(0, cos(ph + o)) * amp
    q['pos'][1] += .010 * amp * abs(sin(ph)) ; q['Root'][2] += .035 * amp * sin(ph); q['Spine_1'][1] += .05 * amp * sin(ph); q['Spine_0'][1] -= .06 * amp * sin(ph); q['Head_0'][0] += .04 * amp * cos(2 * ph)
def galope(q, ph, a=1.):
    for n_, o in (('Front_L', 0), ('Front_R', .45), ('Back_L', pi * .92), ('Back_R', pi * .92 + .4)): q[n_ + '_0'][0] += -.85 * a * sin(ph + o); q[n_ + '_1'][0] += .9 * a * max(0, cos(ph + o))
    q['pos'][1] += .055 * a * max(0, sin(ph + .6)); q['Root'][0] += .13 * a * cos(ph + .4); q['Spine_1'][0] += .12 * a * sin(ph); q['Spine_0'][0] -= .14 * a * sin(ph); q['Head_0'][0] -= .13 * a * cos(ph + .4)
def rabo(q, t, vel, amp, up=0.):
    for i in range(4):
        if CAT: q[f'Tail_{i}'][1] += amp * .5 * sin(t * vel - i * .75); q[f'Tail_{i}'][2] += amp * .55 * sin(t * vel - i * .75); q[f'Tail_{i}'][0] += up + .06 * sin(t * vel * .5 - i)
        else: q[f'Tail_{i}'][2] += amp * (.55 if i == 0 else .1) * sin(t * vel - i * .35); q[f'Tail_{i}'][1] += amp * (.2 if i == 0 else .04) * sin(t * vel - i * .35); q[f'Tail_{i}'][0] += up
def orelha(q, v, lado=0):
    if CAT: q['Ear_L'][2] -= v * (.35 if lado >= 0 else 0); q['Ear_R'][2] += v * (.35 if lado <= 0 else 0); q['Ear_L'][0] -= v * .25; q['Ear_R'][0] -= v * .25
    else: q['Ear_L'][2] += v * .4; q['Ear_R'][2] -= v * .4; q['Ear_L'][0] -= v * .5; q['Ear_R'][0] -= v * .5
def respira(q, t, T_): s_ = sin(t / T_ * 2 * pi * 2); q['Spine_1'][0] += .012 * s_; q['Head_0'][0] -= .018 * s_; q['pos'][1] += .0012 * s_
def senta(q, k):
    q['Root'][0] -= .52 * k; q['pos'][1] -= .062 * k; q['pos'][2] -= .01 * k
    for s_ in 'LR': q[f'Back_{s_}_0'][0] -= 1.0 * k; q[f'Back_{s_}_1'][0] += 1.45 * k; q[f'Front_{s_}_0'][0] += .52 * k
    q['Head_0'][0] += .36 * k; q['Tail_0'][0] += .5 * k
def agacha(q, k): 
    q['pos'][1] -= .05 * k
    for s_ in 'LR':
        for e_, d_ in (('Front', 1), ('Back', 1)): q[f'{e_}_{s_}_0'][0] -= .75 * k * d_; q[f'{e_}_{s_}_1'][0] += 1.45 * k * d_
CL = {}
def clip(n_, T_, fn): CL[n_] = (T_, fn)
def travel(t, q): ph = 2 * pi * t / 1.; passo(q, ph, 1.); q['Head_0'][0] += .03; rabo(q, t, 2 * pi, .35 if CAT else .7); orelha(q, (.05 if CAT else .16) * abs(sin(ph)))
def idle(t, q): respira(q, t, 3); q['Head_1'][2] += .07 * sin(2 * pi * t / 3) if CAT else .11 * bump(.3, 2.6, t); q['Head_1'][1] += .1 * sin(2 * pi * t / 3 + .6) * .8; rabo(q, t, 2 * pi / 3 * (2 if CAT else 7), .5 if CAT else .65); orelha(q, .3 * bump(1.2, 1.45, t) if CAT else .05 * sin(2 * pi * t), 1 if CAT else 0)
clip('Travel', 1., travel); clip('Idle_Wait', 3., idle)
if CAT:
    def arrive(t, q):  # vem de mansinho, agacha, rebola e salta até você
        a = ss(0, 1.9, t); X, Z = -1.05, -1.35
        if t < 1.95:
            u = min(1, t / 1.8); x, z = X * (1 - .52 * u), Z * (1 - .52 * u); q['pos'][0] = x; q['pos'][2] = z; q['yaw'] = math.atan2(-X, -Z)
            m_ = ss(1.95, 1.65, t); passo(q, t * 2 * pi * 1.35, .85 * m_, 1.2); q['pos'][1] -= .012; q['Head_0'][0] += .12; rabo(q, t, 4, .25)
        elif t < 2.75:
            q['pos'][0], q['pos'][2] = X * .48, Z * .48; q['yaw'] = math.atan2(-X, -Z); k = ss(1.95, 2.2, t); agacha(q, k); q['Root'][0] += .16 * k; q['Head_0'][0] -= .2 * k; q['Spine_0'][1] += .2 * sin((t - 2.1) * 24) * ss(2.12, 2.3, t) * ss(2.75, 2.6, t); rabo(q, t, 13, .55 * k); orelha(q, .3 * k)
        elif t < 3.3:
            u = (t - 2.75) / .55; q['pos'][0], q['pos'][2] = X * .48 * (1 - u), Z * .48 * (1 - u); q['pos'][1] = .52 * 4 * u * (1 - u) - .05 * (1 - ss(0, .2, u)); q['yaw'] = math.atan2(-X, -Z) * (1 - ss(.3, 1, u)); q['Root'][0] = -.55 + 1.05 * ss(.2, .95, u)
            for s_ in 'LR': q[f'Front_{s_}_0'][0] = -1.15 + .75 * ss(.6, 1, u); q[f'Back_{s_}_0'][0] = 1.05 - .9 * ss(.55, 1, u); q[f'Back_{s_}_1'][0] = .3
            q['Head_0'][0] -= .25; rabo(q, t, 6, .2, -.12)
        else:
            v = t - 3.3; k = math.exp(-v * 5.5) * cos(v * 15); agacha(q, max(0, k) * .9); q['Root'][0] = .5 * math.exp(-v * 9); q['Head_1'][2] = .13 * bump(.5, 1.5, v); q['Head_1'][1] = .22 * bump(.45, 1.55, v); rabo(q, t, 4.2, .55 * ss(0, .5, v)); orelha(q, .4 * math.exp(-v * 4))
    clip('Arrive', 5., arrive)
    def celebrate(t, q): 
        u = t / 1.33; k = bump(0, 1, u); q['Root'][0] = -.75 * k; q['pos'][1] = .05 * k + .05 * abs(sin(u * 3 * pi)) * k; q['pos'][2] = -.02 * k
        for s_, o in (('L', 0), ('R', pi)): q[f'Front_{s_}_0'][0] = (-1.1 + .4 * sin(u * 6 * pi + o)) * k; q[f'Front_{s_}_1'][0] = .7 * k; q[f'Back_{s_}_0'][0] = .75 * k
        q['Head_0'][0] = .45 * k; rabo(q, t, 9, .5); orelha(q, .1 * k)
    def pet(t, q): k = bump(0, 1.33, t); q['Head_0'][0] -= .22 * k; q['Head_1'][2] += .32 * k * sin(t * 7); q['Spine_1'][0] -= .08 * k; q['Spine_0'][0] += .13 * k; q['pos'][1] += .006 * k; rabo(q, t, 6, .5, -.08 * k); orelha(q, .35 * k)
    def deliver(t, q):  # vira de lado, deixa a carta escorregar e empurra com a patinha
        y_ = ss(.1, .75, t) * ss(2.9, 2.3, t); q['yaw'] = .95 * y_; q['Spine_0'][0] -= .2 * bump(.7, 1.6, t); q['Root'][0] += .1 * y_; q['Head_1'][1] = -.75 * y_; rabo(q, t, 5, .4)
        s_ = bump(0, .8, t) + bump(2.3, 2.95, t); passo(q, t * 10, .4 * min(1, s_)); k = bump(1.55, 2.35, t); q['Front_L_0'][0] -= 1.15 * k; q['Front_L_1'][0] += .5 * k; q['Head_0'][0] += .25 * k
    def f1(t, q): senta(q, bump(0, 3, t) ** .35 if 0 < t < 3 else 0); k = bump(.6, 2.5, t); q['Front_R_0'][0] -= 1.7 * k; q['Front_R_1'][0] += (1.5 + .22 * sin(t * 14)) * k; q['Head_0'][0] += (.34 + .1 * sin(t * 14)) * k; q['Head_1'][1] -= .2 * k; rabo(q, t, 4, .4)
    def f2(t, q): k = bump(0, 2.6, t) ** .7; q['Root'][0] += .42 * k; q['pos'][1] -= .022 * k; q['Head_0'][0] -= .42 * k; rabo(q, t, 5, .4, -.14 * k); [q.__setitem__(f'Front_{s_}_0', [-1.12 * k, 0, 0]) for s_ in 'LR']; [q.__setitem__(f'Back_{s_}_0', [-.42 * k, 0, 0]) for s_ in 'LR']
    def f3(t, q): respira(q, t, 2); q['Head_1'][1] = .55 * sin(2 * pi * t / 2) * bump(0, 2, t) ** .5; q['Head_1'][2] = .16 * sin(4 * pi * t / 2) * bump(0, 2, t); orelha(q, .35 * bump(.5, .9, t), 1); orelha(q, .35 * bump(1.2, 1.5, t), -1); rabo(q, t, 5, .5)
    clip('Celebrate', 1.33, celebrate); clip('Pet', 1.33, pet); clip('Deliver', 3., deliver); clip('Fidget_1', 3., f1); clip('Fidget_2', 2.6, f2); clip('Fidget_3', 2., f3)
else:
    def arrive(t, q):  # dispara, passa do ponto, derrapa, gira atrás do rabo e para abanando
        X, Z = .75, -2.6
        if t < 1.75:
            u = t / 1.75; e_ = u ** .92; q['pos'][0], q['pos'][2] = X * (1 - e_), Z * (1 - e_) + .12 * e_; q['yaw'] = math.atan2(-X, -Z + .12); galope(q, t * 2 * pi * 2.5, 1.); orelha(q, .55 + .35 * sin(t * 2 * pi * 2.5)); rabo(q, t, 16, .5)
        elif t < 2.35:
            u = (t - 1.75) / .6; k = bump(0, 1, u); e_ = 1 - (1 - u) ** 3; q['pos'][2] = .12 + .15 * e_; q['yaw'] = math.atan2(-X, -Z + .12) * (1 - e_) - .4 * e_; q['Root'][0] = -.34 * k; q['pos'][1] = -.02 * k; orelha(q, .55 - .75 * u)
            for s_ in 'LR': q[f'Front_{s_}_0'][0] = -.8 * k; q[f'Back_{s_}_0'][0] = -.75 * k; q[f'Back_{s_}_1'][0] = .5 * k
            rabo(q, t, 16, .5)
        elif t < 3.55:
            u = (t - 2.35) / 1.2; e_ = ss(0, 1, u); q['yaw'] = -.4 - (2 * pi - .4) * e_; r_ = .12 * sin(pi * u); q['pos'][0] = r_ * cos(6.28 * u); q['pos'][2] = .27 * (1 - e_) + r_ * .4 * sin(6.28 * u); galope(q, t * 2 * pi * 2.6, .55 * sin(pi * min(1, u * 1.05)) if u < .95 else 0); q['Head_0'][1] = -.6 * sin(pi * u); q['Spine_0'][1] = .4 * sin(pi * u); orelha(q, .35 * sin(pi * u)); rabo(q, t, 18, .5)
        else:
            v = t - 3.55; q['yaw'] = -2 * pi; agacha(q, .55 * math.exp(-v * 5) * abs(cos(v * 11))); q['Head_1'][2] = .3 * bump(.25, 1.35, v); rabo(q, t, 19, .85); q['Spine_0'][1] = .1 * sin(t * 19); orelha(q, .3 * math.exp(-v * 4) * cos(v * 16))
    clip('Arrive', 5., arrive)
    def celebrate(t, q): 
        u = t / 1.5; e_ = ss(.12, .78, u); q['yaw'] = 2 * pi * e_; q['pos'][1] = .2 * 4 * e_ * (1 - e_); agacha(q, .7 * bump(0, .2, u) + .7 * bump(.76, 1, u)); k = sin(pi * e_)
        for s_ in 'LR': q[f'Front_{s_}_0'][0] -= .8 * k; q[f'Back_{s_}_0'][0] += .7 * k
        orelha(q, .8 * k); rabo(q, t, 18, .8); q['Head_0'][0] -= .2 * k; q['ton'] = 1
    def pet(t, q): k = bump(0, 1.4, t); q['Head_0'][0] -= .2 * k; q['Head_1'][2] += .28 * k; q['Spine_0'][1] += .2 * sin(t * 20) * k; rabo(q, t, 20, .95); orelha(q, .2 * k * sin(t * 12)); q['ton'] = 1; agacha(q, .12 * k)
    def deliver(t, q):  # reverência: abaixa a frente, põe a carta no chão e recua abanando
        k = ss(.15, .95, t) * ss(2.5, 1.95, t); q['Root'][0] = .42 * k; q['pos'][1] = -.03 * k; q['Head_0'][0] = .45 * k; q['pos'][2] = .06 * k - .08 * bump(1.7, 3, t); rabo(q, t, 17, .5 + .4 * k, -.05 * k); orelha(q, .12 * k)
        for s_ in 'LR': q[f'Front_{s_}_0'][0] = -1.12 * k; q[f'Front_{s_}_1'][0] = .25 * k; q[f'Back_{s_}_0'][0] = -.42 * k
        h_ = bump(2.2, 2.8, t); q['pos'][1] += .045 * h_; q['ton'] = float(t > 1.6)
    def f1(t, q): k = bump(0, 2.4, t) ** .6; senta(q, k); q['Head_1'][2] = .34 * bump(.4, 2.1, t); rabo(q, t, 15, .6); orelha(q, .16 * bump(.4, 2.1, t))
    def f2(t, q): k = bump(.15, 1.7, t); s_ = sin(t * 34); q['Head_1'][2] = .5 * s_ * k; q['Root'][2] = .22 * sin(t * 34 - .8) * k; q['Spine_0'][2] = -.2 * sin(t * 34 - 1.4) * k; orelha(q, .7 * k * abs(s_)); rabo(q, t, 34, .4 * k); agacha(q, .15 * k)
    def f3(t, q): respira(q, t, 2.6); q['Head_1'][1] = .6 * sin(2 * pi * t / 2.6) * bump(0, 2.6, t) ** .5; q['Head_0'][0] = .16 * bump(.3, 1.2, t); rabo(q, t, 14, .7); orelha(q, .18 * bump(.5, 1.6, t))
    clip('Celebrate', 1.5, celebrate); clip('Pet', 1.4, pet); clip('Deliver', 3., deliver); clip('Fidget_1', 2.4, f1); clip('Fidget_2', 1.85, f2); clip('Fidget_3', 2.6, f3)
def quat(e):
    M = rot(*e); from scipy.spatial.transform import Rotation as Ro; return Ro.from_matrix(M).as_quat()
def amostra(n_):
    T_, fn = CL[n_]; k = int(round(T_ * FPS)); ts = np.arange(k + 1) / FPS; R_ = {b: [] for b in NAMES}; pos_ = []; ton = []
    for t in ts:
        q = base(); q['ton'] = 0; fn(t, q); pos_.append(B['Root'][1] + A(*q['pos'])); ton.append(q['ton'])
        for b in NAMES:
            if b == 'Root': R_[b].append(quat((0, q['yaw'], 0)) if 0 else __import__('scipy.spatial.transform', fromlist=['Rotation']).Rotation.from_matrix(rot(0, q['yaw'], 0) @ rot(*q['Root'])).as_quat())
            else: R_[b].append(quat(q[b]))
    for b in R_:
        a = np.array(R_[b])
        for i in range(1, len(a)):
            if a[i] @ a[i - 1] < 0: a[i] *= -1
        R_[b] = a
    return ts, np.array(pos_), R_, ton

# ---------------------------------------------------------------- GLB
buf = bytearray(); views, accs = [], []
def view(b, target=None):
    while len(buf) % 4: buf.append(0)
    views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b), **({'target': target} if target else {})}); buf.extend(b); return len(views) - 1
CT = {np.dtype('float32'): 5126, np.dtype('uint16'): 5123, np.dtype('uint8'): 5121}
def acc(a, ty, target=None, mm=False, norm=False):
    a = np.ascontiguousarray(a); d = {'bufferView': view(a.tobytes(), target), 'componentType': CT[a.dtype], 'count': len(a), 'type': ty}
    if norm: d['normalized'] = True
    if mm: d['min'] = np.atleast_1d(a.min(0)).tolist(); d['max'] = np.atleast_1d(a.max(0)).tolist()
    accs.append(d); return len(accs) - 1
f32 = lambda a: np.asarray(a, np.float32)
mats = [{'name': 'Pelo', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}, 'metallicFactor': 1, 'roughnessFactor': 1}, 'normalTexture': {'index': 1, 'scale': 1}},
        {'name': 'Olhos', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .07}}, {'name': 'Papel', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .74}},
        {'name': 'Fita', 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .72}}, {'name': 'Ouro', 'pbrMetallicRoughness': {'metallicFactor': 1, 'roughnessFactor': .28}},
        {'name': 'Nariz', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .3}}]
nodes = []; 
for n_ in NAMES: p_, g = B[n_]; nodes.append({'name': n_, 'translation': (g - (B[p_][1] if p_ else 0)).tolist()})
for n_ in NAMES:
    ch = [IDX[c] for c in NAMES if B[c][0] == n_]
    if ch: nodes[IDX[n_]]['children'] = ch
ibm = np.stack([np.block([[np.eye(3), np.zeros((3, 1))], [-B[n_][1][None], np.ones((1, 1))]]) for n_ in NAMES]); skins = [{'joints': list(range(len(NAMES))), 'skeleton': 0, 'inverseBindMatrices': acc(f32(ibm.reshape(-1, 16)), 'MAT4')}]
meshes = []; roots = [0]
for n_, v, nn, uv, co, fi, jo, we, ma, mor in MESH:
    at_ = {'POSITION': acc(f32(v), 'VEC3', 34962, True), 'NORMAL': acc(f32(nn), 'VEC3', 34962), 'JOINTS_0': acc(np.asarray(jo, np.uint8), 'VEC4', 34962), 'WEIGHTS_0': acc(f32(we), 'VEC4', 34962)}
    if uv is not None: at_['TEXCOORD_0'] = acc(f32(uv), 'VEC2', 34962)
    if co is not None: at_['COLOR_0'] = acc(f32(co), 'VEC3', 34962)
    pr = {'attributes': at_, 'indices': acc(np.asarray(fi, np.uint16).reshape(-1), 'SCALAR', 34963), 'material': ma}
    me = {'name': n_, 'primitives': [pr]}
    if mor: pr['targets'] = [{'POSITION': acc(f32(x), 'VEC3', 34962, True)} for x in mor]; me['weights'] = [0.] * 4
    meshes.append(me); roots.append(len(nodes)); nodes.append({'name': n_, 'mesh': len(meshes) - 1, 'skin': 0})
anims = []
if not CAT:  # língua: nó próprio no osso da cabeça para poder aparecer/sumir
    ti = next(i for i, x in enumerate(nodes) if x['name'] == 'Tongue'); m_ = MESH[-1]; o_ = B['Head_1'][1]; pr = meshes[nodes[ti]['mesh']]['primitives'][0]; del pr['attributes']['JOINTS_0'], pr['attributes']['WEIGHTS_0']; pr['attributes']['POSITION'] = acc(f32(m_[1] - A(0, .392, .214)), 'VEC3', 34962, True)
    nodes[ti] = {'name': 'Tongue', 'mesh': nodes[ti]['mesh'], 'translation': (A(0, .392, .214) - o_).tolist(), 'scale': [.001] * 3}; roots.remove(ti); nodes[IDX['Head_1']].setdefault('children', []).append(ti)
for c in CL:
    ts, pos_, R_, ton = amostra(c); ti_ = acc(f32(ts), 'SCALAR', None, True); sa, ch = [], []
    def add(node, path, a, ty): sa.append({'input': ti_, 'output': acc(f32(a), ty), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sa) - 1, 'target': {'node': node, 'path': path}})
    add(0, 'translation', pos_, 'VEC3')
    for b in NAMES: add(IDX[b], 'rotation', R_[b], 'VEC4')
    if not CAT: tn = np.convolve(np.pad(np.array(ton, float), 2, 'edge'), np.ones(5) / 5, 'valid'); add(ti, 'scale', np.repeat(np.maximum(tn, .001)[:, None], 3, 1), 'VEC3')
    anims.append({'name': c, 'samplers': sa, 'channels': ch})
iv = [view(b) for b in IM]
g = {'asset': {'version': '2.0', 'generator': 'cartas pets.py'}, 'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'], 'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes, 'meshes': meshes, 'skins': skins, 'materials': mats, 'animations': anims,
     'images': [{'bufferView': i, 'mimeType': 'image/webp'} for i in iv], 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(3)], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); buf.extend(b'\0' * (-len(buf) % 4))
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)); print('GLB', round((len(js) + len(buf)) / 1024), 'KB')
