// Killa Radio – il lunedì delle dediche.
// Da martedì a sabato i membri della Killa Family mandano una dedica con una canzone della radio.
// Domenica (e lunedì mattina) l'amministratore approva o scarta. Lunedì alle 12:00 le prenotazioni
// si chiudono: le dediche approvate ricevono un orario tra le 17:30 e le 22:30, in ordine di arrivo,
// e a ognuno arriva la notifica con l'orario; poco prima della messa in onda arriva il promemoria.
import { createClient } from "npm:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ORIGINI = ["https://www.killarecordsgames.com", "https://killarecordsgames.com"];
const PALINSESTO = "https://killarecordsgames.github.io/killa-news/radio/palinsesto.json";
const MAX_DEDICHE = 45;          // 5 ore / 45 = un posto ogni 6 minuti e 40 secondi
const DURATA_PROGRAMMA = 5 * 3600;

function intestazioni(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINI.includes(o) ? o : ORIGINI[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

// ---------- ore italiane ----------
function partiRoma(ms: number) {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, weekday: "short",
  }).formatToParts(new Date(ms));
  const g = (t: string) => f.find((p) => p.type === t)?.value || "0";
  const giorni: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    a: +g("year"), m: +g("month"), g: +g("day"), h: +g("hour") % 24, min: +g("minute"), s: +g("second"),
    sett: giorni[g("weekday")],
  };
}
function romaAUtc(data: string, h: number, min: number) { // "2026-12-07", 17, 30 -> millisecondi UTC
  const [a, m, g] = data.split("-").map(Number);
  let t = Date.UTC(a, m - 1, g, h, min);
  for (let i = 0; i < 2; i++) {
    const p = partiRoma(t);
    const comeUtc = Date.UTC(p.a, p.m - 1, p.g, p.h, p.min, p.s);
    t += Date.UTC(a, m - 1, g, h, min) - comeUtc;
  }
  return t;
}
function piuGiorni(data: string, n: number) {
  const [a, m, g] = data.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, g + n)).toISOString().slice(0, 10);
}
function oraItaliana(ms: number) {
  return new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" })
    .format(new Date(ms));
}
function settimana(ora = Date.now()) {
  const p = partiRoma(ora);
  const oggi = `${p.a}-${String(p.m).padStart(2, "0")}-${String(p.g).padStart(2, "0")}`;
  const delta = p.sett === 1 ? 0 : p.sett === 0 ? 1 : 8 - p.sett;
  const lunedi = piuGiorni(oggi, delta);
  return {
    lunedi,
    aperte: p.sett >= 2 && p.sett <= 6,
    chiusura: romaAUtc(lunedi, 12, 0),
    inizio: romaAUtc(lunedi, 17, 30),
    fine: romaAUtc(lunedi, 22, 30),
  };
}

// ---------- canzoni della radio ----------
type Brano = { file: string; titolo: string; artista: string; durata: number };
let catalogo: { quando: number; brani: Brano[] } | null = null;
async function brani(): Promise<Brano[]> {
  if (catalogo && Date.now() - catalogo.quando < 600000) return catalogo.brani;
  const p = await (await fetch(PALINSESTO)).json();
  const lista: Brano[] = (p.brani || []).map((b: Record<string, unknown>) => ({
    file: String(b.file), titolo: String(b.titolo || ""), artista: String(b.artista || ""), durata: Number(b.durata) || 0,
  })).filter((b: Brano) => b.file && b.titolo);
  lista.sort((x, y) =>
    (x.artista === "Abdu Killa" ? 0 : 1) - (y.artista === "Abdu Killa" ? 0 : 1) ||
    x.titolo.localeCompare(y.titolo, "it"));
  catalogo = { quando: Date.now(), brani: lista };
  return lista;
}

// ---------- chi chiama ----------
async function utente(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await sb.auth.getUser(token);
  return data?.user || null;
}
async function eAdmin(id: string) {
  return !!(await sb.from("admins").select("user_id").eq("user_id", id).maybeSingle()).data;
}
async function membro(id: string) {
  return (await sb.from("vault_membri").select("nickname").eq("user_id", id).maybeSingle()).data;
}

