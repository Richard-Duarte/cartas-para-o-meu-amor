import type { ImgHTMLAttributes } from "react";
import { fotoDoSrc } from "@/lib/midia";
import { useMidia } from "@/lib/midia-local";

/** Adesivo ou foto da folha. Foto da pessoa vem por id (`midia:`); o resto é endereço comum. */
export function FotoDaCarta({ src, alt = "", ...props }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const id = fotoDoSrc(src);
  const { url } = useMidia(id);
  return <img {...props} alt={alt} data-midia={id} src={id ? url : src} />;
}
