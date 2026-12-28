// NEXT UP BATTLE - funzione Supabase delle sfide per beatmaker e cantanti.
// Azioni pubbliche: registra, genitore_info, genitore_approva.
// Azioni con accesso fatto: reinvia_genitore, scrivi (messaggio a Killa Records).
// Azioni dell'amministratore (tabella admins): messaggio, proclama.
// Segreti: BREVO_API_KEY (già presente). Facoltativo: NEXTUP_ADMIN_EMAIL.
import { createClient } from "npm:@supabase/supabase-js@2";

const DOMINI = ["https://www.killarecordsgames.com", "https://killarecordsgames.com"];
const SITO = "https://www.killarecordsgames.com";
const PAGINA = SITO + "/nextup";
const MITTENTE = { name: "Next Up Battle · Killa Records", email: "info@killarecordsgames.com" };
const ADMIN_EMAIL = Deno.env.get("NEXTUP_ADMIN_EMAIL") || "info@killarecordsgames.com";
const EMAIL_VALIDA = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const NOME_VALIDO = /^[A-Za-z0-9 ._-]{3,24}$/;
const LINK_VALIDO = /^https:\/\/[^\s<>"]{3,200}$/;

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Lingua = "it" | "en";
type Dati = Record<string, unknown>;

function cors(origine: string | null) {
  return {
    "Access-Control-Allow-Origin": origine && DOMINI.includes(origine) ? origine : DOMINI[0],
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function rispondi(stato: number, dati: unknown, origine: string | null) {
  return new Response(JSON.stringify(dati), { status: stato, headers: { ...cors(origine), "Content-Type": "application/json; charset=utf-8" } });
}
const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const L = (lingua: Lingua, it: string, en: string) => (lingua === "en" ? en : it);

async function sha256(testo: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(testo));
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function nuovoToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
}
function anni(data: string) {
  const n = new Date(data + "T12:00:00Z");
  if (isNaN(n.getTime())) return -1;
  const o = new Date();
  let a = o.getUTCFullYear() - n.getUTCFullYear();
  if (o.getUTCMonth() < n.getUTCMonth() || (o.getUTCMonth() === n.getUTCMonth() && o.getUTCDate() < n.getUTCDate())) a--;
  return a;
}

function paginaEmail(lingua: Lingua, titolo: string, corpo: string) {
  return `<!DOCTYPE html><html lang="${lingua}"><head><meta charset="utf-8"><title>${esc(titolo)}</title></head>
<body style="margin:0;background:#100b18;font-family:Arial,Helvetica,sans-serif;color:#ffffff">
<div style="max-width:560px;margin:0 auto;padding:32px 22px">
<p style="letter-spacing:3px;color:#c084fc;font-size:13px;margin:0 0 6px">NEXT UP BATTLE · KILLA RECORDS</p>
<h1 style="font-size:24px;margin:0 0 18px">${esc(titolo)}</h1>${corpo}
<p style="color:#d0c5dc;font-size:13px;margin-top:32px">Killa Records · <a href="${SITO}" style="color:#c084fc">killarecordsgames.com</a></p>
</div></body></html>`;
}
const pulsante = (href: string, testo: string) =>
  `<p><a href="${href}" style="display:inline-block;background:#a855f7;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(testo)}</a></p>`;

async function inviaEmail(a: { email: string; name?: string }, oggetto: string, html: string) {
  const chiave = Deno.env.get("BREVO_API_KEY");
  if (!chiave) throw new Error("manca BREVO_API_KEY");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": chiave, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: MITTENTE, to: [a], subject: oggetto, htmlContent: html }),
  });
  if (!r.ok) throw new Error("Brevo " + r.status + " " + (await r.text()).slice(0, 200));
}

async function utenteDa(req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data } = await sb.auth.getUser(jwt);
  return data?.user ?? null;
}
async function eAdmin(userId: string) {
  const { data } = await sb.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  return !!data;
}

