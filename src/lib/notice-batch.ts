/**
 * Cartas por rodada do aviso de chegada (cron da Netlify e pingVisit).
 * 3 por dia não esvazia um pico de Natal: dezenas marcadas para o mesmo horário
 * ficariam dias na fila. 40 cabe numa função (em levas) e a visita seguinte drena o resto.
 */
export const NOTICE_BATCH = 40;
