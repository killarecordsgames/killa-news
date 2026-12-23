// Segnalazioni di KILLA NEWS inviate direttamente dal programma (dalla versione 2.3.0).
// L'utente non deve usare la sua email: il programma manda tipo, testo, versione e, solo se
// l'utente lo sceglie, informazioni tecniche e un contatto facoltativo.
// Non vengono salvati indirizzi IP. La segnalazione viene salvata nella tabella
// kn_segnalazioni e inoltrata per email a Killa Records con Brevo.
// Segreti: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (automatici), BREVO_API_KEY (già presente).
// Facoltativo: SEGNALAZIONI_EMAIL (dove arrivano; predefinito info@killarecordsgames.com).
import { createClient } from "jsr:@supabase/supabase-js@2";

const TIPI = new Set([
  "Problema o errore del programma", "Problema con NVDA o con l'accessibilità",
  "Testata da aggiungere o notizie che non arrivano", "Suggerimento o nuova idea", "Altro",
]);
const MITTENTE = { name: "KILLA NEWS", email: "info@killarecordsgames.com" };
const DESTINATARIO = Deno.env.get("SEGNALAZIONI_EMAIL") || "info@killarecordsgames.com";
const LIMITE_ORA = 40; // massimo di segnalazioni all'ora da tutti gli utenti insieme, contro gli abusi
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function risposta(stato: number, dati: unknown) {
  return new Response(JSON.stringify(dati), { status: stato, headers: { ...CORS, "Content-Type": "application/json" } });
}
function esc(t: string) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function pulisci(v: unknown, max: number) {
  return String(v ?? "").replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
}

async function email(oggetto: string, html: string) {
  const chiave = Deno.env.get("BREVO_API_KEY");
  if (!chiave) throw new Error("manca BREVO_API_KEY");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": chiave, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: MITTENTE, to: [{ email: DESTINATARIO }], subject: oggetto, htmlContent: html }),
  });
  if (!r.ok) throw new Error("Brevo " + r.status + " " + (await r.text()).slice(0, 200));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return risposta(405, { errore: "Usa POST" });
  let b: Record<string, unknown>;
  try {
    const testo = await req.text();
    if (testo.length > 12000) return risposta(413, { errore: "Segnalazione troppo lunga" });
    b = JSON.parse(testo);
  } catch {
    return risposta(400, { errore: "Dati non validi" });
  }
  const tipo = pulisci(b.tipo, 80);
  const testo = pulisci(b.testo, 4000);
  const info = pulisci(b.info_tecniche, 4000);
  const contatto = pulisci(b.contatto, 200);
  const versione = pulisci(b.versione, 20);
  if (!TIPI.has(tipo)) return risposta(400, { errore: "Tipo di segnalazione non valido" });
  if (testo.length < 3) return risposta(400, { errore: "Scrivi una descrizione" });
  if (versione && !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(versione)) return risposta(400, { errore: "Versione non valida" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const unOraFa = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from("kn_segnalazioni").select("id", { count: "exact", head: true }).gte("creata_il", unOraFa);
  if ((count ?? 0) >= LIMITE_ORA) return risposta(429, { errore: "Troppe segnalazioni in questo momento, riprova più tardi" });

  const { data, error } = await db.from("kn_segnalazioni")
    .insert({ tipo, testo, info_tecniche: info, contatto, versione }).select("id").single();
  if (error) {
    console.error("Errore nel salvataggio della segnalazione", error.message);
    return risposta(500, { errore: "Salvataggio non riuscito" });
  }
  const numero = data.id;
  try {
    const html = `<h1>Segnalazione n. ${numero} da KILLA NEWS ${esc(versione)}</h1>` +
      `<p><b>Tipo:</b> ${esc(tipo)}</p>` +
      `<h2>Descrizione</h2><p style="white-space:pre-wrap">${esc(testo)}</p>` +
      (contatto ? `<p><b>Contatto per la risposta:</b> ${esc(contatto)}</p>` : `<p>L'utente non ha lasciato un contatto.</p>`) +
      (info ? `<h2>Informazioni tecniche</h2><pre>${esc(info)}</pre>` : "");
    await email(`KILLA NEWS - segnalazione n. ${numero}: ${tipo}`, html);
  } catch (e) {
    // La segnalazione è comunque salvata nella tabella: l'email è solo un avviso.
    console.error("Email della segnalazione non inviata", String(e));
  }
  return risposta(200, { ok: true, numero });
});
