/* eslint-disable */
// @ts-nocheck
// Detalhe do mapa e do palco conforme o aparelho (src/lib/qualidade.js decide). `name` continua 'low' | 'high'
// para as cenas; `nivel` é o de verdade: leve, media ou alta.
import { qualidade } from '@/lib/qualidade.js';

const nivel = qualidade();
export const LOW = nivel !== 'alta';
export const TIER = {
  leve: { name: 'low', grass: 0.28, flowers: 0.35, dd: 1, ground: 48, shadow: 1024, softShadow: false, pelo: 7 },
  media: { name: 'low', grass: 0.45, flowers: 0.5, dd: 1, ground: 56, shadow: 1024, softShadow: false, pelo: 12 },
  alta: { name: 'high', grass: 0.8, flowers: 0.85, dd: 0, ground: 96, shadow: 2048, softShadow: true, pelo: 0 },
}[nivel];
TIER.nivel = nivel;
