import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(root, "../styles.css"), "utf8");
const rootTsx = readFileSync(join(root, "../routes/__root.tsx"), "utf8");

describe("netlify badge overlay fix", () => {
  it("esconde o badge Powered by Netlify no CSS (mobile e web)", () => {
    assert.match(css, /mobile e web/i);
    assert.match(css, /#netlify-badge/);
    assert.match(css, /\[class\*="netlify-badge"/i);
    assert.match(css, /a\[href\*="www\.netlify\.com"\]/);
    assert.match(css, /display:\s*none\s*!important/);
  });

  it("instala o hide no Boot da versão web também", () => {
    assert.match(rootTsx, /hideNetlifyBadge/);
    assert.match(rootTsx, /useEffect\(\(\)\s*=>\s*hideNetlifyBadge\(\),\s*\[\]\)/);
  });

  it("não altera z-index do chrome mobile só por causa do badge", () => {
    assert.doesNotMatch(
      css,
      /\.home-sticky-cta[\s\S]{0,200}z-index:\s*2147483000/,
    );
    assert.doesNotMatch(
      css,
      /\.app-actionbar[\s\S]{0,200}z-index:\s*2147483000/,
    );
  });
});
