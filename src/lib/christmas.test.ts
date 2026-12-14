import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  CHRISTMAS_COPY,
  CHRISTMAS_THEME_END,
  CHRISTMAS_THEME_START,
  christmasHtmlClass,
  christmasOverrideFrom,
  isChristmasTheme,
} from "./christmas.ts";

const root = dirname(fileURLToPath(import.meta.url));

describe("janela do tema de Natal", () => {
  it("fica desligado um instante antes de 14/12/2026 em Brasília", () => {
    assert.equal(isChristmasTheme(new Date("2026-12-13T23:59:59.999-03:00"), null), false);
  });

  it("liga em 14/12/2026 00:00, no Natal, e ainda em 06/01/2027 23:59", () => {
    assert.equal(isChristmasTheme(new Date(CHRISTMAS_THEME_START), null), true);
    assert.equal(isChristmasTheme(new Date("2026-12-16T12:00:00-03:00"), null), true);
    assert.equal(isChristmasTheme(new Date("2026-12-25T18:00:00-03:00"), null), true);
    assert.equal(isChristmasTheme(new Date(CHRISTMAS_THEME_END), null), true);
  });

  it("desliga em 07/01/2027 00:00 em Brasília", () => {
    assert.equal(isChristmasTheme(new Date("2027-01-07T00:00:00.000-03:00"), null), false);
  });

  it("a classe do html some junto com o tema", () => {
    assert.equal(christmasHtmlClass(new Date(CHRISTMAS_THEME_START), null), "theme-christmas");
    assert.equal(christmasHtmlClass(new Date("2027-01-07T00:00:00.000-03:00"), null), "");
    assert.equal(christmasHtmlClass(new Date("2026-12-25T12:00:00-03:00"), "off"), "");
  });

  it("on e off ignoram a data", () => {
    const after = new Date("2027-02-01T12:00:00-03:00");
    const during = new Date("2026-12-25T12:00:00-03:00");
    assert.equal(isChristmasTheme(after, "on"), true);
    assert.equal(isChristmasTheme(during, "off"), false);
    assert.equal(christmasOverrideFrom("on"), "on");
    assert.equal(christmasOverrideFrom("off"), "off");
    assert.equal(christmasOverrideFrom("maybe"), null);
    assert.equal(christmasOverrideFrom(undefined), null);
  });
});

describe("texto de Natal", () => {
  it("usa a frase da campanha e não promete chegada em 24 ou 25/12", () => {
    assert.equal(CHRISTMAS_COPY.headline, "Neste Natal, dê uma carta que fica pra sempre");
    const blob = `${CHRISTMAS_COPY.headline} ${CHRISTMAS_COPY.detail} ${CHRISTMAS_COPY.coupon} ${CHRISTMAS_COPY.cta}`;
    assert.match(CHRISTMAS_COPY.detail, /dia e a hora/);
    assert.match(CHRISTMAS_COPY.coupon, /AMOR/);
    assert.doesNotMatch(blob, /24\/12|25\/12|dia 24|dia 25|24 de dezembro|25 de dezembro/i);
  });
});

describe("neve e movimento", () => {
  const css = readFileSync(join(root, "../styles.css"), "utf8");

  it("a neve some com prefers-reduced-motion e só anima transform", () => {
    const reducedAt = css.lastIndexOf("@media (prefers-reduced-motion: reduce)");
    assert.ok(reducedAt >= 0);
    const reduced = css.slice(reducedAt);
    assert.match(reduced, /\.xmas-snow\s*\{[^}]*display:\s*none/);
    const fall = css.match(/@keyframes xmas-fall\s*\{[\s\S]*?\n\}/);
    assert.ok(fall, "falta @keyframes xmas-fall");
    assert.match(fall[0], /transform:/);
    assert.doesNotMatch(fall[0], /\b(left|top|width|height)\s*:/);
  });
});
