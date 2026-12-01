(function () {
  "use strict";

  var B = window.__BRAND__ || {};

  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }
  function safe(fn, name) { try { fn(); } catch (e) { console.warn("[" + name + "]", e); } }

  /* ---------- navegación ---------- */
  function initNav() {
    var nav = $("[data-nav]");
    if (!nav) return;
    function on() { nav.classList.toggle("is-solid", window.scrollY > 30); }
    on();
    window.addEventListener("scroll", on, { passive: true });
  }

  /* ---------- aparición al hacer scroll ---------- */
  function initReveals() {
    var items = $$(".reveal");
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { threshold: 0.01, rootMargin: "0px 0px -2% 0px" });
    items.forEach(function (el) { io.observe(el); });
    setTimeout(function () {
      $$(".reveal:not(.is-visible)").forEach(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("is-visible");
      });
    }, 5000);
  }

  /* ---------- diseñador de pastel ---------- */
  function initDesigner() {
    var form = $("#designer");
    if (!form) return;

    var COLOR_NAMES = { rosa: "rosa", vainilla: "vainilla", chocolate: "chocolate", menta: "menta", lila: "lila" };
    var DECO_NAMES = { fresas: "con fresas", flores: "con flores", velas: "con velas", macarons: "con macarons" };
    var summary = $("[data-summary]");

    function checked(name) {
      var el = form.querySelector('input[name="' + name + '"]:checked');
      return el ? el.value : "";
    }
    function field(name) {
      var el = form.querySelector('[data-f="' + name + '"]');
      return el ? String(el.value || "").trim() : "";
    }
    function design() {
      return { tiers: parseInt(checked("tiers"), 10) || 2, color: checked("color") || "rosa", deco: checked("deco") || "fresas" };
    }
    function describe(d) {
      return "Pastel de " + d.tiers + (d.tiers === 1 ? " piso" : " pisos") + " · " + COLOR_NAMES[d.color] + " · " + DECO_NAMES[d.deco];
    }
    function formatDate(v) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
      return m ? m[3] + "/" + m[2] + "/" + m[1] : v;
    }
    function buildMessage() {
      var d = design();
      var lines = ["Hola, quiero cotizar un pastel.", "", "Mi idea:", "• " + describe(d)];
      if (field("ocasion")) lines.push("Ocasión: " + field("ocasion"));
      if (field("personas")) lines.push("Para cuántas personas: " + field("personas"));
      if (field("fecha")) lines.push("Fecha del evento: " + formatDate(field("fecha")));
      if (field("mensaje")) lines.push("Mensaje en el pastel: " + field("mensaje"));
      if (field("text")) lines.push("Detalles: " + field("text"));
      return lines.join("\n");
    }

    function sync() {
      var d = design();
      if (summary) summary.textContent = describe(d);
      if (window.__CAKE__) window.__CAKE__.set(d);
    }

    // estado inicial desde el manifiesto
    var def = B.cake || {};
    ["tiers", "color", "deco"].forEach(function (n) {
      if (def[n] == null) return;
      var el = form.querySelector('input[name="' + n + '"][value="' + def[n] + '"]');
      if (el) el.checked = true;
    });
    sync();

    $$('input[type="radio"]', form).forEach(function (r) { r.addEventListener("change", sync); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var url = "https://wa.me/" + (B.whatsapp || "524612125428") + "?text=" + encodeURIComponent(buildMessage());
      window.open(url, "_blank", "noopener");
    });

    var copyBtn = $("[data-copy]", form), copyLabel = $("[data-copy-label]", form);
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var txt = buildMessage();
        function done() {
          if (!copyLabel) return;
          var old = copyLabel.textContent;
          copyLabel.textContent = "¡Copiado!";
          setTimeout(function () { copyLabel.textContent = old; }, 1800);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(done).catch(function (err) { console.warn("[copy]", err); });
        }
      });
    }
  }

  function boot() {
    safe(initNav, "initNav");
    safe(initReveals, "initReveals");
    safe(initDesigner, "initDesigner");
    document.documentElement.classList.add("is-ready");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
