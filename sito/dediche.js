/* Killa Radio – il lunedì delle dediche (pagina del Vault) */
(function () {
  if (!window.supabase || !window.KILLA_SUPABASE_URL) return;
  var client = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  var FUNZ = window.KILLA_SUPABASE_URL + "/functions/v1/killa-dediche";
  var $ = function (id) { return document.getElementById(id); };
  var stato = null;

  async function chiama(dati) {
    var s = (await client.auth.getSession()).data.session;
    var r = await fetch(FUNZ, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + (s ? s.access_token : window.KILLA_SUPABASE_KEY), "apikey": window.KILLA_SUPABASE_KEY },
      body: JSON.stringify(dati)
    });
    var j = {};
    try { j = await r.json(); } catch (e) { /* risposta vuota */ }
    j._stato = r.status;
    return j;
  }

  async function endpointNotifiche() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "";
      var reg = await navigator.serviceWorker.getRegistration();
      var sub = reg && await reg.pushManager.getSubscription();
      return sub ? sub.endpoint : "";
    } catch (e) { return ""; }
  }

  function crea() {
    var radio = document.querySelector(".v-radio");
    if (!radio || $("d-box")) return;
    var box = document.createElement("section");
    box.className = "v-box";
    box.id = "d-box";
    box.setAttribute("aria-labelledby", "d-titolo");
    box.innerHTML =
      '<h2 id="d-titolo">Il lunedì delle dediche</h2>' +
      '<p class="v-nota">Ogni lunedì dalle 17:30 alle 22:30 Killa Radio trasmette le dediche della Killa Family: la voce della radio legge il tuo messaggio e subito dopo parte la canzone che hai scelto. ' +
      'Puoi mandare una dedica a settimana, da martedì a sabato. Ogni dedica viene letta da Killa prima di andare in onda.</p>' +
      '<div id="d-mia" class="v-esito" role="status" aria-live="polite"></div>' +
      '<form id="d-form" hidden>' +
      '<p><label for="d-testo">La tua dedica (massimo 200 caratteri)</label><br>' +
      '<textarea id="d-testo" maxlength="200" rows="3" required aria-describedby="d-conta" style="width:100%;box-sizing:border-box"></textarea></p>' +
      '<p id="d-conta" class="v-nota">Puoi scrivere ancora 200 caratteri.</p>' +
      '<p><label for="d-brano">Scegli la canzone</label><br>' +
      '<select id="d-brano" required style="width:100%;box-sizing:border-box"><option value="">Seleziona la canzone</option></select></p>' +
      '<p id="d-notifiche" class="v-nota" hidden>Vuoi sapere a che ora va in onda la tua dedica? <a href="/account">Attiva le notifiche nella pagina Account</a> prima di mandarla.</p>' +
      '<button type="submit" id="d-invia">Invia la dedica</button> ' +
      '<button type="button" id="d-ritira" class="v-link" hidden>Ritira la dedica</button>' +
      '</form>' +
      '<p id="d-esito" class="v-esito" role="status" aria-live="polite"></p>';
    radio.insertAdjacentElement("afterend", box);
    // link diretto: /vault#dediche porta subito qui
    if (location.hash === "#dediche") {
      var t = $("d-titolo");
      t.setAttribute("tabindex", "-1");
      setTimeout(function () { box.scrollIntoView({ block: "start" }); t.focus(); }, 300);
    }

    $("d-testo").addEventListener("input", function () {
      $("d-conta").textContent = "Puoi scrivere ancora " + (200 - this.value.length) + " caratteri.";
    });
    $("d-form").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var bottone = $("d-invia");
      bottone.disabled = true;
      $("d-esito").textContent = "Invio la dedica…";
      var j = await chiama({ azione: "invia", testo: $("d-testo").value, brano: $("d-brano").value, endpoint: await endpointNotifiche() });
      bottone.disabled = false;
      if (j.ok) {
        $("d-esito").textContent = "Dedica inviata! Killa la leggerà prima di lunedì.";
        stato.mia = j.mia;
        mostra();
      } else {
        $("d-esito").textContent = j.errore || "Non sono riuscito a mandare la dedica. Riprova tra poco.";
      }
    });
    $("d-ritira").addEventListener("click", async function () {
      var j = await chiama({ azione: "ritira" });
      if (j.ok) {
        stato.mia = null;
        $("d-testo").value = "";
        $("d-brano").value = "";
        $("d-esito").textContent = "Dedica ritirata. Se vuoi, puoi mandarne un'altra.";
        mostra();
      }
    });
  }

  function giornoLunedi(data) {
    try {
      var p = data.split("-");
      return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).toLocaleDateString("it-IT", { day: "numeric", month: "long", timeZone: "UTC" });
    } catch (e) { return ""; }
  }

  function mostra() {
    var mia = stato.mia, form = $("d-form"), testo = $("d-mia");
    var lunedi = "lunedì " + giornoLunedi(stato.lunedi);
    $("d-ritira").hidden = true;
    $("d-invia").textContent = "Invia la dedica";
    if (mia) {
      var dett = "«" + mia.testo + "», con la canzone " + mia.brano + (mia.artista ? " di " + mia.artista : "") + ".";
      if (mia.stato === "in_attesa") {
        testo.textContent = "La tua dedica per " + lunedi + " è in attesa di approvazione: " + dett + (stato.aperte ? " Fino a sabato puoi ancora cambiarla o ritirarla." : "");
        form.hidden = !stato.aperte;
        if (stato.aperte) {
          $("d-testo").value = mia.testo;
          $("d-conta").textContent = "Puoi scrivere ancora " + (200 - mia.testo.length) + " caratteri.";
          var f = stato.brani.filter(function (b) { return b.titolo === mia.brano && b.artista === mia.artista; })[0];
          if (f) $("d-brano").value = f.file;
          $("d-invia").textContent = "Aggiorna la dedica";
          $("d-ritira").hidden = false;
        }
      } else if (mia.stato === "approvata") {
        testo.textContent = mia.orario
          ? "La tua dedica va in onda " + lunedi + " alle " + mia.orario + " su Killa Radio: " + dett
          : "La tua dedica è stata approvata! Andrà in onda " + lunedi + " tra le 17:30 e le 22:30. Lunedì a mezzogiorno saprai l'orario esatto. " + dett;
        form.hidden = true;
      } else {
        testo.textContent = "La tua dedica per " + lunedi + " non andrà in onda. Potrai mandarne un'altra da martedì.";
        form.hidden = true;
      }
    } else if (stato.aperte) {
      testo.textContent = "Le dediche sono aperte: andranno in onda " + lunedi + " dalle 17:30.";
      form.hidden = false;
    } else {
      testo.textContent = "Le dediche si mandano da martedì a sabato. Torna martedì per prenotare la tua per il lunedì successivo!";
      form.hidden = true;
    }
  }

  async function carica() {
    crea();
    var j = await chiama({ azione: "stato" });
    if (!j.ok) { $("d-box").hidden = true; return; }
    stato = j;
    var sel = $("d-brano");
    if (sel.options.length <= 1) {
      var gruppi = {};
      j.brani.forEach(function (b) {
        var nome = b.artista === "Abdu Killa" || /Abdu Killa/.test(b.artista) ? "Abdu Killa" : "Altri artisti";
        if (!gruppi[nome]) { gruppi[nome] = document.createElement("optgroup"); gruppi[nome].label = nome; }
        var o = document.createElement("option");
        o.value = b.file;
        o.textContent = b.titolo + (b.artista ? " – " + b.artista : "");
        gruppi[nome].appendChild(o);
      });
      ["Abdu Killa", "Altri artisti"].forEach(function (n) { if (gruppi[n]) sel.appendChild(gruppi[n]); });
    }
    $("d-notifiche").hidden = !!(await endpointNotifiche());
    mostra();
  }

  // parte quando si è dentro il Vault
  var avviato = false;
  function controlla() {
    var dentro = $("v-dentro");
    if (!avviato && dentro && !dentro.hidden) { avviato = true; carica(); }
  }
  var osserva = new MutationObserver(controlla);
  function inizia() {
    var dentro = $("v-dentro");
    if (dentro) osserva.observe(dentro, { attributes: true, attributeFilter: ["hidden"] });
    controlla();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inizia); else inizia();
})();
