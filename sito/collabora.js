/* Killa Records – modulo "Collabora con Killa" */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var form = $("cb-form");
  if (!form || !window.supabase || !window.KILLA_SUPABASE_URL) return;
  var client = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  function errore(campo, testo) {
    $("cb-esito").textContent = testo;
    if (campo) { campo.setAttribute("aria-invalid", "true"); campo.focus(); }
    return false;
  }
  form.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    form.querySelectorAll("[aria-invalid]").forEach(function (e) { e.removeAttribute("aria-invalid"); });
    if ($("cb-sito").value) return; // compilato da un robot
    var nome = $("cb-nome").value.trim(), email = $("cb-email").value.trim(), tipo = $("cb-tipo").value,
      messaggio = $("cb-messaggio").value.trim(), link = $("cb-link").value.trim();
    if (nome.length < 2) return errore($("cb-nome"), "Scrivi il tuo nome o nome d'arte.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return errore($("cb-email"), "Scrivi un indirizzo email valido.");
    if (!tipo) return errore($("cb-tipo"), "Scegli chi sei.");
    if (messaggio.length < 10) return errore($("cb-messaggio"), "Racconta in qualche riga la tua proposta.");
    if (link && !/^https?:\/\//.test(link)) link = "https://" + link;
    if (!$("cb-privacy").checked) return errore($("cb-privacy"), "Per inviare devi accettare la privacy.");
    $("cb-invia").disabled = true;
    $("cb-esito").textContent = "Invio la proposta…";
    var r = await client.from("collaborazioni").insert({ nome: nome, email: email, tipo: tipo, messaggio: messaggio, link: link || null });
    $("cb-invia").disabled = false;
    if (r.error) {
      $("cb-esito").textContent = "Non sono riuscito a inviare la proposta. Controlla i campi e riprova, oppure scrivici dalla pagina Contatti.";
      return;
    }
    form.reset();
    $("cb-esito").textContent = "Grazie " + nome + "! La tua proposta è arrivata a Killa: ti risponderà all'indirizzo " + email + ".";
    $("cb-esito").focus && $("cb-esito").setAttribute("tabindex", "-1");
    $("cb-esito").focus();
  });
})();