async function emailGenitore(lingua: Lingua, genitore: string, nomeArte: string, token: string) {
  const link = `${PAGINA}?genitore=${token}`;
  await inviaEmail({ email: genitore },
    L(lingua, `Approvazione per ${nomeArte} su Next Up Battle`, `Approval for ${nomeArte} on Next Up Battle`),
    paginaEmail(lingua, L(lingua, "Serve la tua approvazione", "Your approval is needed"), L(lingua,
      `<p>Un ragazzo o una ragazza con il nome d'arte <strong>${esc(nomeArte)}</strong> si è iscritto a <strong>Next Up Battle</strong>, la sfida musicale online di Killa Records, e ha indicato questa email come genitore o tutore.</p>
<p>Può già caricare la sua musica e farsi votare. Per <strong>vincere, firmare il contratto e ricevere i guadagni</strong> di una canzone serve la tua approvazione.</p>
<p>Nella pagina trovi il regolamento e la privacy. Se non conosci questa iscrizione, ignora l'email.</p>`,
      `<p>A young person with the artist name <strong>${esc(nomeArte)}</strong> joined <strong>Next Up Battle</strong>, the online music battle by Killa Records, and gave this email as their parent or guardian.</p>
<p>They can already upload music and get votes. To <strong>win, sign the contract and receive earnings</strong> from a song, your approval is needed.</p>
<p>The page shows the rules and privacy notice. If you don't know about this, ignore this email.</p>`) +
      pulsante(link, L(lingua, "Leggi e approva", "Read and approve"))));
}

