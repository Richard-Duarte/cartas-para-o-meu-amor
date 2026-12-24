import { DESIGNS, replaceDesigns, type Design } from "./designs";
import { setAnonymousFee, setScheduleFee } from "./delivery";
import { FLIES, MESSENGERS, replaceMessengers, type Messenger } from "./messengers";
import { setExtraPrices } from "./envelopes";
import { listCatalog } from "./server/shop";

export async function bootCatalog() {
  try {
    const data = await listCatalog();
    const templates: Design[] = data.templates.map((t, i) => ({
      id: t.id,
      name: t.name,
      tagline: t.tagline,
      src: t.src,
      tilt: DESIGNS.find((d) => d.id === t.id)?.tilt ?? (i % 2 ? 2.2 : -2.2),
      paid: t.paid,
      priceBrl: Number(t.price_brl) || 0,
      ink: t.ink === "light" ? "light" : "dark",
      fontFamily: t.font_family,
    }));
    const seed = new Map(MESSENGERS.map((m) => [m.id, m]));
    const messengers: Messenger[] = data.messengers.map((m) => ({
      id: m.id,
      name: m.name,
      tagline: m.tagline,
      flavor: m.flavor,
      speedKmh: Number(m.speed_kmh),
      basePriceBrl: Number(m.price_brl) || 0,
      token: m.token,
      arrival: seed.get(m.id)?.arrival ?? "land-flap",
      arrivalCopy: seed.get(m.id)?.arrivalCopy ?? "",
      etaHint: seed.get(m.id)?.etaHint ?? "",
      photoSrc: m.photo_src || undefined,
      previewSrc: m.preview_src || undefined,
      mapSrc: m.map_src || undefined,
      arriveSrc: m.arrive_src || undefined,
      mode: FLIES[m.id] === false ? "terra" : FLIES[m.id] === true ? "ar" : undefined,
    }));
    replaceDesigns(templates);
    replaceMessengers(messengers);
    if (typeof data.anonymousFee === "number") setAnonymousFee(data.anonymousFee);
    if (typeof data.scheduleFee === "number") setScheduleFee(data.scheduleFee);
    setExtraPrices(data.extraPrices);
  } catch {
    /* seed in client modules remains */
  }
}
