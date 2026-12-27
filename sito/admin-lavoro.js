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
  client.auth.getSession().then(function () { caricaAziende(); caricaSegnalazioni(); });
})();
