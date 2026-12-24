/* Aggiunge la voce "Shop" al menu principale di tutte le pagine (incollato in fondo a share.js). */
(function () {
  function aggiungiShop() {
    document.querySelectorAll("nav .nav-list").forEach(function (ul) {
      if (ul.querySelector('a[href="/shop"]')) return;
      var news = ul.querySelector('a[href="/news"], a[href="/en/news"]');
      if (!news) return;
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = "/shop";
      a.textContent = "Shop";
      if (/^\/shop\/?$/.test(location.pathname)) {
        ul.querySelectorAll("[aria-current]").forEach(function (x) { x.removeAttribute("aria-current"); });
        a.setAttribute("aria-current", "page");
      }
      li.appendChild(a);
      news.parentNode.insertAdjacentElement("afterend", li);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aggiungiShop);
  else aggiungiShop();
})();
