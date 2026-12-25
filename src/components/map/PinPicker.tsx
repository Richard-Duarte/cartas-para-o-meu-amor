"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import type { LayerGroup, Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatCoords, reverseLookup, type Address } from "@/lib/address";
import { PRECISAO_DO_PINO, localizacaoAtual, type FalhaDeLocal } from "@/lib/localizacao";

type Props = {
  /** Onde o mapa abre (endereço já encontrado ou o pino anterior). */
  start?: { lat: number; lng: number };
  /**
   * Põe o pino direto na localização atual (endereço de saída). No de chegada o mapa só
   * se aproxima: ali o pino é de outra pessoa, e confirmar o próprio endereço seria engano.
   */
  pinHere?: boolean;
  onPick: (address: Address) => void;
  onCancel: () => void;
};

const WORLD = { lat: -14, lng: -50 };

const FALHAS: Record<FalhaDeLocal, string> = {
  negada: "A localização está bloqueada. Libere nas permissões do navegador ou toque no mapa.",
  demorou: "Não achamos você a tempo. Tente de novo ou toque no mapa.",
  indisponivel: "Não conseguimos ver sua localização. Toque no mapa para marcar.",
};

/**
 * Mapa para marcar o destino com um pino: toque/clique move o pino, ou arraste-o.
 * Aceita qualquer ponto do planeta (inclusive no meio do oceano). Ao confirmar,
 * o endereço é preenchido por geocodificação reversa.
 */
export function PinPicker({ start, pinHere = false, onPick, onCancel }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const [pos, setPos] = useState(start ?? null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");
  const placeRef = useRef<((lat: number, lng: number) => void) | null>(null);
  const hereRef = useRef<LayerGroup | null>(null);
  /** A pessoa já mexeu no mapa: a localização que chegar depois não tira o lugar dela. */
  const touched = useRef(false);

  async function locate(asked: boolean) {
    if (asked) touched.current = false;
    setLocating(true);
    setNote("");
    const r = await localizacaoAtual();
    const map = mapRef.current;
    if (!map) return;
    setLocating(false);
    if ("falha" in r) {
      setNote(FALHAS[r.falha]);
      return;
    }
    const L = await import("leaflet").then((mod) => (mod as { default?: typeof import("leaflet") }).default ?? mod);
    if (mapRef.current !== map) return;
    const at: [number, number] = [r.lat, r.lng];
    hereRef.current?.remove();
    hereRef.current = L.layerGroup([
      L.circle(at, { radius: r.precisao, stroke: false, fillColor: "#2f7de1", fillOpacity: 0.14, interactive: false }),
      L.circleMarker(at, { radius: 7, color: "#fff", weight: 3, fillColor: "#2f7de1", fillOpacity: 1, interactive: false }),
    ]).addTo(map);
    if (touched.current) return;
    const zoom = Math.min(17, map.getBoundsZoom(L.latLng(at).toBounds(Math.max(120, r.precisao * 2))));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) map.setView(at, zoom, { animate: false });
    else map.flyTo(at, zoom, { duration: 1.4 });
    const exact = r.precisao <= PRECISAO_DO_PINO;
    if ((pinHere || asked) && exact) {
      placeRef.current?.(r.lat, r.lng);
      setNote("Você está aqui. Arraste o pino se precisar.");
    } else setNote(exact ? "Você está no ponto azul. Toque no ponto certo." : "Esta é a sua região. Toque no ponto certo.");
  }

  useEffect(() => {
    let dead = false;
    void import("leaflet").then((mod) => {
      const L = (mod as { default?: typeof import("leaflet") }).default ?? (mod as typeof import("leaflet"));
      if (dead || !boxRef.current || mapRef.current) return;
      const center = start ?? WORLD;
      const map = L.map(boxRef.current, { worldCopyJump: true }).setView(
        [center.lat, center.lng],
        start ? 15 : 3,
      );
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, attribution: "Tiles © Esri" },
      ).addTo(map);
      const icon = L.divIcon({ className: "pin-picker-icon", html: "📍", iconSize: [32, 32], iconAnchor: [16, 30] });
      const place = (lat: number, lng: number) => {
        const p = { lat, lng: ((((lng + 180) % 360) + 360) % 360) - 180 };
        if (!markerRef.current) {
          markerRef.current = L.marker([lat, lng], { draggable: true, icon }).addTo(map);
          markerRef.current.on("dragend", () => {
            const ll = markerRef.current!.getLatLng();
            touched.current = true;
            setNote("");
            place(ll.lat, ll.lng);
          });
        } else markerRef.current.setLatLng([lat, lng]);
        setPos(p);
      };
      placeRef.current = place;
      if (start) place(start.lat, start.lng);
      const touch = () => {
        touched.current = true;
      };
      map.on("click", (e) => {
        touch();
        setNote("");
        place(e.latlng.lat, e.latlng.lng);
      });
      map.on("dragstart", touch);
      mapRef.current = map;
      // Sem endereço ainda: abre já perto de quem está marcando.
      if (!start) void locate(false);
      window.setTimeout(() => map.invalidateSize(), 50);
    });
    return () => {
      dead = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      placeRef.current = null;
      hereRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function confirm() {
    if (!pos || busy) return;
    setBusy(true);
    try {
      onPick(await reverseLookup(pos.lat, pos.lng));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pin-picker" role="group" aria-label="Marcar no mapa">
      <p className="addr-hint">Toque no mapa para colocar o pino (ou arraste-o). Vale qualquer lugar, até o meio do oceano.</p>
      <div ref={boxRef} className="pin-picker-map" style={{ height: 280, borderRadius: 12, overflow: "hidden" }} />
      <button type="button" className="addr-fav-btn pin-picker-here" disabled={locating} onClick={() => void locate(true)}>
        <LocateFixed size={16} aria-hidden="true" />
        {locating ? "Procurando você…" : "Usar minha localização atual"}
      </button>
      {note ? (
        <p className="addr-status" role="status">
          {note}
        </p>
      ) : null}
      <p className="addr-status" aria-live="polite">
        {pos ? `Pino em ${formatCoords(pos.lat, pos.lng)}` : "Nenhum pino ainda"}
      </p>
      <div className="addr-fav">
        <button type="button" className="addr-fav-btn" onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="addr-fav-btn is-save" disabled={!pos || busy} onClick={() => void confirm()}>
          {busy ? "Buscando endereço…" : "Usar este ponto"}
        </button>
      </div>
    </div>
  );
}