// ---------- azioni pubbliche ----------
async function registra(c: Dati, origine: string | null) {
  if (c.sito) return rispondi(200, { ok: true }, origine); // campo trappola
  const lingua: Lingua = c.lingua === "en" ? "en" : "it";
  const nomeArte = String(c.nome_arte || "").trim().replace(/\s+/g, " ");
  const email = String(c.email || "").trim().toLowerCase();
  const password = String(c.password || "");
  const nascita = String(c.data_nascita || "");
  const genitore = String(c.genitore || "").trim().toLowerCase();
  const eta = anni(nascita);
  const e = (it: string, en: string) => rispondi(400, { errore: L(lingua, it, en) }, origine);

  if (!NOME_VALIDO.test(nomeArte)) return e("Il nome d'arte deve avere da 3 a 24 caratteri: lettere senza accenti, numeri, spazio, punto, trattino.", "The artist name needs 3 to 24 characters: letters, numbers, space, dot, dash.");
  if (!EMAIL_VALIDA.test(email) || email.length > 254) return e("L'indirizzo email non sembra corretto.", "The email address doesn't look right.");
  if (password.length < 10) return e("La password deve avere almeno 10 caratteri.", "The password needs at least 10 characters.");
  if (eta < 0 || eta > 110) return e("Scrivi una data di nascita valida.", "Enter a valid date of birth.");
  if (eta < 14) return e("Per partecipare a Next Up Battle servono almeno 14 anni.", "You must be at least 14 to take part in Next Up Battle.");
  const minorenne = eta < 18;
  if (minorenne && (!EMAIL_VALIDA.test(genitore) || genitore === email)) return e("Hai meno di 18 anni: scrivi l'email di un genitore o tutore (diversa dalla tua).", "You are under 18: enter a parent or guardian email (different from yours).");
  if (c.accetto !== true) return e("Devi accettare il regolamento e la privacy.", "You must accept the rules and privacy notice.");
  const link = String(c.link_social || "").trim();
  if (link && !LINK_VALIDO.test(link)) return e("Il link social deve iniziare con https://", "The social link must start with https://");

  const unOraFa = new Date(Date.now() - 3600000).toISOString();
  const { count } = await sb.from("nub_artisti").select("user_id", { count: "exact", head: true }).gte("creato_il", unOraFa);
  if ((count ?? 0) >= 60) return rispondi(429, { errore: L(lingua, "Troppe iscrizioni in questo momento. Riprova tra un'ora.", "Too many sign-ups right now. Try again in an hour.") }, origine);
  const { data: stessoNome } = await sb.from("nub_artisti").select("user_id").ilike("nome_arte", nomeArte).maybeSingle();
  if (stessoNome) return e("Questo nome d'arte è già usato. Scegline un altro.", "This artist name is taken. Choose another one.");

  let userId = "";
  let nuovo = false;
  const gen = await sb.auth.admin.generateLink({ type: "signup", email, password, options: { redirectTo: PAGINA, data: { nome_arte: nomeArte } } });
  if (gen.data?.user) {
    userId = gen.data.user.id;
    nuovo = !gen.data.user.email_confirmed_at;
  } else {
    // C'è già un account con questa email (Vault, giochi): serve la sua password
    const { data: login } = await createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } })
      .auth.signInWithPassword({ email, password });
    if (!login?.user) return e("Esiste già un account con questa email: scrivi la password che usi già sul sito.", "An account with this email already exists: enter the password you already use on the site.");
    userId = login.user.id;
  }
  const { data: gia } = await sb.from("nub_artisti").select("user_id").eq("user_id", userId).maybeSingle();
  if (gia) return e("Sei già iscritto a Next Up Battle: entra con email e password.", "You are already registered: sign in with email and password.");

  const ins1 = await sb.from("nub_artisti").insert({ user_id: userId, nome_arte: nomeArte, lingua, link_social: link });
  if (ins1.error) { console.error("artisti", ins1.error); return rispondi(500, { errore: L(lingua, "Non riesco a completare l'iscrizione. Riprova tra poco.", "Sign-up failed. Try again shortly.") }, origine); }
  const ins2 = await sb.from("nub_privati").insert({
    user_id: userId, data_nascita: nascita,
    instagram: String(c.instagram || "").slice(0, 40), telegram: String(c.telegram || "").slice(0, 40), telefono: String(c.telefono || "").slice(0, 30),
  });
  if (ins2.error) { console.error("privati", ins2.error); await sb.from("nub_artisti").delete().eq("user_id", userId); return rispondi(500, { errore: L(lingua, "Non riesco a completare l'iscrizione. Riprova tra poco.", "Sign-up failed. Try again shortly.") }, origine); }

  try {
    if (nuovo && gen.data?.properties?.action_link) {
      await inviaEmail({ email, name: nomeArte }, L(lingua, "Conferma la tua email per Next Up Battle", "Confirm your email for Next Up Battle"),
        paginaEmail(lingua, L(lingua, `Ciao ${nomeArte}!`, `Hi ${nomeArte}!`), L(lingua,
          "<p>Benvenuto su <strong>Next Up Battle</strong>. Conferma la tua email per poter caricare la tua musica e votare.</p>",
          "<p>Welcome to <strong>Next Up Battle</strong>. Confirm your email to upload your music and vote.</p>") +
          pulsante(gen.data.properties.action_link, L(lingua, "Conferma la mia email", "Confirm my email")) +
          L(lingua, "<p>Se non sei stato tu, ignora questa email.</p>", "<p>If this wasn't you, ignore this email.</p>")));
    }
    if (minorenne) {
      const token = nuovoToken();
      await sb.from("nub_genitori").insert({ user_id: userId, email: genitore, token_hash: await sha256("nub:" + token) });
      await emailGenitore(lingua, genitore, nomeArte, token);
    }
    await inviaEmail({ email: ADMIN_EMAIL }, `Next Up Battle: nuovo iscritto ${nomeArte}`,
      paginaEmail("it", "Nuovo iscritto", `<p>Nome d'arte: <strong>${esc(nomeArte)}</strong><br>Minorenne: ${minorenne ? "sì" : "no"}</p>`));
  } catch (err) {
    console.error("email registra", userId, err);
  }
  return rispondi(200, { ok: true, nuovo, minorenne, messaggio: nuovo
    ? L(lingua, "Account creato! Ti abbiamo mandato un'email: apri il link per confermarla.", "Account created! We sent you an email: open the link to confirm it.")
    : L(lingua, "Profilo creato! Ora entra con la tua email e la tua password.", "Profile created! Now sign in with your email and password.") }, origine);
}

