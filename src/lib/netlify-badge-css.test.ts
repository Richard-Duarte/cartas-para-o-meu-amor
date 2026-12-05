import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(root, "../styles.css"), "utf8");
const rootTsx = readFileSync(join(root, "../routes/__root.tsx"), "utf8");

describe("netlify badge overlay fix", () => {
  it("esconde o iframe #nl-badge-frame no CSS", () => {
    assert.match(css, /#nl-badge-frame/);
    assert.match(css, /iframe\[title\*="Powered by Netlify"/i);
    assert.match(css, /display:\s*none\s*!important/);
  });

  it("instala hide cedo no head e no Boot", () => {
    assert.match(rootTsx, /hideNetlifyBadge/);
    assert.match(rootTsx, /nl-badge-frame/);
    assert.match(rootTsx, /styles:\s*\[/);
    assert.match(rootTsx, /scripts:\s*\[/);
  });

  it("não altera z-index do chrome mobile só por causa do badge", () => {
    assert.doesNotMatch(
      css,
      /\.home-sticky-cta[\s\S]{0,200}z-index:\s*2147483000/,
    );
  });
});
