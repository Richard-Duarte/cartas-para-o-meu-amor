/* eslint-disable */
// @ts-nocheck
import { fazRuas } from "./ruas.js";

self.onmessage = async ({ data: { id, z, x, y, S, fundo } }) => {
  try {
    const r = await fazRuas(z, x, y, S, fundo);
    fundo?.close();
    self.postMessage({ id, ...r }, [r.imagem]);
  } catch (e) {
    self.postMessage({ id, erro: String(e?.message || e) });
  }
};
