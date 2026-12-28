/**
 * Banco da prévia guardado em disco (só com CARTAS_DB_DIR, ver scripts/servidor-mac.sh). Sem ela, o PGlite fica na
 * memória. A pasta tem cartas, fotos e áudios de verdade: nunca pode ficar dentro do projeto, que é público.
 */
import { execFileSync } from "node:child_process";
import { constants, existsSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

const COPIAS = 7;

export function foraDoProjeto(pasta: string, projeto = process.cwd()): boolean {
  const r = relative(resolve(projeto), resolve(pasta));
  return r.startsWith("..") || isAbsolute(r);
}

/** O número pode ter sido reaproveitado depois de reiniciar o Mac: só vale se ainda for um servidor do site. */
function servidorVivo(pid: number): boolean {
  if (!pid || pid === process.pid) return false;
  try {
    return /vite|cartas/.test(execFileSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8" }));
  } catch {
    return false;
  }
}

/** Uma cópia por dia, feita antes de abrir o banco; ficam as últimas. */
async function copiaDoDia(pasta: string) {
  const casa = join(dirname(pasta), "copias", "auto");
  await mkdir(casa, { recursive: true, mode: 0o700 });
  const hoje = new Date();
  const nome = `banco-${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  const destino = join(casa, nome);
  if (!existsSync(destino)) {
    const meio = `${destino}.parte`;
    await rm(meio, { recursive: true, force: true });
    await cp(pasta, meio, { recursive: true, mode: constants.COPYFILE_FICLONE });
    await rename(meio, destino); // só ganha o nome quando a cópia terminou
  }
  const todas = (await readdir(casa)).filter((n) => /^banco-\d{4}-\d\d-\d\d$/.test(n)).sort();
  for (const n of todas.slice(0, -COPIAS)) await rm(join(casa, n), { recursive: true, force: true });
}

/** Confere, trava e copia. Devolve a pasta pronta para o PGlite, ou `undefined` para ficar na memória. */
export async function pastaDoBanco(): Promise<string | undefined> {
  const pasta = process.env.CARTAS_DB_DIR?.trim();
  if (!pasta) return undefined;
  if (!isAbsolute(pasta) || !foraDoProjeto(pasta)) throw new Error("CARTAS_DB_DIR precisa ser um caminho completo, fora da pasta do projeto.");
  await mkdir(dirname(pasta), { recursive: true, mode: 0o700 });
  const trava = `${pasta}.pid`;
  const dono = Number(await readFile(trava, "utf8").catch(() => "0"));
  if (servidorVivo(dono)) throw new Error(`O banco local já está aberto por outro servidor (processo ${dono}). Feche um deles.`);
  await writeFile(trava, String(process.pid), { mode: 0o600 });
  if (existsSync(join(pasta, "PG_VERSION"))) {
    await copiaDoDia(pasta).catch((e) => console.warn("[db] a cópia do dia falhou:", e instanceof Error ? e.message : e));
  } else await mkdir(pasta, { recursive: true, mode: 0o700 });
  return pasta;
}
