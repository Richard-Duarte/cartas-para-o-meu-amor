import { useEffect, useRef } from "react";
import type { Montagem } from "@/lib/midia";
import type { Fotos } from "@/lib/montagem/acervo";
import { ESTILOS } from "@/lib/montagem/estilos";
import { carregaFontes } from "@/lib/montagem/letras";
import { pinta, quadroDeCapa, roteiro } from "@/lib/montagem/pinta";
import type { Acervo, Foto } from "@/lib/montagem/quadro";
import { toque } from "@/lib/toque";
import { cn } from "@/lib/utils";
import { semMovimento } from "./useVideo";

type Props = { montagem: Montagem; fotos: Fotos | null; onEstilo: (id: string) => void };

/** Cada estilo já com as fotos da pessoa, se mexendo. */
export function Estilos({ montagem, fotos, onEstilo }: Props) {
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cheio = fotos?.acervo(montagem);
    if (!cheio) return;
    // Aqui tudo é pequeno: as miniaturas das fotos bastam.
    const mini: Foto[] = cheio.fotos.map((f) => ({ ...f, img: null }));
    const cartas = [...(lista.current?.querySelectorAll<HTMLCanvasElement>("canvas") ?? [])].map((c, i) => {
      const m = { ...montagem, estilo: ESTILOS[i].id };
      c.width = 192;
      c.height = 342;
      const r = roteiro(m);
      return { c, g: c.getContext("2d"), m, acervo: { fotos: mini, cofre: null } as Acervo, de: 0, ate: r.cenas[Math.min(3, r.cenas.length - 1)].de - 1, capa: quadroDeCapa(m), visivel: true, letras: false };
    });
    const vigia = new IntersectionObserver((es) => {
      for (const e of es) {
        const k = cartas.find((x) => x.c === e.target);
        if (k) k.visivel = e.isIntersecting;
      }
    });
    const calma = semMovimento();
    const desenha = (k: (typeof cartas)[number], t: number) => k.g && pinta(k.g, k.m, k.acervo, t, { W: k.c.width, H: k.c.height, calma });
    let quadro = 0;
    let ultimo = 0;
    const zero = performance.now();
    const anda = (agora: number) => {
      quadro = requestAnimationFrame(anda);
      // 15 por segundo bastam no tamanho de um selo.
      if (agora - ultimo < 66 || document.hidden) return;
      ultimo = agora;
      for (const k of cartas) if (k.visivel && k.letras) desenha(k, (k.capa + (agora - zero) / 1000) % k.ate);
    };
    let vivo = true;
    cartas.forEach((k, i) => {
      vigia.observe(k.c);
      void carregaFontes(ESTILOS[i].fontes).then(() => {
        if (!vivo) return;
        k.letras = true;
        desenha(k, k.capa);
      });
    });
    if (!calma) quadro = requestAnimationFrame(anda);
    return () => {
      vivo = false;
      cancelAnimationFrame(quadro);
      vigia.disconnect();
      for (const k of cartas) k.acervo.cofre?.esvazia();
    };
    // O estilo escolhido não muda as miniaturas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [montagem.fotos, montagem.titulo, montagem.ritmo, fotos]);

  return (
    <div className="me-estilos" ref={lista} role="radiogroup" aria-label="Estilo do vídeo">
      {ESTILOS.map((e) => (
        <button
          key={e.id}
          type="button"
          role="radio"
          aria-checked={montagem.estilo === e.id}
          className={cn("me-estilo", montagem.estilo === e.id && "is-on")}
          onClick={() => {
            toque();
            onEstilo(e.id);
          }}
        >
          <canvas aria-hidden="true" />
          <b>{e.nome}</b>
          <span>{e.frase}</span>
        </button>
      ))}
    </div>
  );
}
