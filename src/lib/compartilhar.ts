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
