import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  blockFontSize,
  canvasBackgroundClick,
  clampBlockPosition,
  duplicateBlock,
  fitMaxWidth,
  keepTextOnPage,
  newBlock,
  reorderBlock,
  resizeBox,
  rotatedSize,
  rotationFromPointer,
  scaleText,
  snapBlock,
  snapRotation,
  stickerBlock,
  wrapAfter,
} from "./pages.ts";

describe("snapBlock free placement", () => {
  it("keeps a far-from-guide position instead of clamping to the old 0–92 box", () => {
    const block = newBlock({ w: 20, h: 12, x: 0, y: 0 });
    // Old bug: Math.min(92, x) capped every block at x/y <= 92 even when
    // width was small, so the bottom-right of the page was unreachable.
    // Stay clear of the 4%/96%/50% magnetic lines so this asserts freedom.
    const moved = snapBlock(block, [], 72, 68);
    assert.equal(moved.x, 72);
    assert.equal(moved.y, 68);
    assert.deepEqual(moved.guides, []);
  });

  it("allows hanging slightly past the page edge while staying selectable", () => {
    const block = stickerBlock("data:image/png;base64,xx");
    block.w = 30;
    block.h = 24;
    const moved = snapBlock(block, [], 90, 88);
    assert.ok(moved.x > 70, `expected free right placement, got x=${moved.x}`);
    assert.ok(moved.y > 70, `expected free bottom placement, got y=${moved.y}`);
    const clamped = clampBlockPosition(block, 200, 200);
    assert.equal(clamped.x, 98);
    assert.equal(clamped.y, 98);
  });

  it("shows center guides and soft-snaps when close, without locking far moves", () => {
    const block = newBlock({ w: 20, h: 10 });
    const near = snapBlock(block, [], 40.2, 45.1);
    assert.ok(near.guides.some((g) => g.axis === "v" && g.pos === 50));
    assert.ok(near.guides.some((g) => g.axis === "h" && g.pos === 50));
    assert.ok(Math.abs(near.x - (50 - block.w / 2)) < 0.01);
    assert.ok(Math.abs(near.y - (50 - block.h / 2)) < 0.01);

    const far = snapBlock(block, [], 12, 70);
    assert.equal(far.guides.length, 0);
    assert.equal(far.x, 12);
    assert.equal(far.y, 70);
  });

  it("aligns to another block and still reports the guide line", () => {
    const block = newBlock({ id: "a", w: 16, h: 10 });
    const other = newBlock({ id: "b", x: 30, y: 20, w: 16, h: 10 });
    // y=62 keeps bottom/mid away from the page-center guide at 50%.
    const snapped = snapBlock(block, [other], 29.2, 62);
    assert.equal(snapped.x, 30);
    assert.ok(snapped.guides.some((g) => g.axis === "v" && g.pos === 30));
    assert.equal(snapped.y, 62);
  });
});

describe("canvasBackgroundClick selection", () => {
  it("keeps selection when the click is on paper, text box or chrome", () => {
    // Old bug: any pointerdown on the workspace cleared active, so tapping
    // the page or toolbar after typing dropped the selected text block.
    assert.equal(
      canvasBackgroundClick({
        closest: (query) => (query.includes(".canva-box") ? {} : null),
      }),
      false,
    );
    assert.equal(
      canvasBackgroundClick({
        closest: (query) => (query.includes(".canva-page") ? {} : null),
      }),
      false,
    );
    assert.equal(
      canvasBackgroundClick({
        closest: (query) => (/\bbutton\b/.test(query) ? {} : null),
      }),
      false,
    );
    assert.equal(
      canvasBackgroundClick({
        closest: (query) => (query.includes("[contenteditable='true']") ? {} : null),
      }),
      false,
    );
  });

  it("clears selection only on the empty workspace background", () => {
    assert.equal(canvasBackgroundClick({ closest: () => null }), true);
    assert.equal(canvasBackgroundClick(null), false);
  });
});

describe("free transform helpers", () => {
  it("scales font size with the paper width (cqw), keeping 420px as reference", () => {
    assert.equal(blockFontSize(42), "10cqw");
    assert.equal(blockFontSize(21), "5cqw");
    assert.equal(blockFontSize(Number.NaN), blockFontSize(22));
  });

  it("resizes from the east edge without moving the west edge", () => {
    const next = resizeBox({ x: 10, y: 10, w: 20, h: 10, rotate: 0 }, "e", 40, 0, 400, 400);
    assert.ok(Math.abs(next.x - 10) < 1e-9);
    assert.ok(Math.abs(next.w - 30) < 1e-9);
    assert.ok(Math.abs(next.h - 10) < 1e-9);
  });

  it("resizes from the north-west corner keeping the south-east corner fixed", () => {
    const next = resizeBox({ x: 20, y: 20, w: 20, h: 20, rotate: 0 }, "nw", -40, -40, 400, 400);
    assert.ok(Math.abs(next.x - 10) < 1e-9);
    assert.ok(Math.abs(next.y - 10) < 1e-9);
    assert.ok(Math.abs(next.x + next.w - 40) < 1e-9);
    assert.ok(Math.abs(next.y + next.h - 40) < 1e-9);
  });

  it("keeps aspect ratio on corners when asked and never collapses below the minimum", () => {
    const ratio = resizeBox({ x: 0, y: 0, w: 20, h: 10, rotate: 0 }, "se", 80, 0, 400, 400, { keepRatio: true });
    assert.ok(Math.abs(ratio.w / ratio.h - 2) < 1e-9);
    const tiny = resizeBox({ x: 0, y: 0, w: 20, h: 10, rotate: 0 }, "e", -1000, 0, 400, 400);
    assert.ok(tiny.w >= 4 - 1e-9);
  });

  it("resizes a rotated block along its own axis", () => {
    // Girado 90°: arrastar para baixo na tela aumenta a largura do bloco.
    const next = resizeBox({ x: 40, y: 40, w: 20, h: 10, rotate: 90 }, "e", 0, 40, 400, 400);
    assert.ok(Math.abs(next.w - 30) < 1e-6);
    assert.ok(Math.abs(next.h - 10) < 1e-6);
  });

  it("computes rotation from the pointer with optional steps", () => {
    assert.equal(rotationFromPointer(0, 0, 0, -10), 0);
    assert.equal(rotationFromPointer(0, 0, 10, 0), 90);
    assert.equal(rotationFromPointer(0, 0, 10, -9.8, { step: 15 }), 45);
    assert.equal(rotationFromPointer(0, 0, 10, -10.3, { snap: true }), 45);
  });

  it("brings a block to the front or back and duplicates with a new id", () => {
    const a = newBlock({ id: "a" });
    const b = newBlock({ id: "b" });
    const c = newBlock({ id: "c" });
    assert.deepEqual(reorderBlock([a, b, c], "a", "front").map((x) => x.id), ["b", "c", "a"]);
    assert.deepEqual(reorderBlock([a, b, c], "c", "back").map((x) => x.id), ["c", "a", "b"]);
    const copy = duplicateBlock(a);
    assert.notEqual(copy.id, a.id);
    assert.equal(copy.text, a.text);
    assert.ok(copy.x > a.x);
  });
});

