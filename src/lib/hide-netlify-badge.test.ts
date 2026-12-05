import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesNetlifyBadge } from "./hide-netlify-badge.ts";

describe("hide netlify badge (web + mobile)", () => {
  it("reconhece o iframe oficial #nl-badge-frame do HUD", () => {
    assert.equal(
      matchesNetlifyBadge({
        id: "nl-badge-frame",
        title: "Powered by Netlify",
        hasSrcDoc: true,
        isIframe: true,
        position: "fixed",
      }),
      true,
    );
  });

  it("reconhece iframe só pelo title Powered by Netlify", () => {
    assert.equal(
      matchesNetlifyBadge({
        id: "",
        title: "Powered by Netlify",
        hasSrcDoc: true,
        isIframe: true,
      }),
      true,
    );
  });

  it("reconhece o selo fixo Powered by Netlify (link)", () => {
    assert.equal(
      matchesNetlifyBadge({
        href: "https://www.netlify.com/?utm_source=badge",
        text: "Powered by Netlify",
        position: "fixed",
        isAnchor: true,
      }),
      true,
    );
  });

  it("não esconde link comum de rodapé sem posição fixa", () => {
    assert.equal(
      matchesNetlifyBadge({
        href: "https://www.netlify.com",
        text: "Netlify",
        position: "static",
        parentPosition: "static",
        parentChildCount: 8,
        isAnchor: true,
      }),
      false,
    );
  });
});