async function genitoreInfo(c: Dati, origine: string | null) {
  const token = String(c.token || "");
  if (!/^[a-f0-9]{48}$/.test(token)) return rispondi(400, { errore: "Link non valido." }, origine);
  const { data: g } = await sb.from("nub_genitori").select("user_id, approvato_il").eq("token_hash", await sha256("nub:" + token)).maybeSingle();
  if (!g) return rispondi(404, { errore: "Link non valido o già usato." }, origine);
  const { data: a } = await sb.from("nub_artisti").select("nome_arte, lingua").eq("user_id", g.user_id).single();
  return rispondi(200, { nome_arte: a?.nome_arte, lingua: a?.lingua, approvato: !!g.approvato_il }, origine);
}

async function genitoreApprova(c: Dati, origine: string | null) {
  const token = String(c.token || "");
  const nome = String(c.nome || "").trim().slice(0, 80);
  if (!/^[a-f0-9]{48}$/.test(token)) return rispondi(400, { errore: "Link non valido." }, origine);
  if (nome.length < 4 || c.accetto !== true) return rispondi(400, { errore: "Scrivi nome e cognome e spunta la casella di approvazione. / Enter your full name and tick the approval box." }, origine);
  const hash = await sha256("nub:" + token);
  const { data: g } = await sb.from("nub_genitori").select("user_id, email").eq("token_hash", hash).maybeSingle();
  if (!g) return rispondi(404, { errore: "Link non valido o già usato." }, origine);
  await sb.from("nub_genitori").update({ approvato_il: new Date().toISOString(), nome_completo: nome, token_hash: null }).eq("user_id", g.user_id);
  await sb.from("nub_messaggi").insert({ user_id: g.user_id, da_admin: true, testo: "Il tuo genitore o tutore ha approvato la tua partecipazione. Ora puoi anche vincere e pubblicare! / Your parent or guardian approved your participation. You can now win and publish!" });
  return rispondi(200, { ok: true, messaggio: "Grazie, approvazione registrata. / Thank you, approval saved." }, origine);
}

// ---------- con accesso fatto ----------
async function reinviaGenitore(uid: string, c: Dati, origine: string | null) {
  const { data: a } = await sb.from("nub_artisti").select("nome_arte, lingua, minorenne").eq("user_id", uid).single();
  if (!a?.minorenne) return rispondi(400, { errore: "Non serve." }, origine);
  const lingua: Lingua = a.lingua === "en" ? "en" : "it";
  const nuova = String(c.genitore || "").trim().toLowerCase();
  const { data: g } = await sb.from("nub_genitori").select("email, approvato_il").eq("user_id", uid).maybeSingle();
  if (g?.approvato_il) return rispondi(200, { ok: true, messaggio: L(lingua, "Il genitore ha già approvato.", "Your parent already approved.") }, origine);
  const email = EMAIL_VALIDA.test(nuova) ? nuova : g?.email;
  if (!email) return rispondi(400, { errore: L(lingua, "Scrivi l'email del genitore.", "Enter the parent email.") }, origine);
  const token = nuovoToken();
  await sb.from("nub_genitori").upsert({ user_id: uid, email, token_hash: await sha256("nub:" + token) });
  await emailGenitore(lingua, email, a.nome_arte, token);
  return rispondi(200, { ok: true, messaggio: L(lingua, "Email mandata al genitore.", "Email sent to your parent.") }, origine);
}

async function scrivi(uid: string, c: Dati, origine: string | null) {
  const testo = String(c.testo || "").trim();
  if (testo.length < 1 || testo.length > 4000) return rispondi(400, { errore: "Messaggio vuoto o troppo lungo." }, origine);
  const unOraFa = new Date(Date.now() - 3600000).toISOString();
  const { count } = await sb.from("nub_messaggi").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("da_admin", false).gte("creato_il", unOraFa);
  if ((count ?? 0) >= 20) return rispondi(429, { errore: "Hai mandato troppi messaggi. Riprova più tardi." }, origine);
  const { error } = await sb.from("nub_messaggi").insert({ user_id: uid, da_admin: false, testo });
  if (error) return rispondi(500, { errore: "Non riesco a mandare il messaggio." }, origine);
  const { data: a } = await sb.from("nub_artisti").select("nome_arte").eq("user_id", uid).single();
  try {
    await inviaEmail({ email: ADMIN_EMAIL }, `Next Up Battle: messaggio da ${a?.nome_arte}`,
      paginaEmail("it", `Messaggio da ${a?.nome_arte}`, `<p style="white-space:pre-wrap">${esc(testo)}</p>` + pulsante(PAGINA + "#admin", "Rispondi da Next Up Battle")));
  } catch (err) { console.error("email scrivi", err); }
  return rispondi(200, { ok: true }, origine);
}