describe("gestos como nos stories", () => {
  it("a letra cresce junto com a caixa e o ponto de apoio não sai do lugar", () => {
    const start = { x: 10, y: 20, w: 40, h: 10, size: 20 };
    const big = scaleText(start, 1.5);
    assert.equal(big.size, 30);
    assert.ok(Math.abs(big.w - 60) < 1e-9 && Math.abs(big.h - 15) < 1e-9);
    assert.ok(Math.abs(big.x + big.w / 2 - 30) < 1e-9, "centro parado");
    const corner = scaleText(start, 0.5, { x: 0, y: 0 });
    assert.equal(corner.x, 10);
    assert.equal(corner.y, 20);
  });

  it("limita a letra sem distorcer a caixa", () => {
    const tiny = scaleText({ x: 0, y: 0, w: 40, h: 10, size: 20 }, 0.01);
    assert.equal(tiny.size, 8);
    assert.ok(Math.abs(tiny.w / tiny.h - 4) < 1e-9);
  });

  it("mover ou aumentar não muda onde a linha quebra", () => {
    assert.equal(fitMaxWidth({ x: 10 }), 80);
    // Texto que já quebrava em 80%: leva a quebra junto.
    assert.equal(wrapAfter(80, true, 1, 80, 30), 80);
    assert.equal(wrapAfter(80, true, 1.5, 120, 10), 120);
    // Uma linha só: segue livre enquanto cabe; se a margem fosse cortar, guarda a largura.
    assert.equal(wrapAfter(80, false, 1, 30, 10), undefined);
    assert.equal(wrapAfter(80, false, 1, 30, 75), 31);
    assert.equal(fitMaxWidth({ x: 75, maxW: 31 }), 31);
  });

  it("o giro encosta em 0, 45 e 90 graus, e o elemento girado usa a caixa que o envolve", () => {
    assert.equal(snapRotation(2.5), 0);
    assert.equal(snapRotation(47), 45);
    assert.equal(snapRotation(60), 60);
    assert.equal(snapRotation(270), -90);
    const flat = rotatedSize({ w: 40, h: 9 }, 0);
    assert.ok(Math.abs(flat.w - 40) < 1e-9 && Math.abs(flat.h - 9) < 1e-9);
    const up = rotatedSize({ w: 40, h: 9 }, 90);
    assert.ok(Math.abs(up.w - 12) < 1e-9 && Math.abs(up.h - 30) < 1e-9);
  });

  it("escrevendo muito, o texto sobe e depois diminui, sem sair da folha", () => {
    assert.equal(keepTextOnPage({ y: 42, h: 30, size: 18, rotate: 0 }), null);
    assert.deepEqual(keepTextOnPage({ y: 42, h: 60, size: 18, rotate: 0 }), { y: 36 });
    assert.deepEqual(keepTextOnPage({ y: 42, h: 120, size: 18, rotate: 0 }), { y: 4 });
    const smaller = keepTextOnPage({ y: 4, h: 120, size: 18, rotate: 0 });
    assert.ok(smaller?.size && smaller.size < 18 && smaller.size >= 14);
    assert.equal(keepTextOnPage({ y: 4, h: 120, size: 14, rotate: 0 }), null, "não encolhe abaixo do confortável");
    assert.equal(keepTextOnPage({ y: 42, h: 90, size: 18, rotate: 30 }), null, "girado fica onde a pessoa pôs");
  });

  it("arrastando até a lixeira, o elemento acompanha o dedo para fora da folha", () => {
    const block = newBlock({ w: 20, h: 10 });
    assert.equal(snapBlock(block, [], 30, 130, undefined, true, false).y, 130);
    assert.equal(snapBlock(block, [], 30, 130).y, 98);
  });
});

it("elemento novo nasce num lugar livre da folha", async () => {
  const { lugarLivre } = await import("./pages.ts");
  const texto = { id: "t", kind: "text", x: 10, y: 38, w: 80, h: 20, text: "oi" };
  const r = lugarLivre({ x: 30, y: 34, w: 35, h: 30 }, [texto] as never);
  assert.ok(r.y + r.h <= 38 || r.y >= 58, JSON.stringify(r));
  assert.deepEqual(lugarLivre({ x: 30, y: 5, w: 20, h: 20 }, [texto] as never), { x: 30, y: 5, w: 20, h: 20 });
});
