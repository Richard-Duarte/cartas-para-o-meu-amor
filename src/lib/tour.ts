/** Tutorial da primeira carta. Guarda só o que já foi mostrado, neste aparelho. */
const KEY = "cartas:tutorial:v1";
export const TOUR_EVENT = "cartas:tutorial";
type State = { visto: number[]; fim?: boolean };

function read(): State | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null") as State | null;
    return raw && Array.isArray(raw.visto) ? raw : null;
  } catch {
    return null;
  }
}
function write(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sem armazenamento: o tutorial só não lembra */
  }
}

/** Mostrar as dicas deste passo? Quem já enviou carta neste aparelho não é novo aqui. */
export function tourWants(step: number, isNew: boolean) {
  const s = read();
  if (!s) {
    write({ visto: [], fim: !isNew });
    return isNew;
  }
  return !s.fim && !s.visto.includes(step);
}
export function tourSeen(step: number) {
  const s = read() ?? { visto: [] };
  if (!s.visto.includes(step)) s.visto.push(step);
  write({ ...s, fim: s.fim || s.visto.length >= 5 });
}
export function tourSkip() {
  write({ visto: read()?.visto ?? [], fim: true });
}
/** Botão "Tutorial" do menu: começa de novo, na tela em que a pessoa estiver. */
export function tourRestart() {
  write({ visto: [] });
  window.dispatchEvent(new Event(TOUR_EVENT));
}
