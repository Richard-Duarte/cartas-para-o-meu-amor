import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const stylesPath = join(dirname(fileURLToPath(import.meta.url)), "../styles.css");
const css = readFileSync(stylesPath, "utf8");

describe("netlify badge overlay fix", () => {
  it("esconde o badge Powered by Netlify no CSS", () => {
    assert.match(css, /Powered by Netlify/i);
    assert.match(css, /#netlify-badge/);
    assert.match(css, /\[class\*="netlify-badge"/i);
    assert.match(css, /display:\s*none\s*!important/);
  });

  it("sobe o chrome mobile acima do badge", () => {
    assert.match(
      css,
      /\.home-sticky-cta[\s\S]*?z-index:\s*2147483000/,
    );
    assert.match(
      css,
      /\.app-actionbar[\s\S]*?z-index:\s*2147483000/,
    );
    assert.match(
      css,
      /\.canva-tabbar[\s\S]*?z-index:\s*2147483000/,
    );
  });
});