// ---------- notifiche ----------
let server: webpush.ApplicationServer | null = null;
async function invia(endpoint: string | null, titolo: string, testo: string, url = "/vault") {
  if (!endpoint) return false;
  const s = (await sb.from("push_iscrizioni").select("id, endpoint, p256dh, auth").eq("endpoint", endpoint).maybeSingle()).data;
  if (!s) return false;
  if (!server) {
    const cfg = (await sb.from("push_config").select("vapid_private").eq("id", 1).single()).data;
    if (!cfg) return false;
    server = await webpush.ApplicationServer.new({
      contactInformation: "mailto:info@killarecordsgames.com",
      vapidKeys: await webpush.importVapidKeys(JSON.parse(cfg.vapid_private)),
    });
  }
  try {
    const iscritto = server.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } });
    // deno-lint-ignore no-explicit-any
    await iscritto.pushTextMessage(JSON.stringify({ titolo, testo, url }), { ttl: 3600 } as any);
    return true;
  } catch (e) {
    if (e instanceof webpush.PushMessageError && e.isGone()) await sb.from("push_iscrizioni").delete().eq("id", s.id);
    return false;
  }
}

// ---------- chiusura del lunedì: orari e avvisi ----------
async function chiudi() {
  const w = settimana();
  if (Date.now() < w.chiusura) return;
  const presa = await sb.from("dediche_settimane").insert({ settimana: w.lunedi }).select("settimana");
  if (presa.error) return; // già chiusa (o chiusa ora da un'altra chiamata)
  await sb.from("dediche").update({ stato: "scaduta" }).eq("settimana", w.lunedi).eq("stato", "in_attesa");
  const { data: ok } = await sb.from("dediche").select("id, endpoint")
    .eq("settimana", w.lunedi).eq("stato", "approvata").order("creata_il", { ascending: true });
  const lista = ok || [];
  const passo = lista.length ? Math.floor(DURATA_PROGRAMMA / lista.length) : 0;
  for (let i = 0; i < lista.length; i++) {
    const quando = w.inizio + i * passo * 1000;
    await sb.from("dediche").update({ orario: new Date(quando).toISOString() }).eq("id", lista[i].id);
    if (await invia(lista[i].endpoint, "La tua dedica va in onda lunedì!",
      `Killa Radio trasmetterà la tua dedica oggi alle ${oraItaliana(quando)}. Tieni la radio accesa!`)) {
      await sb.from("dediche").update({ avviso_orario: new Date().toISOString() }).eq("id", lista[i].id);
    }
  }
  await sb.from("dediche_settimane").update({ totale: lista.length }).eq("settimana", w.lunedi);
}

async function promemoria() {
  await chiudi();
  const ora = Date.now();
  const { data } = await sb.from("dediche").select("id, endpoint, orario")
    .eq("stato", "approvata").is("promemoria", null).not("orario", "is", null)
    .gte("orario", new Date(ora - 60000).toISOString()).lte("orario", new Date(ora + 12 * 60000).toISOString());
  let inviati = 0;
  for (const d of data || []) {
    const presa = await sb.from("dediche").update({ promemoria: new Date().toISOString() })
      .eq("id", d.id).is("promemoria", null).select("id");
    if (!presa.data?.length) continue;
    const quando = Date.parse(d.orario);
    if (await invia(d.endpoint, "La tua dedica sta per essere trasmessa!",
      `Accendi Killa Radio: alle ${oraItaliana(quando)} tocca a te.`)) inviati++;
  }
  return inviati;
}

