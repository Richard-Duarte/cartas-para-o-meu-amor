"use client";

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { formatMoney } from "@/lib/cart";
import { SECOND_SEND_CODE } from "@/lib/coupon-rules";
import { getScheduleFee } from "@/lib/delivery";
import { DESIGNS } from "@/lib/designs";
import { estimateDelivery, getCity, getMessenger, maxSpeedLabel, MESSENGERS } from "@/lib/messengers";

export type IdCapitulo =
  | "inicio" | "plane" | "pigeon" | "stork" | "swan" | "terra"
  | "horse" | "donkey" | "dog" | "cat" | "turtle" | "fim";

const seloSrc = (id: string) => `/messengers/selo/${id}.webp`;

/** "25 min", "4 h 30", "3 dias": curto, como se fala. */
export function esperaCurta(hours: number) {
  const min = Math.round(hours * 60);
  if (min < 60) return `${Math.max(5, Math.round(min / 5) * 5)} min`;
  if (hours < 24) {
    const h = Math.floor(min / 60);
    const m = Math.round((min % 60) / 10) * 10;
    return m === 60 ? `${h + 1} h` : m ? `${h} h ${m}` : `${h} h`;
  }
  const d = Math.round((hours / 24) * 2) / 2;
  return `${d.toLocaleString("pt-BR")} ${d >= 2 ? "dias" : "dia"}`;
}

/** Selo de correio do mensageiro: retrato, nome, velocidade e preço. */
export function Selo({ id }: { id: string }) {
  const m = getMessenger(id);
  return (
    <div className="selo">
      <div className="selo-papel">
        <img src={seloSrc(id)} alt="" width={232} height={232} loading="lazy" decoding="async" />
        <p className="selo-nome">{m.name}</p>
        <p className="selo-dados">
          {maxSpeedLabel(id)}
          <b>{formatMoney(m.basePriceBrl)}</b>
        </p>
      </div>
      <svg className="selo-carimbo" viewBox="0 0 120 60" aria-hidden="true">
        <circle cx="30" cy="30" r="25" />
        <circle cx="30" cy="30" r="19" />
        <path d="M30 37c-8-6-10-9-10-12.5a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 3.5-2 6.500-10 12.500z" />
        <path d="M58 16q8-5 15 0t15 0 15 0 15 0M58 26q8-5 15 0t15 0 15 0 15 0M58 36q8-5 15 0t15 0 15 0 15 0M58 46q8-5 15 0t15 0 15 0 15 0" />
      </svg>
    </div>
  );
}

function Escrita() {
  return (
    <div className="mini-carta" aria-hidden="true">
      <p>Lembra da chuva naquele dia?</p>
      <p>Eu lembro do seu riso.</p>
      <img src="/stickers/heart-double.svg" alt="" className="mini-adesivo a" loading="lazy" />
      <img src="/stickers/daisy.svg" alt="" className="mini-adesivo b" loading="lazy" />
      <img src="/stickers/camera.svg" alt="" className="mini-adesivo c" loading="lazy" />
    </div>
  );
}