// ---------- amministratore ----------
async function avvisa(uid: string, oggettoIt: string, oggettoEn: string, testo: string, importante: boolean) {
  const { data: u } = await sb.auth.admin.getUserById(uid);
  const { data: a } = await sb.from("nub_artisti").select("nome_arte, lingua, minorenne").eq("user_id", uid).single();
  const lingua: Lingua = a?.lingua === "en" ? "en" : "it";
  const corpo = L(lingua, "<p>Hai un nuovo messaggio da Killa Records su Next Up Battle:</p>", "<p>You have a new message from Killa Records on Next Up Battle:</p>") +
    `<blockquote style="border-left:4px solid #a855f7;margin:0;padding:8px 14px;white-space:pre-wrap">${esc(testo)}</blockquote>` +
    pulsante(PAGINA + "#messaggi", L(lingua, "Apri i messaggi", "Open messages"));
  if (u?.user?.email) await inviaEmail({ email: u.user.email, name: a?.nome_arte }, L(lingua, oggettoIt, oggettoEn), paginaEmail(lingua, L(lingua, oggettoIt, oggettoEn), corpo));
  if (importante && a?.minorenne) {
    const { data: g } = await sb.from("nub_genitori").select("email").eq("user_id", uid).maybeSingle();
    if (g?.email) await inviaEmail({ email: g.email }, L(lingua, `Copia per il genitore: ${oggettoIt}`, `Parent copy: ${oggettoEn}`),
      paginaEmail(lingua, L(lingua, `Messaggio per ${a?.nome_arte}`, `Message for ${a?.nome_arte}`), corpo));
  }
}

async function admin(azione: string, c: Dati, origine: string | null) {
  if (azione === "messaggio") {
    const uid = String(c.user_id || "");
    const testo = String(c.testo || "").trim();
    if (!uid || !testo || testo.length > 4000) return rispondi(400, { errore: "Manca il destinatario o il testo." }, origine);
    const { error } = await sb.from("nub_messaggi").insert({ user_id: uid, da_admin: true, testo });
    if (error) return rispondi(500, { errore: "Non riesco a salvare il messaggio." }, origine);
    try { await avvisa(uid, "Nuovo messaggio da Killa Records", "New message from Killa Records", testo, c.importante === true); } catch (err) { console.error("avvisa", err); }
    return rispondi(200, { ok: true, messaggio: "Messaggio mandato." }, origine);
  }
  if (azione === "proclama") {
    const sid = String(c.sfida_id || ""), pid = String(c.proposta_id || "");
    const { data: p } = await sb.from("nub_proposte").select("id, user_id, sfida_id").eq("id", pid).eq("sfida_id", sid).maybeSingle();
    if (!p) return rispondi(404, { errore: "Proposta non trovata in questa sfida." }, origine);
    const { error } = await sb.from("nub_vincitori").upsert({
      sfida_id: sid, proposta_id: pid, user_id: p.user_id, proclamato_il: new Date().toISOString(),
      risposta_entro: new Date(Date.now() + 7 * 86400000).toISOString(), ha_risposto: false, stato_canzone: "in_attesa",
    });
    if (error) return rispondi(500, { errore: "Non riesco a salvare il vincitore." }, origine);
    const { data: puo } = await sb.rpc("nub_puo_vincere", { uid: p.user_id });
    const testo = "Hai vinto la sfida di questa settimana! Rispondi a questo messaggio entro 7 giorni per iniziare a lavorare alla canzone. / You won this week's battle! Reply to this message within 7 days to start working on the song.";
    await sb.from("nub_messaggi").insert({ user_id: p.user_id, da_admin: true, testo });
    try { await avvisa(p.user_id, "Hai vinto su Next Up Battle!", "You won on Next Up Battle!", testo, true); } catch (err) { console.error("avvisa", err); }
    return rispondi(200, { ok: true, messaggio: puo === false ? "Vincitore salvato. Attenzione: è minorenne e il genitore non ha ancora approvato." : "Vincitore salvato e avvisato." }, origine);
  }
  return rispondi(400, { errore: "Azione sconosciuta." }, origine);
}

