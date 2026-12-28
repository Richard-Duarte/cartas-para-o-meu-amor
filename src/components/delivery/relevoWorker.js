/* eslint-disable */
// @ts-nocheck
import { fazChao } from "./relevo.js";

self.onmessage = async ({ data: { id, q } }) => {
  try {
    const r = await fazChao(q);
    self.postMessage({ id, ...r }, [r.imagem, r.pos.buffer, r.alturas.buffer]);
  } catch (e) {
    self.postMessage({ id, erro: String(e?.message || e) });
  }
};
