"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { marcarLido, useAvisos } from "@/components/app/avisos";
import { EsqueletoLista } from "@/components/app/Esqueleto";
import { ListaAvisos } from "@/components/app/ListaAvisos";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function usePresence(open: boolean, ms = 340) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), ms);
    return () => window.clearTimeout(timer);
  }, [open, ms]);
  return { mounted, shown };
}

export function NoticeBell({ open, onOpenChange }: Props) {
  const { user } = useCurrentUserState();
  const { itens, pronto, novos: unread } = useAvisos(user?.id);
  const presence = usePresence(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  return (
    <>
      <button
        type="button"
        className={cn("notice-bell", open && "is-open")}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `Notificações, ${unread} sem ler` : "Notificações"}
        onClick={() => onOpenChange(!open)}
      >
        <Bell size={18} />
        {unread > 0 ? <span className="notice-badge">{unread > 9 ? "9+" : unread}</span> : null}
      </button>
      {presence.mounted
        ? createPortal(
            <>
              <button
                type="button"
                className={cn("notice-scrim", presence.shown && "is-in")}
                aria-label="Fechar notificações"
                onClick={() => onOpenChange(false)}
              />
              <div
                className={cn("notice-pop", presence.shown && "is-in")}
                role="dialog"
                aria-label="Notificações"
              >
                <header className="notice-pop-head">
                  <p>Notificações</p>
                  <span>{unread ? `${unread} sem ler` : "Em dia"}</span>
                </header>
                <div className="notice-scroll">
                  {!pronto ? <EsqueletoLista texto="Abrindo os avisos" /> : null}
                  {pronto && itens.length === 0 ? <p className="notice-empty">Nada por aqui ainda.</p> : null}
                  <ListaAvisos itens={itens} aoAbrir={() => onOpenChange(false)} />
                </div>
                <button type="button" className="notice-all" disabled={!unread} onClick={() => marcarLido()}>
                  Marcar todas como lidas
                </button>
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}
