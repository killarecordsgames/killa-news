// Ticket di assistenza di KILLA NEWS (dalla versione 2.4.0).
// Azioni per gli utenti (nessuna email, nessun account):
//   crea      {nome, dove, testo, info_tecniche, versione} -> {numero, segreto}
//   miei      {ticket: [{numero, segreto}]}                -> {ticket: [...con i messaggi]}
//   rispondi  {numero, segreto, testo}
//   chiudi    {numero, segreto}
// Azioni per l'assistenza (campo "codice" = segreto ASSISTENZA_CODICE, mai nel codice pubblico):
//   admin_verifica, admin_lista {filtro: "da_rispondere"|"tutti"|"chiusi"}, admin_apri {numero},
//   admin_rispondi {numero, testo, chiudi}, admin_stato {numero, stato}
// Non vengono salvati indirizzi IP. Del codice segreto del ticket salviamo solo l'impronta sha256.
// Segreti: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (automatici), ASSISTENZA_CODICE,
// BREVO_API_KEY (già presente, per l'avviso via email all'assistenza; facoltativo).
import { createClient } from "jsr:@supabase/supabase-js@2";

const MITTENTE = { name: "KILLA NEWS", email: "info@killarecordsgames.com" };
const DESTINATARIO = Deno.env.get("SEGNALAZIONI_EMAIL") || "info@killarecordsgames.com";
const LIMITE_NUOVI_ORA = 40;     // ticket nuovi all'ora da tutti gli utenti insieme
const LIMITE_MESSAGGI_ORA = 120; // risposte degli utenti all'ora, contro gli abusi
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

function risposta(stato: number, dati: unknown) {
  return new Response(JSON.stringify(dati), { status: stato, headers: { ...CORS, "Content-Type": "application/json" } });
}
function esc(t: string) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function pulisci(v: unknown, max: number) {
  return String(v ?? "").replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
}
async function sha256(t: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function uguali(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function email(oggetto: string, html: string) {
  const chiave = Deno.env.get("BREVO_API_KEY");
  if (!chiave) return;
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": chiave, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: MITTENTE, to: [{ email: DESTINATARIO }], subject: oggetto, htmlContent: html }),
    });
    if (!r.ok) console.error("Brevo", r.status, (await r.text()).slice(0, 200));
  } catch (e) {
    console.error("Email non inviata", String(e));
  }
}
async function contaUltimaOra(tabella: string, colonna: string, filtro?: [string, string]) {
  let q = db.from(tabella).select("id", { count: "exact", head: true })
    .gte(colonna, new Date(Date.now() - 3600_000).toISOString());
  if (filtro) q = q.eq(filtro[0], filtro[1]);
  const { count } = await q;
  return count ?? 0;
}
async function messaggi(ids: number[]) {
  if (!ids.length) return new Map<number, unknown[]>();
  const { data } = await db.from("kn_ticket_msg").select("ticket_id, autore, testo, creato_il")
    .in("ticket_id", ids).order("id", { ascending: true });
  const m = new Map<number, unknown[]>();
  for (const r of data ?? []) {
    const k = r.ticket_id as number;
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push({ autore: r.autore, testo: r.testo, creato_il: r.creato_il });
  }
  return m;
}
async function ticketDelUtente(numero: unknown, segreto: unknown) {
  const n = Math.floor(Number(numero));
  const s = String(segreto ?? "");
  if (!n || !/^[0-9a-f]{32}$/.test(s)) return null;
  const { data } = await db.from("kn_ticket").select("*").eq("id", n).maybeSingle();
  if (!data || !uguali(data.segreto_hash, await sha256(s))) return null;
  return data;
}
function pubblico(t: Record<string, unknown>, msg: unknown[], admin = false) {
  const base: Record<string, unknown> = {
    numero: t.id, nome: t.nome, dove: t.dove, stato: t.stato, versione: t.versione,
    creato_il: t.creato_il, aggiornato_il: t.aggiornato_il, messaggi: msg,
  };
  if (admin) base.info_tecniche = t.info_tecniche;
  return base;
}

async function crea(b: Record<string, unknown>) {
  const nome = pulisci(b.nome, 60);
  const dove = pulisci(b.dove, 80);
  const testo = pulisci(b.testo, 4000);
  const info = pulisci(b.info_tecniche, 4000);
  const versione = pulisci(b.versione, 20);
  if (!nome) return risposta(400, { errore: "Scrivi un nome o un soprannome" });
  if (!dove) return risposta(400, { errore: "Scegli dove hai trovato il problema" });
  if (testo.length < 3) return risposta(400, { errore: "Scrivi una descrizione" });
  if (versione && !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(versione)) return risposta(400, { errore: "Versione non valida" });
  if (await contaUltimaOra("kn_ticket", "creato_il") >= LIMITE_NUOVI_ORA) {
    return risposta(429, { errore: "Troppe segnalazioni in questo momento, riprova più tardi" });
  }
  const segreto = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const { data, error } = await db.from("kn_ticket")
    .insert({ nome, dove, versione, info_tecniche: info, segreto_hash: await sha256(segreto) }).select("id").single();
  if (error || !data) {
    console.error("Ticket non salvato", error?.message);
    return risposta(500, { errore: "Salvataggio non riuscito" });
  }
  const { error: e2 } = await db.from("kn_ticket_msg").insert({ ticket_id: data.id, autore: "utente", testo });
  if (e2) {
    console.error("Messaggio non salvato", e2.message);
    return risposta(500, { errore: "Salvataggio non riuscito" });
  }
  await email(`KILLA NEWS - nuovo ticket n. ${data.id}: ${dove}`,
    `<h1>Nuovo ticket n. ${data.id}</h1><p><b>Nome:</b> ${esc(nome)}<br><b>Dove:</b> ${esc(dove)}<br>` +
    `<b>Versione:</b> ${esc(versione)}</p><h2>Descrizione</h2><p style="white-space:pre-wrap">${esc(testo)}</p>` +
    `<p>Rispondi da KILLA NEWS: menu Killa Records, Assistenza: ticket degli utenti.</p>`);
  return risposta(200, { ok: true, numero: data.id, segreto });
}