function pulito(t: unknown, max: number) {
  return String(t || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function vista(d: Record<string, unknown>) {
  return {
    id: d.id, testo: d.testo, brano: d.brano_titolo, artista: d.brano_artista, stato: d.stato,
    orario: d.orario ? oraItaliana(Date.parse(String(d.orario))) : null, settimana: d.settimana,
  };
}

Deno.serve(async (req) => {
  const h = intestazioni(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const rispondi = (o: unknown, stato = 200) => new Response(JSON.stringify(o), { status: stato, headers: h });
  if (req.method !== "POST") return rispondi({ errore: "Metodo non consentito" }, 405);
  let corpo: Record<string, unknown> = {};
  try { corpo = await req.json(); } catch { /* vuoto */ }
  const azione = String(corpo.azione || "");

  try {
    // azioni di servizio, chiamate dal programma automatico del lunedì
    if (azione === "promemoria") return rispondi({ ok: true, inviati: await promemoria() });
    if (azione === "scaletta") {
      await chiudi();
      const w = settimana();
      const chiusa = (await sb.from("dediche_settimane").select("totale").eq("settimana", w.lunedi).maybeSingle()).data;
      if (!chiusa) return rispondi({ ok: true, settimana: w.lunedi, chiusa: false, dediche: [] });
      const { data } = await sb.from("dediche").select("id, nickname, testo, brano_file, brano_titolo, brano_artista, brano_durata, orario")
        .eq("settimana", w.lunedi).eq("stato", "approvata").order("orario", { ascending: true });
      return rispondi({ ok: true, settimana: w.lunedi, chiusa: true, dediche: data || [] });
    }

    const u = await utente(req);
    if (!u) return rispondi({ errore: "Devi entrare nel Vault" }, 401);
    const admin = await eAdmin(u.id);
    const m = await membro(u.id);
    if (!m && !admin) return rispondi({ errore: "Le dediche sono riservate alla Killa Family" }, 403);
    const w = settimana();

    if (azione === "stato") {
      await chiudi();
      const mia = (await sb.from("dediche").select("*").eq("user_id", u.id).eq("settimana", w.lunedi).maybeSingle()).data;
      return rispondi({
        ok: true, aperte: w.aperte, lunedi: w.lunedi, brani: await brani(),
        mia: mia ? vista(mia) : null,
      });
    }

    if (azione === "invia") {
      if (!w.aperte) return rispondi({ errore: "Le dediche si possono mandare da martedì a sabato." }, 400);
      if (!m) return rispondi({ errore: "Le dediche sono riservate ai membri della Killa Family" }, 403);
      const testo = pulito(corpo.testo, 200);
      if (testo.length < 3) return rispondi({ errore: "Scrivi la tua dedica (almeno qualche parola)." }, 400);
      const b = (await brani()).find((x) => x.file === String(corpo.brano));
      if (!b) return rispondi({ errore: "Scegli una canzone dall'elenco." }, 400);
      const ep = String(corpo.endpoint || "");
      const esistente = (await sb.from("dediche").select("id, stato").eq("user_id", u.id).eq("settimana", w.lunedi).maybeSingle()).data;
      if (esistente && esistente.stato !== "in_attesa") {
        return rispondi({ errore: "Questa settimana hai già una dedica: ne puoi mandare una a settimana." }, 400);
      }
      const riga = {
        user_id: u.id, nickname: m.nickname, testo, brano_file: b.file, brano_titolo: b.titolo,
        brano_artista: b.artista, brano_durata: b.durata, settimana: w.lunedi,
        endpoint: /^https:\/\//.test(ep) ? ep.slice(0, 1000) : null,
      };
      const r = esistente
        ? await sb.from("dediche").update({ ...riga, creata_il: new Date().toISOString() }).eq("id", esistente.id).select("*").single()
        : await sb.from("dediche").insert(riga).select("*").single();
      if (r.error) throw r.error;
      return rispondi({ ok: true, mia: vista(r.data) });
    }

    if (azione === "ritira") {
      await sb.from("dediche").delete().eq("user_id", u.id).eq("settimana", w.lunedi).eq("stato", "in_attesa");
      return rispondi({ ok: true });
    }

    // ---------- amministratore ----------
    if (!admin) return rispondi({ errore: "Solo per l'amministratore" }, 403);

    if (azione === "admin_lista") {
      await chiudi();
      const { data } = await sb.from("dediche").select("id, nickname, testo, brano_titolo, brano_artista, stato, orario, creata_il")
        .eq("settimana", w.lunedi).order("creata_il", { ascending: true });
      const chiusa = Date.now() >= w.chiusura;
      return rispondi({
        ok: true, lunedi: w.lunedi, chiusa, dediche: (data || []).map((d) => ({
          ...d, orario: d.orario ? oraItaliana(Date.parse(d.orario)) : null,
        })),
      });
    }

    if (azione === "admin_decidi") {
      if (Date.now() >= w.chiusura) return rispondi({ errore: "Le dediche di questa settimana sono già chiuse." }, 400);
      const stato = corpo.stato === "approvata" ? "approvata" : corpo.stato === "scartata" ? "scartata" : "";
      if (!stato) return rispondi({ errore: "Scelta non valida" }, 400);
      if (stato === "approvata") {
        const { count } = await sb.from("dediche").select("id", { count: "exact", head: true })
          .eq("settimana", w.lunedi).eq("stato", "approvata");
        if ((count || 0) >= MAX_DEDICHE) return rispondi({ errore: `Hai già approvato ${MAX_DEDICHE} dediche: è il massimo per 5 ore.` }, 400);
      }
      const r = await sb.from("dediche").update({ stato, decisa_il: new Date().toISOString() })
        .eq("id", Number(corpo.id)).eq("settimana", w.lunedi).select("id, endpoint").maybeSingle();
      if (r.error) throw r.error;
      if (r.data && stato === "approvata") {
        await invia(r.data.endpoint, "La tua dedica è stata approvata!",
          "Andrà in onda lunedì su Killa Radio, tra le 17:30 e le 22:30. Lunedì a mezzogiorno saprai l'orario esatto.");
      }
      return rispondi({ ok: true });
    }

    return rispondi({ errore: "Azione sconosciuta" }, 400);
  } catch (e) {
    console.error("killa-dediche errore:", e);
    return rispondi({ errore: "Errore del server" }, 500);
  }
});
