import { importRoute } from "./importar.js";
// Worker: serve o site (pasta public) e, em /carro/<id>, devolve-o com a pré-visualização (foto, nome, preço) da viatura.
// Página de partilha de uma viatura: devolve o site com a pré-visualização (foto, nome, preço) dessa viatura.
const SB_URL = "https://kgirribgjkmzstxknzcl.supabase.co";  // igual ao CFG.SB_URL do index.html
const SB_KEY = "sb_publishable_HlUF9sJJbYKJWy53VnQBZg_Vcr4KfS3";  // igual ao CFG.SB_KEY do index.html
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const grp = n => String(Math.round(+n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const eur = n => grp(n) + " €";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/carro\/(\d+)/);
    if (url.pathname === "/api/importar") return importRoute(request, SB_URL, SB_KEY);
    if (url.pathname === "/" || url.pathname === "/index.html") return homePage(request, env);
    if (!m) return env.ASSETS.fetch(request);
    return carPage(request, env, m[1]);
  }
};

// Página inicial: links absolutos na pré-visualização (WhatsApp/Facebook não aceitam links relativos).
const absMeta = (html, origin, path) => html
  .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${origin}${path}$2`)
  .replace(/(<meta (?:property|name)="(?:og|twitter):image" content=")\/([^"]*)(")/g, `$1${origin}/$2$3`);
async function homePage(request, env) {
  const origin = new URL(request.url).origin;
  const page = await env.ASSETS.fetch(new Request(origin + "/", request));
  if (!page.ok || !(page.headers.get("content-type") || "").includes("text/html")) return page;
  const html = absMeta(await page.text(), origin, "/");
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" } });
}

async function carPage(request, env, id) {
  const origin = new URL(request.url).origin;
  const page = await env.ASSETS.fetch(new Request(origin + "/"));
  let html = absMeta(await page.text(), origin, `/carro/${id}`);
  try {
    const h = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
    const r = await fetch(`${SB_URL}/rest/v1/cars?id=eq.${id}&publicado=eq.true&select=marca,modelo,versao,preco,km,matricula_ano,combustivel,estado,fotos`, { headers: h });
    const c = (await r.json())[0];
    if (c) {
      const title = `${c.marca} ${c.modelo} ${c.versao}`.trim();
      const bits = [c.matricula_ano, c.km != null ? grp(c.km) + " km" : "", c.combustivel].filter(Boolean).join(" · ");
      const desc = c.estado === "vendido" ? `Vendido · ${bits}` : `${c.preco ? eur(c.preco) : "Sob consulta"} · ${bits}${c.estado === "reservado" ? " · Reservado" : ""}`;
      const img = (c.fotos || [])[0];
      const rep = (prop, val) => { html = html.replace(new RegExp(`(<meta (?:property|name)="${prop}" content=")[^"]*(")`), `$1${esc(val)}$2`); };
      rep("og:title", title + " · VK Automóveis"); rep("og:description", desc); rep("og:url", `${origin}/carro/${id}`);
      if (img) { rep("og:image", img); rep("twitter:image", img); }
      html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)} · VK Automóveis</title>`);
    }
  } catch (_) {}
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", "x-robots-tag": "noindex, nofollow" } });
}
