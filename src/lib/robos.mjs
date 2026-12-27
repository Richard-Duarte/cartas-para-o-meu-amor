// Robôs de IA e copiadores de site. Buscadores comuns e prévias de link (WhatsApp, Facebook) ficam de fora desta lista.
// Fora de propósito também: TikTokSpider (o TikTok visita a página dos anúncios), node-fetch e axios (é com eles que o
// WhatsApp dos avisos, pela Evolution, monta o cartão do link).
export const ROBOS_IA = [
  "GPTBot", "ChatGPT", "OAI-SearchBot", "ClaudeBot", "Claude-", "anthropic-ai", "CCBot", "Perplexity", "Bytespider", "DoubaoBot",
  "meta-externalagent", "meta-externalfetcher", "meta-webindexer", "FacebookBot", "Gemini-Deep-Research", "GoogleAgent", "NotebookLM",
  "Amazonbot", "bedrockbot", "cohere-", "AI2Bot", "Diffbot", "DuckAssistBot", "ImagesiftBot", "omgili", "Omgilibot", "PetalBot", "YouBot",
  "MistralAI", "DeepSeekBot", "KimiBot", "Kimi-", "MoonshotBot", "QwenBot", "TongyiBot", "Hunyuan", "ERNIEBot", "YiyanBot", "ChatGLM",
  "Timpibot", "Webzio-Extended", "PanguBot", "Kangaroo Bot", "Firecrawl", "Crawl4AI", "Crawlspace", "ExaBot", "TavilyBot", "LinkupBot",
  "ShapBot", "Brightbot", "Apify", "Manus-User", "img2dataset", "LAION", "Lightpanda",
];
export const COPIADORES = ["HTTrack", "WebCopier", "WebZIP", "SiteSnagger", "SiteSucker", "Teleport", "Wget", "Scrapy", "python-requests", "python-httpx", "Python-urllib", "aiohttp", "Go-http-client", "curl"];
/** Só para o robots.txt: não têm robô próprio, são a chave que tira o site do treino sem tirar da busca. */
export const SO_TREINO = ["Google-Extended", "Applebot-Extended"];
/** Para as regras da CDN (Vercel e Netlify): casa o cabeçalho inteiro e não aceita "ignorar maiúsculas". */
export const PADRAO_CDN = `.*(${[...ROBOS_IA, ...COPIADORES].join("|")}).*`;
const PADRAO = new RegExp([...ROBOS_IA, ...COPIADORES].join("|"), "i");
/** @param {string | null | undefined} agente */
export const ehCopiador = (agente) => Boolean(agente && PADRAO.test(agente));
/**
 * /api fica livre (Mercado Pago, cron e login entram por lá) e o robots.txt é para os robôs lerem.
 * @param {string} caminho
 * @param {string | null | undefined} agente
 */
export const barrado = (caminho, agente) => !/^\/(api\/|robots\.txt$)/.test(caminho) && ehCopiador(agente);
export const recusa = () =>
  new Response("Cópia automática não autorizada. Veja /termos.", {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
/** Pastas de `public/` com arte, sons e modelos: só o próprio site pode pedir. Pasta nova de arte entra aqui. */
export const PASTAS_ARTE = ["assets", "designs", "efeitos", "env", "envelope", "envelopes", "jornada", "media", "messengers", "models", "montagem", "selos", "snd", "stickers", "stories", "surpresas", "trilhas"];
