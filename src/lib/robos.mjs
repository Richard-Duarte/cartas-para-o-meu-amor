// Robôs de IA e copiadores de site. Buscadores comuns e prévias de link (WhatsApp, Facebook) ficam de fora desta lista.
export const ROBOS_IA = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-User", "Claude-SearchBot", "Claude-Web", "anthropic-ai",
  "CCBot", "PerplexityBot", "Perplexity-User", "Bytespider", "TikTokSpider", "meta-externalagent", "meta-externalfetcher", "FacebookBot",
  "Amazonbot", "cohere-ai", "cohere-training-data-crawler", "AI2Bot", "Diffbot", "DuckAssistBot", "ImagesiftBot", "omgili", "Omgilibot",
  "PetalBot", "YouBot", "MistralAI-User", "Timpibot", "Webzio-Extended", "PanguBot", "Kangaroo Bot", "FirecrawlAgent", "Crawl4AI",
];
export const COPIADORES = ["HTTrack", "WebCopier", "WebZIP", "SiteSnagger", "SiteSucker", "Teleport", "Wget", "Scrapy", "python-requests", "python-httpx", "aiohttp", "Go-http-client", "node-fetch", "curl"];
/** Só para o robots.txt: não têm robô próprio, são a chave que tira o site do treino sem tirar da busca. */
export const SO_TREINO = ["Google-Extended", "Applebot-Extended"];
/** Formato do roteador da Vercel: tem que casar o cabeçalho inteiro e não aceita "ignorar maiúsculas". */
export const PADRAO_VERCEL = `.*(${[...ROBOS_IA, ...COPIADORES].join("|")}).*`;
const PADRAO = new RegExp([...ROBOS_IA, ...COPIADORES].join("|"), "i");
/** @param {string | null | undefined} agente */
export const ehCopiador = (agente) => Boolean(agente && PADRAO.test(agente));
/** Pastas com arte e modelos: só o próprio site pode pedir. */
export const PASTAS_ARTE = "/(models|snd|envelopes|selos|messengers|jornada|env|assets|designs|stickers|efeitos|envelope|media)/(.*)";
