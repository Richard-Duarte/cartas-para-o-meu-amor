import { useSyncExternalStore } from "react";

const nunca = () => () => undefined;

/** false no HTML do servidor e na primeira pintura: a sessão pode chegar antes de a página acordar. */
export const useMontou = () => useSyncExternalStore(nunca, () => true, () => false);
