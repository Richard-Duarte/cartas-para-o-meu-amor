/** Localização atual do aparelho, só quando a pessoa pede para marcar no mapa. Nada é guardado aqui. */
export type FalhaDeLocal = "negada" | "demorou" | "indisponivel";
export type LocalAtual = { lat: number; lng: number; /** raio de erro, em metros */ precisao: number } | { falha: FalhaDeLocal };

/** Acima deste erro (metros) o ponto é só a região: aproxima o mapa, mas não põe o pino. */
export const PRECISAO_DO_PINO = 300;

export async function localizacaoAtual(
  geo: Pick<Geolocation, "getCurrentPosition"> | undefined = typeof navigator === "undefined" ? undefined : navigator.geolocation,
): Promise<LocalAtual> {
  if (!geo) return { falha: "indisponivel" };
  const pedir = (options: PositionOptions) =>
    new Promise<LocalAtual>((resolve) =>
      geo.getCurrentPosition(
        ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, precisao: coords.accuracy }),
        (e) => resolve({ falha: e.code === 1 ? "negada" : e.code === 3 ? "demorou" : "indisponivel" }),
        options,
      ),
    );
  const fina = await pedir({ enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 });
  // GPS sem sinal (dentro de casa, computador): tenta de novo pela rede.
  if ("falha" in fina && fina.falha !== "negada") return pedir({ enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 });
  return fina;
}
