import type { Carrossel as Dados } from "@/lib/pages";
import { useMidia } from "@/lib/midia-local";

type Props = { carrossel: Dados; /** No editor: anda, mas o toque é da caixa. */ editando?: boolean };

export default function Carrossel({ carrossel }: Props) {
  const { url } = useMidia(carrossel.fotos[0]?.id);
  return url ? <img src={url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 12 }} /> : null;
}
