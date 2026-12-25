/* eslint-disable */
// @ts-nocheck
import { fazRuas } from "./ruas.js";

self.onmessage = async ({ data: { id, z, x, y, S } }) => {
  try {
    const r = await fazRuas(z, x, y, S);
    self.postMessage({ id, ...r }, [r.imagem]);
  } catch (e) {
    self.postMessage({ id, erro: String(e?.message || e) });
  }
};
