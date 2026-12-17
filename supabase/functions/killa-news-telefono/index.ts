// KILLA NEWS per telefono: articolo intero e sincronizzazione di argomenti e preferiti.
// - testo: scarica su richiesta la pagina pubblica dell'articolo e ne restituisce il testo. Solo per le testate
//   che il catalogo di KILLA NEWS segna come leggibili per intero; niente abbonamenti; il testo non viene salvato.
// - avvisi: chi attiva le notifiche lascia qui le sue parole (senza nome né mail); ogni 10 minuti, quando arrivano
//   notizie nuove, si confrontano e si manda una notifica anche a telefono bloccato. Vale anche per i treni.
// - sincronizza: unisce argomenti e preferiti di telefono e PC. Ogni persona ha un codice a caso; nel database
//   resta solo la sua impronta, quindi dal database non si risale al codice né a chi lo usa.
import { createClient } from "npm:@supabase/supabase-js@2";
import { Readability } from "npm:@mozilla/readability@0.5.0";
import { parseHTML } from "npm:linkedom@0.18.5";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const SITI = ["ansa.it", "agi.it", "adnkronos.com", "rainews.it", "ilgiornale.it", "avvenire.it", "iltempo.it", "ilpost.it",
  "corrieredellosport.it", "tuttosport.com", "sport.sky.it", "eurosport.it", "hwupgrade.it", "hdblog.it", "wired.it",
  "veronasera.it", "rsi.ch", "vaticannews.va", "it.euronews.com"];
const UA = "KillaNews/2.0 (+https://www.killarecordsgames.com/killa-news)";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS" };
const ALFABETO = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 segni, senza 0, 1, I, O