function Fila({ irPara }: { irPara: (id: IdCapitulo) => void }) {
  return (
    <ul className="fila">
      {MESSENGERS.map((m) => (
        <li key={m.id}>
          <button type="button" onClick={() => irPara(m.id as IdCapitulo)} aria-label={`Ver ${m.name} na viagem`}>
            <img src={seloSrc(m.token || m.id)} alt="" width={64} height={64} loading="lazy" />
            <span>{m.name.split(/[- ]/)[0]}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Esperas() {
  const from = getCity("sp").geo;
  const to = getCity("rj").geo;
  const linhas = MESSENGERS.map((m) => ({ m, h: estimateDelivery({ messengerId: m.id, from, to }).hours })).sort((a, b) => a.h - b.h);
  const min = Math.log(linhas[0].h);
  const max = Math.log(linhas[linhas.length - 1].h);
  return (
    <ul className="esperas">
      {linhas.map(({ m, h }) => (
        <li key={m.id}>
          <span className="esperas-nome">{m.name.split(/[- ]/)[0]}</span>
          <span className="esperas-fio" aria-hidden="true">
            <i style={{ width: `${8 + (92 * (Math.log(h) - min)) / (max - min || 1)}%` }} />
          </span>
          <span className="esperas-tempo">{esperaCurta(h)}</span>
        </li>
      ))}
    </ul>
  );
}

function MiniMapa() {
  return (
    <svg className="mini-mapa" viewBox="0 0 320 112" aria-hidden="true">
      <path className="mm-agua" d="M0 78c46-16 74 12 118 4s58-30 104-20 66 18 98 6v44H0z" />
      <path className="mm-rua" d="M-4 40l96 14 62-34 78 30 96-18M70-4l22 58-10 62M154 20l18 96M232 50l22-58" />
      <path className="mm-rota" d="M34 84C82 26 126 92 168 56s70-34 116-26" />
      <path className="mm-feita" pathLength={100} d="M34 84C82 26 126 92 168 56s70-34 116-26" />
      <circle className="mm-de" cx="34" cy="84" r="5" />
      <path className="mm-para" d="M284 32c-9-7-12-10-12-15a6 6 0 0 1 12-1.5 6 6 0 0 1 12 1.5c0 5-3 8-12 15z" />
      <image href={seloSrc("swan")} x="146" y="22" width="44" height="44" />
    </svg>
  );
}

function Folhinha() {
  return (
    <div className="folhinha" aria-hidden="true">
      <p>junho</p>
      <b>12</b>
      <span>às 19:30</span>
    </div>
  );
}

function VaralMini() {
  return (
    <div className="varal-mini" aria-hidden="true">
      {DESIGNS.slice(0, 5).map((d) => (
        <img key={d.id} src={d.src} alt="" loading="lazy" style={{ rotate: `${d.tilt}deg` }} />
      ))}
    </div>
  );
}

export type Bilhete = { titulo: string; texto: ReactNode; extra?: ReactNode; selo?: string };

export function bilhete(id: IdCapitulo, irPara: (id: IdCapitulo) => void): Bilhete {
  const gratis = DESIGNS.filter((d) => !d.paid).length;
  const barato = Math.min(...MESSENGERS.map((m) => m.basePriceBrl));
  switch (id) {
    case "plane":
      return { selo: id, titulo: "Comece pelo que você sente", texto: "Escreva, cole adesivos, ponha uma foto de vocês. A folha inteira é sua.", extra: <Escrita /> };
    case "pigeon":
      return { selo: id, titulo: "Escolha quem leva", texto: `São ${MESSENGERS.length === 9 ? "nove" : MESSENGERS.length} mensageiros, cada um com o seu ritmo e o seu preço. Toque em um para encontrá-lo.`, extra: <Fila irPara={irPara} /> };
    case "stork":
      return { selo: id, titulo: `A mesma carta, ${MESSENGERS.length === 9 ? "nove" : MESSENGERS.length} esperas`, texto: "De São Paulo ao Rio de Janeiro, em linha reta, no ritmo real de cada bicho.", extra: <Esperas /> };
    case "swan":
      return {
        selo: id,
        titulo: "Quem você ama acompanha no mapa",
        texto: "Basta abrir o link para ver onde a carta está. Não precisa criar conta.",
        extra: (
          <>
            <MiniMapa />
            <a className="bilhete-link" href="/acompanhar/demo?mensageiro=swan">Ver uma carta a caminho</a>
          </>
        ),
      };
    case "horse":
      return {
        selo: id,
        titulo: "Cada chegada é uma cena",
        texto: "O cavalo empina. O gato salta. A tartaruga estica o pescoço. Quem estiver com o link aberto vê a entrega acontecer.",
        extra: <a className="bilhete-link" href="/acompanhar/demo?mensageiro=horse&chegou=1&assistir=1">Assistir a uma chegada</a>,
      };
    case "donkey":
      return { selo: id, titulo: "A resposta também viaja", texto: "Quem recebeu pode escrever de volta e escolher o próprio mensageiro. Aí é a sua vez de esperar." };
    case "dog":
      return { selo: id, titulo: "Marque o dia e a hora", texto: `Aniversário, bodas, uma terça qualquer. Você escolhe quando a carta chega, por mais ${formatMoney(getScheduleFee())}.`, extra: <Folhinha /> };
    case "cat":
      return { selo: id, titulo: `${DESIGNS.length} papéis no varal`, texto: `${gratis === 5 ? "Cinco" : gratis} são de graça. Os outros custam pouco e mudam o clima da carta.`, extra: <VaralMini /> };
    case "turtle":
      return { selo: id, titulo: `A partir de ${formatMoney(barato)}`, texto: "A tartaruga é a mais lenta e a mais barata. Quem a escolhe quer que a saudade dure." };
    case "fim":
      return {
        titulo: "A sua carta pode sair hoje",
        texto: <>Escreva a primeira. A segunda sai de graça com o cupom <b>{SECOND_SEND_CODE}</b>.</>,
        extra: <Link to="/escrever" className="jornada-botao">Escrever minha carta</Link>,
      };
    default:
      return { titulo: "", texto: "" };
  }
}