Deno.serve(async (req) => {
  const origine = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origine) });
  if (req.method !== "POST") return rispondi(405, { errore: "Usa POST." }, origine);
  let c: Dati = {};
  try { c = await req.json(); } catch { return rispondi(400, { errore: "Richiesta non valida." }, origine); }
  const azione = String(c.azione || "");
  try {
    if (azione === "registra") return await registra(c, origine);
    if (azione === "genitore_info") return await genitoreInfo(c, origine);
    if (azione === "genitore_approva") return await genitoreApprova(c, origine);
    const utente = await utenteDa(req);
    if (!utente) return rispondi(401, { errore: "Devi entrare con email e password. / Please sign in." }, origine);
    if (azione === "reinvia_genitore") return await reinviaGenitore(utente.id, c, origine);
    if (azione === "scrivi") return await scrivi(utente.id, c, origine);
    if (azione === "trascrivi") return await trascrivi(utente.id, c, origine);
    if (!(await eAdmin(utente.id))) return rispondi(403, { errore: "Solo per l'amministratore." }, origine);
    return await admin(azione, c, origine);
  } catch (err) {
    console.error(azione, err);
    return rispondi(500, { errore: "Errore del server. Riprova tra poco. / Server error, try again shortly." }, origine);
  }
});

// Ricava il testo della canzone dall'audio (Groq Whisper). Il cantante poi lo corregge e lo salva lui.
async function trascrivi(uid: string, c: Dati, origine: string | null) {
  const lingua = c.lingua === "en" ? "en" : "it";
  const pid = String(c.proposta_id || "");
  const { data: p } = await sb.from("nub_proposte").select("id, user_id, file_path, trascrizioni, sfida_id").eq("id", pid).maybeSingle();
  if (!p || p.user_id !== uid || !p.file_path) return rispondi(404, { errore: L(lingua, "Proposta non trovata.", "Entry not found.") }, origine);
  if ((p.trascrizioni ?? 0) >= 5) return rispondi(429, { errore: L(lingua, "Hai già ricavato il testo 5 volte per questa canzone: ora scrivilo o correggilo a mano.", "You already extracted the lyrics 5 times for this song: please write or fix them by hand.") }, origine);
  const chiave = Deno.env.get("GROQ_API_KEY");
  if (!chiave) return rispondi(500, { errore: L(lingua, "Servizio non disponibile.", "Service unavailable.") }, origine);
  const { data: file, error } = await sb.storage.from("nub-audio").download(p.file_path);
  if (error || !file) return rispondi(500, { errore: L(lingua, "Non riesco a leggere il file audio.", "Can't read the audio file.") }, origine);
  const fd = new FormData();
  fd.append("file", file, p.file_path.split("/").pop() || "audio.mp3");
  fd.append("model", "whisper-large-v3");
  fd.append("response_format", "text");
  fd.append("temperature", "0");
  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: "Bearer " + chiave }, body: fd });
  if (!r.ok) { console.error("groq", r.status, (await r.text()).slice(0, 200)); return rispondi(502, { errore: L(lingua, "Non sono riuscito a ricavare il testo. Riprova tra poco o scrivilo a mano.", "Couldn't extract the lyrics. Try again shortly or write them by hand.") }, origine); }
  let testo = (await r.text()).trim();
  testo = testo.replace(/([.!?])\s+/g, "$1\n").slice(0, 6000);
  await sb.from("nub_proposte").update({ trascrizioni: (p.trascrizioni ?? 0) + 1 }).eq("id", pid);
  return rispondi(200, { testo }, origine);
}
