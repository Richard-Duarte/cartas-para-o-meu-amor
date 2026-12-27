/** Mandar um arquivo (imagem ou vídeo) para outro app pela folha de compartilhar do aparelho. */
export function podeCompartilhar(arquivo: File) {
  try {
    return typeof navigator !== "undefined" && typeof navigator.share === "function" && Boolean(navigator.canShare?.({ files: [arquivo] }));
  } catch {
    return false;
  }
}

/**
 * Abre a folha de compartilhar. O iPhone só aceita logo depois do toque: o arquivo precisa estar pronto
 * antes, nunca ser gerado dentro do clique.
 */
export async function compartilhar(arquivo: File, texto?: string): Promise<"enviou" | "cancelou" | "nao-deu"> {
  if (!podeCompartilhar(arquivo)) return "nao-deu";
  try {
    // Instagram e Facebook ignoram ou recusam arquivo com link junto: vai o arquivo e, se houver, o texto.
    await navigator.share({ files: [arquivo], ...(texto ? { text: texto } : {}) });
    return "enviou";
  } catch (err) {
    return (err as DOMException)?.name === "AbortError" ? "cancelou" : "nao-deu";
  }
}

export function baixarArquivo(arquivo: Blob, nome: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(arquivo);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/** Celular ou tablet (o iPad se apresenta como Mac, mas tem tela de toque). */
export const ehCelular = () => /Android|iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Navegador de dentro do Instagram, do Facebook e parecidos: quase nunca deixa baixar nem compartilhar arquivo. */
export const dentroDeApp = () => /Instagram|FBAN|FBAV|FB_IAB|Messenger|TikTok|musical_ly|; wv\)/i.test(navigator.userAgent);

/** Janela de publicar do Facebook com a página inicial do site: nunca com o link de uma carta. */
export const publicarNoFacebook = (site: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(site)}`;

/**
 * Tenta abrir a câmera do Stories. Site não recebe resposta do sistema: se a página continua à vista
 * depois de um tempo, o Instagram não abriu (false) e quem chamou explica o que fazer.
 */
export function abrirInstagram(): Promise<boolean> {
  // O Android abre pelo intent, que volta para esta mesma página se o app não existir.
  const endereco = /Android/.test(navigator.userAgent)
    ? `intent://story-camera/#Intent;scheme=instagram;package=com.instagram.android;S.browser_fallback_url=${encodeURIComponent(location.href)};end`
    : "instagram://story-camera";
  return new Promise((pronto) => {
    const fim = (abriu: boolean) => {
      window.clearTimeout(relogio);
      document.removeEventListener("visibilitychange", saiu);
      window.removeEventListener("pagehide", saiu);
      pronto(abriu);
    };
    const saiu = () => fim(true);
    const relogio = window.setTimeout(() => fim(document.hidden), 1800);
    document.addEventListener("visibilitychange", saiu);
    window.addEventListener("pagehide", saiu);
    location.href = endereco;
  });
}
