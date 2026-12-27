/* Spiegamelo Lavoro: approvazione degli annunci delle aziende (solo amministratore) */
(function () {
  "use strict";
  var client = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  var FUNZ = window.KILLA_SUPABASE_URL + "/functions/v1/spiegamelo";
  var $ = function (id) { return document.getElementById(id); };
  var STATI = { in_attesa: "da approvare", pubblicato: "pubblicato", rifiutato: "rifiutato", ritirato: "ritirato" };
  var tutti = [];
  function msg(t) { $("messaggio").textContent = t; }
  function el(tag, testo, cls) { var e = document.createElement(tag); if (testo != null) e.textContent = testo; if (cls) e.className = cls; return e; }
  function euro(n) { return Number(n).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " euro"; }
  function data(d) { return d ? new Date(d).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : ""; }

  async function chiama(dati) {
    var s = (await client.auth.getSession()).data.session;
    var r = await fetch(FUNZ, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (s ? s.access_token : "") }, body: JSON.stringify(dati) });
    var j = {}; try { j = await r.json(); } catch (e) {}
    j._stato = r.status; return j;
  }

  async function carica(annuncio) {
    var j = await chiama({ compito: "annunci_admin_lista" });
    if (j._stato !== 200) {
      msg(j._stato === 403 ? "Questa pagina è solo per l'amministratore. Entra prima dalla pagina Gestione notizie, poi torna qui." : (j.errore || "Errore nel caricamento."));
      return;
    }
    tutti = j.annunci || [];
    $("pannello").hidden = false;
    mostra();
    var attesa = tutti.filter(function (a) { return a.stato === "in_attesa"; }).length;
    msg((annuncio ? annuncio + " " : "") + (attesa ? "Annunci da approvare: " + attesa + "." : "Nessun annuncio da approvare."));
  }

  function mostra() {
    var f = $("filtro").value, box = $("lista");
    var lista = tutti.filter(function (a) { return f === "tutti" || a.stato === f; });
    box.innerHTML = "";
    if (!lista.length) { box.appendChild(el("p", "Nessun annuncio in questo elenco.")); return; }
    var ul = el("ul", null, "ann");
    lista.forEach(function (a) {
      var li = el("li");
      li.appendChild(el("h3", a.titolo + " – " + a.azienda));
      li.appendChild(el("p", "Stato: " + STATI[a.stato] + ". Inviato il " + data(a.creato) + (a.stato === "pubblicato" ? ", online fino al " + data(a.scadenza) : "") + "."));
      li.appendChild(el("p", "Città: " + a.citta + ". Partita IVA: " + a.piva + ". Email: " + a.email + (a.telefono ? ". Telefono: " + a.telefono : "") + "."));
      li.appendChild(el("p", "Contratto: " + a.contratto_id + ", livello " + a.livello + ", tempo " + a.tipo + ", " + a.ore + " ore a settimana."));
      var ok = Number(a.paga) >= Number(a.minimo);
      li.appendChild(el("p", "Paga: " + euro(a.paga) + " lordi al mese. Minimo del contratto per queste ore: " + euro(a.minimo) + ". " + (ok ? "Sopra il minimo." : "SOTTO il minimo."), ok ? "ok" : "no"));
      li.appendChild(el("p", "Descrizione:"));
      li.appendChild(el("p", a.descrizione, "descr"));
      var az = el("div", null, "azioni");
      if (a.stato !== "pubblicato") az.appendChild(bottone("Pubblica l'annuncio di " + a.azienda, "", function () { decidi(a, "pubblicato"); }));
      if (a.stato === "in_attesa") {
        var idm = "motivo-" + a.id;
        var lab = el("label", "Motivo del rifiuto (facoltativo, lo legge l'azienda):"); lab.htmlFor = idm;
        var ta = el("textarea"); ta.id = idm;
        var wrap = el("div"); wrap.style.width = "100%"; wrap.appendChild(lab); wrap.appendChild(ta);
        az.appendChild(wrap);
        az.appendChild(bottone("Rifiuta l'annuncio di " + a.azienda, "sec", function () { decidi(a, "rifiutato", ta.value); }));
      }
      if (a.stato === "pubblicato") az.appendChild(bottone("Ritira l'annuncio di " + a.azienda, "sec", function () { decidi(a, "ritirato"); }));
      li.appendChild(az);
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  function bottone(testo, cls, fn) { var b = el("button", testo, cls); b.type = "button"; b.addEventListener("click", function () { b.disabled = true; fn(); }); return b; }

  async function decidi(a, stato, motivo) {
    if (stato === "rifiutato" && !window.confirm("Rifiutare l'annuncio di " + a.azienda + "? L'azienda riceverà un'email.")) { carica(); return; }
    msg("Salvo…");
    var j = await chiama({ compito: "annunci_admin_decidi", id: a.id, stato: stato, motivo: motivo || "" });
    await carica(j.messaggio || j.errore || "Fatto.");
    $("t-lista").focus();
  }

  $("filtro").addEventListener("change", mostra);
  carica();

  // ---------- Aziende da verificare ----------
  async function caricaAziende(avviso) {
    var box = $("aziende"); if (!box) return;
    var r = await client.rpc("sl_admin_aziende");
    var d = r.data || {};
    if (r.error || d.errore) { box.textContent = d.errore || "Errore nel caricamento delle aziende."; return; }
    box.innerHTML = "";
    if (avviso) box.appendChild(el("p", avviso, "ok"));
    var az = d.aziende || [];
    if (!az.length) { box.appendChild(el("p", "Nessuna azienda registrata.")); return; }
    var ul = el("ul", null, "ann");
    az.forEach(function (a) {
      var li = el("li");
      li.appendChild(el("h3", a.nome));
      li.appendChild(el("p", (a.verificata ? "Verificata" : "Da verificare") + " · Partita IVA " + a.piva + " · " + (a.settore || "settore non indicato"), a.verificata ? "ok" : "no"));
      li.appendChild(el("p", [a.email, a.telefono, a.sito].filter(Boolean).join(" · ")));
      if (a.descrizione) li.appendChild(el("p", a.descrizione, "descr"));
      li.appendChild(el("p", "Registrata il " + data(a.creato), "muted"));
      var az2 = el("div", null, "azioni");
      var b = el("button", a.verificata ? "Togli la verifica" : "Verifica l'azienda"); if (a.verificata) b.className = "sec";
      b.type = "button";
      b.addEventListener("click", async function () {
        var x = await client.rpc("sl_admin_verifica", { p_id: a.id, p_ok: !a.verificata });
        caricaAziende(x.error || x.data !== "ok" ? "Errore: " + (x.error ? x.error.message : x.data) : (a.verificata ? "Verifica tolta: " : "Azienda verificata: ") + a.nome + ".");
        $("t-aziende").focus();
      });
      az2.appendChild(b); li.appendChild(az2); ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  // ---------- Messaggi segnalati ----------
  async function caricaSegnalazioni(avviso) {
    var box = $("segnalazioni"); if (!box) return;
    var r = await client.rpc("sl_admin_chat");
    if (r.error) { box.textContent = "Errore nel caricamento delle segnalazioni: " + r.error.message; return; }
    box.innerHTML = "";
    if (avviso) box.appendChild(el("p", avviso, "ok"));
    var lista = r.data || [];
    if (!lista.length) { box.appendChild(el("p", "Nessuna segnalazione da controllare.")); return; }
    var ul = el("ul", null, "ann");
    lista.forEach(function (s) {
      var li = el("li");
      li.appendChild(el("h3", s.persona + " e " + s.azienda));
      li.appendChild(el("p", "Segnalata " + (s.da === "persona" ? "dal lavoratore" : "dall'azienda") + " il " + data(s.creato) + (s.bloccata ? " · conversazione già bloccata" : ""), "no"));
      li.appendChild(el("p", "Motivo: " + s.motivo));
      var ol = el("ol");
      s.messaggi.forEach(function (m) { ol.appendChild(el("li", (m.autore === "persona" ? s.persona : s.azienda) + ", " + data(m.creato) + ": " + m.testo, "descr")); });
      li.appendChild(el("h4", "Ultimi messaggi")); li.appendChild(ol);
      var az = el("div", null, "azioni");
      az.appendChild(bottone("Blocca la conversazione e chiudi la segnalazione: " + s.persona + " e " + s.azienda, "", async function () {
        var x = await client.rpc("sl_admin_chat_decidi", { p_segn: s.id, p_blocca: true }); caricaSegnalazioni(x.error ? "Errore: " + x.error.message : "Conversazione bloccata."); $("t-chat").focus(); }));
      az.appendChild(bottone("Nessun problema, chiudi la segnalazione: " + s.persona + " e " + s.azienda, "sec", async function () {
        var x = await client.rpc("sl_admin_chat_decidi", { p_segn: s.id, p_blocca: false }); caricaSegnalazioni(x.error ? "Errore: " + x.error.message : "Segnalazione chiusa."); $("t-chat").focus(); }));
      li.appendChild(az); ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  // ---------- Profili e messaggi di Killa Records ----------
  var MODELLI = [
    ["Benvenuto", "Ciao e benvenuto su Spiegamelo Lavoro! Siamo il team di Killa Records. Qui puoi creare il curriculum gratis, controllare se un annuncio rispetta i tuoi diritti e ricevere messaggi dalle aziende verificate. Se hai una domanda, rispondi pure a questo messaggio: ti leggiamo noi."],
    ["Completa il profilo", "Ciao! Un consiglio: completa il profilo con la città e il lavoro che cerchi, e scegli quando sei disponibile. Così le aziende verificate ti trovano più facilmente."],
    ["Aggiungi il curriculum", "Ciao! Il tuo profilo non ha ancora il curriculum. Puoi crearlo gratis in pochi minuti, anche con il lettore di schermo, su killarecordsgames.com/spiegamelo-cv. Poi nel profilo lo aggiungi con il tasto «Importa il curriculum»."],
    ["Notifiche e avvisi", "Ciao! Per non perdere i messaggi delle aziende, apri la pagina Messaggi del profilo e premi «Attiva le notifiche». In Spiegamelo Lavoro puoi anche attivare gli avvisi per email sugli annunci nuovi della tua città."],
    ["Sicurezza", "Ciao! Un promemoria importante: un'azienda seria non ti chiede mai soldi, documenti o dati della banca per un colloquio. Se succede, non rispondere e premi «Segnala la conversazione»: la controlliamo noi."]
  ];
  async function avvisa(conv) {
    var s = (await client.auth.getSession()).data.session; if (!s) return;
    try { await fetch(window.KILLA_SUPABASE_URL + "/functions/v1/spiegamelo", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + s.access_token }, body: JSON.stringify({ compito: "chat_avvisa", conversazione: conv }) }); } catch (e) {}
  }
  var DISP = { subito: "disponibile subito", dal: "disponibile dal", no: "non disponibile per ora" };
  var VIS = { privato: "profilo privato", aziende: "visibile alle aziende verificate", tutti: "visibile anche con il link" };
  async function caricaProfili(avviso) {
    var box = $("pr-elenco"), num = $("pr-numeri"); if (!box) return;
    var r = await client.rpc("sl_admin_profili");
    if (r.error) { box.textContent = "Errore nel caricamento dei profili: " + r.error.message; return; }
    var d = r.data;
    num.innerHTML = "";
    if (avviso) num.appendChild(el("p", avviso, "ok"));
    num.appendChild(el("p", d.persone + " profili di lavoratori (" + d.disponibili + " disponibili subito, " + d.con_cv + " con il curriculum) · " + d.aziende + " aziende (" + d.aziende_verificate + " verificate) · " + d.conversazioni + " conversazioni tra aziende e lavoratori · " + d.notifiche + " persone con le notifiche attive."));
    box.innerHTML = "";
    if (!d.elenco.length) { box.appendChild(el("p", "Nessun profilo per ora.")); return; }
    var ul = el("ul", null, "ann");
    d.elenco.forEach(function (p) {
      var li = el("li");
      li.appendChild(el("h4", p.nome + " " + p.cognome));
      li.appendChild(el("p", [p.cerca || "lavoro non indicato", p.citta || "città non indicata", p.eta != null ? p.eta + " anni" : ""].filter(Boolean).join(" · ")));
      li.appendChild(el("p", [(DISP[p.disponibilita] || "") + (p.disponibilita === "dal" && p.disponibile_dal ? " " + new Date(p.disponibile_dal + "T12:00:00").toLocaleDateString("it-IT") : ""), VIS[p.visibilita] || "", p.cv ? "con curriculum" : "senza curriculum", p.esperienze + " esperienze", p.messaggi ? "" : "non vuole messaggi"].filter(Boolean).join(" · ")));
      li.appendChild(el("p", "Aggiornato il " + data(p.aggiornato) + (p.scritto ? " · gli avete già scritto" : ""), "muted"));
      if (p.messaggi) {
        var az = el("div", null, "azioni");
        az.appendChild(bottone((p.conv ? "Apri la conversazione con " : "Scrivi come Killa Records a ") + p.nome + " " + p.cognome, "", async function () {
          var x = await client.rpc("sl_admin_scrivi", { p_persona: p.id });
          if (x.error) { caricaProfili("Errore: " + x.error.message); return; }
          location.href = "/spiegamelo-profilo?chat=" + x.data;
        }));
        li.appendChild(az);
      }
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  function prepProfili() {
    var sel = $("pr-modello"); if (!sel) return;
    sel.appendChild(new Option("Nessuno: scrivo io", ""));
    MODELLI.forEach(function (m, i) { sel.appendChild(new Option(m[0], String(i))); });
    sel.addEventListener("change", function () { if (sel.value !== "") { $("pr-testo").value = MODELLI[+sel.value][1]; $("pr-stato").textContent = "Ho messo il testo «" + MODELLI[+sel.value][0] + "» nel messaggio: puoi cambiarlo."; } });
    $("pr-tutti").addEventListener("click", async function () {
      var t = $("pr-testo").value.trim(), st = $("pr-stato"), b = this;
      if (!t) { st.textContent = "Scrivi prima il messaggio."; $("pr-testo").focus(); return; }
      var solo = $("pr-nuovi").checked;
      if (!confirm("Mando questo messaggio " + (solo ? "a tutte le persone che non hanno ancora ricevuto messaggi da Killa Records" : "a TUTTE le persone con un profilo") + " (tranne chi non vuole messaggi)?")) return;
      b.disabled = true; st.textContent = "Invio…";
      var r = await client.rpc("sl_admin_messaggio_tutti", { p_testo: t, p_solo_nuovi: solo });
      if (r.error) { st.textContent = "Errore: " + r.error.message; b.disabled = false; return; }
      var ids = r.data.conversazioni || [];
      for (var i = 0; i < ids.length; i++) { st.textContent = "Mando le notifiche: " + (i + 1) + " di " + ids.length + "…"; await avvisa(ids[i]); }
      b.disabled = false; $("pr-testo").value = ""; $("pr-modello").value = "";
      st.textContent = ""; await caricaProfili("Messaggio mandato a " + r.data.inviati + (r.data.inviati === 1 ? " persona." : " persone."));
      $("t-profili").focus();
    });
  }
  prepProfili();
  client.auth.getSession().then(function () { caricaAziende(); caricaProfili(); caricaSegnalazioni(); });
})();
