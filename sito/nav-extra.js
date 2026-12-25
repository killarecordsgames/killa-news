
/* Voci "Shop", "Next Up" e "Spiegamelo" nel menu principale di tutte le pagine (incollato in fondo a share.js). */
(function () {
  var VOCI = [{ href: "/shop", testo: "Shop", dopo: ['a[href="/news"]', 'a[href="/en/news"]'] },
              { href: "/nextup", testo: "Next Up", dopo: ['a[href="/shop"]'] },
              { href: "/spiegamelo", testo: "Spiegamelo", dopo: ['a[href="/nextup"]'] }];
  function aggiungi() {
    document.querySelectorAll("nav .nav-list").forEach(function (ul) {
      VOCI.forEach(function (v) {
        if (ul.querySelector('a[href="' + v.href + '"]')) return;
        var prima = null;
        v.dopo.forEach(function (sel) { if (!prima) prima = ul.querySelector(sel); });
        if (!prima) return;
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = v.href;
        a.textContent = v.testo;
        if (location.pathname.replace(/\/$/, "") === v.href) {
          ul.querySelectorAll("[aria-current]").forEach(function (x) { x.removeAttribute("aria-current"); });
          a.setAttribute("aria-current", "page");
        }
        li.appendChild(a);
        prima.parentNode.insertAdjacentElement("afterend", li);
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aggiungi);
  else aggiungi();
})();
