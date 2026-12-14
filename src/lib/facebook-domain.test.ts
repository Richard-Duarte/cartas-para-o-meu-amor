import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { FACEBOOK_DOMAIN_VERIFICATION, facebookDomainVerificationMeta } from "./facebook-domain.ts";

const root = dirname(fileURLToPath(import.meta.url));

describe("verificação de domínio da Meta", () => {
  it("expõe a meta estática com o código pedido", () => {
    assert.equal(FACEBOOK_DOMAIN_VERIFICATION, "rsqc5wld2w02l6hiwztzfoupk1545j");
    assert.deepEqual(facebookDomainVerificationMeta(), {
      name: "facebook-domain-verification",
      content: "rsqc5wld2w02l6hiwztzfoupk1545j",
    });
  });

  it("entra no head() do documento, não num efeito de cliente", () => {
    const tsx = readFileSync(join(root, "../routes/__root.tsx"), "utf8");
    const headStart = tsx.indexOf("head: () =>");
    const componentStart = tsx.indexOf("component:");
    assert.ok(headStart >= 0 && componentStart > headStart);
    const headBlock = tsx.slice(headStart, componentStart);
    assert.match(headBlock, /facebookDomainVerificationMeta\(\)/);
    const boot = tsx.slice(tsx.indexOf("function Boot"), headStart);
    assert.doesNotMatch(boot, /facebook-domain-verification|facebookDomainVerificationMeta/);
  });
});
