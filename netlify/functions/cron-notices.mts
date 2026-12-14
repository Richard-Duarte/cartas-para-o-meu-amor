/**
 * Netlify scheduled function: hits the existing /api/cron/notices route
 * (Vercel cron stays in vercel.json; this file is ignored there).
 * Hourly. 15:00 UTC is still 12:00 in America/Sao_Paulo, and the extra hours
 * drain a Christmas spike the same day (the noon run alone missed a 20:00 arrival).
 *
 * Prefer DEPLOY_URL (unique *.netlify.app permalink) so this does not depend
 * on custom-domain DNS. URL / DEPLOY_PRIME_URL can already be the apex domain.
 */
export default async () => {
  const base = (
    process.env.DEPLOY_URL ||
    process.env.DEPLOY_PRIME_URL ||
    process.env.URL ||
    "https://cartas-para-o-meu-amor.netlify.app"
  ).replace(/\/+$/, "");
  const res = await fetch(`${base}/api/cron/notices`);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[cron-notices]", res.status, body.slice(0, 200));
    return new Response(`cron failed: ${res.status}`, { status: 500 });
  }
  return new Response(await res.text(), {
    status: 200,
    headers: { "content-type": res.headers.get("content-type") || "application/json" },
  });
};

export const config = {
  schedule: "0 * * * *",
};
