/* NEXT UP BATTLE: sfide settimanali per beatmaker e cantanti (Killa Records).
   Pagina unica con viste sull'hash: #home #sfide #partecipa #vota #classifiche #hall #messaggi #account #regole #admin */
(function () {
  "use strict";
  var client = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  var FUNZ = window.KILLA_SUPABASE_URL + "/functions/v1/killa-nextup";
  var BUCKET = "nub-audio";
  var MAX = 10 * 1024 * 1024;

  var T = {
    it: {
      menu: "Menu di Next Up Battle", home: "Home", sfide: "Sfide", partecipa: "Partecipa", vota: "Vota", classifiche: "Classifiche", hall: "Hall of fame", messaggi: "Messaggi", account: "Account", regole: "Regole", admin: "Gestione",
      heroT: "Il tuo nome, sulla prossima canzone.", heroP: "Ogni settimana una sfida per beatmaker e una per cantanti. Chi vince finisce su Spotify, con il suo nome nei crediti e il 33,33% dei guadagni.",
      votaOra: "Vota ora", beat: "Sfida beatmaker", voce: "Sfida cantanti", fInvii: "Invii aperti", fVoto: "Voto aperto", fPresto: "Apre presto", fChiusa: "Chiusa",
      chiudeInvii: "Invii fino a", chiudeVoto: "Voto fino a", apre: "Apre il", nessunaSfida: "Nessuna sfida aperta in questo momento. Torna lunedì!",
      come: "Come funziona", s1: "Lunedì", s1d: "esce il campione o la base", s2: "Mercoledì 23:59", s2d: "chiusura degli invii", s3: "Gio – Dom", s3d: "voto del pubblico", s4: "Domenica 21:00", s4d: "vincitori",
      testoT: "Testo della canzone (facoltativo, aiuta chi vota a capire anche se canti veloce)", testoSalva: "Salva il testo", testoSalvato: "Testo salvato.", testoAuto: "Ricava il testo dall'audio", testoAutoInfo: "L'intelligenza artificiale ascolta la tua canzone e scrive il testo: poi controllalo e correggilo prima di salvarlo. Puoi farlo fino a 5 volte per canzone.", testoAscolto: "Ascolto la canzone e scrivo il testo… ci vuole qualche secondo.", testoPronto: "Ecco il testo ricavato dall'audio: controllalo, correggi gli errori e premi «Salva il testo».", testoVedi: "Leggi il testo", testoNo: "Il cantante non ha messo il testo.",
      play: "Ascolta", stop: "Ferma", campione: "Campione ufficiale", baseUff: "Base ufficiale", soloIscritti: "Per ascoltare e scaricare la base entra con il tuo account.", scarica: "Scarica il file",
      caricaT: "Partecipa alla sfida", regoleBreve: "Una sola proposta a settimana per sfida. MP3 o WAV, massimo 10 MB. Solo materiale originale.",
      qualeSfida: "Sfida", titolo: "Titolo della tua proposta", file: "File audio (MP3 o WAV, massimo 10 MB)", accettoProp: "Confermo che la proposta è originale e accetto il regolamento: se vinco, diventa una canzone con il mio nome d'arte come artista principale, pubblicata da Killa Records.",
      invia: "Invia la proposta", invio: "Carico il file… non chiudere la pagina.", inviata: "Proposta inviata! Puoi sostituire il file fino alla chiusura degli invii.", tua: "La tua proposta", sostituisci: "Sostituisci il file",
      errFile: "Scegli un file MP3 o WAV.", errSize: "Il file supera i 10 MB.", errTit: "Scrivi un titolo.", errAcc: "Devi confermare la casella.", nessunaAperta: "In questo momento nessuna sfida accetta proposte.",
      serveAccount: "Per partecipare e votare serve un account.", vaiAccount: "Entra o crea l'account", serveVerifica: "Conferma prima la tua email: apri il link che ti abbiamo mandato.", serveProfilo: "Completa prima il tuo profilo Next Up Battle.",
      votaT: "Ascolta e vota", votaP: "Le proposte sono anonime e in ordine casuale. Il nome si scopre dopo il voto.", proposta: "Proposta", tuoVoto: "Il tuo voto, da 1 a 5", votato: "Voto salvato. Questa proposta è di", nessunVoto: "Nessuna sfida è in fase di voto adesso. Il voto apre giovedì.", vuota: "Ancora nessuna proposta da votare.",
      clasT: "Classifiche", sceglisfida: "Scegli la sfida", pos: "Pos.", artista: "Artista", media: "Media", voti: "Voti", clasVuota: "Le classifiche escono quando il voto è chiuso.",
      hallT: "Hall of fame", hallP: "I vincitori di Next Up Battle e le canzoni nate dalla sfida.", vinto: "ha vinto", ascoltaSp: "Ascolta su Spotify", inLav: "Canzone in lavorazione", hallVuota: "Ancora nessun vincitore: il primo potresti essere tu.",
      msgT: "Messaggi", msgP: "Qui ti scrive solo Killa Records. Per i minorenni i messaggi importanti arrivano anche al genitore.", scrivi: "Scrivi a Killa Records", inviaMsg: "Invia", nuovo: "nuovo", tu: "Tu", kr: "Killa Records", msgInviato: "Messaggio inviato.", msgVuoto: "Scrivi qualcosa prima di inviare.", nessunMsg: "Nessun messaggio.",
      entraT: "Entra", email: "Email", pass: "Password", entra: "Entra", esci: "Esci", dimenticata: "Ho dimenticato la password", resetInviato: "Se l'email è giusta ti arriva un link per scegliere una nuova password.",
      creaT: "Crea il tuo account", nomeArte: "Nome d'arte (3-24 caratteri, senza accenti)", passNuova: "Password (almeno 10 caratteri)", nascita: "Data di nascita", lingua: "Lingua", genitore: "Email del genitore o tutore",
      genitoreInfo: "Hai meno di 18 anni: il genitore riceve un link per approvare. Senza approvazione puoi partecipare, ma vittoria e pubblicazione restano bloccate.",
      social: "Link a un tuo profilo social (facoltativo, inizia con https://)", privatiT: "Contatti privati (facoltativi, li vede solo Killa Records)", telegram: "Telegram", instagram: "Instagram", telefono: "Telefono",
      accetto: "Ho letto il regolamento e l'informativa privacy e li accetto.", crea: "Crea account", attendi: "Un attimo…",
      ciao: "Ciao", profilo: "Il tuo profilo", minore: "Partecipi come minorenne.", genOk: "Il genitore ha approvato.", genNo: "Il genitore non ha ancora approvato.", reinvia: "Rimanda l'email al genitore",
      nuovaPass: "Scegli una nuova password (almeno 10 caratteri)", salvaPass: "Salva la password", passSalvata: "Password salvata.",
      completaT: "Completa il profilo", completa: "Salva il profilo",
      regT: "Regolamento", genT: "Approvazione del genitore o tutore", genNome: "Il tuo nome e cognome", genAccetto: "Sono il genitore o tutore e approvo la partecipazione, la pubblicazione e i guadagni come da regolamento.", genApprova: "Approvo",
      errore: "Qualcosa non ha funzionato. Riprova tra poco.", caricamento: "Carico…",
      r: ["Ogni account manda una sola proposta a settimana per sfida: una base nella sfida beatmaker e una strofa in quella cantanti.", "Il file si può sostituire solo prima della chiusura degli invii, indicata nella scheda di ogni sfida.", "MP3 o WAV, massimo 10 MB. Basi fino a 4 minuti, strofe fino a 1 minuto.", "Solo materiale originale: niente campioni di altre canzoni oltre al campione ufficiale, niente testi copiati.", "Vietati odio, minacce, contenuti sessuali con minori e insulti verso persone reali.", "Un voto da 1 a 5 per proposta, niente voto alla propria proposta, solo con email confermata. Account falsi o voti comprati portano all'esclusione.", "Si partecipa dai 14 anni. Dai 14 ai 17 anni serve l'approvazione di un genitore o tutore per vincere, pubblicare e ricevere guadagni.", "La canzone vincitrice (base vincitrice, voce vincitrice e strofa di Abdu Killa) è divisa in parti uguali, 33,33% ciascuno, tra beatmaker, cantante e Killa Records. Ognuno resta autore della sua parte.", "La canzone vincitrice esce su Spotify e sulle altre piattaforme con il nome d'arte del vincitore come artista principale, pubblicata dall'etichetta Killa Records. Nei crediti compaiono anche Killa On The Beat (Abdellah Simmou) come produttore e autore della base e chi ha scritto le altre parti.", "La copertina riporta il logo Killa Records e la scritta Next Up Battle.", "I guadagni vengono divisi in automatico dal distributore: chi vince deve creare un account gratuito per riceverli. Per i minorenni l'account e l'accordo li gestisce il genitore o tutore.", "Quando condivide la canzone sui social, chi vince tagga Killa Records e Next Up Battle.", "Chi vince deve rispondere ai messaggi entro 7 giorni, altrimenti il posto passa al secondo classificato.", "Le proposte che non vincono restano di chi le ha fatte e vengono cancellate dopo 90 giorni."]
    },
    en: {
      menu: "Next Up Battle menu", home: "Home", sfide: "Battles", partecipa: "Enter", vota: "Vote", classifiche: "Leaderboards", hall: "Hall of fame", messaggi: "Messages", account: "Account", regole: "Rules", admin: "Admin",
      heroT: "Your name, on the next song.", heroP: "Every week one battle for beatmakers and one for singers. Winners land on Spotify, credited by name, with 33.33% of the earnings.",
      votaOra: "Vote now", beat: "Producer battle", voce: "Vocal battle", fInvii: "Entries open", fVoto: "Voting open", fPresto: "Opening soon", fChiusa: "Closed",
      chiudeInvii: "Entries until", chiudeVoto: "Voting until", apre: "Opens on", nessunaSfida: "No battle open right now. Come back on Monday!",
      come: "How it works", s1: "Monday", s1d: "sample or beat drops", s2: "Wednesday 23:59", s2d: "entries close", s3: "Thu – Sun", s3d: "public vote", s4: "Sunday 21:00", s4d: "winners",
      testoT: "Song lyrics (optional, they help voters understand even if you rap fast)", testoSalva: "Save the lyrics", testoSalvato: "Lyrics saved.", testoAuto: "Get the lyrics from the audio", testoAutoInfo: "Artificial intelligence listens to your song and writes the lyrics: then check and fix them before saving. You can do it up to 5 times per song.", testoAscolto: "Listening to the song and writing the lyrics… it takes a few seconds.", testoPronto: "Here are the lyrics from the audio: check them, fix any mistakes and press \"Save the lyrics\".", testoVedi: "Read the lyrics", testoNo: "The singer didn't add the lyrics.",
      play: "Play", stop: "Stop", campione: "Official sample", baseUff: "Official beat", soloIscritti: "Sign in to listen and download the beat.", scarica: "Download the file",
      caricaT: "Enter the battle", regoleBreve: "One entry per week per battle. MP3 or WAV, max 10 MB. Original material only.",
      qualeSfida: "Battle", titolo: "Title of your entry", file: "Audio file (MP3 or WAV, max 10 MB)", accettoProp: "I confirm my entry is original and accept the rules: if I win, it becomes a song under my artist name as main artist, released by Killa Records.",
      invia: "Send entry", invio: "Uploading… don't close the page.", inviata: "Entry sent! You can replace the file until entries close.", tua: "Your entry", sostituisci: "Replace file",
      errFile: "Choose an MP3 or WAV file.", errSize: "The file is larger than 10 MB.", errTit: "Write a title.", errAcc: "You must tick the box.", nessunaAperta: "No battle is accepting entries right now.",
      serveAccount: "You need an account to enter and vote.", vaiAccount: "Sign in or create an account", serveVerifica: "Confirm your email first: open the link we sent you.", serveProfilo: "Complete your Next Up Battle profile first.",
      votaT: "Listen and vote", votaP: "Entries are anonymous and shuffled. You see who made it after you vote.", proposta: "Entry", tuoVoto: "Your vote, from 1 to 5", votato: "Vote saved. This entry is by", nessunVoto: "No battle is in the voting phase right now. Voting opens on Thursday.", vuota: "No entries to vote yet.",
      clasT: "Leaderboards", sceglisfida: "Choose the battle", pos: "Pos.", artista: "Artist", media: "Average", voti: "Votes", clasVuota: "Leaderboards appear when voting closes.",
      hallT: "Hall of fame", hallP: "Next Up Battle winners and the songs born from the battle.", vinto: "won", ascoltaSp: "Listen on Spotify", inLav: "Song in progress", hallVuota: "No winners yet: the first could be you.",
      msgT: "Messages", msgP: "Only Killa Records writes to you here. For under-18s, important messages are copied to a parent.", scrivi: "Write to Killa Records", inviaMsg: "Send", nuovo: "new", tu: "You", kr: "Killa Records", msgInviato: "Message sent.", msgVuoto: "Write something before sending.", nessunMsg: "No messages.",
      entraT: "Sign in", email: "Email", pass: "Password", entra: "Sign in", esci: "Sign out", dimenticata: "I forgot my password", resetInviato: "If the email is right, you'll get a link to choose a new password.",
      creaT: "Create your account", nomeArte: "Artist name (3-24 characters, no accents)", passNuova: "Password (at least 10 characters)", nascita: "Date of birth", lingua: "Language", genitore: "Parent or guardian email",
      genitoreInfo: "You are under 18: your parent gets a link to approve. Without approval you can take part, but winning and publishing stay locked.",
      social: "Link to one of your social profiles (optional, starts with https://)", privatiT: "Private contacts (optional, only Killa Records sees them)", telegram: "Telegram", instagram: "Instagram", telefono: "Phone",
      accetto: "I have read and accept the rules and the privacy notice.", crea: "Create account", attendi: "One moment…",
      ciao: "Hi", profilo: "Your profile", minore: "You take part as a minor.", genOk: "Your parent approved.", genNo: "Your parent hasn't approved yet.", reinvia: "Resend the email to my parent",
      nuovaPass: "Choose a new password (at least 10 characters)", salvaPass: "Save password", passSalvata: "Password saved.",
      completaT: "Complete your profile", completa: "Save profile",
      regT: "Rules", genT: "Parent or guardian approval", genNome: "Your full name", genAccetto: "I am the parent or guardian and approve participation, publishing and earnings as set out in the rules.", genApprova: "I approve",
      errore: "Something went wrong. Try again shortly.", caricamento: "Loading…",
      r: ["Each account sends one entry per week per battle: one beat in the producer battle and one verse in the vocal battle.", "You can replace the file only before entries close, as shown on each battle's card.", "MP3 or WAV, max 10 MB. Beats up to 4 minutes, verses up to 1 minute.", "Original material only: no samples from other songs except the official sample, no copied lyrics.", "No hate, threats, sexual content involving minors or insults to real people.", "One 1–5 vote per entry, no voting for your own entry, confirmed email only. Fake accounts or bought votes lead to disqualification.", "Minimum age 14. From 14 to 17 a parent or guardian must approve before winning, publishing or receiving earnings.", "The winning song (winning beat, winning vocals and a verse by Abdu Killa) is split equally, 33.33% each, between beatmaker, singer and Killa Records. Everyone remains author of their own part.", "The winning song is released on Spotify and other platforms under the winner's artist name as main artist, published by the label Killa Records. The credits also list Killa On The Beat (Abdellah Simmou) as producer and author of the beat, plus whoever wrote the other parts.", "The cover shows the Killa Records logo and the words Next Up Battle.", "Earnings are split automatically by the distributor: winners need to create a free account to receive them. For minors, the account and the agreement are handled by a parent or guardian.", "When sharing the song on social media, winners tag Killa Records and Next Up Battle.", "Winners must reply to messages within 7 days, otherwise the runner-up takes the place.", "Non-winning entries stay with their creators and are deleted after 90 days."]
    }
  };

  var LANG = "it";
  try { LANG = localStorage.getItem("nub-lang") || ""; } catch (e) { /* niente */ }
  if (LANG !== "it" && LANG !== "en") LANG = /^it/i.test(navigator.language || "it") ? "it" : "en";
  var VISTE = ["home", "sfide", "partecipa", "vota", "classifiche", "hall", "messaggi", "account", "regole", "admin"];
  var S = { sessione: null, utente: null, profilo: null, privati: null, genitore: null, admin: false, sfide: [], nonLetti: 0, recupero: false };

  var $ = function (id) { return document.getElementById(id); };
  var t = function (k) { return (T[LANG][k] !== undefined ? T[LANG][k] : T.it[k]) || k; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var data = function (iso) { return new Date(iso).toLocaleString(LANG === "en" ? "en-GB" : "it-IT", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }); };
  function annuncia(m) { var l = $("nub-live"); l.textContent = ""; setTimeout(function () { l.textContent = m; }, 60); }
  function stato(el, testo, ok) { if (!el) return; el.className = "nub-stato " + (ok ? "ok" : "err"); el.textContent = testo; }

  async function chiama(dati) {
    var h = { "Content-Type": "application/json", apikey: window.KILLA_SUPABASE_KEY };
    if (S.sessione) h.Authorization = "Bearer " + S.sessione.access_token;
    var r = await fetch(FUNZ, { method: "POST", headers: h, body: JSON.stringify(dati) });
    var j = {};
    try { j = await r.json(); } catch (e) { /* vuota */ }
    j._ok = r.ok;
    return j;
  }

  function fase(s) {
    var n = Date.now();
    if (n < Date.parse(s.apre)) return "presto";
    if (n <= Date.parse(s.chiude_invii)) return "invii";
    if (n <= Date.parse(s.chiude_voto)) return "voto";
    return "chiusa";
  }
  function correnti() {
    var out = {};
    ["beat", "voce"].forEach(function (tipo) {
      var lista = S.sfide.filter(function (s) { return s.tipo === tipo; });
      out[tipo] = lista.find(function (s) { return fase(s) === "invii" || fase(s) === "voto"; }) ||
        lista.filter(function (s) { return fase(s) === "presto"; }).sort(function (a, b) { return Date.parse(a.apre) - Date.parse(b.apre); })[0] || null;
    });
    return out;
  }
  var titoloSfida = function (s) { return LANG === "en" ? s.titolo_en : s.titolo_it; };
  var descrSfida = function (s) { return LANG === "en" ? s.descrizione_en : s.descrizione_it; };

  // ---------- audio ----------
  var audio = new Audio();
  audio.addEventListener("ended", fermaTutto);
  function fermaTutto() {
    audio.pause();
    document.querySelectorAll("[data-ascolta][aria-pressed=true]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); b.textContent = t("play"); });
  }
  async function ascolta(btn) {
    var giaVa = btn.getAttribute("aria-pressed") === "true";
    fermaTutto();
    if (giaVa) return;
    if (!S.sessione) { annuncia(t("soloIscritti")); return; }
    var r = await client.storage.from(BUCKET).createSignedUrl(btn.dataset.ascolta, 3600);
    if (r.error) { annuncia(t("errore")); return; }
    audio.src = r.data.signedUrl;
    try { await audio.play(); btn.setAttribute("aria-pressed", "true"); btn.textContent = t("stop"); } catch (e) { annuncia(t("errore")); }
  }
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-ascolta]"); if (b) ascolta(b); });
  document.addEventListener("click", async function (e) {
    var b = e.target.closest("[data-scarica]"); if (!b) return;
    var est2 = (b.dataset.scarica.split(".").pop() || "mp3");
    var r = await client.storage.from(BUCKET).createSignedUrl(b.dataset.scarica, 3600, { download: b.dataset.nome + "." + est2 });
    if (r.error) { annuncia(t("errore")); return; }
    location.href = r.data.signedUrl;
  });

  // ---------- dati ----------
  async function caricaSessione() {
    var r = await client.auth.getSession();
    S.sessione = r.data.session;
    S.utente = S.sessione ? S.sessione.user : null;
    S.profilo = S.privati = S.genitore = null; S.admin = false; S.nonLetti = 0;
    if (!S.utente) return;
    var res = await Promise.all([
      client.from("nub_artisti").select("*").eq("user_id", S.utente.id).maybeSingle(),
      client.rpc("nub_is_admin"),
      client.rpc("nub_non_letti"),
      client.from("nub_genitori").select("email, approvato_il").eq("user_id", S.utente.id).maybeSingle()
    ]);
    S.profilo = res[0].data; S.admin = res[1].data === true; S.nonLetti = res[2].data || 0; S.genitore = res[3].data;
  }
  async function caricaSfide() {
    var r = await client.from("nub_sfide").select("*").order("apre", { ascending: false }).limit(30);
    S.sfide = (r.data || []).filter(function (s) { return s.pubblicata || S.admin; });
  }

  // ---------- menu ----------
  function menu(cur) {
    var viste = VISTE.filter(function (v) { return v !== "admin" || S.admin; });
    $("nub-nav").setAttribute("aria-label", t("menu"));
    $("nub-navlist").innerHTML = viste.map(function (v) {
      var badge = v === "messaggi" && S.nonLetti ? ' <span class="nub-badge">' + S.nonLetti + ' <span class="sr-only">' + t("nuovo") + "</span></span>" : "";
      return '<li><a href="#' + v + '"' + (v === cur ? ' aria-current="page"' : "") + ">" + t(v) + badge + "</a></li>";
    }).join("");
    $("nub-lang").textContent = LANG === "it" ? "English" : "Italiano";
    $("nub-lang").setAttribute("lang", LANG === "it" ? "en" : "it");
  }

  function schedaSfida(s) {
    var f = fase(s);
    var etichetta = { invii: t("fInvii"), voto: t("fVoto"), presto: t("fPresto"), chiusa: t("fChiusa") }[f];
    var quando = f === "invii" ? t("chiudeInvii") + " " + data(s.chiude_invii) : f === "voto" ? t("chiudeVoto") + " " + data(s.chiude_voto) : f === "presto" ? t("apre") + " " + data(s.apre) : "";
    var audioBtn = s.file_path ? (S.sessione ? '<button type="button" class="button button-secondary" data-ascolta="' + esc(s.file_path) + '" aria-pressed="false">' + t("play") + '</button><button type="button" class="button button-secondary" data-scarica="' + esc(s.file_path) + '" data-nome="' + esc((s.tipo === "beat" ? "NextUp-campione-" : "NextUp-base-") + titoloSfida(s).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "")) + '">' + t("scarica") + "</button>" : '<p class="nub-muto">' + t("soloIscritti") + "</p>") : "";
    var azione = f === "invii" ? '<a class="button button-primary" href="#partecipa">' + t("partecipa") + "</a>" : f === "voto" ? '<a class="button button-primary" href="#vota">' + t("votaOra") + "</a>" : "";
    return '<section class="nub-card" aria-labelledby="sf-' + s.id + '"><p class="nub-tag">' + (s.tipo === "beat" ? t("beat") : t("voce")) + " · " + etichetta + "</p>" +
      '<h2 id="sf-' + s.id + '">' + esc(titoloSfida(s)) + "</h2>" + (descrSfida(s) ? "<p>" + esc(descrSfida(s)) + "</p>" : "") +
      '<p class="nub-quando">' + esc(quando) + "</p>" +
      (s.file_path ? '<p class="nub-muto">' + (s.tipo === "beat" ? t("campione") : t("baseUff")) + "</p>" : "") +
      '<div class="nub-riga">' + audioBtn + azione + "</div></section>";
  }
  function passi() {
    return '<ol class="nub-passi">' + [["s1", "s1d"], ["s2", "s2d"], ["s3", "s3d"], ["s4", "s4d"]].map(function (p) { return "<li><strong>" + t(p[0]) + "</strong> " + t(p[1]) + "</li>"; }).join("") + "</ol>";
  }
  function serveAccesso() {
    if (!S.utente) return '<section class="nub-card"><p>' + t("serveAccount") + '</p><p><a class="button button-primary" href="#account">' + t("vaiAccount") + "</a></p></section>";
    if (!S.utente.email_confirmed_at) return '<p class="nub-card">' + t("serveVerifica") + "</p>";
    if (!S.profilo) return '<section class="nub-card"><p>' + t("serveProfilo") + '</p><p><a class="button button-primary" href="#account">' + t("completaT") + "</a></p></section>";
    return "";
  }

  // ---------- viste ----------
  var V = {};
  V.home = async function () {
    var c = correnti();
    var schede = [c.beat, c.voce].filter(Boolean);
    return '<section class="nub-hero"><p class="eyebrow">KILLA RECORDS · NEXT UP BATTLE</p><h1>' + t("heroT") + "</h1><p>" + t("heroP") + '</p><div class="nub-riga"><a class="button button-primary" href="#partecipa">' + t("partecipa") + '</a><a class="button button-secondary" href="#vota">' + t("votaOra") + "</a></div></section>" +
      '<div class="nub-griglia">' + (schede.length ? schede.map(schedaSfida).join("") : '<p class="nub-card">' + t("nessunaSfida") + "</p>") + "</div>" +
      "<h2>" + t("come") + "</h2>" + passi();
  };
  V.sfide = async function () {
    var attive = S.sfide.filter(function (s) { return fase(s) !== "chiusa"; });
    return "<h1>" + t("sfide") + '</h1><p class="nub-muto">' + t("regoleBreve") + '</p><div class="nub-griglia">' + (attive.length ? attive.map(schedaSfida).join("") : '<p class="nub-card">' + t("nessunaSfida") + "</p>") + "</div>" + passi();
  };
  V.partecipa = async function () {
    var blocco = serveAccesso();
    var testa = "<h1>" + t("caricaT") + '</h1><p class="nub-muto">' + t("regoleBreve") + "</p>";
    if (blocco) return testa + blocco;
    var aperte = S.sfide.filter(function (s) { return fase(s) === "invii"; });
    if (!aperte.length) return testa + '<p class="nub-card">' + t("nessunaAperta") + "</p>";
    var mie = (await client.from("nub_proposte").select("*").in("sfida_id", aperte.map(function (s) { return s.id; }))).data || [];
    return testa + aperte.map(function (s) {
      var m = mie.find(function (p) { return p.sfida_id === s.id; });
      var tipo = s.tipo === "beat" ? t("beat") : t("voce");
      if (m && m.file_path) {
        return '<section class="nub-card" aria-labelledby="tua-' + s.id + '"><p class="nub-tag">' + tipo + '</p><h2 id="tua-' + s.id + '">' + t("tua") + ": " + esc(m.titolo) + "</h2>" +
          '<div class="nub-riga"><button type="button" class="button button-secondary" data-ascolta="' + esc(m.file_path) + '" aria-pressed="false">' + t("play") + "</button></div>" +
          '<label for="sost-' + s.id + '">' + t("file") + '</label><input type="file" id="sost-' + s.id + '" accept=".mp3,.wav,audio/mpeg,audio/wav">' +
          '<p><button type="button" class="button button-primary" data-sostituisci="' + s.id + '" data-proposta="' + m.id + '">' + t("sostituisci") + '</button></p><p class="nub-stato" id="st-' + s.id + '" role="status"></p>' +
          (s.tipo === "voce" ? '<label for="txt-' + s.id + '">' + t("testoT") + '</label><textarea id="txt-' + s.id + '" rows="10" maxlength="6000" class="nub-testo">' + esc(m.testo || "") + '</textarea>' +
            '<p class="nub-muto" id="txi-' + s.id + '">' + t("testoAutoInfo") + '</p><div class="nub-riga"><button type="button" class="button button-secondary" data-trascrivi="' + s.id + '" data-proposta="' + m.id + '" aria-describedby="txi-' + s.id + '">' + t("testoAuto") + '</button>' +
            '<button type="button" class="button button-primary" data-salvatesto="' + s.id + '" data-proposta="' + m.id + '">' + t("testoSalva") + '</button></div><p class="nub-stato" id="stt-' + s.id + '" role="status"></p>' : "") + '</section>';
      }
      return '<form class="nub-card nub-carica" data-sfida="' + s.id + '"' + (m ? ' data-proposta="' + m.id + '"' : "") + ' novalidate><p class="nub-tag">' + tipo + "</p><h2>" + esc(titoloSfida(s)) + "</h2>" +
        '<label for="tit-' + s.id + '">' + t("titolo") + '</label><input id="tit-' + s.id + '" maxlength="60" autocomplete="off" value="' + esc(m ? m.titolo : "") + '">' +
        '<label for="file-' + s.id + '">' + t("file") + '</label><input type="file" id="file-' + s.id + '" accept=".mp3,.wav,audio/mpeg,audio/wav">' +
        (s.tipo === "voce" ? '<label for="txt-' + s.id + '">' + t("testoT") + '</label><textarea id="txt-' + s.id + '" rows="8" maxlength="6000" class="nub-testo">' + esc(m ? m.testo || "" : "") + '</textarea>' : "") +
        '<p class="nub-check"><input type="checkbox" id="acc-' + s.id + '"> <label for="acc-' + s.id + '">' + t("accettoProp") + "</label></p>" +
        '<p><button class="button button-primary">' + t("invia") + '</button></p><p class="nub-stato" id="st-' + s.id + '" role="status"></p></form>';
    }).join("");
  };
  V.vota = async function () {
    var testa = "<h1>" + t("votaT") + '</h1><p class="nub-muto">' + t("votaP") + "</p>";
    var blocco = serveAccesso();
    if (blocco) return testa + blocco;
    var inVoto = S.sfide.filter(function (s) { return fase(s) === "voto"; });
    if (!inVoto.length) return testa + '<p class="nub-card">' + t("nessunVoto") + "</p>";
    var parti = await Promise.all(inVoto.map(async function (s) {
      var r = await client.rpc("nub_da_votare", { sid: s.id });
      var lista = r.data || [];
      var html = "<h2>" + (s.tipo === "beat" ? t("beat") : t("voce")) + ": " + esc(titoloSfida(s)) + "</h2>";
      if (!lista.length) return html + '<p class="nub-muto">' + t("vuota") + "</p>";
      return html + lista.map(function (p, i) {
        var v = p.mio_voto;
        return '<section class="nub-voce" aria-labelledby="pv-' + p.proposta_id + '"><button type="button" class="button button-secondary" data-ascolta="' + esc(p.file_path) + '" aria-pressed="false">' + t("play") + "</button>" +
          '<div><h3 id="pv-' + p.proposta_id + '">' + t("proposta") + " " + (i + 1) + ": " + esc(p.titolo) + "</h3>" +
          '<fieldset class="nub-stelle"' + (v ? " disabled" : "") + "><legend>" + t("tuoVoto") + "</legend>" +
          [1, 2, 3, 4, 5].map(function (n) { return '<label><input type="radio" name="v-' + p.proposta_id + '" value="' + n + '" data-voto="' + p.proposta_id + '"' + (v === n ? " checked" : "") + "><span>" + n + "</span></label>"; }).join("") +
          '</fieldset><p class="nub-stato ok" id="rv-' + p.proposta_id + '" data-rivela="' + (v ? p.proposta_id : "") + '"></p>' +
          (s.tipo === "voce" ? (p.testo ? '<details class="nub-dettagli"><summary>' + t("testoVedi") + '</summary><p class="nub-testo-letto">' + esc(p.testo) + '</p></details>' : '<p class="nub-muto">' + t("testoNo") + '</p>') : "") + '</div></section>';
      }).join("");
    }));
    return testa + parti.join("");
  };
  V.classifiche = async function () {
    var chiuse = S.sfide.filter(function (s) { return fase(s) === "chiusa" || (S.admin && fase(s) === "voto"); });
    var testa = "<h1>" + t("clasT") + "</h1>";
    if (!chiuse.length) return testa + '<p class="nub-card">' + t("clasVuota") + "</p>";
    return testa + '<label for="cl-sfida">' + t("sceglisfida") + '</label><select id="cl-sfida">' +
      chiuse.map(function (s) { return '<option value="' + s.id + '">' + (s.tipo === "beat" ? t("beat") : t("voce")) + " – " + esc(titoloSfida(s)) + "</option>"; }).join("") + '</select><div id="cl-tab" aria-live="polite"></div>';
  };
  V.hall = async function () {
    var r = await client.from("nub_vincitori").select("*").order("proclamato_il", { ascending: false }).limit(50);
    var vinc = r.data || [];
    var testa = "<h1>" + t("hallT") + '</h1><p class="nub-muto">' + t("hallP") + "</p>";
    if (!vinc.length) return testa + '<p class="nub-card">' + t("hallVuota") + "</p>";
    var ids = vinc.map(function (v) { return v.user_id; });
    var art = (await client.from("nub_artisti").select("user_id, nome_arte").in("user_id", ids)).data || [];
    return testa + '<ul class="nub-griglia nub-lista">' + vinc.map(function (v) {
      var a = art.find(function (x) { return x.user_id === v.user_id; });
      var s = S.sfide.find(function (x) { return x.id === v.sfida_id; });
      var link = v.link_spotify && /^https:\/\//.test(v.link_spotify) ? '<a href="' + esc(v.link_spotify) + '" target="_blank" rel="noopener noreferrer">' + t("ascoltaSp") + '<span class="sr-only"> (si apre in una nuova scheda)</span></a>' : '<p class="nub-muto">' + t("inLav") + "</p>";
      return '<li class="nub-card nub-vincitore"><h2>' + esc(a ? a.nome_arte : "—") + "</h2><p>" + t("vinto") + " " + (s ? (s.tipo === "beat" ? t("beat") : t("voce")) + ": " + esc(titoloSfida(s)) : "") + "</p>" + link + "</li>";
    }).join("") + "</ul>";
  };
  V.messaggi = async function () {
    var testa = "<h1>" + t("msgT") + '</h1><p class="nub-muto">' + t("msgP") + "</p>";
    var blocco = serveAccesso();
    if (blocco) return testa + blocco;
    var msgs = (await client.from("nub_messaggi").select("*").eq("user_id", S.utente.id).order("creato_il", { ascending: true }).limit(200)).data || [];
    var lista = msgs.length ? msgs.map(function (m) {
      return '<article class="nub-msg' + (m.da_admin ? " admin" : "") + '"><h2 class="nub-chi">' + (m.da_admin ? t("kr") : t("tu")) + (m.da_admin && !m.letto_il ? ' <span class="nub-badge">' + t("nuovo") + "</span>" : "") +
        ' <span class="nub-muto">' + esc(data(m.creato_il)) + '</span></h2><p class="nub-testo">' + esc(m.testo) + "</p></article>";
    }).join("") : '<p class="nub-muto">' + t("nessunMsg") + "</p>";
    return testa + lista + '<form class="nub-card" id="f-msg" novalidate><label for="m-txt">' + t("scrivi") + '</label><textarea id="m-txt" rows="4" maxlength="4000"></textarea><p><button class="button button-primary">' + t("inviaMsg") + '</button></p><p class="nub-stato" id="st-m" role="status"></p></form>';
  };
  V.account = async function () {
    if (S.recupero) {
      return "<h1>" + t("account") + '</h1><form class="nub-card" id="f-nuova" novalidate><label for="n-pass">' + t("nuovaPass") + '</label><input id="n-pass" type="password" autocomplete="new-password"><p><button class="button button-primary">' + t("salvaPass") + '</button></p><p class="nub-stato" id="st-n" role="status"></p></form>';
    }
    if (S.utente && S.profilo) {
      var approvato = S.genitore && S.genitore.approvato_il;
      var gen = !S.profilo.minorenne ? "" : approvato ? "<p>" + t("minore") + " " + t("genOk") + "</p>" :
        "<p>" + t("minore") + " " + t("genNo") + '</p><form id="f-rigen" novalidate><label for="rg-mail">' + t("genitore") + '</label><input id="rg-mail" type="email" autocomplete="off" value="' + esc(S.genitore ? S.genitore.email : "") + '"><p><button class="button button-secondary">' + t("reinvia") + '</button></p><p class="nub-stato" id="st-rg" role="status"></p></form>';
      return "<h1>" + t("ciao") + " " + esc(S.profilo.nome_arte) + '</h1><section class="nub-card"><h2>' + t("profilo") + "</h2><p>" + esc(S.utente.email) + "</p>" + gen +
        '<p><button type="button" class="button button-secondary" id="b-esci">' + t("esci") + "</button></p></section>";
    }
    var formCrea = function (completa) {
      return '<form class="nub-card" id="f-crea" novalidate><h2>' + (completa ? t("completaT") : t("creaT")) + "</h2>" +
        '<label for="c-nome">' + t("nomeArte") + '</label><input id="c-nome" maxlength="24" autocomplete="nickname">' +
        (completa ? "" : '<label for="c-mail">' + t("email") + '</label><input id="c-mail" type="email" autocomplete="email">') +
        '<label for="c-pass">' + (completa ? t("pass") : t("passNuova")) + '</label><input id="c-pass" type="password" autocomplete="' + (completa ? "current-password" : "new-password") + '">' +
        '<label for="c-nasc">' + t("nascita") + '</label><input id="c-nasc" type="date" autocomplete="bday">' +
        '<div id="c-gen" hidden><p class="nub-muto">' + t("genitoreInfo") + '</p><label for="c-gmail">' + t("genitore") + '</label><input id="c-gmail" type="email" autocomplete="off"></div>' +
        '<label for="c-ling">' + t("lingua") + '</label><select id="c-ling"><option value="it"' + (LANG === "it" ? " selected" : "") + '>Italiano</option><option value="en"' + (LANG === "en" ? " selected" : "") + ">English</option></select>" +
        '<label for="c-link">' + t("social") + '</label><input id="c-link" type="url" inputmode="url" autocomplete="url">' +
        "<fieldset><legend>" + t("privatiT") + '</legend><label for="c-ig">' + t("instagram") + '</label><input id="c-ig" maxlength="40"><label for="c-tg">' + t("telegram") + '</label><input id="c-tg" maxlength="40"><label for="c-tel">' + t("telefono") + '</label><input id="c-tel" type="tel" maxlength="30" autocomplete="tel"></fieldset>' +
        '<div class="nub-trappola" aria-hidden="true"><label for="c-sito">Lascia vuoto</label><input id="c-sito" tabindex="-1" autocomplete="off"></div>' +
        '<p class="nub-check"><input type="checkbox" id="c-acc"> <label for="c-acc">' + t("accetto") + ' (<a href="#regole">' + t("regole") + '</a>, <a href="/privacy">Privacy</a>)</label></p>' +
        '<p><button class="button button-primary">' + (completa ? t("completa") : t("crea")) + '</button></p><p class="nub-stato" id="st-c" role="status"></p></form>';
    };
    if (S.utente && !S.profilo) return "<h1>" + t("account") + "</h1>" + formCrea(true) + '<p><button type="button" class="button button-secondary" id="b-esci">' + t("esci") + "</button></p>";
    return "<h1>" + t("account") + '</h1><div class="nub-griglia"><form class="nub-card" id="f-entra" novalidate><h2>' + t("entraT") + "</h2>" +
      '<label for="e-mail">' + t("email") + '</label><input id="e-mail" type="email" autocomplete="email"><label for="e-pass">' + t("pass") + '</label><input id="e-pass" type="password" autocomplete="current-password">' +
      '<p class="nub-riga"><button class="button button-primary">' + t("entra") + '</button><button type="button" class="nub-link" id="b-dim">' + t("dimenticata") + '</button></p><p class="nub-stato" id="st-e" role="status"></p></form>' + formCrea(false) + "</div>";
  };
  V.regole = async function () {
    return "<h1>" + t("regT") + '</h1><ol class="nub-card nub-regole">' + t("r").map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>";
  };
  V.genitore = async function (token) {
    var j = await chiama({ azione: "genitore_info", token: token });
    if (!j._ok) return "<h1>" + t("genT") + '</h1><p class="nub-card">' + esc(j.errore || t("errore")) + "</p>";
    if (j.approvato) return "<h1>" + t("genT") + '</h1><p class="nub-card">' + t("genOk") + "</p>";
    return "<h1>" + t("genT") + "</h1><p>" + esc(j.nome_arte) + '</p><ol class="nub-card nub-regole">' + t("r").map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>" +
      '<form class="nub-card" id="f-gen" data-token="' + esc(token) + '" novalidate><label for="g-nome">' + t("genNome") + '</label><input id="g-nome" maxlength="80" autocomplete="name">' +
      '<p class="nub-check"><input type="checkbox" id="g-acc"> <label for="g-acc">' + t("genAccetto") + '</label></p><p><button class="button button-primary">' + t("genApprova") + '</button></p><p class="nub-stato" id="st-g" role="status"></p></form>';
  };
  var due = function (n) { return String(n).padStart(2, "0"); };
  var dataIt = function (d) { return due(d.getDate()) + "/" + due(d.getMonth() + 1) + "/" + d.getFullYear(); };
  var oraIt = function (d) { return due(d.getHours()) + ":" + due(d.getMinutes()); };
  function leggiData(k) {
    var g = ($("ns-" + k + "-g").value || "").trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
    var o = ($("ns-" + k + "-o").value || "").trim().match(/^(\d{1,2})[:.](\d{2})$/);
    if (!g || !o) return null;
    var d = new Date(+g[3], +g[2] - 1, +g[1], +o[1], +o[2], 0, 0);
    if (d.getDate() !== +g[1] || d.getMonth() !== +g[2] - 1 || +o[1] > 23 || +o[2] > 59 || +g[3] < 2026 || +g[3] > 2100) return null;
    return d;
  }
  V.admin = async function () {
    if (!S.admin) return "<h1>" + t("admin") + "</h1><p>—</p>";
    var lun = new Date(); lun.setDate(lun.getDate() + ((8 - lun.getDay()) % 7 || 7)); lun.setHours(0, 0, 0, 0);
    var mer = new Date(lun); mer.setDate(lun.getDate() + 2); mer.setHours(23, 59, 0, 0);
    var dom = new Date(lun); dom.setDate(lun.getDate() + 6); dom.setHours(21, 0, 0, 0);
    var loc = function (d) { var p = function (n) { return String(n).padStart(2, "0"); }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); };
    var campoData = function (k, nome, d) {
      return '<fieldset><legend>' + nome + '</legend><label for="ns-' + k + '-g">Data (giorno/mese/anno)</label><input id="ns-' + k + '-g" inputmode="numeric" maxlength="10" value="' + dataIt(d) + '"><label for="ns-' + k + '-o">Ora (ore:minuti)</label><input id="ns-' + k + '-o" inputmode="numeric" maxlength="5" value="' + oraIt(d) + '"></fieldset>';
    };
    var art = (await client.from("nub_artisti").select("user_id, nome_arte, minorenne, creato_il").order("creato_il", { ascending: false }).limit(500)).data || [];
    var msgs = (await client.from("nub_messaggi").select("user_id, da_admin, letto_il, creato_il").order("creato_il", { ascending: false }).limit(1000)).data || [];
    var gen = (await client.from("nub_genitori").select("user_id, approvato_il")).data || [];
    var opz = art.map(function (a) {
      var daLeggere = msgs.filter(function (m) { return m.user_id === a.user_id && !m.da_admin; }).length;
      return '<option value="' + a.user_id + '">' + esc(a.nome_arte) + (a.minorenne ? " (minorenne" + (gen.some(function (g) { return g.user_id === a.user_id && g.approvato_il; }) ? ", approvato" : ", non approvato") + ")" : "") + (daLeggere ? " · " + daLeggere + " suoi messaggi" : "") + "</option>";
    }).join("");
    return "<h1>Gestione Next Up Battle</h1>" +
      '<form class="nub-card" id="f-sfida" novalidate><h2 id="ns-titolo">Nuova sfida</h2>' +
      (S.sfide.length ? '<label for="ns-scegli">Vuoi creare una sfida nuova o modificarne una?</label><select id="ns-scegli"><option value="">Crea una sfida nuova</option>' + S.sfide.map(function (s) { return '<option value="' + s.id + '">Modifica: ' + esc(s.titolo_it) + "</option>"; }).join("") + "</select>" : "") +
      '<label for="ns-tipo">Tipo</label><select id="ns-tipo"><option value="beat">Sfida beatmaker</option><option value="voce">Sfida cantanti</option></select>' +
      '<label for="ns-it">Titolo in italiano</label><input id="ns-it" maxlength="80"><label for="ns-en">Titolo in inglese</label><input id="ns-en" maxlength="80">' +
      '<label for="ns-dit">Descrizione in italiano (facoltativa)</label><textarea id="ns-dit" rows="3"></textarea><label for="ns-den">Descrizione in inglese (facoltativa)</label><textarea id="ns-den" rows="3"></textarea>' +
      '<p class="nub-muto">Scrivi le date come giorno/mese/anno, per esempio 28/12/2026, e le ore come ore:minuti, per esempio 23:59. Ora italiana.</p>' +
      campoData("apre", "Apertura", lun) + campoData("inv", "Chiusura degli invii", mer) + campoData("voto", "Chiusura del voto e annuncio", dom) +
      '<label for="ns-file">Campione (sfida beatmaker) o base ufficiale (sfida cantanti): MP3 o WAV, massimo 10 MB</label><input id="ns-file" type="file" accept=".mp3,.wav,audio/mpeg,audio/wav"><p class="nub-muto" id="ns-filenota"></p>' +
      '<p class="nub-check"><input type="checkbox" id="ns-pub"> <label for="ns-pub">Pubblicata (se non la spunti resta una bozza visibile solo a te)</label></p>' +
      '<p class="nub-riga"><button class="button button-primary" id="ns-salva">Crea la sfida</button><button type="button" class="button button-secondary" id="ns-elimina" hidden>Elimina questa sfida</button></p><p class="nub-stato" id="st-ns" role="status"></p></form>' +
      '<section class="nub-card"><h2>Sfide e classifiche</h2>' + (S.sfide.length ? '<label for="ad-sfida">Sfida</label><select id="ad-sfida">' + S.sfide.map(function (s) { return '<option value="' + s.id + '">' + (s.tipo === "beat" ? "Beat" : "Voce") + " – " + esc(s.titolo_it) + " (" + { invii: "invii aperti", voto: "voto aperto", presto: "non ancora aperta", chiusa: "chiusa" }[fase(s)] + (s.pubblicata ? "" : ", bozza") + ")</option>"; }).join("") + '</select><p class="nub-riga"><button type="button" class="button button-secondary" id="ad-pub">Pubblica o nascondi</button></p><div id="ad-clas" aria-live="polite"></div>' : "<p>Ancora nessuna sfida.</p>") + "</section>" +
      '<form class="nub-card" id="f-admsg" novalidate><h2>Messaggi ai partecipanti</h2><p class="nub-muto">' + art.length + ' iscritti.</p><label for="am-chi">Partecipante</label><select id="am-chi">' + opz + '</select><div id="am-filo" aria-live="polite"></div>' +
      '<label for="am-txt">Messaggio</label><textarea id="am-txt" rows="4" maxlength="4000"></textarea><p class="nub-check"><input type="checkbox" id="am-imp"> <label for="am-imp">Importante (per i minorenni arriva anche al genitore)</label></p>' +
      '<p><button class="button button-primary">Manda il messaggio</button></p><p class="nub-stato" id="st-am" role="status"></p></form>';
  };

  // ---------- azioni ----------
  function fileOk(f, st) {
    if (!f || !/\.(mp3|wav)$/i.test(f.name)) { stato(st, t("errFile")); return false; }
    if (f.size > MAX) { stato(st, t("errSize")); return false; }
    return true;
  }
  var tipoFile = function (f) { return /\.wav$/i.test(f.name) ? "audio/wav" : "audio/mpeg"; };
  var est = function (f) { return /\.wav$/i.test(f.name) ? "wav" : "mp3"; };

  async function caricaProposta(form) {
    var sid = form.dataset.sfida, st = $("st-" + sid), tit = $("tit-" + sid).value.trim(), f = $("file-" + sid).files[0];
    if (!tit) { stato(st, t("errTit")); $("tit-" + sid).focus(); return; }
    if (!fileOk(f, st)) { $("file-" + sid).focus(); return; }
    if (!$("acc-" + sid).checked) { stato(st, t("errAcc")); $("acc-" + sid).focus(); return; }
    form.querySelector("button").disabled = true;
    stato(st, t("invio"), true);
    var pid = form.dataset.proposta;
    if (!pid) {
      var ins = await client.from("nub_proposte").insert({ sfida_id: sid, user_id: S.utente.id, titolo: tit }).select("id").single();
      if (ins.error) { stato(st, ins.error.code === "23505" ? t("tua") : t("errore")); form.querySelector("button").disabled = false; return; }
      pid = ins.data.id;
    }
    var percorso = sid + "/" + pid + "." + est(f);
    var up = await client.storage.from(BUCKET).upload(percorso, f, { upsert: true, contentType: tipoFile(f) });
    if (up.error) { stato(st, t("errore")); form.dataset.proposta = pid; form.querySelector("button").disabled = false; return; }
    var tx = $("txt-" + sid), agg = { titolo: tit, file_path: percorso }; if (tx) agg.testo = tx.value.trim().slice(0, 6000);
    await client.from("nub_proposte").update(agg).eq("id", pid);
    await mostra("partecipa");
    stato($("st-" + sid), t("inviata"), true);
    annuncia(t("inviata"));
  }
  async function sostituisci(btn) {
    var sid = btn.dataset.sostituisci, pid = btn.dataset.proposta, st = $("st-" + sid), f = $("sost-" + sid).files[0];
    if (!fileOk(f, st)) return;
    btn.disabled = true; stato(st, t("invio"), true);
    var percorso = sid + "/" + pid + "." + est(f);
    var up = await client.storage.from(BUCKET).upload(percorso, f, { upsert: true, contentType: tipoFile(f) });
    if (up.error) { stato(st, t("errore")); btn.disabled = false; return; }
    await client.from("nub_proposte").update({ file_path: percorso }).eq("id", pid);
    btn.disabled = false; stato(st, t("inviata"), true);
  }
  async function vota(input) {
    var pid = input.dataset.voto, fs = input.closest("fieldset");
    fs.disabled = true;
    var r = await client.from("nub_voti").insert({ proposta_id: pid, votante: S.utente.id, voto: Number(input.value) });
    if (r.error) { fs.disabled = false; stato($("rv-" + pid), t("errore")); return; }
    await rivela(pid);
  }
  async function rivela(pid) {
    var r = await client.rpc("nub_rivela", { pid: pid });
    var m = t("votato") + " " + (r.data || "—") + ".";
    var el = $("rv-" + pid); if (el) el.textContent = m;
    annuncia(m);
  }
  async function classifica(sid, dove, admin) {
    var r = await client.rpc("nub_classifica", { sid: sid });
    var righe = r.data || [];
    if (!righe.length) { dove.innerHTML = '<p class="nub-muto">' + t("clasVuota") + "</p>"; return; }
    var ids = righe.map(function (x) { return x.proposta_id; });
    var file = {};
    if (admin) ((await client.from("nub_proposte").select("id, file_path").in("id", ids)).data || []).forEach(function (p) { file[p.id] = p.file_path; });
    dove.innerHTML = '<table class="nub-tabella"><thead><tr><th scope="col">' + t("pos") + '</th><th scope="col">' + t("artista") + '</th><th scope="col">' + t("titolo") + '</th><th scope="col">' + t("media") + '</th><th scope="col">' + t("voti") + "</th>" + (admin ? '<th scope="col">Azioni</th>' : "") + "</tr></thead><tbody>" +
      righe.map(function (x) {
        return "<tr><td>" + x.posizione + "</td><td>" + esc(x.nome_arte) + "</td><td>" + esc(x.titolo) + "</td><td>" + (x.media == null ? "—" : String(x.media).replace(".", LANG === "it" ? "," : ".")) + "</td><td>" + x.voti + "</td>" +
          (admin ? "<td>" + (file[x.proposta_id] ? '<button type="button" class="button button-secondary" data-ascolta="' + esc(file[x.proposta_id]) + '" aria-pressed="false">' + t("play") + "</button> " : "") + '<button type="button" class="button button-primary" data-proclama="' + x.proposta_id + '" data-sfida="' + sid + '">Proclama vincitore: ' + esc(x.nome_arte) + "</button></td>" : "") + "</tr>";
      }).join("") + "</tbody></table>";
  }
  async function filoAdmin(uid) {
    var msgs = (await client.from("nub_messaggi").select("*").eq("user_id", uid).order("creato_il", { ascending: true }).limit(100)).data || [];
    $("am-filo").innerHTML = msgs.length ? msgs.slice(-10).map(function (m) { return '<article class="nub-msg' + (m.da_admin ? " admin" : "") + '"><h3 class="nub-chi">' + (m.da_admin ? "Killa Records" : "Partecipante") + ' <span class="nub-muto">' + esc(data(m.creato_il)) + '</span></h3><p class="nub-testo">' + esc(m.testo) + "</p></article>"; }).join("") : '<p class="nub-muto">Nessun messaggio con questo partecipante.</p>';
  }

  function collega(v) {
    document.querySelectorAll("form.nub-carica").forEach(function (f) { f.addEventListener("submit", function (e) { e.preventDefault(); caricaProposta(f); }); });
    document.querySelectorAll("[data-sostituisci]").forEach(function (b) { b.addEventListener("click", function () { sostituisci(b); }); });
    document.querySelectorAll("[data-salvatesto]").forEach(function (b) { b.addEventListener("click", async function () {
      var sid = b.dataset.salvatesto, st = $("stt-" + sid); b.disabled = true;
      var r = await client.from("nub_proposte").update({ testo: $("txt-" + sid).value.trim().slice(0, 6000) }).eq("id", b.dataset.proposta);
      b.disabled = false; if (r.error) { stato(st, t("errore")); return; } stato(st, t("testoSalvato"), true); annuncia(t("testoSalvato"));
    }); });
    document.querySelectorAll("[data-trascrivi]").forEach(function (b) { b.addEventListener("click", async function () {
      var sid = b.dataset.trascrivi, st = $("stt-" + sid); b.disabled = true; stato(st, t("testoAscolto"), true);
      var j = await chiama({ azione: "trascrivi", proposta_id: b.dataset.proposta, lingua: LANG });
      b.disabled = false;
      if (!j._ok || !j.testo) { stato(st, j.errore || t("errore")); return; }
      var ta = $("txt-" + sid); ta.value = j.testo; stato(st, t("testoPronto"), true); annuncia(t("testoPronto")); ta.focus();
    }); });
    document.querySelectorAll("[data-voto]").forEach(function (r) { r.addEventListener("change", function () { vota(r); }); });
    document.querySelectorAll("[data-rivela]").forEach(function (p) { if (p.dataset.rivela) rivela(p.dataset.rivela); });
    if (v === "classifiche" && $("cl-sfida")) { var cs = $("cl-sfida"); classifica(cs.value, $("cl-tab"), false); cs.addEventListener("change", function () { classifica(cs.value, $("cl-tab"), false); }); }
    if (v === "messaggi" && S.utente && S.profilo) {
      client.from("nub_messaggi").update({ letto_il: new Date().toISOString() }).eq("user_id", S.utente.id).eq("da_admin", true).is("letto_il", null).then(function () { S.nonLetti = 0; menu("messaggi"); });
      $("f-msg").addEventListener("submit", async function (e) {
        e.preventDefault(); var x = $("m-txt").value.trim(), st = $("st-m");
        if (!x) { stato(st, t("msgVuoto")); return; }
        var j = await chiama({ azione: "scrivi", testo: x });
        if (!j._ok) { stato(st, j.errore || t("errore")); return; }
        await mostra("messaggi"); stato($("st-m"), t("msgInviato"), true); annuncia(t("msgInviato"));
      });
    }
    if (v === "account") collegaAccount();
    if ($("f-gen")) $("f-gen").addEventListener("submit", async function (e) {
      e.preventDefault(); var st = $("st-g");
      var j = await chiama({ azione: "genitore_approva", token: $("f-gen").dataset.token, nome: $("g-nome").value, accetto: $("g-acc").checked });
      stato(st, j.messaggio || j.errore || t("errore"), j._ok);
      if (j._ok) $("f-gen").querySelector("button").disabled = true;
    });
    if (v === "admin" && S.admin) collegaAdmin();
  }
  function collegaAccount() {
    if ($("b-esci")) $("b-esci").addEventListener("click", async function () { await client.auth.signOut(); await aggiorna(); location.hash = "#home"; });
    if ($("f-entra")) $("f-entra").addEventListener("submit", async function (e) {
      e.preventDefault(); var st = $("st-e");
      stato(st, t("attendi"), true);
      var r = await client.auth.signInWithPassword({ email: $("e-mail").value.trim(), password: $("e-pass").value });
      if (r.error) { stato(st, /confirm/i.test(r.error.message) ? t("serveVerifica") : (LANG === "en" ? "Wrong email or password." : "Email o password sbagliate.")); return; }
      await aggiorna(); await mostra("account"); annuncia(t("ciao"));
    });
    if ($("b-dim")) $("b-dim").addEventListener("click", async function () {
      var mail = $("e-mail").value.trim(), st = $("st-e");
      if (!mail) { stato(st, t("email")); $("e-mail").focus(); return; }
      await client.auth.resetPasswordForEmail(mail, { redirectTo: location.origin + "/nextup" });
      stato(st, t("resetInviato"), true);
    });
    if ($("c-nasc")) $("c-nasc").addEventListener("change", function () {
      var n = new Date($("c-nasc").value + "T12:00:00"), o = new Date(), a = o.getFullYear() - n.getFullYear();
      if (o.getMonth() < n.getMonth() || (o.getMonth() === n.getMonth() && o.getDate() < n.getDate())) a--;
      $("c-gen").hidden = !(a >= 14 && a < 18);
    });
    if ($("f-crea")) $("f-crea").addEventListener("submit", async function (e) {
      e.preventDefault(); var st = $("st-c"), btn = $("f-crea").querySelector("button");
      btn.disabled = true; stato(st, t("attendi"), true);
      var j = await chiama({
        azione: "registra", nome_arte: $("c-nome").value, email: $("c-mail") ? $("c-mail").value : (S.utente ? S.utente.email : ""), password: $("c-pass").value,
        data_nascita: $("c-nasc").value, genitore: $("c-gmail").value, lingua: $("c-ling").value, link_social: $("c-link").value,
        instagram: $("c-ig").value, telegram: $("c-tg").value, telefono: $("c-tel").value, accetto: $("c-acc").checked, sito: $("c-sito").value
      });
      btn.disabled = false;
      stato(st, j.messaggio || j.errore || t("errore"), j._ok);
      if (j._ok && S.utente) { await aggiorna(); await mostra("account"); }
    });
    if ($("f-rigen")) $("f-rigen").addEventListener("submit", async function (e) {
      e.preventDefault();
      var j = await chiama({ azione: "reinvia_genitore", genitore: $("rg-mail").value });
      stato($("st-rg"), j.messaggio || j.errore || t("errore"), j._ok);
    });
    if ($("f-nuova")) $("f-nuova").addEventListener("submit", async function (e) {
      e.preventDefault(); var p = $("n-pass").value, st = $("st-n");
      if (p.length < 10) { stato(st, t("passNuova")); return; }
      var r = await client.auth.updateUser({ password: p });
      if (r.error) { stato(st, t("errore")); return; }
      S.recupero = false; stato(st, t("passSalvata"), true);
    });
  }
  function collegaAdmin() {
    var nomiData = { apre: "Apertura", inv: "Chiusura degli invii", voto: "Chiusura del voto" };
    function riempi(id) {
      var x = S.sfide.find(function (y) { return y.id === id; });
      $("ns-titolo").textContent = x ? "Modifica la sfida" : "Nuova sfida";
      $("ns-salva").textContent = x ? "Salva le modifiche" : "Crea la sfida";
      $("ns-elimina").hidden = !x;
      $("ns-tipo").value = x ? x.tipo : "beat";
      $("ns-it").value = x ? x.titolo_it : ""; $("ns-en").value = x ? x.titolo_en : "";
      $("ns-dit").value = x ? x.descrizione_it : ""; $("ns-den").value = x ? x.descrizione_en : "";
      if (x) [["apre", x.apre], ["inv", x.chiude_invii], ["voto", x.chiude_voto]].forEach(function (p) { var d = new Date(p[1]); $("ns-" + p[0] + "-g").value = dataIt(d); $("ns-" + p[0] + "-o").value = oraIt(d); });
      $("ns-pub").checked = x ? x.pubblicata : false;
      $("ns-filenota").textContent = x ? (x.file_path ? "File già caricato. Scegli un file solo se vuoi sostituirlo." : "Nessun file caricato ancora.") : "";
      $("ns-file").value = "";
      stato($("st-ns"), "", true);
    }
    if ($("ns-scegli")) $("ns-scegli").addEventListener("change", function () { riempi($("ns-scegli").value); annuncia($("ns-titolo").textContent); });
    $("ns-elimina").addEventListener("click", async function () {
      var id = $("ns-scegli").value, st = $("st-ns"), b = $("ns-elimina");
      if (b.dataset.conferma !== id) { b.dataset.conferma = id; b.textContent = "Conferma: elimina davvero la sfida e le sue proposte"; stato(st, "Premi di nuovo il pulsante per confermare. Le proposte e i voti di questa sfida verranno cancellati."); b.focus(); return; }
      var r = await client.from("nub_sfide").delete().eq("id", id);
      if (r.error) { stato(st, "Non riesco a eliminarla."); return; }
      await caricaSfide(); await mostra("admin"); stato($("st-ns"), "Sfida eliminata.", true); annuncia("Sfida eliminata.");
    });
    $("f-sfida").addEventListener("submit", async function (e) {
      e.preventDefault(); var st = $("st-ns"), f = $("ns-file").files[0], id = $("ns-scegli") ? $("ns-scegli").value : "";
      if (!$("ns-it").value.trim()) { stato(st, "Scrivi il titolo in italiano."); $("ns-it").focus(); return; }
      if (!$("ns-en").value.trim()) { stato(st, "Scrivi il titolo in inglese."); $("ns-en").focus(); return; }
      var date = {};
      for (var k in nomiData) { date[k] = leggiData(k); if (!date[k]) { stato(st, nomiData[k] + ": data o ora non valida. Esempio: 28/12/2026 e 23:59."); $("ns-" + k + "-g").focus(); return; } }
      if (!(date.apre < date.inv)) { stato(st, "La chiusura degli invii deve venire dopo l'apertura."); $("ns-inv-g").focus(); return; }
      if (!(date.inv < date.voto)) { stato(st, "La chiusura del voto deve venire dopo la chiusura degli invii."); $("ns-voto-g").focus(); return; }
      if (f && !fileOk(f, st)) return;
      var riga = { tipo: $("ns-tipo").value, titolo_it: $("ns-it").value.trim(), titolo_en: $("ns-en").value.trim(), descrizione_it: $("ns-dit").value.trim(), descrizione_en: $("ns-den").value.trim(),
        apre: date.apre.toISOString(), chiude_invii: date.inv.toISOString(), chiude_voto: date.voto.toISOString(), pubblicata: $("ns-pub").checked };
      var vecchia = S.sfide.find(function (y) { return y.id === id; });
      if (riga.pubblicata && riga.tipo === "voce" && !f && !(vecchia && vecchia.file_path)) { stato(st, "Per pubblicare una sfida cantanti serve la base ufficiale: scegli il file, oppure togli la spunta Pubblicata e salvala come bozza."); $("ns-file").focus(); return; }
      stato(st, "Salvo…", true);
      var res = id ? await client.from("nub_sfide").update(riga).eq("id", id).select("id").single() : await client.from("nub_sfide").insert(riga).select("id").single();
      if (res.error) { stato(st, "Non riesco a salvare la sfida. Riprova."); return; }
      var sid = res.data.id;
      if (f) {
        var percorso = "sfide/" + sid + "." + est(f);
        var up = await client.storage.from(BUCKET).upload(percorso, f, { upsert: true, contentType: tipoFile(f) });
        if (up.error) { stato(st, "Sfida salvata, ma il file non si è caricato. Riprova scegliendo la sfida in Modifica."); return; }
        await client.from("nub_sfide").update({ file_path: percorso }).eq("id", sid);
      }
      var msg = (id ? "Modifiche salvate. " : "Sfida creata. ") + "Apre " + data(riga.apre) + ", invii fino a " + data(riga.chiude_invii) + ", voto fino a " + data(riga.chiude_voto) + (riga.pubblicata ? ". È pubblicata." : ". È una bozza.");
      await caricaSfide(); await mostra("admin"); stato($("st-ns"), msg, true); annuncia(msg);
    });
    if ($("ad-sfida")) {
      var sel = $("ad-sfida");
      classifica(sel.value, $("ad-clas"), true);
      sel.addEventListener("change", function () { classifica(sel.value, $("ad-clas"), true); });
      $("ad-pub").addEventListener("click", async function () {
        var s = S.sfide.find(function (x) { return x.id === sel.value; });
        await client.from("nub_sfide").update({ pubblicata: !s.pubblicata }).eq("id", s.id);
        await caricaSfide(); await mostra("admin"); annuncia(s.pubblicata ? "Sfida nascosta." : "Sfida pubblicata.");
      });
      $("ad-clas").addEventListener("click", async function (e) {
        var b = e.target.closest("[data-proclama]"); if (!b) return;
        b.disabled = true;
        var j = await chiama({ azione: "proclama", sfida_id: b.dataset.sfida, proposta_id: b.dataset.proclama });
        annuncia(j.messaggio || j.errore || t("errore")); b.disabled = false;
        if (j._ok) b.textContent = j.messaggio;
      });
    }
    if ($("am-chi") && $("am-chi").value) { filoAdmin($("am-chi").value); $("am-chi").addEventListener("change", function () { filoAdmin($("am-chi").value); }); }
    $("f-admsg").addEventListener("submit", async function (e) {
      e.preventDefault(); var st = $("st-am");
      if (!$("am-chi").value || !$("am-txt").value.trim()) { stato(st, "Scegli il partecipante e scrivi il messaggio."); return; }
      var j = await chiama({ azione: "messaggio", user_id: $("am-chi").value, testo: $("am-txt").value, importante: $("am-imp").checked });
      stato(st, j.messaggio || j.errore || t("errore"), j._ok);
      if (j._ok) { $("am-txt").value = ""; filoAdmin($("am-chi").value); }
    });
  }

  // ---------- avvio ----------
  async function mostra(v, token) {
    fermaTutto();
    if (!token && VISTE.indexOf(v) < 0) v = "home";
    document.documentElement.lang = LANG;
    menu(token ? "" : v);
    var box = $("nub-vista");
    box.setAttribute("aria-busy", "true");
    try { box.innerHTML = await (token ? V.genitore(token) : V[v]()); } catch (e) { console.error(e); box.innerHTML = '<p class="nub-card">' + t("errore") + "</p>"; }
    box.removeAttribute("aria-busy");
    document.title = (token ? t("genT") : t(v)) + " – Next Up Battle | Killa Records";
    collega(v);
  }
  async function aggiorna() { await caricaSessione(); await caricaSfide(); }
  function vistaDaHash() { var h = (location.hash || "").slice(1); return VISTE.indexOf(h) >= 0 ? h : "home"; }
  async function vai() {
    var token = new URLSearchParams(location.search).get("genitore");
    await mostra(vistaDaHash(), token && /^[a-f0-9]{48}$/.test(token) ? token : null);
    var tit = document.querySelector("#nub-vista h1");
    if (tit) { tit.setAttribute("tabindex", "-1"); tit.focus(); }
  }

  $("nub-lang").addEventListener("click", function () {
    LANG = LANG === "it" ? "en" : "it";
    try { localStorage.setItem("nub-lang", LANG); } catch (e) { /* niente */ }
    vai(); annuncia(LANG === "it" ? "Italiano" : "English");
  });
  client.auth.onAuthStateChange(function (evento) {
    if (evento === "PASSWORD_RECOVERY") { S.recupero = true; history.replaceState(null, "", "/nextup#account"); aggiorna().then(function () { mostra("account"); }); }
  });
  window.addEventListener("hashchange", function () { if (!/access_token|type=/.test(location.hash)) vai(); });

  (async function () {
    var dalLink = /access_token|type=/.test(location.hash);
    if (dalLink) await new Promise(function (r) { setTimeout(r, 800); });
    await aggiorna();
    if (dalLink && !S.recupero) history.replaceState(null, "", "/nextup#account");
    if (!S.recupero) await mostra(vistaDaHash(), (function () { var tk = new URLSearchParams(location.search).get("genitore"); return tk && /^[a-f0-9]{48}$/.test(tk) ? tk : null; })());
  })();
})();