const risposta = (dati: unknown, status = 200) =>
  new Response(JSON.stringify(dati), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

// ---------------------------------------------------------------- articolo intero
export function permesso(indirizzo: string): boolean {
  try {
    const u = new URL(indirizzo);
    return (u.protocol === "https:" || u.protocol === "http:") && !u.port && !u.username &&
      SITI.some((s) => u.hostname === s || u.hostname.endsWith("." + s));
  } catch { return false; }
}

export function aPagamento(pagina: string): boolean {
  return /"isAccessibleForFree"\s*:\s*("?)(false|no|0)\1/i.test(pagina);
}

function corpoJsonLd(pagina: string): string {
  let meglio = "";
  for (const m of pagina.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const pila: unknown[] = [JSON.parse(m[1].trim())];
      while (pila.length) {
        const x = pila.pop() as Record<string, unknown>;
        if (Array.isArray(x)) pila.push(...x);
        else if (x && typeof x === "object") {
          if (x["@graph"]) pila.push(x["@graph"]);
          if (typeof x.articleBody === "string" && x.articleBody.length > meglio.length) meglio = x.articleBody;
        }
      }
    } catch { /* blocco non valido */ }
  }
  return meglio.replace(/<\/?(p|br|div)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ");
}

const SCARTA = /^(leggi anche|leggi tutto|vedi anche|condividi|riproduzione riservata|©|pubblicità|foto( di archivio|:)|iscriviti|seguici|accedi\b|unisciti alla community|scegli .{2,40} come fonte|segui .{2,40} su |home$|lettura: |commenta|newsletter$|\d{1,2} \p{L}+ \d{4}( \||$))/iu;

// Toglie le briciole di menu in cima e ricuce le righe spezzate a metà frase (succede con l'ANSA)
export function rifinisci(righe: string[]): string[] {
  const r = righe.filter((t) => !SCARTA.test(t));
  while (r.length > 1 && r[0].length < 25 && !/[.!?]["”»]?$/.test(r[0])) r.shift();
  const spezzate = r.filter((t) => t.length > 40 && t.length < 78 && !/[.!?:]["”»]?$/.test(t)).length > r.length * 0.4;
  const out: string[] = [];
  for (const t of r) {
    const u = out[out.length - 1];
    if (u && !/[.!?:;]["”»]?$/.test(u) && (/^[\p{Ll}\d(,]/u.test(t) || (spezzate && u.length > 45))) out[out.length - 1] = u + " " + t;
    else out.push(t);
  }
  return out.filter((t, i) => out.indexOf(t) === i);
}

export function estrai(pagina: string): string[] {
  if (aPagamento(pagina)) return [];
  const { document } = parseHTML(pagina);
  let righe: string[] = [];
  const a = new Readability(document as never, { charThreshold: 300 }).parse();
  if (a?.content) {
    const dentro = parseHTML(`<html><body>${a.content}</body></html>`).document;
    for (const e of dentro.querySelectorAll("p,h2,h3,li,blockquote")) {
      if (e.querySelector("p,li")) continue;
      const t = (e.textContent ?? "").replace(/\s+/g, " ").trim();
      if (t.length > 1 && !SCARTA.test(t)) righe.push(t);
    }
    if (righe.join("").length < (a.textContent ?? "").trim().length * 0.6) {
      righe = (a.textContent ?? "").split(/\n+/).map((t) => t.replace(/\s+/g, " ").trim()).filter((t) => t.length > 1 && !SCARTA.test(t));
    }
  }
  const ld = corpoJsonLd(pagina).split(/\n+/).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (ld.join("").length > righe.join("").length * 1.1) righe = ld;
  righe = rifinisci(righe);
  return righe.join("").length >= 500 ? righe.slice(0, 400) : [];
}

async function testo(indirizzo: string) {
  let u = indirizzo;
  for (let i = 0; i < 4; i++) {
    if (!permesso(u)) return risposta({ errore: "testata" }, 403);
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(12000),
      headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "it-IT,it;q=0.9" } });
    const dove = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && dove) { await r.body?.cancel(); u = new URL(dove, u).href; continue; }
    if (!r.ok || !/html/.test(r.headers.get("content-type") ?? "")) { await r.body?.cancel(); return risposta({ p: [], stato: r.status }); }
    const dati = new Uint8Array(await r.arrayBuffer());
    if (dati.length > 6_000_000) return risposta({ p: [] });
    const inizio = new TextDecoder("latin1").decode(dati.subarray(0, 4000));
    const set = (r.headers.get("content-type")?.match(/charset=([\w-]+)/i) ?? inizio.match(/charset=["']?([\w-]+)/i) ?? [])[1] ?? "utf-8";
    let pagina: string;
    try { pagina = new TextDecoder(set).decode(dati); } catch { pagina = new TextDecoder().decode(dati); }
    return risposta({ p: estrai(pagina) });
  }
  return risposta({ p: [] });
}


// ---------------------------------------------------------------- avvisi con notifica
const DATI = "https://raw.githubusercontent.com/killarecordsgames/killa-news/telefono-dati/indice.json";
const piano = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const parole = (t: string) => piano(t).match(/[a-z0-9]+/g) ?? [];
type Notizia = { i: string; t: string; d?: string; f: string; q: number };
type Treno = { t: string; l: string; q: number };

export function pulisciParole(x: unknown): string[] {
  const out: string[] = [];
  for (const v of Array.isArray(x) ? x : []) {
    const s = String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (parole(s).some((w) => w.length >= 2) && !out.some((o) => piano(o) === piano(s))) out.push(s);
  }
  return out.slice(0, 30);
}

export function contiene(testo: string, parola: string) {
  const p = parole(parola), w = new Set(parole(testo));
  return p.length > 0 && p.every((x) => w.has(x));
}

// nei treni contano solo i nomi propri (le stazioni): «Milano Verona» sì, «sospesa» no
export function sullaLinea(titolo: string, parola: string) {
  const w = new Set((titolo.match(/\p{Lu}[\p{L}']*/gu) ?? []).map(piano));
  const p = parole(parola);
  return p.length > 0 && p.every((x) => w.has(x));
}

/** Che cosa notificare a una persona: [titolo, testo, url, chiavi nuove]. */
export function daDire(parole_: string[], treni: boolean, inviati: string[], creato: number,
  notizie: Notizia[], aperti: Treno[], risolti: Treno[]): [string, string, string, string[]] | null {
  const gia = new Set(inviati), nuove: string[] = [];
  const ora = Date.now() / 1000;
  const trovate: [string, Notizia][] = [];
  for (const n of notizie) {
    if (gia.has("n:" + n.i) || n.q < creato - 600 || ora - n.q > 6 * 3600) continue;
    const p = parole_.find((x) => contiene(n.t + " " + (n.d ?? ""), x));
    if (p) trovate.push([p, n]);
  }
  const vist: string[] = [];
  const uniche = trovate.sort((a, b) => b[1].q - a[1].q).filter(([, n]) => {  // stessa notizia da più giornali: una sola
    const w = parole(n.t).filter((x) => x.length > 3).map((x) => x.slice(0, 5));
    const doppia = vist.some((v) => { const c = w.filter((x) => v.includes(x)).length; return c >= 3 && c * 2 >= w.length; });
    vist.push(w.join(" "));
    return !doppia;
  });
  const linee: [string, Treno, boolean][] = [];
  if (treni) {
    for (const t of aperti) {
      const p = parole_.find((x) => sullaLinea(t.t, x));
      if (p && !gia.has("t:" + t.l + "|" + t.t)) linee.push([p, t, true]);
    }
    for (const t of risolti) {   // «è tornata regolare» solo a chi aveva saputo del problema
      const p = parole_.find((x) => sullaLinea(t.t, x));
      if (p && gia.has("tl:" + t.l) && !gia.has("t:" + t.l + "|" + t.t)) linee.push([p, t, false]);
    }
  }
  trovate.forEach(([, n]) => nuove.push("n:" + n.i));
  linee.forEach(([, t]) => nuove.push("t:" + t.l + "|" + t.t, "tl:" + t.l));
  if (!uniche.length && !linee.length) return null;
  if (linee.length) {
    const [, t] = linee[0];
    const altro = linee.length - 1 + uniche.length;
    return ["Treni: " + linee[0][0], t.t + "." + (altro ? ` E ${altro === 1 ? "un'altra novità" : `altre ${altro} novità`} sui tuoi argomenti.` : ""),
      "/killa-news-telefono?s=treni#notizie", nuove];
  }
  const [p, n] = uniche[0];
  return [`KILLA NEWS: ${p}`, `${n.t} (${n.f}).` + (uniche.length > 1 ? ` E ${uniche.length === 2 ? "un'altra notizia" : `altre ${uniche.length - 1} notizie`}.` : ""),
    `/killa-news-telefono?n=${n.i}#notizie`, nuove];
}

const servizio = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const endpointValido = (e: unknown) => typeof e === "string" && e.length < 1000 && /^https:\/\/[a-z0-9.-]+\//i.test(e);

async function avvisi(azione: string, corpo: Record<string, unknown>) {
  const db = servizio();
  if (azione === "avvisi_via") {
    if (!endpointValido(corpo.endpoint)) return risposta({ errore: "iscrizione" }, 400);
    await db.from("kn_avvisi").delete().eq("endpoint", corpo.endpoint);
    return risposta({ ok: 1 });
  }
  const { endpoint, p256dh, auth } = corpo as Record<string, string>;
  if (!endpointValido(endpoint) || typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 200 || auth.length > 100)
    return risposta({ errore: "iscrizione" }, 400);
  const { count } = await db.from("kn_avvisi").select("endpoint", { count: "exact", head: true });
  const esiste = (await db.from("kn_avvisi").select("endpoint").eq("endpoint", endpoint).maybeSingle()).data;
  if (!esiste && (count ?? 0) > 20000) return risposta({ errore: "troppi" }, 429);
  const riga = { endpoint, p256dh, auth, parole: pulisciParole(corpo.parole), treni: corpo.treni !== false,
    aggiornato: new Date().toISOString() };
  const { error } = esiste ? await db.from("kn_avvisi").update(riga).eq("endpoint", endpoint)
    : await db.from("kn_avvisi").insert({ ...riga, creato: new Date().toISOString(), inviati: [] });
  if (error) throw error;
  return risposta({ ok: 1, parole: riga.parole });
}

/** Chiamata ogni 10 minuti dal database. Chiunque la chiami non cambia niente: lavora solo se ci sono notizie nuove. */
async function controlla() {
  const db = servizio();
  const stato = (await db.from("kn_avvisi_stato").select("ora, giro").eq("id", 1).maybeSingle()).data;
  if (stato && Date.now() - new Date(stato.giro).getTime() < 4 * 60000) return risposta({ fatto: 0, motivo: "presto" });
  await db.from("kn_avvisi_stato").upsert({ id: 1, ora: stato?.ora ?? 0, giro: new Date().toISOString() });
  const d = await (await fetch(DATI + "?t=" + Date.now(), { signal: AbortSignal.timeout(20000) })).json();
  if (!d?.notizie || d.ora === stato?.ora) return risposta({ fatto: 0, motivo: "niente di nuovo" });
  const T = d.treni ?? { a: [], f: [] };
  const cfg = (await db.from("push_config").select("vapid_private").eq("id", 1).single()).data;
  const server = await webpush.ApplicationServer.new({ contactInformation: "mailto:info@killarecordsgames.com",
    vapidKeys: await webpush.importVapidKeys(JSON.parse(cfg!.vapid_private)) });
  let inviate = 0, persone = 0;
  for (let da = 0; ; da += 500) {
    const { data: righe, error } = await db.from("kn_avvisi").select("endpoint, p256dh, auth, parole, treni, inviati, creato")
      .order("endpoint").range(da, da + 499);
    if (error) throw error;
    for (const r of righe ?? []) {
      persone++;
      const cosa = daDire(r.parole ?? [], r.treni, r.inviati ?? [], new Date(r.creato).getTime() / 1000, d.notizie, T.a ?? [], T.f ?? []);
      if (!cosa) continue;
      const [titolo, testo, url, nuove] = cosa;
      try {
        // deno-lint-ignore no-explicit-any
        await server.subscribe({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }).pushTextMessage(JSON.stringify({ titolo, testo, url }), { ttl: 3 * 3600 } as any);
        inviate++;
        await db.from("kn_avvisi").update({ inviati: [...nuove, ...(r.inviati ?? [])].slice(0, 400) }).eq("endpoint", r.endpoint);
      } catch (e) {
        if (e instanceof webpush.PushMessageError && e.isGone()) await db.from("kn_avvisi").delete().eq("endpoint", r.endpoint);
        else console.error("notifica non inviata", e instanceof Error ? e.message : e);
      }
    }
    if (!righe || righe.length < 500) break;
  }
  await db.from("kn_avvisi_stato").upsert({ id: 1, ora: d.ora, giro: new Date().toISOString() });
  return risposta({ fatto: 1, persone, inviate });
}

// ---------------------------------------------------------------- sincronizzazione
type Voce = { t: number; x?: number; v?: unknown };
type Dati = { a: Record<string, Voce>; s: Record<string, Voce> };
const MAX = { a: 60, s: 300 };
const GIORNO = 86400000;

function voceValida(tipo: "a" | "s", k: string, e: unknown, ora: number): Voce | null {
  if (!e || typeof e !== "object") return null;
  const { t, x, v } = e as Voce;
  if (typeof t !== "number" || !isFinite(t) || t < 0) return null;
  const tempo = Math.min(Math.floor(t), ora);
  if (x) return { t: tempo, x: 1 };
  if (tipo === "a") return typeof v === "string" && v.trim() && v.length <= 60 && k.length <= 60 ? { t: tempo, v: v.trim() } : null;
  const n = v as Record<string, unknown>;
  if (!/^https?:\/\//.test(k) || k.length > 800 || !n || typeof n.t !== "string" || !n.t) return null;
  return { t: tempo, v: { t: n.t.slice(0, 400), f: String(n.f ?? "").slice(0, 120), q: Number(n.q) || 0, d: String(n.d ?? "").slice(0, 400) } };
}

export function unisci(vecchi: Partial<Dati>, nuovi: Partial<Dati>, ora: number): Dati {
  const out: Dati = { a: {}, s: {} };
  for (const tipo of ["a", "s"] as const) {
    for (const fonte of [vecchi?.[tipo], nuovi?.[tipo]]) {
      for (const [k, e] of Object.entries(fonte && typeof fonte === "object" ? fonte : {}).slice(0, 1500)) {
        if (k === "__proto__") continue;
        const v = voceValida(tipo, k, e, ora);
        if (v && (!out[tipo][k] || v.t >= out[tipo][k].t)) out[tipo][k] = v;
      }
    }
    // le voci tolte si ricordano per 90 giorni, poi si dimenticano; oltre il limite escono le più vecchie
    let voci = Object.entries(out[tipo]).filter(([, v]) => !v.x || ora - v.t < 90 * GIORNO).sort((p, q) => q[1].t - p[1].t);
    const vive = voci.filter(([, v]) => !v.x).slice(0, MAX[tipo]), tolte = voci.filter(([, v]) => v.x).slice(0, MAX[tipo]);
    voci = vive.concat(tolte);
    out[tipo] = Object.fromEntries(voci);
  }
  return out;
}

export const pulisciCodice = (c: unknown) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^KN/, "");
const codiceValido = (c: string) => c.length === 12 && [...c].every((x) => ALFABETO.includes(x));
async function impronta(c: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("killa-news:" + c));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sincronia(azione: string, corpo: Record<string, unknown>) {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  if (azione === "crea") {
    const { count } = await db.from("kn_sincronia").select("impronta", { count: "exact", head: true })
      .gte("creato", new Date(Date.now() - 3600000).toISOString());
    if ((count ?? 0) > 200) return risposta({ errore: "troppi" }, 429);
    const c = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => ALFABETO[b % 32]).join("");
    const dati = unisci({}, (corpo.dati ?? {}) as Partial<Dati>, Date.now());
    const { error } = await db.from("kn_sincronia").insert({ impronta: await impronta(c), dati });
    if (error) throw error;
    return risposta({ codice: `KN-${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`, dati });
  }
  const c = pulisciCodice(corpo.codice);
  if (!codiceValido(c)) return risposta({ errore: "codice" }, 404);
  const id = await impronta(c);
  if (azione === "cancella") {
    const { error } = await db.from("kn_sincronia").delete().eq("impronta", id);
    if (error) throw error;
    return risposta({ ok: 1 });
  }
  for (let i = 0; i < 5; i++) { // se telefono e PC scrivono insieme si rilegge e si riunisce
    const { data: r, error } = await db.from("kn_sincronia").select("dati,versione").eq("impronta", id).maybeSingle();
    if (error) throw error;
    if (!r) return risposta({ errore: "codice" }, 404);
    const dati = unisci(r.dati, (corpo.dati ?? {}) as Partial<Dati>, Date.now());
    const { data: w, error: ew } = await db.from("kn_sincronia").update({ dati, versione: r.versione + 1, aggiornato: new Date().toISOString() })
      .eq("impronta", id).eq("versione", r.versione).select("versione");
    if (ew) throw ew;
    if (w?.length) return risposta({ dati });
  }
  return risposta({ errore: "riprova" }, 409);
}

if (typeof Deno !== "undefined") Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return risposta({ errore: "metodo" }, 405);
  try {
    const grezzo = await req.text();
    if (grezzo.length > 400_000) return risposta({ errore: "troppo grande" }, 413);
    const corpo = JSON.parse(grezzo);
    if (corpo.azione === "testo") return await testo(String(corpo.url ?? ""));
    if (["crea", "sincronizza", "cancella"].includes(corpo.azione)) return await sincronia(corpo.azione, corpo);
    if (["avvisi", "avvisi_via"].includes(corpo.azione)) return await avvisi(corpo.azione, corpo);
    if (corpo.azione === "avvisi_controlla") return await controlla();
    return risposta({ errore: "azione" }, 400);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return risposta({ errore: "servizio" }, 500);
  }
});
