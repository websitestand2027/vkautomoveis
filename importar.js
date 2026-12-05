// Importar um anúncio do Standvirtual: lê a página do anúncio e devolve os campos da viatura.
// Usa os dados que o Standvirtual põe na página (__NEXT_DATA__ e ld+json). Os nomes são lidos pelas
// etiquetas em português ("Marca", "Quilómetros"…), para resistir a mudanças nos nomes internos.

const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const toNum = s => { if (s == null) return null; if (typeof s === "number") return s; const m = String(s).replace(/ /g, " ").match(/\d[\d\s.]*(?:,\d+)?/); if (!m) return null; const t = m[0].replace(/[\s.]/g, "").replace(",", "."); const n = parseFloat(t); return isNaN(n) ? null : n; };
const toDec = s => { if (s == null) return null; if (typeof s === "number") return s; const m = String(s).match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(",", ".")) : null; };
const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const yes = v => /^(sim|yes|true|1)$/i.test(norm(v)) || v === true;
const decode = s => String(s ?? "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const htmlToText = s => decode(String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n").replace(/<li[^>]*>/gi, "• ").replace(/<[^>]+>/g, "")).replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

const FUEL = [["hibrido plug", "Híbrido Plug-In"], ["plug-in", "Híbrido Plug-In"], ["hibrido (diesel)", "Híbrido (Diesel)"], ["hibrido diesel", "Híbrido (Diesel)"], ["hibrido (gasolina)", "Híbrido (Gasolina)"], ["hibrido gasolina", "Híbrido (Gasolina)"], ["eletric", "Elétrico"], ["electric", "Elétrico"], ["gasoleo", "Diesel"], ["diesel", "Diesel"], ["gasolina", "Gasolina"], ["gpl", "GPL"], ["gnc", "GNC"], ["gas natural", "GNC"]];
const fuelOf = v => { const n = norm(v); for (const [k, o] of FUEL) if (n.includes(k)) return o; return v || null; };
const SEG = [["citadino", "Citadino"], ["utilitario", "Utilitário"], ["sedan", "Sedan"], ["carrinha", "Carrinha"], ["suv", "SUV / TT"], ["todo-o-terreno", "SUV / TT"], ["monovolume", "Monovolume"], ["mpv", "Monovolume"], ["coupe", "Coupé"], ["cabrio", "Cabrio"], ["descapotavel", "Cabrio"], ["pick", "Pick-up"], ["comercial", "Comercial"], ["furgao", "Comercial"]];
const segOf = v => { const n = norm(v); for (const [k, o] of SEG) if (n.includes(k)) return o; return v || null; };

// etiqueta -> campo
const MAP = [
  [/^marca$/, "marca"], [/^modelo$/, "modelo"], [/^versao/, "versao"],
  [/mes de registo|^mes$/, "mes"], [/^ano|ano de registo|registo/, "ano"],
  [/quilomet|^km$/, "km"], [/^combust/, "combustivel"], [/^potencia/, "potencia"], [/^cilindrada/, "cilindrada"],
  [/numero de mudancas|mudancas|velocidades/, "velocidades"], [/tipo de caixa|^caixa/, "caixa"], [/^trac/, "tracao"],
  [/tipo de cor|metaliz/, "metalizado"], [/^cor$/, "cor"], [/portas/, "portas"], [/lugares|lotacao/, "lugares"],
  [/segmento|tipo de carro|carrocaria/, "segmento"], [/origem/, "origem"], [/co2|emissoes/, "co2"],
  [/consumo combinado|consumo medio|consumo misto/, "consumo"], [/^consumo/, "_ignorar"], [/capacidade da bateria|bateria/, "bateria_kwh"], [/autonomia/, "autonomia_km"],
  [/iva dedut|iva discrim/, "iva_dedutivel"], [/livro de revis/, "livro_revisoes"], [/nao fumador/, "nao_fumador"],
  [/segunda chave|2a chave/, "segunda_chave"], [/primeiro dono|1o dono|unico dono/, "primeiro_dono"], [/^condicao|^estado$/, "condicao"],
  [/garantia/, "garantia"], [/financiamento/, "financiamento"], [/aceita retoma|^retoma/, "aceita_retoma"], [/negoci/, "negociavel"],
];

function walk(o, fn, depth = 0) {
  if (!o || typeof o !== "object" || depth > 40) return;
  fn(o);
  for (const v of Array.isArray(o) ? o : Object.values(o)) if (v && typeof v === "object") walk(v, fn, depth + 1);
}

function findAdvert(data) {
  let best = null, score = 0;
  walk(data, o => {
    if (Array.isArray(o)) return;
    let s = 0;
    if (o.parametersDict) s += 3; if (Array.isArray(o.details)) s += 2; if (o.images && (o.images.photos || Array.isArray(o.images))) s += 2;
    if (o.price) s += 1; if (typeof o.description === "string") s += 1; if (Array.isArray(o.equipment)) s += 1;
    if (s > score) { score = s; best = o; }
  });
  return score >= 3 ? best : null;
}

