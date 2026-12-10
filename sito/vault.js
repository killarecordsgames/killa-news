/* KILLA VAULT: accesso, richiesta d'ingresso, tessera e Killa Radio */
(function () {
  "use strict";
  var client = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  var FUNZ = window.KILLA_SUPABASE_URL + "/functions/v1/killa-vault";
  var $ = function (id) { return document.getElementById(id); };

  async function chiama(dati) {
    var h = { "Content-Type": "application/json", apikey: window.KILLA_SUPABASE_KEY };
    var s = (await client.auth.getSession()).data.session;
    if (s) h.Authorization = "Bearer " + s.access_token;
    var r = await fetch(FUNZ, { method: "POST", headers: h, body: JSON.stringify(dati) });
    var j = {};
    try { j = await r.json(); } catch (e) { /* risposta vuota */ }
    j._stato = r.status;
    return j;
  }
  function mostra(id) {
    ["v-caricamento", "v-fuori", "v-dentro", "v-nuova"].forEach(function (x) { $(x).hidden = x !== id; });
  }

  // ---------- chi non è dentro ----------
  $("f-richiesta").addEventListener("submit", async function (e) {
    e.preventDefault();
    var esito = $("r-esito");
    if (!$("r-privacy").checked) { esito.textContent = "Per chiedere di entrare devi spuntare la casella dell'informativa privacy."; $("r-privacy").focus(); return; }
    esito.textContent = "Invio la richiesta…";
    var j = await chiama({ azione: "richiesta", nickname: $("r-nick").value, email: $("r-email").value, privacy: true, sito: $("r-sito").value });
    esito.textContent = j.messaggio || j.errore || "Richiesta inviata.";
    if (j.ok) this.reset();
  });

  $("f-accesso").addEventListener("submit", async function (e) {
    e.preventDefault();
    var esito = $("a-esito");
    esito.textContent = "Entro…";
    var r = await client.auth.signInWithPassword({ email: $("a-email").value.trim(), password: $("a-pass").value });
    if (r.error) { esito.textContent = "Email o password non corrette."; return; }
    esito.textContent = "";
    avvia();
  });

  $("a-dimenticata").addEventListener("click", async function () {
    var email = $("a-email").value.trim();
    var esito = $("a-esito");
    if (!email) { esito.textContent = "Scrivi prima la tua email nel campo Email, poi premi di nuovo questo pulsante."; $("a-email").focus(); return; }
    await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/vault" });
    esito.textContent = "Se l'email è iscritta, ti abbiamo mandato un link per scegliere una nuova password.";
  });

  client.auth.onAuthStateChange(function (evento) {
    if (evento === "PASSWORD_RECOVERY") { mostra("v-nuova"); $("n-pass").focus(); }
  });
  $("f-nuova").addEventListener("submit", async function (e) {
    e.preventDefault();
    var p = $("n-pass").value;
    if (p.length < 8) { $("n-esito").textContent = "La password deve avere almeno 8 caratteri."; return; }
    var r = await client.auth.updateUser({ password: p });
    $("n-esito").textContent = r.error ? "Non riesco a salvare la password. Riprova." : "Password salvata!";
    if (!r.error) setTimeout(avvia, 1200);
  });

  $("v-esci").addEventListener("click", async function () {
    ferma();
    await client.auth.signOut();
    location.reload();
  });

  // ---------- Killa Radio ----------
  var audio = $("v-audio"), palinsesto = null, giornale = null, accesa = false, inDiretta = false, attuale = null;
  // sessione anonima per il contatore degli ascoltatori (cambia a ogni apertura della pagina)
  var SESSIONE = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2, 10);
  function inAscolto() { return accesa && !inDiretta && !audio.paused; }

  function rng(seme) { // generatore pseudocasuale con seme: stessa sequenza per tutti nello stesso giorno
    return function () {
      seme |= 0; seme = seme + 0x6D2B79F5 | 0;
      var t = Math.imul(seme ^ seme >>> 15, 1 | seme);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function scaletta(giorno) {
    var r = rng(giorno * 7919), seq = [], tot = 0, blocco = 0, P = palinsesto;
    while (tot < 86400 + 600) {
      var j = P.jingle[blocco % 2 === 0 ? 0 : 2];
      if (giornale && blocco % 6 === 0) { j = P.jingle[1]; }
      seq.push({ titolo: j.titolo, url: P.base + j.file, durata: j.durata }); tot += j.durata;
      if (giornale && blocco % 6 === 0) {
        seq.push({ titolo: giornale.titolo, url: giornale.url, durata: giornale.durata }); tot += giornale.durata;
      }
      if (P.spot && P.spot.length && blocco % 2 === 1) {
        var sp = P.spot[Math.floor(blocco / 2) % P.spot.length];
        seq.push({ titolo: sp.titolo, url: P.base + sp.file, durata: sp.durata }); tot += sp.durata;
      }
      var brani = P.brani.slice();
      for (var i = brani.length - 1; i > 0; i--) { var k = Math.floor(r() * (i + 1)); var x = brani[i]; brani[i] = brani[k]; brani[k] = x; }
      brani.slice(0, 4).forEach(function (b) { seq.push({ titolo: b.titolo + ", " + b.artista, url: P.base + b.file, durata: b.durata }); tot += b.durata; });
      blocco++;
    }
    return seq;
  }
  // segnale orario: la radio si ferma, si sente l'ora, poi riprende esattamente da dove era
  function segnali() {
    return ((palinsesto && palinsesto.programmi) || []).filter(function (p) { return p.tipo === "orario"; });
  }
  // secondi di segnale orario andati in onda tra "da" e "a" (per far riprendere tutto da dove si era fermato)
  function pausa(da, a) {
    var tot = 0;
    segnali().forEach(function (p) {
      var s = Date.parse(p.inizio) / 1000, d = p.voci[0].durata;
      if (s >= da && s < a) tot += Math.min(d, a - s);
    });
    return tot;
  }
  // programmi a orario fisso (es. Killa Talk): hanno la precedenza sulla musica
  function programmaOra(ora) {
    var lista = (palinsesto && palinsesto.programmi) || [], i, k, s, v;
    var orari = segnali();
    for (i = 0; i < orari.length; i++) {
      s = Date.parse(orari[i].inizio) / 1000; v = orari[i].voci[0];
      if (ora >= s && ora < s + v.durata) return { voce: { titolo: v.titolo, url: palinsesto.base + v.file, durata: v.durata }, offset: ora - s };
    }
    for (i = 0; i < lista.length; i++) {
      if (lista[i].tipo === "orario") continue;
      s = Date.parse(lista[i].inizio) / 1000;
      var t = ora - pausa(s, ora); // il programma "si ferma" durante i segnali orari
      for (k = 0; k < lista[i].voci.length; k++) {
        v = lista[i].voci[k];
        if (t >= s && t < s + v.durata) return { voce: { titolo: v.titolo, url: palinsesto.base + v.file, durata: v.durata }, offset: t - s };
        s += v.durata;
      }
    }
    return null;
  }
  function cosaSuona(ora) {
    ora = ora || Date.now() / 1000;
    var giorno = Math.floor(ora / 86400);
    var pr = programmaOra(ora); if (pr) return pr;
    var t = ora - giorno * 86400 - pausa(giorno * 86400, ora); // anche la musica riprende da dove si era fermata
    var seq = scaletta(giorno), inizio = 0;
    for (var i = 0; i < seq.length; i++) {
      if (t < inizio + seq[i].durata) return { voce: seq[i], offset: t - inizio };
      inizio += seq[i].durata;
    }
    return { voce: seq[0], offset: 0 };
  }
  async function caricaPalinsesto(url) {
    palinsesto = await (await fetch(url + "?t=" + Math.floor(Date.now() / 300000))).json();
    try {
      var g = await (await fetch(palinsesto.giornale + "?t=" + Math.floor(Date.now() / 300000))).json();
      giornale = { titolo: g.titolo, url: palinsesto.giornale.replace(/ultima\.json$/, "") + g.file, durata: g.durata };
    } catch (e) { giornale = null; }
  }
  // schermata di blocco e Centro di Controllo (iPhone, Android): titolo e tasti della radio
  function schedaMedia(titolo) {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: titolo, artist: "Killa Radio", album: "Killa Records",
        artwork: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }]
      });
      navigator.mediaSession.playbackState = "playing";
    } catch (e) { /* browser vecchio */ }
  }
  // dopoFine: chiamata alla fine di un brano. Si sceglie subito il brano dopo, senza attese:
  // sull'iPhone, con l'app in sottofondo o lo schermo bloccato, i timer si fermano e la radio si spegneva.
  function sintonizza(dopoFine) {
    if (!accesa || inDiretta || !palinsesto) return;
    var ora = Date.now() / 1000;
    var c = cosaSuona(ora);
    if (dopoFine && attuale && c.voce.url === attuale.url) c = cosaSuona(ora + Math.max(1, (attuale.durata || 0) - c.offset + 0.5));
    attuale = c.voce;
    $("v-in-onda").textContent = c.voce.titolo;
    schedaMedia(c.voce.titolo);
    var nuovo = audio.src !== c.voce.url;
    if (nuovo) { audio.preload = "auto"; audio.src = c.voce.url; }
    var salta = function () {
      if (c.offset > 2) { try { audio.currentTime = Math.max(0, c.offset - 0.5); } catch (e) { /* alcuni browser non lo permettono subito */ } }
    };
    if (audio.readyState >= 1) salta(); else audio.addEventListener("loadedmetadata", salta, { once: true });
    // play() subito, nello stesso momento in cui finisce il brano: così l'iPhone non chiude l'audio
    audio.play().catch(function () { /* il browser vuole un clic */ });
  }
  function ferma() { audio.pause(); if ("mediaSession" in navigator) { try { navigator.mediaSession.playbackState = "paused"; } catch (e) {} } }
  audio.addEventListener("ended", function () { sintonizza(true); });
  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", function () { if (!accesa) $("v-play").click(); else sintonizza(); });
      navigator.mediaSession.setActionHandler("pause", function () { if (accesa) $("v-play").click(); });
      navigator.mediaSession.setActionHandler("stop", function () { if (accesa) $("v-play").click(); });
    } catch (e) { /* non supportato */ }
  }
  // all'ora del programma interrompe la canzone in corso
  setInterval(function () {
    if (!accesa || inDiretta || !palinsesto) return;
    var pr = programmaOra(Date.now() / 1000);
    if (pr && (!attuale || attuale.url !== pr.voce.url)) sintonizza();
  }, 1000);
  audio.addEventListener("error", function () { setTimeout(sintonizza, 3000); });
  $("v-play").addEventListener("click", function () {
    accesa = !accesa;
    this.setAttribute("aria-pressed", accesa ? "true" : "false");
    this.textContent = accesa ? "Ferma Killa Radio" : "Ascolta Killa Radio";
    if (accesa) {
      sintonizza();
      setTimeout(function () { if (inAscolto()) chiama({ azione: "io", ascolto: true, sessione: SESSIONE }); }, 5000);
    } else { ferma(); $("v-in-onda").textContent = "radio ferma"; }
  });
  $("v-volume").addEventListener("input", function () { audio.volume = this.value / 100; });

  function aggiornaDiretta(d) {
    var box = $("v-diretta");
    if (d && d.in_diretta && d.link_diretta) {
      if (!inDiretta) {
        inDiretta = true;
        ferma();
        box.innerHTML = "";
        var p = document.createElement("p");
        p.innerHTML = "<strong>🔴 Killa è in diretta adesso!</strong> " ;
        p.appendChild(document.createTextNode(d.titolo_diretta ? d.titolo_diretta + ". " : ""));
        p.appendChild(document.createTextNode("La musica della radio è in pausa."));
        var a = document.createElement("a");
        a.href = d.link_diretta; a.target = "_blank"; a.rel = "noopener";
        a.textContent = "Entra nella diretta su Telegram";
        box.appendChild(p); box.appendChild(a);
        box.hidden = false;
        $("v-in-onda").textContent = "diretta su Telegram";
      }
    } else if (inDiretta) {
      inDiretta = false;
      box.hidden = true; box.innerHTML = "";
      sintonizza();
    }
  }

  // ---------- avvio ----------
  async function avvia() {
    var s = (await client.auth.getSession()).data.session;
    if (!s) { mostra("v-fuori"); return; }
    var j = await chiama({ azione: "io" });
    if (j._stato !== 200) {
      mostra("v-fuori");
      $("a-esito").textContent = j.errore || "Accesso non riuscito.";
      return;
    }
    $("v-tessera").textContent = j.membro.tessera
      ? "Ciao " + j.membro.nickname + "! Tessera Killa Family numero " + String(j.membro.tessera).padStart(3, "0")
      : "Ciao " + j.membro.nickname + "! Sei l'amministratore del Vault.";
    $("v-admin").hidden = !j.admin;
    mostra("v-dentro");
    await caricaPalinsesto(j.radio);
    aggiornaDiretta(j.diretta);
    setInterval(async function () {
      var k = await chiama({ azione: "io", ascolto: inAscolto(), sessione: SESSIONE });
      if (k._stato === 200) aggiornaDiretta(k.diretta);
    }, 30000);
    // ogni 5 minuti rilegge il palinsesto: nuovi programmi e canzoni arrivano senza ricaricare la pagina
    setInterval(function () { if (palinsesto) caricaPalinsesto(j.radio); }, 300000);
    // se esce una versione nuova del Vault, la pagina si aggiorna da sola quando la radio è spenta
    var versione = (document.querySelector('script[src*="vault.js"]') || {}).src || "";
    setInterval(async function () {
      try {
        var h = await (await fetch("/vault.html?t=" + Date.now(), { cache: "no-store" })).text();
        var m = h.match(/vault\.js\?v=[^"']*/);
        if (m && versione.indexOf(m[0]) < 0 && !accesa && !inDiretta) location.reload();
      } catch (e) {}
    }, 600000);
  }
  if (!/type=recovery/.test(location.hash)) avvia();
})();