async function miei(b: Record<string, unknown>) {
  const elenco = Array.isArray(b.ticket) ? (b.ticket as Record<string, unknown>[]).slice(0, 50) : [];
  const trovati: Record<string, unknown>[] = [];
  for (const x of elenco) {
    const t = await ticketDelUtente(x?.numero, x?.segreto);
    if (t) trovati.push(t);
  }
  const msg = await messaggi(trovati.map((t) => t.id as number));
  return risposta(200, { ticket: trovati.map((t) => pubblico(t, msg.get(t.id as number) ?? [])) });
}

async function rispondiUtente(b: Record<string, unknown>) {
  const t = await ticketDelUtente(b.numero, b.segreto);
  if (!t) return risposta(404, { errore: "Ticket non trovato" });
  const testo = pulisci(b.testo, 4000);
  if (!testo) return risposta(400, { errore: "Scrivi un messaggio" });
  if (await contaUltimaOra("kn_ticket_msg", "creato_il", ["autore", "utente"]) >= LIMITE_MESSAGGI_ORA) {
    return risposta(429, { errore: "Troppi messaggi in questo momento, riprova più tardi" });
  }
  await db.from("kn_ticket_msg").insert({ ticket_id: t.id, autore: "utente", testo });
  await db.from("kn_ticket").update({ stato: "nuovo", aggiornato_il: new Date().toISOString() }).eq("id", t.id);
  await email(`KILLA NEWS - risposta dell'utente al ticket n. ${t.id}`,
    `<h1>Ticket n. ${t.id}: ${esc(t.nome)} ha risposto</h1><p style="white-space:pre-wrap">${esc(testo)}</p>`);
  return risposta(200, { ok: true });
}

async function chiudiUtente(b: Record<string, unknown>) {
  const t = await ticketDelUtente(b.numero, b.segreto);
  if (!t) return risposta(404, { errore: "Ticket non trovato" });
  await db.from("kn_ticket").update({ stato: "chiuso", aggiornato_il: new Date().toISOString() }).eq("id", t.id);
  return risposta(200, { ok: true });
}

async function admin(azione: string, b: Record<string, unknown>) {
  const atteso = Deno.env.get("ASSISTENZA_CODICE") || "";
  if (atteso.length < 12) return risposta(503, { errore: "Codice dell'assistenza non ancora impostato sul server" });
  if (!uguali(String(b.codice ?? ""), atteso)) {
    await new Promise((r) => setTimeout(r, 1500));
    return risposta(403, { errore: "Codice dell'assistenza non valido" });
  }
  if (azione === "admin_verifica") return risposta(200, { ok: true });
  if (azione === "admin_lista") {
    let q = db.from("kn_ticket").select("*").order("aggiornato_il", { ascending: false }).limit(200);
    if (b.filtro === "da_rispondere") q = q.eq("stato", "nuovo");
    else if (b.filtro === "chiusi") q = q.eq("stato", "chiuso");
    const { data } = await q;
    const lista = data ?? [];
    const msg = await messaggi(lista.map((t) => t.id as number));
    return risposta(200, { ticket: lista.map((t) => pubblico(t, msg.get(t.id as number) ?? [], true)) });
  }
  const n = Math.floor(Number(b.numero));
  const { data: t } = await db.from("kn_ticket").select("*").eq("id", n).maybeSingle();
  if (!t) return risposta(404, { errore: "Ticket non trovato" });
  if (azione === "admin_apri") {
    const msg = await messaggi([t.id]);
    return risposta(200, { ticket: pubblico(t, msg.get(t.id) ?? [], true) });
  }
  if (azione === "admin_rispondi") {
    const testo = pulisci(b.testo, 4000);
    if (!testo) return risposta(400, { errore: "Scrivi la risposta" });
    await db.from("kn_ticket_msg").insert({ ticket_id: t.id, autore: "assistenza", testo });
    await db.from("kn_ticket").update({ stato: b.chiudi ? "chiuso" : "risposto", aggiornato_il: new Date().toISOString() })
      .eq("id", t.id);
    return risposta(200, { ok: true });
  }
  if (azione === "admin_stato") {
    const stato = String(b.stato ?? "");
    if (!["nuovo", "risposto", "chiuso"].includes(stato)) return risposta(400, { errore: "Stato non valido" });
    await db.from("kn_ticket").update({ stato, aggiornato_il: new Date().toISOString() }).eq("id", t.id);
    return risposta(200, { ok: true });
  }
  return risposta(400, { errore: "Azione sconosciuta" });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return risposta(405, { errore: "Usa POST" });
  let b: Record<string, unknown>;
  try {
    const testo = await req.text();
    if (testo.length > 20000) return risposta(413, { errore: "Richiesta troppo grande" });
    b = JSON.parse(testo);
  } catch {
    return risposta(400, { errore: "Dati non validi" });
  }
  const azione = String(b.azione ?? "");
  try {
    if (azione === "crea") return await crea(b);
    if (azione === "miei") return await miei(b);
    if (azione === "rispondi") return await rispondiUtente(b);
    if (azione === "chiudi") return await chiudiUtente(b);
    if (azione.startsWith("admin_")) return await admin(azione, b);
    return risposta(400, { errore: "Azione sconosciuta" });
  } catch (e) {
    console.error("Errore", String(e));
    return risposta(500, { errore: "Errore del server" });
  }
});