function pairsOf(advert) {
  const pairs = [];
  const add = (label, value) => { if (label && value != null && value !== "") pairs.push([String(label), typeof value === "object" ? JSON.stringify(value) : String(value)]); };
  if (advert.parametersDict && typeof advert.parametersDict === "object") {
    for (const p of Object.values(advert.parametersDict)) {
      if (!p || typeof p !== "object") continue;
      const vals = Array.isArray(p.values) ? p.values.map(v => v && (v.label ?? v.value)).filter(Boolean) : [p.value];
      add(p.label, vals.join(", "));
    }
  }
  if (Array.isArray(advert.details)) for (const d of advert.details) if (d) add(d.label, d.value ?? (Array.isArray(d.values) ? d.values.map(v => v.label ?? v.value).join(", ") : null));
  if (Array.isArray(advert.params)) for (const d of advert.params) if (d) add(d.label ?? d.name, d.value ?? d.normalizedValue);
  return pairs;
}

function equipmentOf(advert) {
  const out = [];
  const eq = advert.equipment;
  if (Array.isArray(eq)) for (const g of eq) {
    if (g && Array.isArray(g.values)) for (const v of g.values) { const l = v && (v.label ?? v.name); if (l) out.push(String(l)); }
    else if (g && g.label && !g.values) out.push(String(g.label));
  }
  return [...new Set(out)];
}

