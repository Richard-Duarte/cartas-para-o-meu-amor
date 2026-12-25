import type { Som } from "@/lib/midia";
import type { OpcoesTocador, Tocador } from "./tocador";

/** Player do YouTube no mesmo formato dos outros sons. */
export async function tocadorYouTube(_som: Som, _op: OpcoesTocador): Promise<Tocador> {
  throw new Error("ainda não");
}
