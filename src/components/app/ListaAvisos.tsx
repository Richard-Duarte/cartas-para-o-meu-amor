import { useNavigate } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import { haQuanto, marcarLido } from "@/components/app/avisos";
import { noticeKindLabel, noticeLetterTarget, type NoticeItem } from "@/lib/notice-action";
import { cn } from "@/lib/utils";

/** Linhas de aviso, iguais no sininho e na tela de avisos. */
export function ListaAvisos({ itens, aoAbrir }: { itens: NoticeItem[]; aoAbrir?: () => void }) {
  const navigate = useNavigate();
  function abrir(item: NoticeItem) {
    if (!item.readAt) marcarLido(item.id);
    const letterId = noticeLetterTarget(item.kind, item.letterId);
    if (!letterId) return;
    aoAbrir?.();
    void navigate({ to: "/acompanhar/$letterId", params: { letterId } });
  }
  return itens.map((item, i) => {
    const vai = Boolean(noticeLetterTarget(item.kind, item.letterId));
    return (
      <button
        key={item.id}
        type="button"
        className={cn("notice-item", item.readAt && "is-read", vai && "is-link")}
        style={{ "--i": Math.min(i, 6) } as CSSProperties}
        onClick={() => abrir(item)}
      >
        <span className="notice-kicker">
          {noticeKindLabel(item.kind)}
          <time>{haQuanto(item.createdAt)}</time>
        </span>
        <strong>{item.title}</strong>
        {item.body ? <span className="notice-body">{item.body}</span> : null}
        {vai ? <span className="notice-go">Abrir a carta</span> : null}
      </button>
    );
  });
}
