/* Killa Radio – approvazione delle dediche (pagina Gestione del Vault) */
(function () {
  if (!window.supabase || !window.KILLA_SUPABASE_URL) return;
  var client = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  var FUNZ = window.KILLA_SUPABASE_URL + "/functions/v1/killa-dediche";
  var $ = function (id) { return document.getElementById(id); };
  var NOMI = { in_attesa: "in attesa", approvata: "approvata", scartata: "scartata", scaduta: "scaduta" };

  async function chiama(dati) {
    var s = (await client.auth.getSession()).data.session;
    if (!s) return { errore: "Sessione scaduta: esci e rientra." };
    var r = await fetch(FUNZ, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + s.access_token, "apikey": window.KILLA_SUPABASE_KEY },
      body: JSON.stringify(dati)
    });
    var j = {};
    try { j = await r.json(); } catch (e) { /* vuota */ }
    return j;
  }

  function crea() {
    var pannello = $("g-pannello");
    if (!pannello || $("gd-box")) return;
    var box = document.createElement("section");
    box.className = "v-box";
    box.id = "gd-box";
    box.setAttribute("aria-labelledby", "gd-titolo");
    box.innerHTML =
      '<h2 id="gd-titolo">Dediche del lunedì</h2>' +
      '<p id="gd-info"></p>' +
      '<p id="gd-esito" class="v-esito" role="status" aria-live="polite"></p>' +
      '<ol id="gd-lista"></ol>' +
      '<button type="button" id="gd-aggiorna" class="v-link">Aggiorna l\'elenco</button>';
    var prima = pannello.querySelector("section");
    if (prima) prima.insertAdjacentElement("afterend", box); else pannello.appendChild(box);
    $("gd-aggiorna").addEventListener("click", function () { carica(true); });
  }

  async function decidi(id, stato, nome) {
    $("gd-esito").textContent = "Salvo…";
    var j = await chiama({ azione: "admin_decidi", id: id, stato: stato });
    if (j.ok) {
      $("gd-esito").textContent = "Dedica di " + nome + (stato === "approvata" ? " approvata." : " scartata.");
      carica(false);
    } else {
      $("gd-esito").textContent = j.errore || "Errore, riprova.";
    }
  }

  async function carica(annuncia) {
    var j = await chiama({ azione: "admin_lista" });
    if (!j.ok) { $("gd-info").textContent = j.errore || "Non riesco a leggere le dediche."; return; }
    var lista = $("gd-lista");
    lista.innerHTML = "";
    var conta = { in_attesa: 0, approvata: 0 };
    j.dediche.forEach(function (d) {
      if (conta[d.stato] !== undefined) conta[d.stato]++;
      var li = document.createElement("li");
      var p = document.createElement("p");
      p.textContent = d.nickname + ": «" + d.testo + "». Canzone: " + d.brano_titolo +
        (d.brano_artista ? " di " + d.brano_artista : "") + ". Stato: " + (NOMI[d.stato] || d.stato) +
        (d.orario ? ", in onda alle " + d.orario : "") + ".";
      li.appendChild(p);
      if (!j.chiusa && d.stato !== "scaduta") {
        if (d.stato !== "approvata") {
          var si = document.createElement("button");
          si.type = "button";
          si.textContent = "Approva la dedica di " + d.nickname;
          si.addEventListener("click", function () { decidi(d.id, "approvata", d.nickname); });
          li.appendChild(si);
          li.appendChild(document.createTextNode(" "));
        }
        if (d.stato !== "scartata") {
          var no = document.createElement("button");
          no.type = "button";
          no.className = "v-link";
          no.textContent = "Scarta la dedica di " + d.nickname;
          no.addEventListener("click", function () { decidi(d.id, "scartata", d.nickname); });
          li.appendChild(no);
        }
      }
      lista.appendChild(li);
    });
    var info = "Dediche per lunedì " + j.lunedi.split("-").reverse().join("/") + ": " + j.dediche.length + " in tutto, " +
      conta.approvata + " approvate, " + conta.in_attesa + " da decidere. ";
    info += j.chiusa
      ? "Le prenotazioni sono chiuse: gli orari sono stati assegnati e le notifiche sono partite."
      : "Puoi approvare o scartare fino a lunedì alle 12:00: poi gli orari vengono assegnati in automatico, in ordine di arrivo, tra le 17:30 e le 22:30.";
    $("gd-info").textContent = info;
    if (annuncia) $("gd-esito").textContent = "Elenco aggiornato.";
  }

  var avviato = false;
  function controlla() {
    var p = $("g-pannello");
    if (!avviato && p && !p.hidden) { avviato = true; crea(); carica(false); }
  }
  function inizia() {
    var p = $("g-pannello");
    if (p) new MutationObserver(controlla).observe(p, { attributes: true, attributeFilter: ["hidden"] });
    controlla();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inizia); else inizia();
})();
