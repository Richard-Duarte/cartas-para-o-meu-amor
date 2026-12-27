import assert from "node:assert/strict";
import { test } from "node:test";
import { ajustaTrecho, ehInteira, moveTrecho, puxaBorda, relogio, relogioLiso, tempoFalado, trechoSugerido, vistaDaRegua } from "./som/trecho.ts";
import { dicaDoLink, lerLinkYouTube, lerTempo, paginaDoYouTube, recusaDoCodigo } from "./youtube.ts";

const ID = "dQw4w9WgXcQ";

test("todo formato de link do YouTube dá o mesmo vídeo", () => {
  for (const link of [
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=AbCdEf`,
    `youtu.be/${ID}&feature=share`,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}&list=RDx&index=3`,
    `https://www.youtube.com/watch?app=desktop&v=${ID}`,
    `www.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&si=abc`,
    `https://www.youtube.com/shorts/${ID}?feature=share`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}?rel=0`,
    `https://www.youtube.com/live/${ID}?si=x`,
    `https://www.youtube.com/v/${ID}`,
    `https://www.youtube.com/attribution_link?a=1&u=%2Fwatch%3Fv%3D${ID}%26feature%3Dshare`,
    `Olha a nossa música: https://youtu.be/${ID}, amor!`,
    `(https://youtu.be/${ID})`,
    `"nossa música"\nhttps://www.youtube.com/watch?v=${ID}`,
  ])
    assert.equal(lerLinkYouTube(link)?.id, ID, link);
});

test("o instante do link vira o começo do trecho", () => {
  assert.equal(lerLinkYouTube(`https://youtu.be/${ID}?t=83`)?.inicio, 83);
  assert.equal(lerLinkYouTube(`https://www.youtube.com/watch?v=${ID}&t=1m23s`)?.inicio, 83);
  assert.equal(lerLinkYouTube(`https://www.youtube.com/watch?v=${ID}#t=83s`)?.inicio, 83);
  assert.equal(lerLinkYouTube(`https://www.youtube.com/embed/${ID}?start=30`)?.inicio, 30);
  assert.equal(lerLinkYouTube(`https://youtu.be/${ID}`)?.inicio, 0);
  assert.deepEqual(["1h2m3s", "2m", "90s", "1:23", "1:02:03", "abc", "", null, "-5"].map(lerTempo), [3723, 120, 90, 83, 3723, 0, 0, 0, 0]);
});

test("o que não é vídeo do YouTube fica de fora, com o motivo", () => {
  for (const ruim of ["", "perfect ed sheeran", `https://notyoutube.com/watch?v=${ID}`, `https://youtube.com.br.golpe.io/watch?v=${ID}`, "https://youtu.be/curto", "https://www.youtube.com/watch?v=javascript:alert(1)", "https://www.youtube.com/@canal"])
    assert.equal(lerLinkYouTube(ruim), null, ruim);
  assert.equal(dicaDoLink("perfect ed sheeran"), "");
  assert.match(dicaDoLink("https://www.youtube.com/playlist?list=PL123"), /lista/);
  assert.match(dicaDoLink("https://open.spotify.com/track/123"), /Spotify/);
  assert.match(dicaDoLink("https://www.youtube.com/@canal"), /canal/);
  assert.match(dicaDoLink("https://exemplo.test/a"), /não é do YouTube/);
  assert.equal(paginaDoYouTube(ID, 83.6), `https://www.youtube.com/watch?v=${ID}&t=83s`);
  assert.deepEqual([2, 5, 100, 101, 150, 153].map(recusaDoCodigo), ["link", "player", "sumiu", "bloqueado", "bloqueado", "site"]);
});

test("trecho: mínimo de 5 s, dentro da música, e a janela desliza sem mudar de tamanho", () => {
  assert.deepEqual(ajustaTrecho({ inicio: 200, fim: 202 }, 212), { inicio: 200, fim: 205 });
  assert.deepEqual(ajustaTrecho({ inicio: 211, fim: 212 }, 212), { inicio: 207, fim: 212 });
  assert.deepEqual(ajustaTrecho({ inicio: 10, fim: 0 }, 60), { inicio: 10, fim: 60 });
  assert.deepEqual(ajustaTrecho({ inicio: 0, fim: 500 }, 600, { max: 240 }), { inicio: 0, fim: 240 });
  assert.deepEqual(moveTrecho({ inicio: 40, fim: 70 }, 500, 212), { inicio: 182, fim: 212 });
  assert.deepEqual(moveTrecho({ inicio: 40, fim: 70 }, -8, 212), { inicio: 0, fim: 30 });
  assert.deepEqual(puxaBorda({ inicio: 40, fim: 70 }, "inicio", 69, 212), { inicio: 65, fim: 70 });
  assert.deepEqual(puxaBorda({ inicio: 40, fim: 70 }, "fim", 999, 212), { inicio: 40, fim: 212 });
  assert.deepEqual(puxaBorda({ inicio: 40, fim: 70 }, "fim", 999, 212, { max: 60 }), { inicio: 40, fim: 100 });
});

test("sugestão segue o tamanho do vídeo e o instante do link", () => {
  assert.deepEqual(trechoSugerido(212, 42), { inicio: 0, fim: 42 });
  assert.deepEqual(trechoSugerido(212, 42, 200), { inicio: 170, fim: 212 });
  assert.deepEqual(trechoSugerido(20, 42), { inicio: 0, fim: 20 });
  assert.equal(ehInteira({ inicio: 0, fim: 0 }, 212), true);
  assert.equal(ehInteira({ inicio: 0, fim: 211 }, 212), false);
});

test("a régua sempre mostra o trecho inteiro com folga", () => {
  for (const [ini, fim, dur] of [[0, 5, 240], [100, 130, 240], [230, 240, 240], [0, 48, 48], [10, 200, 240], [1800, 1830, 3600]]) {
    const v = vistaDaRegua({ inicio: ini, fim }, dur);
    assert.ok(v.de >= 0 && v.ate <= dur + 1e-9 && v.de <= ini && v.ate >= fim, JSON.stringify([ini, fim, dur, v]));
  }
});

test("tempos na tela e no leitor de tela", () => {
  assert.deepEqual([relogio(83.4), relogio(83.4, true), relogio(5), relogio(3723), relogio(59.96, true)], ["1:23", "1:23,4", "0:05", "1:02:03", "1:00"]);
  assert.deepEqual([tempoFalado(83), tempoFalado(1), tempoFalado(0), tempoFalado(3600)], ["1 minuto e 23 segundos", "1 segundo", "0 segundo", "1 hora"]);
});

test("relógio do player: liso entre notícias aos pulos, sem voltar", () => {
  let t = 0;
  const r = relogioLiso(() => t);
  r.pula(40);
  r.noticia(40, true);
  let antes = 40;
  let pior = 0;
  for (let i = 1; i <= 600; i++) {
    t = i / 60;
    // O player conta de 250 em 250 ms, com até 120 ms de atraso.
    if (i % 15 === 0) r.noticia(40 + t - (i % 45 ? 0.02 : 0.12), true);
    const li = r.le();
    assert.ok(li >= antes, `voltou em ${t}`);
    assert.ok(li - antes < 0.05, `pulou em ${t}`);
    pior = Math.max(pior, Math.abs(li - (40 + t)));
    antes = li;
  }
  assert.ok(pior < 0.13, String(pior));
  r.noticia(90, true);
  assert.ok(r.le() >= 90 && r.le() < 90.1);
  r.pula(40);
  assert.equal(r.le(), 40);
});
