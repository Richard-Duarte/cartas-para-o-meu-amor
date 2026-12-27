"""Gera as trilhas: python gera.py <id,id|tudo|catalogo> [--so-wav].
Escreve public/trilhas/<id>.m4a, as medidas em saida/<id>.json e o catálogo src/lib/trilhas.ts."""
import importlib, json, os, sys
import numpy as np
from motor import AQUI, SAIDA, SR, cauda_final, grava_wav, le_audio, lufs, m4a, mestre, passa, pico_real

PUBLICO = os.path.join(AQUI, "../../public/trilhas")
ORDEM = ["gymnopedie", "luar", "noturno", "canone", "manha-de-amor", "entardecer", "bossa", "caixinha", "pedido", "passeio"]


def medidas(x):
    """O que dá para conferir sem ouvir."""
    k = int(0.4 * SR)
    e = np.array([10 * np.log10((x[i : i + k] ** 2).mean() + 1e-12) for i in range(0, len(x) - k, k // 2)])
    c = np.corrcoef(x.T)[0, 1]
    mono = x.mean(1)
    perda = {}
    for nome, a, b in (("grave", 60, 250), ("medio", 250, 2000), ("agudo", 2000, 8000)):
        y = passa(passa(x, a, "high"), b, "low")
        perda[nome] = round(float(10 * np.log10((y.mean(1) ** 2).mean() / (y**2).mean() + 1e-12)), 1)
    ini = int(np.argmax(np.abs(x).max(1) > 10 ** (-50 / 20)))
    salto = float(np.abs(np.diff(x, 2, axis=0)).max())
    return dict(duracao=round(len(x) / SR, 2), lufs=round(lufs(x), 2), pico=round(pico_real(x), 2), dinamica=round(float(np.percentile(e, 95) - np.percentile(e, 10)), 1),
                correlacao=round(float(c), 2), mono=perda, silencio_inicial=round(ini / SR, 3), maior_salto=round(salto, 3))


def instante(b, notas, tempo):
    """Quando o compasso soa de verdade: a média dos ataques daquele tempo (melodia adianta, acorde abre)."""
    q = [n for n in notas if abs(n.b - b) < 1e-3]
    if q and max(n.t for n in q) - min(n.t for n in q) > 0.06:  # acorde aberto como harpa: vale o começo
        return min(n.t for n in q)
    return float(np.average([n.t for n in q], weights=[n.v for n in q])) if q else float(tempo(b))


def gera(id_, so_wav=False):
    peca = importlib.import_module("pecas." + id_.replace("-", "_"))
    r = peca.toca()
    x, red = mestre(r["audio"], r.get("eqs", ()), **r.get("mestre", {}))
    x = cauda_final(x, sobra=r.get("sobra", 0.25), saida=r.get("saida", 1.2))
    wav = os.path.join(SAIDA, id_ + ".wav")
    grava_wav(wav, x)
    info = dict(peca.FICHA, compassos=[round(instante(b, r["notas"], r["tempo"]), 3) for b in r["compassos"]], reducao=round(red, 1))
    info["notas"] = [(round(n.t, 3), round(n.s, 3), n.p, round(n.v, 1), n.voz) for n in r["notas"]]
    if not so_wav:
        os.makedirs(PUBLICO, exist_ok=True)
        destino = os.path.join(PUBLICO, id_ + ".m4a")
        teto = -2.0
        for _ in range(4):  # o AAC pode passar um pouco do teto: mede o arquivo pronto e baixa o limitador se preciso
            m4a(wav, destino)
            y = le_audio(destino)
            if pico_real(y) <= -1.55 and abs(lufs(y) + 16) < 0.35:
                break
            teto -= max(0.15, pico_real(y) + 1.6)
            x, red = mestre(r["audio"], r.get("eqs", ()), teto=teto, **r.get("mestre", {}))
            x = cauda_final(x, sobra=r.get("sobra", 0.25), saida=r.get("saida", 1.2))
            grava_wav(wav, x)
        info["bytes"] = os.path.getsize(destino)
        x = y
    info.update(medidas(x))
    n = len(x) // 120
    p = np.array([np.sqrt((x[i * n : (i + 1) * n] ** 2).mean()) for i in range(120)])
    info["picos"] = [round(float(v), 2) for v in np.clip((p / np.percentile(p, 98)) ** 0.8, 0.03, 1)]
    json.dump(info, open(os.path.join(SAIDA, id_ + ".json"), "w"), ensure_ascii=False)
    print(id_, {k: info[k] for k in ("duracao", "lufs", "pico", "reducao", "dinamica", "correlacao", "mono", "silencio_inicial", "maior_salto")}, info.get("bytes", ""), flush=True)
    return info


CATALOGO = """/** Trilhas próprias, livres para tocar na carta e para ficar gravadas no vídeo baixado (ver docs/trilhas.md).
 *  Arquivo gerado por modelagem/trilhas/gera.py: para mudar, mude lá e gere de novo. */
import { DADOS } from "./trilhas-dados.ts";

export type Trilha = {
  id: string;
  nome: string;
  autor: string;
  clima: string;
  estilo: "piano" | "cordas" | "violao" | "caixinha" | "alegre";
  duracao: number;
  /** Instante dos compassos (segundos), para a montagem trocar de foto no tempo da música. */
  compassos: number[];
  /** 120 picos de 0 a 1 para desenhar a onda. */
  picos: number[];
  credito: string;
};

// prettier-ignore
export const TRILHAS: Trilha[] = [
%s];

/** As trilhas de modelagem/trilhas/compor.py, com os números em trilhas-dados.ts. */
const CASA: Pick<Trilha, "id" | "nome" | "clima" | "estilo">[] = [
  { id: "primeira-carta", nome: "Primeira carta", clima: "Piano macio, para ler devagar", estilo: "piano" },
  { id: "abraco", nome: "Abraço", clima: "Cordas e harpa, para emocionar", estilo: "cordas" },
  { id: "varanda", nome: "Varanda", clima: "Violão de bossa, fim de tarde", estilo: "violao" },
  { id: "lembranca", nome: "Caixinha de música", clima: "Delicada, com cara de lembrança", estilo: "caixinha" },
  { id: "domingo", nome: "Domingo de sol", clima: "Ukulele e palmas, para sorrir", estilo: "alegre" },
  { id: "valsa", nome: "Valsa para dois", clima: "Piano e cordas, para dançar junto", estilo: "piano" },
  { id: "xote", nome: "Xote do reencontro", clima: "Sanfona, triângulo e zabumba", estilo: "alegre" },
];
TRILHAS.push(...CASA.map((t) => ({ ...t, autor: "Trilha da casa", credito: `${t.nome}, composição e interpretação próprias, com instrumentos de síntese própria.`, ...DADOS[t.id] })));

export function getTrilha(id: string | null | undefined): Trilha | undefined {
  return TRILHAS.find((t) => t.id === id);
}
export const arquivoDaTrilha = (id: string) => `/trilhas/${id}.m4a`;
export const capaDaTrilha = (id: string) => `/trilhas/${id}.webp`;
"""


def catalogo():
    """Escreve src/lib/trilhas.ts com as trilhas que já têm som e capa."""
    r, n = "", lambda v: ("%.3f" % v).rstrip("0").rstrip(".")
    for id_ in ORDEM:
        j = os.path.join(SAIDA, id_ + ".json")
        if not (os.path.exists(j) and all(os.path.exists(os.path.join(PUBLICO, id_ + e)) for e in (".m4a", ".webp"))):
            continue
        i = json.load(open(j))
        r += "  {\n" + "".join(f"    {k}: {json.dumps(i[k], ensure_ascii=False)},\n" for k in ("id", "nome", "autor", "clima", "estilo", "duracao"))
        r += "".join(f"    {k}: [{', '.join(map(n, i[k]))}],\n" for k in ("compassos", "picos")) + f"    credito: {json.dumps(i['credito'], ensure_ascii=False)},\n  }},\n"
    open(os.path.join(AQUI, "../../src/lib/trilhas.ts"), "w").write(CATALOGO.replace("%s", r))


if __name__ == "__main__":
    if sys.argv[1] != "catalogo":
        for i in ORDEM if sys.argv[1] == "tudo" else sys.argv[1].split(","):
            gera(i, "--so-wav" in sys.argv)
    catalogo()
