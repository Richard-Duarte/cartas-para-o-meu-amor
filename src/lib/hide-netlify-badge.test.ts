import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesNetlifyBadge } from "./hide-netlify-badge.ts";

describe("hide netlify badge (web + mobile)", () => {
  it("reconhece o selo fixo Powered by Netlify", () => {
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

  it("reconhece o container fixo com o link dentro", () => {
    assert.equal(
      matchesNetlifyBadge({
        href: "https://www.netlify.com",
        text: "Powered by Netlify",
        position: "static",
        parentPosition: "fixed",
        parentChildCount: 1,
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
