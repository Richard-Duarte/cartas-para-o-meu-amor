import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { dateBoundError } from "./dates.ts";
import {
  arrivalNoticeAt,
  arrivalOpenState,
  latestDay,
  parseArriveOn,
  planArrival,
  scheduleMaxDay,
  scheduleMinDay,
  scheduledArrivalError,
  SCHEDULE_FEE_BRL,
} from "./delivery.ts";
import { NOTICE_BATCH } from "./notice-batch.ts";
import { oceanName } from "./address.ts";

const from = { lat: -23.55, lng: -46.63 };
const to = { lat: -22.9, lng: -43.2 };
const now = new Date("2026-10-29T12:00:00Z");

test("parseArriveOn aceita dia e dia+hora", () => {
  assert.deepEqual(parseArriveOn("2026-11-02"), { day: "2026-11-02", time: null });
  assert.deepEqual(parseArriveOn("2026-11-02T07:30"), { day: "2026-11-02", time: { h: 7, m: 30 } });
  assert.equal(parseArriveOn("2026-11-02T25:00"), null);
  assert.equal(parseArriveOn("amanhã"), null);
});

test("dia+hora chega no horário exato (BRT)", () => {
  const p = planArrival({ messengerId: "pigeon", from, to, now, arriveOn: "2026-11-05T07:30" });
  assert.equal(p.fits, true);
  assert.equal(p.arriveAt.toISOString(), "2026-11-05T10:30:00.000Z");
});

test("horário futuro curto é honrado (mensageiro sai agora e acelera)", () => {
  const p = planArrival({ messengerId: "pigeon", from, to, now, arriveOn: "2026-10-29T09:30" });
  assert.equal(p.fits, true);
  assert.equal(p.arriveAt.toISOString(), "2026-10-29T12:30:00.000Z");
  assert.equal(p.departAt.toISOString(), now.toISOString());
});

test("horário que já passou não serve", () => {
  const p = planArrival({ messengerId: "pigeon", from, to, now, arriveOn: "2026-10-29T08:00" });
  assert.equal(p.fits, false);
});

test("só o dia mantém o comportamento antigo (18h)", () => {
  const p = planArrival({ messengerId: "pigeon", from, to, now, arriveOn: "2026-11-05" });
  assert.equal(p.arriveAt.toISOString(), "2026-11-05T21:00:00.000Z");
});

test("rota curta em São Paulo agenda 24/12/2026 às 20:00 e 25/12", () => {
  const now = new Date("2026-12-14T15:00:00.000Z");
  const from = { lat: -23.55052, lng: -46.633308 };
  const to = { lat: -23.561414, lng: -46.655881 };
  const oldCap = latestDay(from, to, now);
  assert.ok(oldCap < "2026-12-24", `latestDay=${oldCap} era o teto que escondia o Natal`);
  const bounds = { min: scheduleMinDay(now), max: scheduleMaxDay(now) };
  assert.ok(bounds.max >= "2027-01-31");
  assert.equal(dateBoundError("2026-12-24", bounds), "");
  assert.equal(dateBoundError("2026-12-25", bounds), "");
  assert.equal(dateBoundError("2027-01-31", bounds), "");
  assert.match(dateBoundError("2027-02-01", bounds), /^Até /);
  assert.equal(scheduledArrivalError("2026-12-24T20:00", now), null);
  assert.equal(scheduledArrivalError("2026-12-25", now), null);
  assert.equal(scheduledArrivalError("2027-02-01T10:00", now)?.startsWith("Escolha uma data até"), true);
  const later = new Date("2026-12-24T23:30:00.000Z");
  assert.equal(scheduledArrivalError("2026-12-24T20:00", later), "Esse horário já passou.");
  assert.equal(scheduledArrivalError("2026-12-24T20:00", later, { allowPast: true }), null);

  const plan = planArrival({ messengerId: "pigeon", from, to, now, arriveOn: "2026-12-24T20:00" });
  assert.equal(plan.fits, true);
  assert.equal(plan.arriveAt.toISOString(), "2026-12-24T23:00:00.000Z");
  assert.ok(plan.departAt.getTime() > now.getTime());
  assert.ok(plan.departAt.getTime() < plan.arriveAt.getTime());

  const before = arrivalOpenState(now.getTime(), plan.departAt.getTime(), plan.arriveAt.getTime());
  assert.equal(before.arrived, false);
  assert.equal(before.waiting, true);
  const almost = arrivalOpenState(plan.arriveAt.getTime() - 1000, plan.departAt.getTime(), plan.arriveAt.getTime());
  assert.equal(almost.arrived, false);
  const open = arrivalOpenState(plan.arriveAt.getTime(), plan.departAt.getTime(), plan.arriveAt.getTime());
  assert.equal(open.arrived, true);

  const notice = arrivalNoticeAt(now, plan.departAt, plan.arriveAt);
  assert.ok(notice);
  const cron = new Date("2026-12-24T15:00:00.000Z");
  assert.ok(notice.getTime() <= cron.getTime());
  assert.ok(notice.getTime() < plan.arriveAt.getTime());

  const christmasDay = planArrival({ messengerId: "pigeon", from, to, now, arriveOn: "2026-12-25" });
  assert.equal(christmasDay.fits, true);
  assert.equal(christmasDay.arriveAt.toISOString(), "2026-12-25T21:00:00.000Z");
});

test("o campo de data e a escolha de envio usam a mesma janela, não o latestDay", () => {
  const choices = readFileSync(new URL("../components/letters/DeliveryChoices.tsx", import.meta.url), "utf8");
  const input = readFileSync(new URL("../components/ui/DateInputBr.tsx", import.meta.url), "utf8");
  assert.match(choices, /scheduleMaxDay\(now\)/);
  assert.match(choices, /scheduleMinDay\(now\)/);
  assert.match(choices, /scheduledArrivalError/);
  assert.doesNotMatch(choices, /latestDay\(/);
  assert.match(input, /dateBoundError/);
});

test("aviso de chegada cabe num pico de Natal e o cron horário inclui as 12h BRT", () => {
  assert.equal(NOTICE_BATCH, 40);
  assert.ok(NOTICE_BATCH >= 24);
  const notices = readFileSync(new URL("./server/notices.ts", import.meta.url), "utf8");
  const shop = readFileSync(new URL("./server/shop.ts", import.meta.url), "utf8");
  const cron = readFileSync(new URL("../../netlify/functions/cron-notices.mts", import.meta.url), "utf8");
  assert.match(notices, /NOTICE_BATCH/);
  assert.doesNotMatch(notices, /limit 3/);
  assert.match(shop, /export const pingVisit/);
  assert.match(shop, /dispatchDueNotices\(\)/);
  assert.match(shop, /arrivalNoticeAt/);
  assert.match(cron, /schedule:\s*"0 \* \* \* \*"/);
});

test("taxa de agendar continua R$ 9,90", () => {
  assert.equal(SCHEDULE_FEE_BRL, 9.9);
});

test("oceanos", () => {
  assert.equal(oceanName(0, -160), "Oceano Pacífico");
  assert.equal(oceanName(-20, -20), "Oceano Atlântico");
  assert.equal(oceanName(-20, 80), "Oceano Índico");
});
