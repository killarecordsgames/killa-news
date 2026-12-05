/* Killa Records – proposte di collaborazione nel pannello admin */
(function () {
  if (!window.supabase || !window.KILLA_SUPABASE_URL) return;
  var client = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  var $ = function (id) { return document.getElementById(id); };
  var TIPI = { artista: "Artista o produttore", brand: "Brand o azienda", associazione: "Associazione", media: "Media, radio o podcast", altro: "Altro" };

  function crea() {
    if ($("cba-box")) return;
    var dopo = $("killa-push-admin") || $("editorPanel");
    if (!dopo) return;
    var box = document.createElement("section");
    box.className = "admin-panel";
    box.id = "cba-box";
    box.setAttribute("aria-labelledby", "cba-titolo");
    box.innerHTML = '<h2 id="cba-titolo">Proposte di collaborazione</h2><p id="cba-info" role="status" aria-live="polite"></p><ol id="cba-lista"></ol>';
    dopo.insertAdjacentElement("afterend", box);
  }

  async function carica() {
    var r = await client.from("collaborazioni").select("*").order("creata_il", { ascending: false }).limit(50);
    if (r.error) { $("cba-box").hidden = true; return; }
    var lista = $("cba-lista"); lista.innerHTML = "";
    var nuove = r.data.filter(function (p) { return !p.letta; }).length;
    $("cba-info").textContent = r.data.length ? (nuove + (nuove === 1 ? " proposta nuova" : " proposte nuove") + " su " + r.data.length + ". Le nuove sono in cima.") : "Nessuna proposta per ora.";
    r.data.sort(function (a, b) { return (a.letta - b.letta); }).forEach(function (p) {
      var li = document.createElement("li");
      var quando = new Date(p.creata_il).toLocaleString("it-IT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
      var h = document.createElement("h3");
      h.textContent = (p.letta ? "" : "Nuova: ") + p.nome + ", " + (TIPI[p.tipo] || p.tipo) + ", " + quando;
      var m = document.createElement("p"); m.textContent = p.messaggio;
      var c = document.createElement("p");
      var mail = document.createElement("a"); mail.href = "mailto:" + p.email + "?subject=" + encodeURIComponent("Collaborazione con Killa Records"); mail.textContent = "Rispondi a " + p.email;
      c.appendChild(mail);
      if (p.link) { var a = document.createElement("a"); a.href = p.link; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Apri il link di " + p.nome; c.appendChild(document.createTextNode(" · ")); c.appendChild(a); }
      li.appendChild(h); li.appendChild(m); li.appendChild(c);
      if (!p.letta) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = "Segna come letta la proposta di " + p.nome;
        b.addEventListener("click", async function () {
          var u = await client.from("collaborazioni").update({ letta: true }).eq("id", p.id);
          if (!u.error) { $("cba-info").textContent = "Proposta di " + p.nome + " segnata come letta."; carica(); }
        });
        li.appendChild(b);
      }
      lista.appendChild(li);
    });
  }

  async function avvia() {
    var s = (await client.auth.getSession()).data.session;
    if (!s) return;
    crea();
    if ($("cba-box")) carica();
  }
  // il pannello si sblocca dopo l'accesso: controllo ogni tanto finché c'è la sessione
  var tentativi = 0;
  var t = setInterval(function () {
    tentativi++;
    var ed = document.getElementById("editorPanel");
    if (ed && !ed.hidden) { clearInterval(t); avvia(); }
    if (tentativi > 600) clearInterval(t);
  }, 1000);
})();
