import { useEffect, useSyncExternalStore } from "react";
import { quando } from "@/lib/quando";
import type { NoticeItem } from "@/lib/notice-action";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "@/lib/server/notifications";

/** Um só pedido ao servidor para o sininho, a barra de abas e a tela de avisos. */
type Estado = { dono: string; itens: NoticeItem[]; pronto: boolean };
const VAZIO: Estado = { dono: "", itens: [], pronto: false };
let estado = VAZIO;
let olhando = 0;
let relogio = 0;
const ouvintes = new Set<() => void>();

function mudar(novo: Estado) {
  estado = novo;
  ouvintes.forEach((f) => f());
}

function buscar() {
  const dono = estado.dono;
  void listNotifications()
    .then((itens) => dono === estado.dono && mudar({ dono, itens, pronto: true }))
    .catch(() => dono === estado.dono && mudar({ ...estado, pronto: true }));
}

/** Avisos da conta. Sem `dono` (ninguém entrou) nada é pedido. */
export function useAvisos(dono: string | null | undefined) {
  const atual = useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => estado,
    () => VAZIO,
  );
  useEffect(() => {
    if (!dono) return;
    if (estado.dono !== dono) mudar({ ...VAZIO, dono });
    if (olhando++ === 0) {
      buscar();
      relogio = window.setInterval(buscar, 20000);
      window.addEventListener("focus", buscar);
      window.addEventListener("cartas:notices", buscar);
    }
    return () => {
      if (--olhando > 0) return;
      window.clearInterval(relogio);
      window.removeEventListener("focus", buscar);
      window.removeEventListener("cartas:notices", buscar);
    };
  }, [dono]);
  const meus = dono && atual.dono === dono ? atual : VAZIO;
  return { itens: meus.itens, pronto: meus.pronto, novos: meus.itens.filter((i) => !i.readAt).length };
}

/** Marca um aviso (ou todos) na hora e conta ao servidor depois. */
export function marcarLido(id?: string) {
  const agora = new Date().toISOString();
  mudar({ ...estado, itens: estado.itens.map((i) => (i.readAt || (id && i.id !== id) ? i : { ...i, readAt: agora })) });
  void (id ? markNotificationRead({ data: id }) : markAllNotificationsRead()).catch(() => undefined);
}

export function haQuanto(iso: string) {
  const min = Math.round((Date.now() - quando(iso).getTime()) / 60000);
  if (!Number.isFinite(min) || min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} d`;
}