function photosOf(advert, html) {
  const urls = [];
  const imgs = advert && advert.images;
  const list = imgs ? (Array.isArray(imgs) ? imgs : imgs.photos || []) : [];
  for (const p of list) { const u = typeof p === "string" ? p : p && (p.url || p.link || p.src); if (u) urls.push(u); }
  const tokens = [];
  for (const u of urls) { const m = String(u).match(/\/v1\/files\/([^/]+)\//); if (m) tokens.push(m[1]); }
  let out = [...new Set(tokens)].map(t => `https://ireland.apollo.olxcdn.com/v1/files/${t}/image;s=1280x0;q=80`);
  if (!out.length) out = urls.filter(u => /^https?:/.test(u)).map(u => u.replace(/\{width\}/g, "1280").replace(/\{height\}/g, "0"));
  if (!out.length && html) { const m = html.match(/<meta property="og:image" content="([^"]+)"/); if (m) out.push(decode(m[1])); }
  return out.slice(0, 40);
}

export function parseAdvert(html, url) {
  const car = { standvirtual: url };
  const found = [];
  let data = null, advert = null;
  const nd = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (nd) { try { data = JSON.parse(nd[1]); advert = findAdvert(data); } catch (_) {} }
  const lds = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m => { try { return JSON.parse(m[1]); } catch (_) { return null; } }).filter(Boolean);
  let pairs = advert ? pairsOf(advert) : [];
  // ld+json (schema.org Car/Vehicle) como reserva
  let ld = null; walk(lds, o => { if (!ld && !Array.isArray(o) && /car|vehicle|product/i.test(String(o["@type"] || "")) && (o.brand || o.model || o.offers)) ld = o; });
  for (const [label, value] of pairs) {
    const n = norm(label);
    const hit = MAP.find(([re]) => re.test(n));
    if (!hit) continue;
    const k = hit[1];
    if (car[k] !== undefined && !["garantia"].includes(k)) continue;
    found.push(label);
    switch (k) {
      case "km": case "potencia": case "cilindrada": case "co2": case "autonomia_km": case "portas": case "lugares": case "velocidades": car[k] = toNum(value); break;
      case "bateria_kwh": car[k] = toDec(value); break;
      case "ano": { const y = toNum(value); if (y && y > 1900 && y < 2100) car.matricula_ano = y; break; }
      case "mes": { const n2 = norm(value); const i = MESES.findIndex(m => n2.startsWith(m)); car.matricula_mes = i >= 0 ? i + 1 : (toNum(value) || null); break; }
      case "combustivel": car.combustivel = fuelOf(value); break;
      case "segmento": car.segmento = segOf(value); break;
      case "_ignorar": break;
      case "caixa": { const n2 = norm(value); const v = /auto/.test(n2) ? "Automática" : /manual/.test(n2) ? "Manual" : null; if (v) car.caixa = v; break; }
      case "tracao": { const n2 = norm(label + " " + (yes(value) ? "" : value)); const v = /integral|4x4|awd|4wd/.test(n2) ? "Integral" : /tras/.test(n2) ? "Traseira" : /diant|frente/.test(n2) ? "Dianteira" : null; if (v) car.tracao = v; break; }
      case "metalizado": car.metalizado = /metaliz/.test(norm(value)); break;
      case "origem": { const v = /import/.test(norm(value)) ? "Importado" : /nacional/.test(norm(value)) ? "Nacional" : null; if (v) car.origem = v; break; }
      case "condicao": { const n2 = norm(value); const v = /semi/.test(n2) ? "Seminovo" : /usad/.test(n2) ? "Usado" : /^novo/.test(n2) ? "Novo" : null; if (v) car.condicao = v; break; }
      case "garantia": if (!/^(nao|no)$/.test(norm(value))) { car.garantia = true; const t = String(value); if (!yes(t) && t.length < 80) car.garantia_texto = /^\d+\s*mes/i.test(t) ? `${t} de garantia do stand` : t; } break;
      case "iva_dedutivel": case "livro_revisoes": case "nao_fumador": case "segunda_chave": case "primeiro_dono": case "financiamento": case "aceita_retoma": case "negociavel": if (yes(value) || norm(value) === norm(label)) car[k] = true; break;
      default: car[k] = String(value).trim();
    }
  }
  if (advert) {
    const p = advert.price;
    const pv = p && (p.value ?? p.amount ?? (p.regularPrice && p.regularPrice.value) ?? p.price);
    if (pv != null) car.preco = toNum(typeof pv === "object" ? pv.value ?? pv.units : pv);
    if (p && p.labels && JSON.stringify(p.labels).match(/negoci/i)) car.negociavel = true;
    if (typeof advert.description === "string") car.descricao = htmlToText(advert.description).slice(0, 5000);
    const eq = equipmentOf(advert); if (eq.length) car.equipamento = eq;
    if (!car.marca && advert.title) car._titulo = String(advert.title);
  }
  if (ld) {
    const brand = ld.brand && (ld.brand.name || ld.brand);
    if (!car.marca && typeof brand === "string") car.marca = brand;
    if (!car.modelo && typeof ld.model === "string") car.modelo = ld.model;
    if (!car.preco && ld.offers) car.preco = toNum(ld.offers.price ?? (ld.offers[0] && ld.offers[0].price));
    if (!car.km && ld.mileageFromOdometer) car.km = toNum(ld.mileageFromOdometer.value ?? ld.mileageFromOdometer);
    if (!car.matricula_ano && ld.vehicleModelDate) car.matricula_ano = toNum(ld.vehicleModelDate);
    if (!car.combustivel && ld.fuelType) car.combustivel = fuelOf(ld.fuelType);
    if (!car.descricao && ld.description) car.descricao = htmlToText(ld.description).slice(0, 5000);
  }
  if (!car.marca) { const t = (car._titulo || (html.match(/<meta property="og:title" content="([^"]+)"/) || [])[1] || ""); const w = decode(t).split(/\s+/); if (w.length > 1) { car.marca = w[0]; car.modelo = car.modelo || w[1]; } }
  delete car._titulo;
  car.fotos = photosOf(advert, html);
  const n = Object.keys(car).filter(k => car[k] != null && car[k] !== "" && k !== "standvirtual").length;
  return { car, campos: n, etiquetas: pairs.map(p => p[0]), lidas: found, fonte: advert ? "next" : ld ? "ld" : "meta" };
}

// Pedido da gestão: verifica que é o dono (sessão Supabase + is_admin), vai buscar o anúncio e devolve os dados.
export async function importRoute(request, SB_URL, SB_KEY) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (request.method !== "POST") return json({ erro: "Método não suportado." }, 405);
  const auth = request.headers.get("authorization") || "";
  if (!/^Bearer\s+\S+/.test(auth)) return json({ erro: "Sessão em falta. Entre outra vez na gestão." }, 401);
  const h = { apikey: SB_KEY, Authorization: auth };
  const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: h });
  if (!u.ok) return json({ erro: "Sessão expirada. Entre outra vez na gestão." }, 401);
  const a = await fetch(`${SB_URL}/rest/v1/rpc/is_admin`, { method: "POST", headers: { ...h, "content-type": "application/json" }, body: "{}" });
  if (!a.ok || (await a.json()) !== true) return json({ erro: "Sem permissão." }, 403);
  let body = {}; try { body = await request.json(); } catch (_) {}
  let link; try { link = new URL(String(body.url || "").trim()); } catch (_) { return json({ erro: "O link não é válido." }, 400); }
  if (!/(^|\.)standvirtual\.com$/.test(link.hostname)) return json({ erro: "O link tem de ser de um anúncio do Standvirtual." }, 400);
  link.hash = ""; link.search = "";
  const r = await fetch(link.toString(), { headers: {
    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "accept": "text/html,application/xhtml+xml", "accept-language": "pt-PT,pt;q=0.9" }, redirect: "follow" });
  if (!r.ok) return json({ erro: `O Standvirtual respondeu com erro ${r.status}. Pode ter bloqueado o pedido ou o anúncio já não existe.` }, 502);
  const html = await r.text();
  const out = parseAdvert(html, link.toString());
  if (out.campos < 3) return json({ erro: "Não consegui ler os dados deste anúncio.", ...out, tamanho: html.length }, 422);
  return json(out);
}
