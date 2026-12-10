/* Leernetwerk Menswaardige Opvang — animaties (GSAP + ScrollTrigger).
   Geladen in Site settings › Custom code › Footer. GSAP en ScrollTrigger komen uit
   Webflow zelf (Site settings › GSAP-integratie).

   Gebruik in Webflow via een custom attribute op een element:
     data-lmo="fade-up"   schuift omhoog en vervaagt in bij in beeld komen
     data-lmo="fade"      alleen invagen
     data-lmo-stagger     de directe kinderen komen na elkaar in beeld
   Bij prefers-reduced-motion wordt er niets geanimeerd en scrolt de pagina gewoon.

   Lenis (smooth scroll) loopt op de GSAP-ticker, zodat ScrollTrigger en Lenis
   precies gelijk lopen. Bereikbaar als window.lmoLenis, bijv. om te stoppen
   bij een open menu: lmoLenis.stop() / lmoLenis.start().
   Een element dat zelf scrolt krijgt data-lenis-prevent. */

/* ---------------------------------------------------------------
   Opbouw. Barba wisselt alleen <main data-barba="container">; nav en
   footer blijven staan. Daarom:
   - LMO.eenmalig(fn)  draait één keer (nav, mobiel menu, Lenis).
   - LMO.pagina(fn)    draait per pagina met root = de nieuwe <main>
                       (bij de eerste keer document) en mag een
                       opruimfunctie teruggeven; die draait als de
                       pagina weg is.
   - LMO.naWissel(fn)  draait als de nieuwe pagina staat en de oude weg
                       is (voor code die het hele document doorzoekt).
   --------------------------------------------------------------- */
var LMO = window.LMO = window.LMO || {};
LMO.teller = 0;
LMO._eenmalig = [];
LMO._pagina = [];
LMO._naWissel = [];
LMO.eenmalig = function (fn) { LMO._eenmalig.push(fn); };
LMO.pagina = function (fn) { LMO._pagina.push(fn); };
LMO.naWissel = function (fn) { LMO._naWissel.push(fn); };
LMO._veilig = function (fn, arg) {
  try { return fn(arg); } catch (err) { console.error("[lmo] " + (fn.name || "module"), err); }
};
// Start alle paginamodules voor een container; geeft één opruimfunctie terug.
LMO.startPagina = function (root) {
  var opruim = LMO._pagina.map(function (fn) { return LMO._veilig(fn, root); })
    .filter(function (f) { return typeof f === "function"; });
  return function () { opruim.forEach(function (f) { LMO._veilig(f); }); };
};
// Naar een andere pagina: via Barba als dat er is, anders gewoon.
LMO.ga = function (url) {
  if (window.barba && LMO.barbaActief) window.barba.go(url);
  else window.location.href = url;
};


LMO.eenmalig(function lenis() {
  var gsap = window.gsap;
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", function () {
    if (window.Lenis) {
      var lenis = new window.Lenis({ autoRaf: false });
      var tick = function (tijd) { lenis.raf(tijd * 1000); };
      if (window.ScrollTrigger) lenis.on("scroll", window.ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      window.lmoLenis = lenis;
      // Page loader loopt nog: Lenis pas na het wegschuiven vrijgeven.
      if (document.documentElement.classList.contains("lmo-scroll-slot")) lenis.stop();

      // Opruimen als de gebruiker alsnog 'minder beweging' aanzet.
      return function () {
        gsap.ticker.remove(tick);
        lenis.destroy();
        window.lmoLenis = null;
      };
    }
  });
  // ScrollTrigger meet zelf opnieuw bij resize; na het laden van afbeeldingen
  // verschuiven posities nog, dus dan één keer extra meten.
  if (window.ScrollTrigger) {
    window.addEventListener("load", function () { window.ScrollTrigger.refresh(); });
  }
});

// Kennisbank: kaarten uit het CMS (collectie Kennisbank) met filters op
// onderwerp, gemeente en jaar plus een zoekveld. De keuzes komen uit de
// kaarten zelf (data-kb-*), dus nieuwe opties in het CMS verschijnen vanzelf.
// De filterstand staat in de URL (?onderwerp=…&gemeente=…&jaar=…&zoek=…).
LMO.pagina(function kennisbank(root) {
  var sectie = root.querySelector('[data-kennisbank="sectie"]');
  if (!sectie) return;
  var grid = sectie.querySelector('[data-kb="grid"]');
  var plek = sectie.querySelector('[data-kennisbank="filters"]');
  var aantal = sectie.querySelector('[data-kennisbank="aantal"]');
  if (!grid || !plek) return;

  var maanden = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  var pijl = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // Detailpagina's van de collectie Kennisbank (collectie-slug in Webflow)
  var KB_PAD = "/kennisbank-document/";

  var items = Array.prototype.map.call(grid.querySelectorAll('[data-kb="item"]'), function (item) {
    var kaart = item.querySelector('[data-kb="kaart"]');
    var d = new Date(kaart.getAttribute("data-kb-datum") || "");
    var jaar = isNaN(d) ? "" : String(d.getFullYear());
    var gemeente = kaart.getAttribute("data-kb-gemeente") || "";
    var grootte = kaart.getAttribute("data-kb-grootte") || "";
    var type = kaart.getAttribute("data-kb-type") || "";

    // Media: zonder afbeelding een groen vlak met het bestandstype
    var media = kaart.querySelector('[data-kb="media"]');
    var beeld = kaart.querySelector('[data-kb="beeld"]');
    if (media && (!beeld || !beeld.getAttribute("src") || beeld.classList.contains("w-dyn-bind-empty"))) {
      media.classList.add("is-leeg");
      if (beeld) beeld.remove();
    }

    // Voetregel: gemeente · datum · grootte, en Bekijken
    if (!kaart.querySelector('[data-kb="voet"]')) {
      var voet = document.createElement("div");
      voet.setAttribute("data-kb", "voet");
      var info = document.createElement("span");
      info.className = "meta-mono";
      info.textContent = [gemeente, isNaN(d) ? "" : maanden[d.getMonth()] + " " + jaar, grootte].filter(Boolean).join(" · ");
      var dl = document.createElement("span");
      dl.setAttribute("data-kb", "download");
      dl.innerHTML = "<span>Bekijken</span>" + pijl;
      voet.appendChild(info);
      voet.appendChild(dl);
      kaart.querySelector('[data-kb="tekst"]').appendChild(voet);
    }

    // Kaart opent de documentpagina (daar staat de download)
    var slug = kaart.getAttribute("data-slug");
    if (slug) {
      kaart.setAttribute("href", KB_PAD + slug);
      kaart.removeAttribute("target");
      kaart.removeAttribute("data-barba-prevent");
    }
    kaart.setAttribute("aria-label", (kaart.querySelector('[data-kb="titel"]') || kaart).textContent.trim() +
      ", " + type + (grootte ? ", " + grootte : ""));

    return {
      el: item,
      tijd: isNaN(d) ? 0 : d.getTime(),
      thema: kaart.getAttribute("data-kb-thema") || "",
      gemeente: gemeente,
      jaar: jaar,
      tekst: (kaart.textContent + " " + type).toLowerCase()
    };
  });

  // Nieuwste eerst
  items.sort(function (a, b) { return b.tijd - a.tijd; });
  items.forEach(function (it) { grid.appendChild(it.el); });

  var uniek = function (sleutel, sorteer) {
    var lijst = [];
    items.forEach(function (it) { if (it[sleutel] && lijst.indexOf(it[sleutel]) < 0) lijst.push(it[sleutel]); });
    return lijst.sort(sorteer);
  };
  var filters = [
    { sleutel: "thema", param: "onderwerp", label: "Onderwerp", alles: "Alle", opties: uniek("thema", function (a, b) { return a.localeCompare(b, "nl"); }) },
    { sleutel: "gemeente", param: "gemeente", label: "Gemeente", alles: "Alle", opties: uniek("gemeente", function (a, b) { return a === "Landelijk" ? 1 : b === "Landelijk" ? -1 : a.localeCompare(b, "nl"); }) },
    { sleutel: "jaar", param: "jaar", label: "Jaar", alles: "Alle", opties: uniek("jaar", function (a, b) { return b - a; }) }
  ];

  // Filterbalk opbouwen
  var balk = document.createElement("form");
  balk.className = "kb-filters";
  balk.setAttribute("role", "search");
  balk.setAttribute("aria-label", "Documenten filteren");
  balk.addEventListener("submit", function (e) { e.preventDefault(); });
  var id = "kb-" + (++LMO.teller);

  var zoekVeld = document.createElement("div");
  zoekVeld.className = "kb-filter kb-filter--zoek";
  zoekVeld.innerHTML = '<label class="kb-filter__label" for="' + id + '-zoek">Zoeken</label>' +
    '<div class="kb-zoek"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
    '<input type="search" id="' + id + '-zoek" placeholder="Zoek op titel of trefwoord" autocomplete="off"></div>';
  balk.appendChild(zoekVeld);
  var zoek = zoekVeld.querySelector("input");

  var opruim = [];
  var params = new URLSearchParams(location.search);
  filters.forEach(function (f) {
    var veld = document.createElement("div");
    veld.className = "kb-filter";
    var lbl = document.createElement("label");
    lbl.className = "kb-filter__label";
    lbl.setAttribute("for", id + "-" + f.param);
    lbl.textContent = f.label;
    var sel = document.createElement("select");
    sel.id = id + "-" + f.param;
    var leeg = document.createElement("option");
    leeg.value = "";
    leeg.textContent = f.alles;
    sel.appendChild(leeg);
    var gevraagd = params.get(f.param) || "";
    f.opties.forEach(function (o) {
      var opt = document.createElement("option");
      opt.value = o;
      opt.textContent = o;
      if (o.toLowerCase() === gevraagd.toLowerCase()) opt.selected = true;
      sel.appendChild(opt);
    });
    veld.appendChild(lbl);
    veld.appendChild(sel);
    balk.appendChild(veld);
    f.select = sel;
  });

  var wis = document.createElement("button");
  wis.type = "button";
  wis.className = "kb-wis";
  wis.textContent = "Wis filters";
  balk.appendChild(wis);
  plek.appendChild(balk);
  zoek.value = params.get("zoek") || "";

  filters.forEach(function (f) {
    var stop = LMO.keuzelijst(f.select);
    if (stop) opruim.push(stop);
  });

  var leegMelding = document.createElement("div");
  leegMelding.className = "kb-leeg";
  leegMelding.hidden = true;
  leegMelding.innerHTML = '<p class="kb-leeg__titel">Geen documenten gevonden</p>' +
    '<p>Probeer een ander onderwerp, een andere gemeente of minder filters.</p>';
  var leegWis = document.createElement("button");
  leegWis.type = "button";
  leegWis.className = "kb-wis";
  leegWis.textContent = "Wis filters";
  leegMelding.appendChild(leegWis);
  grid.parentNode.insertBefore(leegMelding, grid.nextSibling);

  var live = document.createElement("p");
  live.className = "kb-sr";
  live.setAttribute("aria-live", "polite");
  plek.appendChild(live);

  var eerste = true;
  var pas = function () {
    var q = zoek.value.trim().toLowerCase();
    var woorden = q ? q.split(/\s+/) : [];
    var gekozen = {};
    filters.forEach(function (f) { gekozen[f.sleutel] = f.select.value; });
    var zichtbaar = [];
    items.forEach(function (it) {
      var ok = filters.every(function (f) { return !gekozen[f.sleutel] || it[f.sleutel] === gekozen[f.sleutel]; }) &&
        woorden.every(function (w) { return it.tekst.indexOf(w) >= 0; });
      it.el.hidden = !ok;
      if (ok) zichtbaar.push(it.el);
    });
    var n = zichtbaar.length;
    var tekst = n + (n === 1 ? " document" : " documenten");
    if (aantal) aantal.textContent = tekst;
    leegMelding.hidden = n > 0;
    var actief = !!q || filters.some(function (f) { return f.select.value; });
    wis.hidden = !actief;
    sectie.classList.toggle("kb-is-gefilterd", actief);

    // URL bijwerken zonder nieuwe geschiedenis
    var p = new URLSearchParams(location.search);
    filters.forEach(function (f) { f.select.value ? p.set(f.param, f.select.value) : p.delete(f.param); });
    q ? p.set("zoek", zoek.value.trim()) : p.delete("zoek");
    var qs = p.toString();
    var url = location.pathname + (qs ? "?" + qs : "") + location.hash;
    if (url !== location.pathname + location.search + location.hash) history.replaceState(history.state, "", url);

    if (!eerste) {
      live.textContent = tekst + " gevonden";
      if (window.gsap && !reducedMotion && n) {
        gsap.fromTo(zichtbaar.slice(0, 12), { autoAlpha: 0, y: 16 },
          { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out", stagger: 0.04, overwrite: true, clearProps: "transform,opacity,visibility" });
      }
    }
    eerste = false;
  };

  var zoekTimer;
  var opZoek = function () { clearTimeout(zoekTimer); zoekTimer = setTimeout(pas, 150); };
  zoek.addEventListener("input", opZoek);
  balk.addEventListener("change", function (e) { if (e.target.tagName === "SELECT") pas(); });
  var wisAlles = function () {
    zoek.value = "";
    filters.forEach(function (f) {
      f.select.value = "";
      f.select.dispatchEvent(new Event("change", { bubbles: false }));
    });
    pas();
  };
  wis.addEventListener("click", function () { wisAlles(); zoek.focus(); });
  leegWis.addEventListener("click", function () { wisAlles(); zoek.focus(); });

  pas();
  return function () {
    clearTimeout(zoekTimer);
    opruim.forEach(function (f) { f(); });
  };
});

/* Nieuwsoverzicht als lijst, net als "Laatste nieuws" op home: datum links,
   soort met icoon en titel rechts, en bij hover een foto die de muis volgt.
   De Webflow-collectie (List/Grid) blijft de bron en is de rasterweergave;
   de knoppen Lijst/Raster wisselen tussen deze lijst en dat raster, en de
   keuze wordt onthouden. Staat vóór de
   animaties, zodat reveal, hover-tegels en de foto de nieuwe lijst zien. */
LMO.pagina(function nieuwsTijdlijn(root) {
  var lg = root.querySelector(".news [data-list-grid-init]");
  if (!lg) return;
  var KRANT = '<svg aria-hidden="true" fill="none" viewBox="0 0 16 16" height="1rem" width="1rem"><path fill="currentColor" d="M5.5 7C5.5 6.86 5.55 6.74 5.64 6.64C5.74 6.55 5.86 6.5 6 6.5H11C11.13 6.5 11.25 6.55 11.35 6.64C11.44 6.74 11.5 6.86 11.5 7C11.5 7.13 11.44 7.25 11.35 7.35C11.25 7.44 11.13 7.5 11 7.5H6C5.86 7.5 5.74 7.44 5.64 7.35C5.55 7.25 5.5 7.13 5.5 7ZM6 9.5H11C11.13 9.5 11.25 9.44 11.35 9.35C11.44 9.25 11.5 9.13 11.5 9C11.5 8.86 11.44 8.74 11.35 8.64C11.25 8.55 11.13 8.5 11 8.5H6C5.86 8.5 5.74 8.55 5.64 8.64C5.55 8.74 5.5 8.86 5.5 9C5.5 9.13 5.55 9.25 5.64 9.35C5.74 9.44 5.86 9.5 6 9.5ZM14.5 4V11.5C14.5 11.89 14.34 12.27 14.06 12.56C13.77 12.84 13.39 13 13 13H2C1.6 13 1.22 12.84 0.94 12.56C0.66 12.28 0.5 11.9 0.5 11.5V5.5C0.5 5.36 0.55 5.24 0.64 5.14C0.74 5.05 0.86 5 1 5C1.13 5 1.25 5.05 1.35 5.14C1.44 5.24 1.5 5.36 1.5 5.5V11.5C1.5 11.63 1.55 11.75 1.64 11.85C1.74 11.94 1.86 12 2 12C2.13 12 2.25 11.94 2.35 11.85C2.44 11.75 2.5 11.63 2.5 11.5V4C2.5 3.73 2.6 3.48 2.79 3.29C2.98 3.1 3.23 3 3.5 3H13.5C13.76 3 14.01 3.1 14.2 3.29C14.39 3.48 14.5 3.73 14.5 4ZM13.5 4H3.5V11.5C3.5 11.67 3.47 11.83 3.41 12H13C13.13 12 13.25 11.94 13.35 11.85C13.44 11.75 13.5 11.63 13.5 11.5V4Z"/></svg>';
  var DOWNLOAD = '<svg aria-hidden="true" fill="none" viewBox="0 0 18 18" height="1rem" width="1rem"><path fill="currentColor" d="M15.75 10.12V14.62C15.75 14.77 15.69 14.91 15.58 15.02C15.47 15.12 15.33 15.18 15.18 15.18H2.81C2.66 15.18 2.52 15.12 2.41 15.02C2.3 14.91 2.25 14.77 2.25 14.62V10.12C2.25 9.97 2.3 9.83 2.41 9.72C2.52 9.62 2.66 9.56 2.81 9.56C2.96 9.56 3.1 9.62 3.21 9.72C3.31 9.83 3.37 9.97 3.37 10.12V14.06H14.62V10.12C14.62 9.97 14.68 9.83 14.78 9.72C14.89 9.62 15.03 9.56 15.18 9.56C15.33 9.56 15.47 9.62 15.58 9.72C15.69 9.83 15.75 9.97 15.75 10.12Z"/><path fill="currentColor" d="M8.6 10.52C8.65 10.57 8.71 10.61 8.78 10.64C8.85 10.67 8.92 10.68 9 10.68C9.07 10.68 9.14 10.67 9.21 10.64C9.28 10.61 9.34 10.57 9.39 10.52L12.21 7.71C12.26 7.65 12.3 7.59 12.33 7.52C12.36 7.45 12.37 7.38 12.37 7.31C12.37 7.23 12.36 7.16 12.33 7.09C12.3 7.02 12.26 6.96 12.21 6.91C12.15 6.86 12.09 6.82 12.02 6.79C11.95 6.76 11.88 6.74 11.81 6.74C11.73 6.74 11.66 6.76 11.59 6.79C11.52 6.82 11.46 6.86 11.41 6.91L9.56 8.76V2.25C9.56 2.1 9.5 1.95 9.39 1.85C9.29 1.74 9.14 1.68 9 1.68C8.85 1.68 8.7 1.74 8.6 1.85C8.49 1.95 8.43 2.1 8.43 2.25V8.76L6.58 6.91C6.48 6.8 6.33 6.74 6.18 6.74C6.03 6.74 5.89 6.8 5.78 6.91C5.68 7.02 5.62 7.16 5.62 7.31C5.62 7.46 5.68 7.6 5.78 7.71L8.6 10.52Z"/></svg>';
  var tekst = function (el) { return el ? el.textContent.trim() : ""; };
  var mono = function (t) {
    var s = document.createElement("span");
    s.className = "meta-mono is-green";
    s.textContent = t;
    return s;
  };

  var berichten = [].slice.call(lg.querySelectorAll(".list-grid__item")).map(function (item) {
    var link = item.querySelector("a");
    var slug = link && link.getAttribute("data-slug");
    var img = item.querySelector(".list-grid__media img");
    var src = img && !img.classList.contains("w-dyn-bind-empty") && img.getAttribute("src");
    var datumTekst = tekst(item.querySelector("[data-lmo-datum], .list-grid__year"));
    var d = new Date(datumTekst);
    return {
      href: slug ? "/nieuws/" + slug : (link ? link.getAttribute("href") : "#"),
      titel: tekst(item.querySelector(".list-grid__title")),
      soort: tekst(item.querySelector(".list-grid__category")),
      datum: isNaN(d) ? null : d,
      datumTekst: datumTekst,
      foto: src || ""
    };
  }).filter(function (b) { return b.titel; });
  if (!berichten.length) return;
  berichten.sort(function (a, b) { return (b.datum ? b.datum.getTime() : 0) - (a.datum ? a.datum.getTime() : 0); });

  var lijst = document.createElement("div");
  lijst.className = "timeline";
  berichten.forEach(function (b) {
    var a = document.createElement("a");
    a.className = "news-item";
    a.href = b.href;
    if (b.foto) a.setAttribute("data-image", b.foto);

    var datum = document.createElement(b.datum ? "time" : "span");
    datum.className = "meta-mono is-olive news-date";
    if (b.datum) {
      datum.setAttribute("datetime", b.datum.toISOString().slice(0, 10));
      datum.textContent = b.datum.toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" }).replace(".", "");
    } else datum.textContent = b.datumTekst;

    var rechts = document.createElement("span");
    rechts.className = "news-text";
    var label = document.createElement("span");
    label.className = "news-label";
    var download = /opbrengst/i.test(b.soort);
    label.innerHTML = download ? DOWNLOAD : KRANT;
    if (b.soort) label.appendChild(mono(b.soort));
    if (download) {
      var punt = document.createElement("span");
      punt.className = "news-dot";
      label.appendChild(punt);
      label.appendChild(mono("Download (pdf)"));
    }
    var kop = document.createElement("h3");
    kop.className = "news-heading";
    kop.textContent = b.titel;
    rechts.appendChild(label);
    rechts.appendChild(kop);

    a.appendChild(datum);
    a.appendChild(rechts);
    lijst.appendChild(a);
  });

  var bron = lg.querySelector(".list-grid__collection");
  lg.insertBefore(lijst, bron);
  // Zonder dit attribuut slaat de Osmo List/Grid-toggle dit blok over;
  // het wisselen gebeurt hieronder.
  lg.removeAttribute("data-list-grid-init");
  lg.classList.add("is-tijdlijn");

  var knoppen = [].slice.call(lg.querySelectorAll("[data-list-grid-toggle]"));
  var streep = lg.querySelector(".list-grid__indicator");
  var stil = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SLEUTEL = "lmoNieuwsWeergave";
  var zet = function (weergave, animeer) {
    var gsap = window.gsap;
    var staat = animeer && window.Flip && streep ? window.Flip.getState(streep) : null;
    lg.setAttribute("data-list-grid-view", weergave);
    knoppen.forEach(function (k) {
      k.setAttribute("aria-pressed", String(k.getAttribute("data-list-grid-toggle") === weergave));
    });
    var raster = weergave === "grid";
    var nieuw = raster ? bron : lijst;
    lijst.hidden = raster;
    if (bron) bron.hidden = !raster;
    if (staat) window.Flip.from(staat, { duration: 0.5, ease: "power3.inOut" });
    if (animeer && gsap && !stil && nieuw) {
      gsap.fromTo(nieuw, { autoAlpha: 0, y: "1rem" },
        { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out", clearProps: "opacity,visibility,transform" });
    }
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  };
  var start = "list";
  try { if (sessionStorage.getItem(SLEUTEL) === "grid") start = "grid"; } catch (e) {}
  zet(start, false);
  knoppen.forEach(function (k) {
    k.addEventListener("click", function (e) {
      e.preventDefault();
      var w = k.getAttribute("data-list-grid-toggle");
      if (w === lg.getAttribute("data-list-grid-view")) return;
      try { sessionStorage.setItem(SLEUTEL, w); } catch (err) {}
      zet(w, true);
    });
  });
});

LMO.pagina(function animaties(root) {

  // Animaties per Webflow-klasse. Werkt hetzelfde als het attribute in de
  // Designer zetten; handig voor terugkerende onderdelen.
  var perKlasse = {
    "fade-up": [".themes-intro", ".municipalities-block", ".key-figures-intro", ".event",
                ".section-header", ".practice-cards", ".image-text-content", ".newsletter-block"],
    "fade":    [".image-text-photo"],
    "stagger": [".theme-list", ".figures", ".timeline"]
  };
  // Sections van /components (bouwstenen voor nieuwe pagina's).
  var perKlasseBouwstenen = {
    "fade-up": [".statement", ".cta-banner", ".media-block", ".split-hero-content", ".testimonial",
                ".table-block", ".article-body", ".stats-intro", ".faq-side", ".sticky-split-side",
                ".image-hero-content", ".stage-hero-content", ".arch-hero-content",
                ".chart-intro", ".contact-spotlight", ".video-block", ".tabs-header", ".checklist-header"],
    "stagger": [".feature-grid", ".step-list", ".team-grid", ".event-list", ".file-list", ".member-grid",
                ".route-grid", ".stats-row", ".sticky-split-list", ".milestone-list", ".accordion", ".slider-track",
                ".bento-grid", ".tier-grid", ".check-grid", ".related-list", ".schedule-list"]
  };
  Object.keys(perKlasse).forEach(function (soort) {
    perKlasse[soort] = perKlasse[soort].concat(perKlasseBouwstenen[soort] || []);
  });
  Object.keys(perKlasse).forEach(function (soort) {
    root.querySelectorAll(perKlasse[soort].join(",")).forEach(function (el) {
      if (soort === "stagger") el.setAttribute("data-lmo-stagger", "");
      else if (!el.hasAttribute("data-lmo")) el.setAttribute("data-lmo", soort);
    });
  });

  function inBeeld(el, vars) {
    return gsap.from(el, Object.assign({
      autoAlpha: 0,
      duration: 0.8,
      ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 85%", once: true }
    }, vars));
  }

  var gsap = window.gsap;
  var mm = gsap.matchMedia();

  mm.add("(prefers-reduced-motion: no-preference)", function () {
    gsap.utils.toArray('[data-lmo="fade-up"]', root).forEach(function (el) {
      inBeeld(el, { y: "2rem" });
    });

    gsap.utils.toArray('[data-lmo="fade"]', root).forEach(function (el) {
      inBeeld(el, {});
    });

    gsap.utils.toArray("[data-lmo-stagger]", root).forEach(function (lijst) {
      gsap.from(lijst.children, {
        autoAlpha: 0,
        y: "1.5rem",
        duration: 0.7,
        ease: "power3.out",
        stagger: 0.08,
        scrollTrigger: { trigger: lijst, start: "top 85%", once: true }
      });
    });
  });

  /* Koppen (h1–h4): elk woord schuift uit een masker omhoog als de kop in
     beeld komt. Niet in kaarten die al per stuk binnenkomen (stagger), niet
     in menu, footer, zoekvenster of verborgen delen. Uitzetten per kop:
     data-lmo-kop="uit". */
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    var uit = "nav, footer, dialog, [role='dialog'], [aria-hidden='true'], #lmo-zoek, " +
              "[data-lmo-zoektitel], [data-lmo-kop='uit'], [data-lmo-stagger] > *";
    gsap.utils.toArray("h1, h2, h3, h4", root).forEach(function (kop) {
      if (kop.closest(uit) || kop.hasAttribute("data-lmo-kop") || !kop.textContent.trim()) return;
      var binnen = lmoKopWoorden(kop);
      if (!binnen.length) return;
      gsap.from(binnen, {
        yPercent: 110,
        duration: 0.9,
        ease: "power4.out",
        stagger: { amount: Math.min(0.35, binnen.length * 0.05) },
        scrollTrigger: { trigger: kop, start: "top 90%", once: true }
      });
    });
  });

  /* Hero-vormen — Figma: "elke 2,5 s schuiven de vormen één vak met de
     klok mee (ease in-out, 0,9 s); elke vorm draait per stap 90° mee".
     Raster 2×2: boog linksboven, cirkel rechtsboven, blad linksonder,
     kwart rechtsonder. Stapt alleen als de hero in beeld is. */
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    var raster = root.querySelector(".shapes");
    if (!raster) return;
    var vormen = gsap.utils.toArray(".shapes > .shape", root);
    if (vormen.length !== 4) return;

    // vakken met de klok mee: 0 linksboven, 1 rechtsboven, 2 rechtsonder, 3 linksonder
    var vak = [[0, 0], [1, 0], [1, 1], [0, 1]];
    var start = [0, 1, 3, 2];  // DOM-volgorde → vak

    function stap() {
      // offsetLeft/offsetWidth negeren transforms, dus ook mid-animatie juist
      return ((vormen[1].offsetLeft - vormen[0].offsetLeft) / vormen[0].offsetWidth) * 100;
    }

    function naarStap(k) {
      return {
        xPercent: function (i) { return (vak[(start[i] + k) % 4][0] - vak[start[i]][0]) * stap(); },
        yPercent: function (i) { return (vak[(start[i] + k) % 4][1] - vak[start[i]][1]) * stap(); },
        rotation: k * 90,
        duration: 0.9,
        ease: "power1.inOut"
      };
    }

    var tl = gsap.timeline({ repeat: -1, paused: true });
    for (var k = 1; k <= 4; k++) tl.to(vormen, naarStap(k), (k - 1) * 2.5 + 1.6);
    tl.set({}, {}, 10);  // 4 stappen × 2,5 s, daarna naadloos opnieuw (360° = 0°)

    var st = window.ScrollTrigger && window.ScrollTrigger.create({
      trigger: root.querySelector(".hero") || raster,
      start: "top bottom",
      end: "bottom top",
      onToggle: function (self) { self.isActive ? tl.play() : tl.pause(); }
    });
    if (!st) tl.play();

    // Andere breakpoint = andere maten: afstanden opnieuw laten meten.
    var opnieuw = function () { tl.invalidate(); };
    if (window.ScrollTrigger) window.ScrollTrigger.addEventListener("refresh", opnieuw);

    return function () {
      if (window.ScrollTrigger) window.ScrollTrigger.removeEventListener("refresh", opnieuw);
      tl.kill();
      gsap.set(vormen, { clearProps: "transform" });
    };
  });

  /* Kerncijfers tellen op als ze in beeld komen (alleen hele getallen;
     "20 mei" blijft staan). De echte waarde staat in de HTML. */
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    var getallen = [];
    gsap.utils.toArray(".figure", root).forEach(function (el) {
      var tekst = el.textContent.trim();
      if (!/^\d+$/.test(tekst)) return;
      var doel = parseInt(tekst, 10);
      getallen.push([el, tekst]);
      var teller = { n: 0 };
      el.textContent = "0";
      gsap.to(teller, {
        n: doel,
        duration: 1.4,
        ease: "power2.out",
        onUpdate: function () { el.textContent = Math.round(teller.n); },
        onComplete: function () { el.textContent = tekst; },
        scrollTrigger: { trigger: el, start: "top 90%", once: true }
      });
    });
    return function () { getallen.forEach(function (g) { g[0].textContent = g[1]; }); };
  });

  /* Hero's met beeld (/components 02B–02D):
     - 02B: foto zoomt bij het laden rustig uit en schuift bij scrollen
       iets langzamer mee (parallax).
     - 02D: koraal cirkel groeit, infokaart schuift omhoog. */
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    gsap.utils.toArray(".image-hero", root).forEach(function (hero) {
      var foto = hero.querySelector(".image-hero-photo");
      if (!foto) return;
      gsap.fromTo(foto, { scale: 1.12 }, { scale: 1, duration: 1.8, ease: "power2.out" });
      if (window.ScrollTrigger) {
        gsap.to(foto, { yPercent: 12, ease: "none",
          scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      }
    });
    /* Stage hero: de foto komt als een gordijn van boven naar onder in
       beeld, de foto zelf zoomt daarbij rustig uit. */
    gsap.utils.toArray(".stage-hero-media", root).forEach(function (media) {
      var st = { trigger: media, start: "top 90%", once: true };
      gsap.from(media, { clipPath: "inset(0% 0% 100% 0% round 1.5rem)", duration: 1.4, ease: "power4.inOut", delay: 0.2, scrollTrigger: st });
      var img = media.querySelector("img");
      if (img) gsap.from(img, { scale: 1.25, duration: 1.8, ease: "power3.out", delay: 0.2, scrollTrigger: st });
    });
    gsap.utils.toArray(".arch-hero-visual", root).forEach(function (v) {
      var st = { trigger: v, start: "top 85%", once: true };
      var cirkel = v.querySelector(".arch-hero-circle");
      var kaart = v.querySelector(".arch-hero-card");
      var beeld = v.querySelector(".arch-hero-media");
      if (beeld) gsap.from(beeld, { clipPath: "inset(100% 0% 0% 0% round 999px 999px 24px 24px)", duration: 1.2, ease: "power3.inOut", scrollTrigger: st });
      if (cirkel) gsap.from(cirkel, { scale: 0, duration: 0.9, ease: "back.out(1.6)", delay: 0.5, scrollTrigger: st });
      if (kaart) gsap.from(kaart, { autoAlpha: 0, y: "1.5rem", duration: 0.7, ease: "power3.out", delay: 0.8, scrollTrigger: st });
    });
  });

  /* Tijdlijn: de koraal lijn groeit mee met scrollen; bolletjes die
     gepasseerd zijn krijgen een koraal rand. */
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    if (!window.ScrollTrigger) return;
    var triggers = gsap.utils.toArray(".milestone-list", root).map(function (lijst) {
      var stukken = [].slice.call(lijst.querySelectorAll(".milestone"));
      if (stukken.length < 2) return null;
      var n = stukken.length - 1;
      return window.ScrollTrigger.create({
        trigger: lijst,
        start: "top 65%",
        end: "bottom 65%",
        scrub: 0.4,
        onUpdate: function (self) {
          var p = self.progress * n;
          stukken.forEach(function (m, i) {
            m.style.setProperty("--fill", Math.max(0, Math.min(1, p - i)).toFixed(3));
            m.classList.toggle("is-passed", p >= i);
          });
        }
      });
    });
    return function () {
      triggers.forEach(function (t) { if (t) t.kill(); });
      root.querySelectorAll(".milestone").forEach(function (m) {
        m.style.removeProperty("--fill");
        m.classList.remove("is-passed");
      });
    };
  });

  /* Contactpersoon uitgelicht: foto begint als vierkant met kleine
     afronding en wordt een cirkel terwijl hij in beeld scrollt. De
     wrapper knipt af, dus die krijgt de animatie. */
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    gsap.utils.toArray(".contact-photo-wrap", root).forEach(function (wrap) {
      gsap.fromTo(wrap, { borderRadius: "3%" }, {
        borderRadius: "50%", ease: "none",
        scrollTrigger: { trigger: wrap, start: "top 95%", end: "center 50%", scrub: 0.6 }
      });
    });
    return function () {
      gsap.set(gsap.utils.toArray(".contact-photo-wrap", root), { clearProps: "borderRadius" });
    };
  });

  /* Quote in een artikel: de koraallijn groeit mee met scrollen en
     krimpt weer bij terugscrollen (CSS-variabele --lmo-lijn). */
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    var quotes = gsap.utils.toArray('[data-artikel="tekst"] blockquote', root);
    quotes.forEach(function (q) {
      gsap.fromTo(q, { "--lmo-lijn": 0 }, {
        "--lmo-lijn": 1, ease: "none",
        scrollTrigger: { trigger: q, start: "top 85%", end: "bottom 55%", scrub: 0.5 }
      });
    });
    return function () { gsap.set(quotes, { clearProps: "--lmo-lijn" }); };
  });

  /* Statement: markeerstift trekt regel voor regel over de accenttekst. */
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    gsap.utils.toArray(".statement-accent", root).forEach(function (el) {
      gsap.fromTo(el, { backgroundSize: "0% 78%" }, {
        backgroundSize: "100% 78%", duration: 1.6, ease: "power2.inOut", delay: 0.35,
        scrollTrigger: { trigger: el, start: "top 80%", once: true }
      });
    });
  });

  /* Staafdiagram (/components 24): elke staaf groeit naar het
     percentage in .bar-value, één voor één. */
  var balken = gsap.utils.toArray(".bar-row", root).map(function (rij) {
    var vul = rij.querySelector(".bar-fill");
    var waarde = parseFloat((rij.querySelector(".bar-value") || {}).textContent) || 0;
    if (vul) vul.style.width = Math.max(0, Math.min(100, waarde)) + "%";
    return vul;
  }).filter(Boolean);
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    gsap.utils.toArray(".bar-list", root).forEach(function (lijst) {
      gsap.from(lijst.querySelectorAll(".bar-fill"), {
        scaleX: 0, duration: 1.2, ease: "power3.out", stagger: 0.12,
        scrollTrigger: { trigger: lijst, start: "top 80%", once: true }
      });
    });
    return function () { gsap.set(balken, { clearProps: "transform" }); };
  });

  /* Horizontale galerij (/components 23): op desktop zet de section vast
     en schuiven de kaarten naar links terwijl je verder scrolt. Op
     tablet en mobiel gewoon horizontaal vegen. */
  mm.add("(prefers-reduced-motion: no-preference) and (min-width: 992px)", function () {
    if (!window.ScrollTrigger) return;
    var tweens = gsap.utils.toArray(".h-scroll", root).map(function (sec) {
      var vp = sec.querySelector(".h-scroll-viewport");
      var track = sec.querySelector(".h-scroll-track");
      if (!vp || !track) return null;
      var afstand = function () { return Math.max(0, track.scrollWidth - vp.clientWidth); };
      return gsap.to(track, {
        x: function () { return -afstand(); },
        ease: "none",
        scrollTrigger: {
          trigger: sec, start: "top top", end: function () { return "+=" + afstand(); },
          pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1
        }
      });
    });
    return function () {
      tweens.forEach(function (t) {
        if (!t) return;
        if (t.scrollTrigger) t.scrollTrigger.kill(true);
        t.kill();
      });
      gsap.set(gsap.utils.toArray(".h-scroll-track", root), { clearProps: "transform" });
    };
  });

  /* Thema's en Laatste nieuws: een afbeelding volgt de muis over de lijst
     (zoals op dennissnellenberg.com/work). De afbeelding schuift verticaal
     naar de foto van het item waar je op staat; een koraal rondje volgt
     iets sneller. Alleen met een muis op desktop.
     Foto per item: data-image op het item (later uit het CMS);
     zonder data-image vallen we terug op de foto's van de site. */
  var lijstPreview = function (lijstSel, itemSel, label, start) {
    var lijst = root.querySelector(lijstSel);
    var items = lijst ? [].slice.call(lijst.querySelectorAll(itemSel)) : [];
    if (!items.length) return;

    var reserve = [].slice.call(root.querySelectorAll(".practice-card-photo, .image-text-photo"))
      .map(function (img) { return img.currentSrc || img.src; })
      .filter(function (src, i, a) { return src && a.indexOf(src) === i; });
    var fotos = items.map(function (it, i) {
      return it.getAttribute("data-image") || reserve[(i + start) % Math.max(reserve.length, 1)] || "";
    });
    if (!fotos.some(Boolean)) return;

    var beeld = document.createElement("div");
    beeld.className = "list-preview";
    beeld.setAttribute("aria-hidden", "true");
    beeld.innerHTML = '<div class="list-preview-track" style="height:' + (items.length * 100) + '%">' +
      fotos.map(function (src) {
        return '<div class="list-preview-slide" style="height:' + (100 / items.length) + '%">' +
          (src ? '<img src="' + src + '" alt="" loading="lazy">' : "") + "</div>";
      }).join("") + "</div>";
    var rondje = document.createElement("div");
    rondje.className = "list-preview-cursor";
    rondje.setAttribute("aria-hidden", "true");
    rondje.innerHTML = "<span></span>";
    rondje.firstChild.textContent = label;
    document.body.appendChild(beeld);
    document.body.appendChild(rondje);
    var spoor = beeld.firstChild;

    gsap.set([beeld, rondje], { xPercent: -50, yPercent: -50, scale: 0 });
    var bx = gsap.quickTo(beeld, "x", { duration: 0.8, ease: "power3" });
    var by = gsap.quickTo(beeld, "y", { duration: 0.8, ease: "power3" });
    var rx = gsap.quickTo(rondje, "x", { duration: 0.45, ease: "power3" });
    var ry = gsap.quickTo(rondje, "y", { duration: 0.45, ease: "power3" });

    // Bepaalt bij elke muisbeweging én bij scrollen welk item onder de muis
    // staat. Bij scrollen beweegt de muis niet, dus mouseenter/-leave komen
    // dan niet; zonder deze check bleef het rondje boven de hero hangen.
    var binnen = false, huidig = -1, mx = -1, my = -1;
    var naar = function (i) {
      gsap.to(spoor, { yPercent: -(100 / items.length) * i, duration: 0.6, ease: "power3.inOut", overwrite: true });
    };
    var check = function () {
      if (mx < 0) return;
      var el = document.elementFromPoint(mx, my);
      var item = el && el.closest ? el.closest(itemSel) : null;
      var i = item ? items.indexOf(item) : -1;
      if (i >= 0 && !binnen) {
        binnen = true;
        gsap.set([beeld, rondje], { x: mx, y: my });
        // Eerst de schaal-tweens stoppen: overwrite "auto" laat een tween met
        // delay die nog niet loopt staan, en dan kwam het rondje na snel
        // doorscrollen terug. (Niet overwrite: true, dat stopt ook het volgen.)
        gsap.killTweensOf([beeld, rondje], "scale");
        gsap.to(beeld, { scale: 1, duration: 0.45, ease: "power3.out" });
        gsap.to(rondje, { scale: 1, duration: 0.45, ease: "power3.out", delay: 0.05 });
      } else if (i < 0 && binnen) {
        binnen = false;
        gsap.killTweensOf([beeld, rondje], "scale"); gsap.to([beeld, rondje], { scale: 0, duration: 0.35, ease: "power3.in" });
      }
      if (i >= 0 && i !== huidig) { huidig = i; naar(i); }
    };
    var volg = function (e) {
      mx = e.clientX; my = e.clientY;
      bx(mx); by(my); rx(mx); ry(my);
      check();
    };
    var weg = function () { mx = -1; if (binnen) { binnen = false; gsap.killTweensOf([beeld, rondje], "scale"); gsap.to([beeld, rondje], { scale: 0, duration: 0.35, ease: "power3.in" }); } };

    window.addEventListener("mousemove", volg, { passive: true });
    window.addEventListener("scroll", check, { passive: true });
    document.documentElement.addEventListener("mouseleave", weg);
    // Lenis geeft tijdens smooth scroll niet elke frame een scroll-event;
    // daarom zolang het beeld zichtbaar is elke frame opnieuw kijken.
    var tik = function () { if (binnen) check(); };
    gsap.ticker.add(tik);

    return function () {
      window.removeEventListener("mousemove", volg);
      window.removeEventListener("scroll", check);
      gsap.ticker.remove(tik);
      document.documentElement.removeEventListener("mouseleave", weg);
      beeld.remove();
      rondje.remove();
    };
  };
  mm.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) and (min-width: 992px)", function () {
    var opruimen = [
      lijstPreview(".theme-list", ".theme-row", "Bekijk", 0),
      lijstPreview(".timeline", ".news-item", "Lees", 3)
    ];
    return function () { opruimen.forEach(function (f) { if (f) f(); }); };
  });

  return function () { mm.revert(); };
});

/* ---------------------------------------------------------------
   Nav-items: tekst in een rol-span (rolt bij hover omhoog). CSS in lmo.css.
   --------------------------------------------------------------- */
/* ---------------------------------------------------------------
   Ankers op dezelfde pagina (zoals #nieuwsbrief op home): zelf scrollen
   met Lenis, met de ruimte van scroll-padding-top boven het blok, zodat
   het onder de zwevende nav uitkomt. Draait in de capture-fase, vóór
   Webflow's eigen ankerscroll (die met die ruimte geen rekening houdt).
   --------------------------------------------------------------- */
LMO.eenmalig(function ankers() {
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href*='#']");
    if (!a || a.target === "_blank" || a.classList.contains("skip-link")) return;  // skiplink: browser zet de focus
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (!url.hash || url.hash === "#" || url.origin !== location.origin ||
        url.pathname.replace(/\/$/, "") !== location.pathname.replace(/\/$/, "") || url.search !== location.search) return;
    var doel = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!doel) return;
    e.preventDefault();
    e.stopPropagation();
    var ruimte = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    if (location.hash !== url.hash) history.pushState(history.state, "", url.hash);
    if (window.lmoLenis) window.lmoLenis.scrollTo(doel, { offset: -ruimte, duration: 1.2 });
    else window.scrollTo({ top: doel.getBoundingClientRect().top + window.scrollY - ruimte, behavior: "smooth" });
  }, true);
});

LMO.eenmalig(function navRoll() {
  document.querySelectorAll(".nav-link").forEach(function (link) {
    if (link.querySelector(".nav-roll") || link.children.length) return;
    var tekst = link.textContent.trim();
    if (!tekst) return;
    link.innerHTML = '<span class="nav-roll"><span class="nav-roll-text"></span></span>';
    link.querySelector(".nav-roll-text").textContent = tekst;
  });
});

/* ---------------------------------------------------------------
   Knoppen: tekst in een rol-span (rolt bij hover omhoog) en een
   tweede pijl die bij hover van links binnenschuift. CSS in lmo.css.
   --------------------------------------------------------------- */
LMO.pagina(function knoppen(root) {
  root.querySelectorAll(".button").forEach(function (knop) {
    var pil = knop.querySelector(".button-pill");
    if (pil && pil.children.length === 0 && pil.textContent.trim()) {
      var rol = document.createElement("span");
      rol.className = "button-roll";
      var tekst = document.createElement("span");
      tekst.className = "button-roll-text";
      tekst.textContent = pil.textContent.trim();
      rol.appendChild(tekst);
      pil.textContent = "";
      pil.appendChild(rol);
    }

    var pijl = knop.querySelector(".button-arrow svg");
    if (pijl && !knop.querySelector(".button-arrow-in")) {
      var kopie = pijl.cloneNode(true);
      kopie.classList.add("button-arrow-in");
      pijl.parentNode.appendChild(kopie);
    }
  });
});

/* ---------------------------------------------------------------
   Download-icoon in de praktijkkaarten (Figma: Praktijkvoorbeeld-kaart
   › Hover): de pijl zakt de bak in en een nieuwe pijl komt van boven.
   De pijl komt in een groep met een kopie erboven, afgesneden boven de
   bak (clipPath 18 × 11,5). CSS in lmo.css.
   --------------------------------------------------------------- */
LMO.pagina(function downloadIcoon(root) {
  var NS = "http://www.w3.org/2000/svg";
  root.querySelectorAll(".practice-card .download svg").forEach(function (svg) {
    var paden = svg.querySelectorAll("path");
    if (paden.length !== 2 || svg.querySelector(".download-arrows")) return;
    var pijl = paden[1];
    var id = "lmo-dl-clip-" + (++LMO.teller);

    var defs = document.createElementNS(NS, "defs");
    var clip = document.createElementNS(NS, "clipPath");
    clip.setAttribute("id", id);
    var rect = document.createElementNS(NS, "rect");
    rect.setAttribute("width", "18");
    rect.setAttribute("height", "11.5");
    clip.appendChild(rect);
    defs.appendChild(clip);

    var masker = document.createElementNS(NS, "g");
    masker.setAttribute("clip-path", "url(#" + id + ")");
    var groep = document.createElementNS(NS, "g");
    groep.setAttribute("class", "download-arrows");
    var kopie = pijl.cloneNode(true);
    kopie.setAttribute("transform", "translate(0 -11.5)");
    groep.appendChild(pijl);
    groep.appendChild(kopie);
    masker.appendChild(groep);

    svg.insertBefore(defs, svg.firstChild);
    svg.appendChild(masker);
  });
});

/* ---------------------------------------------------------------
   Lijsten (thema's en nieuws): koppelen aan de Directional List Hover
   hieronder. Webflow-markup blijft zoals hij is; attributen en tegels
   komen hier.
   --------------------------------------------------------------- */
LMO.pagina(function lijsten(root) {
  [[".theme-list", ".theme-row"], [".timeline", ".news-item"]].forEach(function (paar) {
    root.querySelectorAll(paar[0]).forEach(function (lijst) {
      lijst.setAttribute("data-directional-hover", "");
      lijst.setAttribute("data-type", "y");
      lijst.querySelectorAll(paar[1]).forEach(function (rij) {
        rij.setAttribute("data-directional-hover-item", "");
        if (!rij.querySelector("[data-directional-hover-tile]")) {
          var tegel = document.createElement("div");
          tegel.className = "lmo-tile";
          tegel.setAttribute("data-directional-hover-tile", "");
          rij.insertBefore(tegel, rij.firstChild);
        }
      });
    });
  });
});

/* ---------------------------------------------------------------
   Tekstlinks: tweede pijl vóór het label; bij hover wisselt de pijl
   van rechts naar links (Figma: Tekstlink › Hover).
   --------------------------------------------------------------- */
LMO.pagina(function tekstlinks(root) {
  root.querySelectorAll(".text-link").forEach(function (link) {
    var pijl = link.querySelector(".text-link-arrow");
    if (!pijl || link.querySelector(".text-link-arrow.is-before")) return;
    var voor = pijl.cloneNode(true);
    voor.classList.add("is-before");
    voor.setAttribute("aria-hidden", "true");
    link.insertBefore(voor, link.firstChild);
  });
});
/* ---------------------------------------------------------------
   Directional List Hover — Osmo Supply (ongewijzigd overgenomen)
   --------------------------------------------------------------- */
/* Cijfers als odometer: elk cijfer rolt als een teller naar zijn waarde
   zodra het blok in beeld komt, per getal na elkaar. Tekens die geen cijfer
   zijn ("ca. ", punten) blijven staan. Schermlezers lezen de gewone tekst;
   bij 'minder beweging' blijft alles zoals het is. */
LMO.pagina(function odometer(root) {
  var gsap = window.gsap;
  if (!gsap || !window.ScrollTrigger) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var RONDES = 2;            // het cijfer draait één keer helemaal rond voor het stopt
  var opruim = [];

  root.querySelectorAll(".stats-row").forEach(function (rij) {
    var getallen = Array.prototype.slice.call(rij.querySelectorAll(".stat-number"))
      .filter(function (el) { return /\d/.test(el.textContent); });
    if (!getallen.length) return;

    var stroken = getallen.map(function (el) {
      var tekst = el.textContent;
      el.setAttribute("data-lmo-odo", tekst);
      el.textContent = "";
      var sr = document.createElement("span");
      sr.className = "lmo-sr";
      sr.textContent = tekst;
      var beeld = document.createElement("span");
      beeld.setAttribute("aria-hidden", "true");
      beeld.className = "lmo-odo";
      var perGetal = [];
      tekst.split("").forEach(function (teken) {
        if (!/\d/.test(teken)) { beeld.appendChild(document.createTextNode(teken)); return; }
        var kolom = document.createElement("span");
        kolom.className = "lmo-odo-kolom";
        var maat = document.createElement("span");
        maat.className = "lmo-odo-maat";
        maat.textContent = teken;
        var strook = document.createElement("span");
        strook.className = "lmo-odo-strook";
        for (var r = 0; r < RONDES; r++) {
          for (var c = 0; c < 10; c++) {
            var cijfer = document.createElement("span");
            cijfer.textContent = c;
            strook.appendChild(cijfer);
          }
        }
        kolom.appendChild(maat);
        kolom.appendChild(strook);
        beeld.appendChild(kolom);
        perGetal.push({ strook: strook, doel: (RONDES - 1) * 10 + Number(teken) });
      });
      el.appendChild(sr);
      el.appendChild(beeld);
      return perGetal;
    });

    var tl = gsap.timeline({ paused: true });
    stroken.forEach(function (perGetal, i) {
      perGetal.forEach(function (k, j) {
        gsap.set(k.strook, { xPercent: -50, yPercent: 0 });
        tl.to(k.strook, {
          yPercent: -100 * k.doel / (RONDES * 10),
          duration: 1.4 + j * 0.12,
          ease: "power3.out"
        }, i * 0.3 + j * 0.04);
      });
    });
    var st = window.ScrollTrigger.create({
      trigger: rij, start: "top 85%", once: true,
      onEnter: function () { tl.play(); }
    });

    opruim.push(function () {
      st.kill();
      tl.kill();
      getallen.forEach(function (el) {
        el.textContent = el.getAttribute("data-lmo-odo");
        el.removeAttribute("data-lmo-odo");
      });
    });
  });

  return function () { opruim.forEach(function (f) { f(); }); };
});


/* Fotoraster op de gemeentepagina: de rechterfoto begint wat hoger en
   schuift bij het scrollen soepel op één lijn met de linker. Alleen op
   brede schermen met twee foto's; zonder JS of met reduced motion staan
   ze gewoon naast elkaar. */
LMO.pagina(function fotoOffset(root) {
  var gsap = window.gsap;
  if (!gsap || !window.ScrollTrigger) return;
  var mm = gsap.matchMedia();
  mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", function () {
    root.querySelectorAll('[data-gemeente="fotoraster"]').forEach(function (raster) {
      var fotos = Array.prototype.filter.call(raster.querySelectorAll("img"), function (img) {
        return !img.classList.contains("w-dyn-bind-empty") && img.getAttribute("src");
      });
      if (fotos.length < 2) return;
      gsap.fromTo(fotos[1], { y: "-4.5rem" }, {
        y: 0, ease: "none",
        scrollTrigger: { trigger: raster, start: "top 95%", end: "center 55%", scrub: 0.8 }
      });
      gsap.fromTo(fotos[0], { y: "1rem" }, {
        y: 0, ease: "none",
        scrollTrigger: { trigger: raster, start: "top 95%", end: "center 55%", scrub: 0.8 }
      });
    });
  });
  return function () { mm.revert(); };
});

function initDirectionalListHover() {

  const directionMap = {
    top: 'translateY(-100%)',
    bottom: 'translateY(100%)',
    left: 'translateX(-100%)',
    right: 'translateX(100%)'
  };

  document.querySelectorAll('[data-directional-hover]').forEach(container => {
    const type = container.getAttribute('data-type') || 'all';

    container.querySelectorAll('[data-directional-hover-item]').forEach(item => {
      const tile = item.querySelector('[data-directional-hover-tile]');
      if (!tile) return;

      item.addEventListener('mouseenter', e => {
        const dir = getDirection(e, item, type);
        tile.style.transition = 'none';
        tile.style.transform = directionMap[dir] || 'translate(0, 0)';
        void tile.offsetHeight;
        tile.style.transition = '';
        tile.style.transform = 'translate(0%, 0%)';
        item.setAttribute('data-status', `enter-${dir}`);
      });

      item.addEventListener('mouseleave', e => {
        const dir = getDirection(e, item, type);
        item.setAttribute('data-status', `leave-${dir}`);
        tile.style.transform = directionMap[dir] || 'translate(0, 0)';
      });
    });

    function getDirection(event, el, type) {
      const { left, top, width: w, height: h } = el.getBoundingClientRect();
      const x = event.clientX - left;
      const y = event.clientY - top;

      if (type === 'y') return y < h / 2 ? 'top' : 'bottom';
      if (type === 'x') return x < w / 2 ? 'left' : 'right';

      const distances = {
        top: y,
        right: w - x,
        bottom: h - y,
        left: x
      };

      return Object.entries(distances).reduce((a, b) => (a[1] < b[1] ? a : b))[0];
    }
  });
}

/* ---------------------------------------------------------------
   Gemeenten (homepage) — kaart, chips en kaartje uit het CMS.
   Webflow: een verborgen collectielijst .gemeenten-data met per item
   data-attributen (data-gemeente, data-slug, data-azc, data-gemeentelijk,
   data-amv, data-uitdaging, data-goed-in, data-x, data-y, data-volgorde).
   Gemeenten met een kaartpositie krijgen een punt en een chip; de rest
   telt mee in "+ … gemeenten". Zonder CMS-data blijft de statische
   versie uit Webflow staan.
   --------------------------------------------------------------- */
LMO.pagina(function gemeentenKaart(root) {
  var blok = root.querySelector(".municipalities-block");
  if (!blok) return;
  // De CMS-lijst mag binnen het blok staan of ergens anders op de pagina
  // (een Webflow-component kan geen CMS-lijst bevatten). Staat hij niet op
  // deze pagina (bijv. /gemeenten), dan halen we hem van de homepage.
  var zoek = function (root) { return [].slice.call(root.querySelectorAll(".municipalities-data [data-gemeente]")); };
  var bron = zoek(blok);
  if (!bron.length) bron = zoek(root);
  if (!bron.length && root !== document) bron = zoek(document);
  if (bron.length) { lmoBouwKaart(blok, bron); return; }
  if (!window.fetch || !window.DOMParser) return;
  fetch("/", { credentials: "same-origin" })
    .then(function (r) { return r.ok ? r.text() : ""; })
    .then(function (html) {
      var lijst = zoek(new DOMParser().parseFromString(html, "text/html"));
      if (lijst.length) lmoBouwKaart(blok, lijst);
    })
    .catch(function () {});
});

function lmoBouwKaart(blok, bron) {

  var getal = function (v) { var n = parseFloat(v); return isNaN(n) ? null : n; };
  var gemeenten = bron.map(function (el) {
    var d = el.dataset;
    var logoEl = el.querySelector("img[data-logo]");
    var logo = logoEl && !logoEl.classList.contains("w-dyn-bind-empty") && logoEl.getAttribute("src");
    if (logo && /placeholder/i.test(logo)) logo = "";
    return {
      naam: d.gemeente,
      logo: logo || "",
      slug: d.slug,
      azc: d.azc || "–",
      gemeentelijk: d.gemeentelijk || "–",
      amv: d.amv || "–",
      uitdaging: d.uitdaging || "",
      goedIn: d.goedIn || "",
      x: getal(d.x),
      y: getal(d.y),
      volgorde: getal(d.volgorde)
    };
  }).sort(function (a, b) {
    return (a.volgorde == null ? 999 : a.volgorde) - (b.volgorde == null ? 999 : b.volgorde);
  });

  var opKaart = gemeenten.filter(function (g) { return g.x != null && g.y != null; });
  var overig = gemeenten.length - opKaart.length;
  if (!opKaart.length) return;

  var kaart = blok.querySelector(".map");
  var chips = blok.querySelector(".chips");
  var popup = blok.querySelector(".popup");
  var punten = {}, chipEls = {};

  // kaartpunten
  if (kaart) {
    kaart.querySelectorAll(".map-point").forEach(function (p) { p.remove(); });
    opKaart.forEach(function (g) {
      var p = document.createElement("button");
      p.type = "button";
      p.className = "map-point";
      p.style.left = g.x + "%";
      p.style.top = g.y + "%";
      p.setAttribute("aria-label", g.naam);
      p.setAttribute("aria-pressed", "false");
      p.addEventListener("click", function () { kies(g, true); });
      kaart.appendChild(p);
      punten[g.slug] = p;
    });
  }

  // chips
  if (chips) {
    chips.innerHTML = "";
    opKaart.forEach(function (g) {
      var c = document.createElement("button");
      c.type = "button";
      c.className = "chip";
      c.setAttribute("aria-pressed", "false");
      c.innerHTML = '<span class="chip-dot"></span>';
      c.appendChild(document.createTextNode(g.naam));
      c.addEventListener("click", function () { kies(g, true); toonKaartje(); });
      chips.appendChild(c);
      chipEls[g.slug] = c;
    });
    if (overig > 0) {
      var meer = document.createElement("a");
      meer.className = "chip";
      meer.href = "#";
      meer.innerHTML = '<span class="chip-dot is-hollow"></span>';
      meer.appendChild(document.createTextNode("+ " + overig + (overig === 1 ? " gemeente" : " gemeenten")));
      chips.appendChild(meer);
    }
  }

  if (popup) popup.setAttribute("aria-live", "polite");

  // Op mobiel staat het kaartje boven de chips: na een keuze er even heen.
  function toonKaartje() {
    if (!popup || !window.matchMedia("(max-width: 991px)").matches) return;
    var r = popup.getBoundingClientRect();
    if (r.top >= 90 && r.bottom <= window.innerHeight) return;
    if (window.lmoLenis) window.lmoLenis.scrollTo(popup, { offset: -100, duration: 0.9 });
    else popup.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  var zet = function (sel, tekst) { var el = popup && popup.querySelector(sel); if (el) el.textContent = tekst; };

  function kies(g, animeer) {
    Object.keys(punten).forEach(function (s) {
      var aan = s === g.slug;
      punten[s].classList.toggle("is-active", aan);
      punten[s].setAttribute("aria-pressed", String(aan));
    });
    Object.keys(chipEls).forEach(function (s) {
      var aan = s === g.slug;
      chipEls[s].classList.toggle("is-active", aan);
      chipEls[s].setAttribute("aria-pressed", String(aan));
      var punt = chipEls[s].querySelector(".chip-dot");
      if (punt) punt.classList.toggle("is-active", aan);
    });
    if (!popup) return;

    var vul = function () {
      zet(".popup-title .h3", g.naam);
      // Logo van de gemeente rechtsboven in het kaartje (uit het CMS-veld Logo)
      var logo = popup.querySelector(".popup-logo");
      if (!logo) {
        logo = document.createElement("img");
        logo.className = "popup-logo";
        logo.alt = "";
        popup.appendChild(logo);
      }
      if (g.logo) { logo.src = g.logo; logo.hidden = false; }
      else { logo.removeAttribute("src"); logo.hidden = true; }
      var getallen = popup.querySelectorAll(".shelter-number");
      [g.azc, g.gemeentelijk, g.amv].forEach(function (n, i) { if (getallen[i]) getallen[i].textContent = n; });
      // Zonder opvangplekken in het CMS het hele cijferblok weglaten.
      var cijferBlok = getallen[0] && getallen[0].closest(".shelter");
      if (cijferBlok) cijferBlok.hidden = g.azc === "–" && g.gemeentelijk === "–" && g.amv === "–";
      var citaat = popup.querySelector(".popup-quote");
      if (citaat) {
        citaat.textContent = g.uitdaging ? "“" + g.uitdaging + "”" : "";
        citaat.closest(".popup-block").hidden = !g.uitdaging;
      }
      var tag = popup.querySelector(".popup-block .tag");
      if (tag) {
        tag.textContent = g.goedIn;
        tag.href = "/zoeken?q=" + encodeURIComponent(g.goedIn);
        tag.closest(".popup-block").hidden = !g.goedIn;
      }
      var knop = popup.querySelector(".button");
      if (knop) {
        knop.href = "/gemeenten/" + g.slug;
        var t = knop.querySelector(".button-roll-text") || knop.querySelector(".button-pill");
        if (t) t.textContent = "Naar " + g.naam;
      }
    };

    var gsap = window.gsap;
    var stil = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (animeer && gsap && !stil) {
      var delen = popup.children;
      gsap.killTweensOf(delen);
      gsap.to(delen, {
        autoAlpha: 0, y: "-0.5rem", duration: 0.18, ease: "power1.in", stagger: 0.02,
        onComplete: function () {
          vul();
          gsap.fromTo(delen, { autoAlpha: 0, y: "0.75rem" },
            { autoAlpha: 1, y: 0, duration: 0.45, ease: "power3.out", stagger: 0.04, clearProps: "transform,opacity,visibility" });
        }
      });
    } else vul();
  }

  kies(opKaart[0], false);
}

/* ---------------------------------------------------------------
   Mobiel menu. De Menu-knop in de nav klapt de navbalk uit tot een
   wit paneel (zelfde breedte, direct eronder) met zoekveld, de nav-links genummerd
   (01–07), de nieuwsbriefknop en het e-mailadres uit de footer.
   De links komen uit .nav-menu, dus aanpassen in de Nav-component
   werkt hier vanzelf door.
   --------------------------------------------------------------- */
LMO.eenmalig(function mobielMenu() {
  var knop = document.querySelector(".nav .menu-button");
  var links = [].slice.call(document.querySelectorAll(".nav .nav-menu a"));
  if (!knop || !links.length) return;

  var esc = function (t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  };
  var PIJL = '<svg aria-hidden="true" width="1.5rem" height="1.5rem" viewBox="0 0 24 24" fill="none"><path stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M5 12H19M13 18L19 12L13 6"/></svg>';
  var ZOEK = '<svg aria-hidden="true" width="1.25rem" height="1.25rem" viewBox="0 0 20 20" fill="none"><path stroke="currentColor" stroke-width="1.66" d="M9.16 14.99A5.83 5.83 0 1 0 9.16 3.33a5.83 5.83 0 0 0 0 11.66Z"/><path stroke="currentColor" stroke-width="1.66" stroke-linecap="round" d="M16.66 16.66 13.75 13.75"/></svg>';
  var mail = document.querySelector('footer a[href^="mailto:"]');

  var paneel = document.createElement("div");
  paneel.className = "lmo-menu";
  paneel.id = "lmo-menu";
  paneel.hidden = true;
  paneel.setAttribute("role", "dialog");
  paneel.setAttribute("aria-modal", "true");
  paneel.setAttribute("aria-label", "Menu");
  paneel.innerHTML =
    '<div class="lmo-menu-scrim"></div>' +
    '<div class="lmo-menu-blad">' +
    '<div class="lmo-menu-inner">' +
      '<form class="search-bar lmo-menu-search" role="search" action="/zoeken">' +
        '<label class="lmo-sr" for="lmo-menu-zoek">Zoek in het leernetwerk</label>' +
        '<div class="search-field search-field-overlay">' + ZOEK + '<input id="lmo-menu-zoek" class="search-input" type="search" name="q" autocomplete="off" placeholder="Zoek in het leernetwerk"></div>' +
        '<button type="submit" class="search-submit lmo-form-button" aria-label="Zoeken"><span class="button-roll"><span class="button-roll-text">Zoeken</span></span><span class="lmo-form-button-icon">' + ZOEK + "</span></button>" +
      "</form>" +
      '<ol class="lmo-menu-list">' +
        links.map(function (a, i) {
          var nr = (i + 1 < 10 ? "0" : "") + (i + 1);
          return '<li><a class="lmo-menu-link" href="' + esc(a.getAttribute("href") || "#") + '">' +
            '<span class="lmo-menu-number" aria-hidden="true">' + nr + "</span>" +
            '<span class="lmo-menu-text">' + esc(a.textContent.trim()) + "</span>" +
            '<span class="lmo-menu-arrow">' + PIJL + "</span></a></li>";
        }).join("") +
      "</ol>" +
      '<div class="lmo-menu-actions">' +
        '<a href="/#nieuwsbrief" class="button lmo-menu-button" data-menu-sluit>' +
          '<span class="button-pill is-coral"><span class="button-roll"><span class="button-roll-text">Schrijf je in voor de nieuwsbrief</span></span></span>' +
          '<span class="button-arrow is-coral">' + PIJL + PIJL.replace("<svg ", '<svg class="button-arrow-in" ') + "</span></a>" +
      "</div>" +
    "</div>" +
    "</div>";
  if (mail) {
    var m = mail.cloneNode(true);
    m.classList.add("lmo-menu-mail");
    paneel.querySelector(".lmo-menu-actions").appendChild(m);
  }
  document.body.appendChild(paneel);
  var blad = paneel.querySelector(".lmo-menu-blad");
  var scrim = paneel.querySelector(".lmo-menu-scrim");

  var open = false;
  var gsap = window.gsap;
  var stil = window.matchMedia("(prefers-reduced-motion: reduce)");
  var tekst = knop.textContent.trim() || "Menu";

  knop.setAttribute("role", "button");
  knop.setAttribute("aria-controls", "lmo-menu");
  knop.setAttribute("aria-expanded", "false");

  function zetKnop(dicht) {
    var rol = knop.querySelector(".button-roll-text");
    if (rol) rol.textContent = dicht ? tekst : "Sluiten";
    else knop.textContent = dicht ? tekst : "Sluiten";
  }

  // Het blad sluit aan op de onderkant van de nav en heeft dezelfde
  // breedte; het klapt open met een clip-path van boven naar beneden.
  var navRond = "0px";
  function meetNav() {
    var nav = document.querySelector(".nav");
    if (!nav) return;
    var r = nav.getBoundingClientRect();
    var o = paneel.getBoundingClientRect();
    navRond = getComputedStyle(nav).borderTopLeftRadius || "0px";
    paneel.style.setProperty("--lmo-nav-onder", (r.bottom - o.top) + "px");
    paneel.style.setProperty("--lmo-nav-links", (r.left - o.left) + "px");
    paneel.style.setProperty("--lmo-nav-rechts", Math.max(0, o.right - r.right) + "px");
    paneel.style.setProperty("--lmo-nav-rond", navRond);
  }
  function knip(dicht) {
    return "inset(0px 0px " + (dicht ? "100%" : "0%") + " 0px round 0px 0px " + navRond + " " + navRond + ")";
  }
  window.addEventListener("resize", function () { if (open) meetNav(); });

  var inhoud = function () { return paneel.querySelectorAll(".lmo-menu-inner > *"); };
  var vangnet = 0;
  // Animeert de clip-path vanaf waar hij nu is (ook als je halverwege
  // opnieuw tikt), in plaats van terug te springen naar het begin.
  function clipNaar(doel, vars) {
    gsap.killTweensOf(blad);
    if (!blad.style.clipPath) gsap.set(blad, { clipPath: knip(false) });
    return gsap.to(blad, Object.assign({ clipPath: doel, ease: "power3.inOut" }, vars));
  }

  function openMenu() {
    if (open) return;
    open = true;
    clearTimeout(vangnet);
    var wasDicht = paneel.hidden;
    paneel.hidden = false;
    document.documentElement.classList.add("lmo-menu-open", "lmo-menu-lock", "lmo-menu-uit-nav");
    meetNav();
    knop.setAttribute("aria-expanded", "true");
    zetKnop(false);
    if (window.lmoLenis) window.lmoLenis.stop();
    if (gsap && !stil.matches) {
      gsap.killTweensOf(inhoud());
      gsap.set(inhoud(), { clearProps: "opacity,visibility" });
      if (wasDicht) gsap.set(blad, { clipPath: knip(true) });
      if (wasDicht) gsap.set(scrim, { autoAlpha: 0 });
      clipNaar(knip(false), { duration: 0.6, ease: "expo.out", onComplete: function () { gsap.set(blad, { clearProps: "clipPath" }); } });
      gsap.to(scrim, { autoAlpha: 1, duration: 0.3, ease: "power1.out", overwrite: true });
      gsap.fromTo(paneel.querySelectorAll(".lmo-menu-search, .lmo-menu-list li, .lmo-menu-actions > *"),
        { autoAlpha: 0, y: "1rem" },
        { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out", stagger: 0.035, delay: wasDicht ? 0.35 : 0, overwrite: true, clearProps: "transform,opacity,visibility" });
    }
  }

  function sluit(terugFocus) {
    if (!open) return;
    open = false;
    // De nav krijgt meteen zijn gewone stand (zodat de knop op z'n
    // eindplek staat); scrollen gaat pas weer aan als het paneel weg is.
    document.documentElement.classList.remove("lmo-menu-open");
    knop.setAttribute("aria-expanded", "false");
    zetKnop(true);
    var klaar = function () {
      if (open) return;
      clearTimeout(vangnet);
      paneel.hidden = true;
      document.documentElement.classList.remove("lmo-menu-lock", "lmo-menu-uit-nav");
      // Niet weer laten scrollen als het zoeken intussen open is.
      if (window.lmoLenis && !document.documentElement.classList.contains("lmo-search-open")) window.lmoLenis.start();
      if (gsap) {
        gsap.set(blad, { clearProps: "clipPath" });
        gsap.set(inhoud(), { clearProps: "opacity,visibility" });
      }
    };
    if (gsap && !stil.matches) {
      gsap.killTweensOf(paneel.querySelectorAll(".lmo-menu-search, .lmo-menu-list li, .lmo-menu-actions > *"));
      gsap.to(inhoud(), { autoAlpha: 0, duration: 0.15, ease: "power1.in", overwrite: true });
      clipNaar(knip(true), { duration: 0.4, delay: 0.05, ease: "power3.in", onComplete: klaar });
      gsap.to(scrim, { autoAlpha: 0, duration: 0.3, delay: 0.1, overwrite: true });
      clearTimeout(vangnet);
      vangnet = setTimeout(klaar, 1000);
    } else klaar();
    if (terugFocus) knop.focus({ preventScroll: true });
  }

  knop.addEventListener("click", function (e) {
    e.preventDefault();
    open ? sluit(true) : openMenu();
  });
  knop.addEventListener("keydown", function (e) {
    if (e.key === " ") { e.preventDefault(); knop.click(); }
  });

  scrim.addEventListener("click", function () { sluit(true); });
  paneel.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (a) sluit(false);  // naar een link of anker: menu dicht
  });
  LMO.sluitMenu = function () { sluit(false); };  // bij een paginawissel (Barba)
  paneel.querySelector("form").addEventListener("submit", function (e) {
    e.preventDefault();
    var q = paneel.querySelector("input").value.trim();
    if (LMO.zoek) { sluit(false); LMO.zoek(q); }
    else LMO.ga(q ? "/zoeken?q=" + encodeURIComponent(q) : "/zoeken");
  });

  document.addEventListener("keydown", function (e) {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); sluit(true); return; }
    if (e.key !== "Tab") return;
    var els = [knop].concat([].slice.call(paneel.querySelectorAll("a[href], button, input")));
    var eerste = els[0], laatste = els[els.length - 1];
    if (e.shiftKey && document.activeElement === eerste) { e.preventDefault(); laatste.focus(); }
    else if (!e.shiftKey && document.activeElement === laatste) { e.preventDefault(); eerste.focus(); }
  });

  // Naar desktopbreedte: menu dicht.
  window.matchMedia("(min-width: 992px)").addEventListener("change", function (m) { if (m.matches) sluit(false); });
});

/* ---------------------------------------------------------------
   Accordeon (/components, sectie Veelgestelde vragen).
   Markup in Webflow: .accordion > .accordion-item > .accordion-trigger
   (+ .accordion-question, .accordion-icon) en .accordion-panel.
   Het script maakt de trigger een knop (toetsenbord, aria) en klapt het
   paneel open met GSAP. Zonder JS staan alle antwoorden open.
   --------------------------------------------------------------- */
LMO.pagina(function accordeon(root) {
  var items = root.querySelectorAll(".accordion-item");
  if (!items.length) return;
  document.documentElement.classList.add("lmo-accordion");
  var stil = window.matchMedia("(prefers-reduced-motion: reduce)");

  items.forEach(function (item) {
    var knop = item.querySelector(".accordion-trigger");
    var paneel = item.querySelector(".accordion-panel");
    if (!knop || !paneel) return;
    var id = "lmo-accordeon-" + (++LMO.teller);
    paneel.id = id;
    paneel.setAttribute("role", "region");
    paneel.hidden = true;
    knop.setAttribute("role", "button");
    knop.setAttribute("tabindex", "0");
    knop.setAttribute("aria-expanded", "false");
    knop.setAttribute("aria-controls", id);

    var zet = function (open) {
      var gsap = window.gsap;
      knop.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) paneel.hidden = false;
      if (gsap && !stil.matches) {
        gsap.killTweensOf(paneel);
        gsap.fromTo(paneel, { height: open ? 0 : paneel.offsetHeight },
          { height: open ? "auto" : 0, duration: open ? 0.5 : 0.4, ease: "power3.inOut",
            onComplete: function () { if (!open) paneel.hidden = true; } });
      } else {
        paneel.style.height = open ? "auto" : "0px";
        if (!open) paneel.hidden = true;
      }
    };
    var wissel = function () { zet(knop.getAttribute("aria-expanded") !== "true"); };
    knop.addEventListener("click", wissel);
    knop.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); wissel(); }
    });
  });
});

/* ---------------------------------------------------------------
   Slider (/components, sectie 12B). Alleen GSAP, geen plugin.
   Markup: een section met .slider-button.is-prev / .is-next,
   .slider-viewport > .slider-track > slides, en optioneel
   .slider-progress > .slider-progress-bar.
   - Pijlen schuiven één kaart; slepen met muis of vinger, met
     doorglijden en uitlijnen op de dichtstbijzijnde kaart.
   - Pijltjestoetsen werken als de focus in de slider staat.
   - Na slepen wordt een klik op een link in de kaart genegeerd.
   --------------------------------------------------------------- */
LMO.pagina(function slider(root) {
  var gsap = window.gsap;
  if (!gsap) return;
  var opruim = [];
  var luister = function (doel, type, fn) { doel.addEventListener(type, fn); opruim.push(function () { doel.removeEventListener(type, fn); }); };
  var stil = window.matchMedia("(prefers-reduced-motion: reduce)");

  root.querySelectorAll(".slider-viewport").forEach(function (viewport) {
    var track = viewport.querySelector(".slider-track");
    if (!track || track.children.length < 2) return;
    var blok = viewport.closest("section") || viewport.parentElement;
    var vorige = blok.querySelector(".slider-button.is-prev");
    var volgende = blok.querySelector(".slider-button.is-next");
    var balk = blok.querySelector(".slider-progress-bar");
    var slides = [].slice.call(track.children);

    var x = 0, max = 0, punten = [];
    var meet = function () {
      max = Math.max(0, track.scrollWidth - viewport.clientWidth);
      punten = slides.map(function (s) { return Math.min(s.offsetLeft, max); })
        .filter(function (p, i, a) { return a.indexOf(p) === i; });
      if (punten[punten.length - 1] !== max) punten.push(max);
    };
    var dichtstbij = function (waarde) {
      var best = 0;
      punten.forEach(function (p, i) { if (Math.abs(p - waarde) < Math.abs(punten[best] - waarde)) best = i; });
      return best;
    };
    var toon = function () {
      if (balk) gsap.set(balk, { scaleX: max ? (x + viewport.clientWidth) / track.scrollWidth : 1 });
      var begin = x <= 1, eind = x >= max - 1;
      [[vorige, begin], [volgende, eind]].forEach(function (k) {
        if (!k[0]) return;
        k[0].setAttribute("aria-disabled", k[1] ? "true" : "false");
      });
    };
    var naar = function (doel, duur) {
      x = Math.max(0, Math.min(max, doel));
      gsap.to(track, {
        x: -x, duration: stil.matches ? 0 : (duur == null ? 0.8 : duur), ease: "power3.out",
        overwrite: true
      });
      toon();
    };
    var stap = function (richting) {
      var i = dichtstbij(x) + richting;
      naar(punten[Math.max(0, Math.min(punten.length - 1, i))]);
    };

    [[vorige, -1], [volgende, 1]].forEach(function (k) {
      var knop = k[0];
      if (!knop) return;
      knop.setAttribute("role", "button");
      knop.addEventListener("click", function (e) { e.preventDefault(); stap(k[1]); });
      knop.addEventListener("keydown", function (e) {
        if (e.key === " ") { e.preventDefault(); stap(k[1]); }
      });
    });
    blok.addEventListener("keydown", function (e) {
      if (!blok.contains(document.activeElement)) return;
      if (e.key === "ArrowRight") { e.preventDefault(); stap(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); stap(-1); }
    });

    // Tab naar een kaart buiten beeld: schuif hem erin.
    track.addEventListener("focusin", function (e) {
      var slide = slides.filter(function (s) { return s.contains(e.target); })[0];
      if (!slide) return;
      viewport.scrollLeft = 0;
      var links = slide.offsetLeft, rechts = links + slide.offsetWidth;
      if (links < x || rechts > x + viewport.clientWidth) naar(punten[dichtstbij(links)]);
    });

    // Slepen
    var sleep = null, gesleept = false;
    track.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      gsap.killTweensOf(track);
      x = -gsap.getProperty(track, "x");
      sleep = { start: e.clientX, startY: e.clientY, x: x, t: performance.now(), laatst: e.clientX, v: 0, actief: false, id: e.pointerId };
      gesleept = false;
    });
    luister(window, "pointermove", function (e) {
      if (!sleep || e.pointerId !== sleep.id) return;
      var dx = e.clientX - sleep.start;
      if (!sleep.actief) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(e.clientY - sleep.startY) > Math.abs(dx)) { sleep = null; return; }  // verticaal: pagina scrollen
        sleep.actief = true;
        gesleept = true;
        track.style.cursor = "grabbing";
        try { track.setPointerCapture(e.pointerId); } catch (err) {}
      }
      var doel = sleep.x - dx;
      // Weerstand voorbij de randen
      if (doel < 0) doel = doel / 3;
      if (doel > max) doel = max + (doel - max) / 3;
      x = doel;
      gsap.set(track, { x: -x });
      var nu = performance.now();
      sleep.v = (e.clientX - sleep.laatst) / Math.max(1, nu - sleep.t);
      sleep.laatst = e.clientX; sleep.t = nu;
      toon();
    });
    var los = function () {
      if (!sleep) return;
      var actief = sleep.actief, v = sleep.v;
      sleep = null;
      track.style.cursor = "";
      if (!actief) return;
      naar(punten[dichtstbij(x - v * 250)], 0.7);  // doorglijden met de sleepsnelheid
    };
    luister(window, "pointerup", los);
    luister(window, "pointercancel", los);
    track.addEventListener("click", function (e) {
      if (gesleept) { e.preventDefault(); e.stopPropagation(); gesleept = false; }
    }, true);
    track.addEventListener("dragstart", function (e) { e.preventDefault(); });

    meet();
    toon();
    luister(window, "resize", function () { meet(); naar(punten[dichtstbij(x)], 0); });
    luister(window, "load", function () { meet(); toon(); });
  });
  return function () { opruim.forEach(function (f) { f(); }); };
});

/* ---------------------------------------------------------------
   Tabs (/components 22). Markup: .tabs-block met .tabs-list >
   .tab-button (links) en .tab-panels > .tab-panel, in dezelfde
   volgorde. Knop n opent paneel n. Pijltjestoetsen wisselen.
   --------------------------------------------------------------- */
LMO.pagina(function tabs(root) {
  root.querySelectorAll(".tabs-block").forEach(function (blok) {
    var b = ++LMO.teller;
    var knoppen = [].slice.call(blok.querySelectorAll(".tab-button"));
    var panelen = [].slice.call(blok.querySelectorAll(".tab-panel"));
    if (!knoppen.length || knoppen.length !== panelen.length) return;
    var lijst = blok.querySelector(".tabs-list");
    if (lijst) lijst.setAttribute("role", "tablist");
    var stil = window.matchMedia("(prefers-reduced-motion: reduce)");

    var kies = function (i, focus) {
      knoppen.forEach(function (k, j) {
        var aan = i === j;
        k.setAttribute("aria-selected", aan ? "true" : "false");
        k.setAttribute("tabindex", aan ? "0" : "-1");
        panelen[j].hidden = !aan;
      });
      if (focus) knoppen[i].focus();
      var gsap = window.gsap;
      if (gsap && !stil.matches) {
        gsap.fromTo(panelen[i].children, { autoAlpha: 0, y: "1rem" },
          { autoAlpha: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: 0.08, overwrite: true, clearProps: "transform,opacity,visibility" });
      }
    };

    knoppen.forEach(function (k, i) {
      var id = "lmo-tab-" + b + "-" + i;
      k.id = id;
      k.setAttribute("role", "tab");
      k.setAttribute("aria-controls", id + "-paneel");
      panelen[i].id = id + "-paneel";
      panelen[i].setAttribute("role", "tabpanel");
      panelen[i].setAttribute("aria-labelledby", id);
      k.addEventListener("click", function (e) { e.preventDefault(); kies(i, false); });
      k.addEventListener("keydown", function (e) {
        var n = knoppen.length;
        if (e.key === "ArrowRight") { e.preventDefault(); kies((i + 1) % n, true); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); kies((i - 1 + n) % n, true); }
        else if (e.key === " ") { e.preventDefault(); kies(i, false); }
      });
    });
    // Zonder animatie bij het laden
    knoppen.forEach(function (k, j) {
      k.setAttribute("aria-selected", j === 0 ? "true" : "false");
      k.setAttribute("tabindex", j === 0 ? "0" : "-1");
      panelen[j].hidden = j !== 0;
    });
  });
});

/* ---------------------------------------------------------------
   List/Grid Toggle (Flip) — Osmo Supply (/components 31).
   De functie hieronder is ongewijzigd van Osmo overgenomen. Nodig:
   GSAP Flip (in Webflow: Site settings › GSAP › Flip aan, of het
   script in de footer vóór lmo.js).
   Webflow maakt van een <button> een link zonder href; het blokje
   "lmoListGridKnoppen" maakt die weer bedienbaar met het toetsenbord.
   --------------------------------------------------------------- */
function initListGridToggle() {
  gsap.registerPlugin(Flip);

  let reduceMotion = false;

  gsap.matchMedia().add("(prefers-reduced-motion: reduce)", () => {
    reduceMotion = true;

    return () => {
      reduceMotion = false;
    };
  });

  const cornerRadius = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius);

  document.querySelectorAll("[data-list-grid-init]").forEach((root) => {
    const toggles = root.querySelectorAll("[data-list-grid-toggle]");
    const shownIn = (el, view) => ["", view].includes(el.getAttribute("data-list-grid-fade"));
    let flip;

    function setView(view) {
      root.setAttribute("data-list-grid-view", view);

      toggles.forEach((toggle) => {
        toggle.setAttribute("aria-pressed", String(toggle.getAttribute("data-list-grid-toggle") === view));
      });
    }

    const startView = root.getAttribute("data-list-grid-view") || "list";
    setView(startView);

    gsap.set([...root.querySelectorAll("[data-list-grid-fade]")].filter((el) => !shownIn(el, startView)), {
      autoAlpha: 0,
    });

    toggles.forEach((toggle) => {
      toggle.addEventListener("click", () => {
        const view = toggle.getAttribute("data-list-grid-toggle");
        if (view === root.getAttribute("data-list-grid-view")) return;

        const fadeTargets = [...root.querySelectorAll("[data-list-grid-fade]")];
        const flipElements = [...root.querySelectorAll("[data-list-grid-flip]")];
        const fadeIn = fadeTargets.filter((el) => shownIn(el, view));

        flip?.kill();
        gsap.killTweensOf(fadeTargets, "opacity,visibility");
        gsap.killTweensOf(flipElements);

        const opacities = fadeTargets.map((el) => gsap.getProperty(el, "opacity"));
        const startRadii = flipElements.map((el) => cornerRadius(el) * gsap.getProperty(el, "scaleX"));
        const state = Flip.getState([...flipElements, ...fadeTargets]);

        gsap.set(fadeTargets, {
          autoAlpha: (index) => opacities[index],
        });

        gsap.set(flipElements, {
          clearProps: "borderRadius",
        });

        setView(view);

        if (reduceMotion) {
          gsap.set(fadeTargets, {
            autoAlpha: (index, el) => (fadeIn.includes(el) ? 1 : 0),
          });

          return;
        }

        const endRadii = flipElements.map(cornerRadius);

        // LMO: alleen beeld en indicator schalen; tekst schalen vervormt de
        // letters. Tekst verplaatst en past van maat zonder scale.
        flip = gsap.timeline({
          onComplete() {
            gsap.set(fadeTargets.filter((el) => !fadeIn.includes(el)), {
              autoAlpha: 0,
            });
          },
        })
          .add(Flip.from(state, {
            targets: flipElements,
            duration: 0.8,
            ease: "expo.inOut",
            scale: true,
          }), 0)
          .add(Flip.from(state, {
            targets: fadeTargets,
            duration: 0.8,
            ease: "expo.inOut",
          }), 0);

        flipElements.forEach((el, index) => {
          gsap.fromTo(el, {
            borderRadius: startRadii[index] / gsap.getProperty(el, "scaleX"),
          }, {
            borderRadius: endRadii[index],
            duration: 0.8,
            ease: "expo.inOut",
            clearProps: "borderRadius",
          });
        });

        const tl = gsap.timeline();

        tl.to(fadeTargets, {
          autoAlpha: 0,
          duration: 0.2,
          ease: "power1.out",
        }).to(fadeIn, {
          autoAlpha: 1,
          duration: 0.3,
          ease: "power1.out",
          stagger: {
            amount: 0.2,
          },
        }, 0.55);
      });
    });
  });
}


// Thema's: slug zoals Webflow die van de naam maakt (é → e, haakjes weg).
function lmoThemaSlug(naam) {
  return String(naam || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// Themalijsten (Thema's-component) en footerlinks wijzen naar de themapagina.
LMO.pagina(function themaLinks(root) {
  root.querySelectorAll(".theme-row").forEach(function (rij) {
    var titel = rij.querySelector(".theme-row-title");
    if (titel && titel.textContent.trim()) rij.setAttribute("href", "/themas/" + lmoThemaSlug(titel.textContent));
  });
  root.querySelectorAll('a.footer-link[href="/themas"]').forEach(function (a) {
    var t = a.textContent.trim();
    if (t && !/^alle thema|^thema/i.test(t)) a.setAttribute("href", "/themas/" + lmoThemaSlug(t));
  });
});

// Themapagina: twee routes verder (kennisbank gefilterd op dit thema, praktijkvoorbeelden).
LMO.pagina(function themaRoutes(root) {
  var plek = root.querySelector('[data-artikel="routes"]');
  if (!plek || plek.children.length) return;
  var titel = root.querySelector('[data-artikel="titel"]');
  var naam = titel ? titel.textContent.trim() : "";
  var PIJL = '<svg aria-hidden="true" fill="none" viewBox="0 0 24 24" width="1.5rem" height="1.5rem"><path stroke-linejoin="round" stroke-linecap="round" stroke-width="1.75" stroke="currentColor" d="M5 12H19M13 18L19 12L13 6"/></svg>';
  var routes = [
    { kicker: "Kennisbank", titel: "Documenten over dit thema", tekst: "Stappenplannen, kaders en templates om te downloaden.", href: "/kennisbank" + (naam ? "?onderwerp=" + encodeURIComponent(naam) : "") },
    { kicker: "Praktijk", titel: "Praktijkvoorbeelden", tekst: "Zo pakken gemeenten in het leernetwerk het aan.", href: "/praktijkvoorbeelden" }
  ];
  var kop = document.createElement("h2");
  kop.className = "thema-routes__kop";
  kop.textContent = "Verder met dit thema";
  plek.appendChild(kop);
  var lijst = document.createElement("div");
  lijst.className = "thema-routes";
  routes.forEach(function (r) {
    var a = document.createElement("a");
    a.className = "thema-route";
    a.href = r.href;
    a.innerHTML = '<span class="meta-mono is-coral"></span><span class="thema-route__titel"></span>' +
      '<span class="thema-route__tekst"></span><span class="thema-route__pijl">' + PIJL + "</span>";
    a.children[0].textContent = r.kicker;
    a.children[1].textContent = r.titel;
    a.children[2].textContent = r.tekst;
    lijst.appendChild(a);
  });
  plek.appendChild(lijst);
});

// Nieuwsbericht: Nederlandse datum, leestijd, link kopiëren en lege
// onderdelen (geen foto, bijschrift of download) verbergen.
LMO.pagina(function nieuwsbericht(root) {
  var art = root.querySelector('[data-artikel="artikel"]');
  if (!art) return;

  // "Alle berichten" onderaan als secundaire knop (donker), naast "Link kopiëren".
  var terug = art.querySelector('a[data-artikel="terug"].text-link');
  if (terug) {
    var PIJL = '<svg aria-hidden="true" fill="none" viewBox="0 0 24 24" height="1.5rem" width="1.5rem"><path stroke-linejoin="round" stroke-linecap="round" stroke-width="1.75" stroke="currentColor" d="M5 12H19M13 18L19 12L13 6"/></svg>';
    var label = terug.textContent.trim() || "Alle berichten";
    terug.className = "button";
    terug.innerHTML = '<span class="button-pill"><span class="button-roll"><span class="button-roll-text"></span></span></span>' +
      '<span class="button-arrow">' + PIJL + PIJL.replace("<svg ", '<svg class="button-arrow-in" ') + "</span>";
    terug.querySelector(".button-roll-text").textContent = label;
  }
  var leeg = function (el) {
    return !el || el.classList.contains("w-dyn-bind-empty") || !el.textContent.trim();
  };

  var datum = art.querySelector('[data-artikel="datum"]');
  if (datum && !leeg(datum) && !datum.hasAttribute("data-nl")) {
    var d = new Date(datum.textContent.trim());
    if (!isNaN(d)) {
      datum.textContent = d.toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
      datum.setAttribute("data-nl", "");
    }
  }

  var tekst = art.querySelector('[data-artikel="tekst"]');
  var leestijd = art.querySelector('[data-artikel="leestijd"]');
  if (leestijd) {
    var woorden = tekst ? (tekst.textContent.trim().match(/\S+/g) || []).length : 0;
    if (woorden > 40) leestijd.textContent = Math.max(1, Math.round(woorden / 220)) + " min lezen";
    else leestijd.textContent = "";
  }
  if (tekst && tekst.classList.contains("w-dyn-bind-empty")) tekst.hidden = true;

  var foto = art.querySelector('[data-artikel="foto"]');
  var beeld = art.querySelector('[data-artikel="beeld"]');
  if (beeld && (!foto || foto.classList.contains("w-dyn-bind-empty") ||
      /placeholder/i.test(foto.getAttribute("src") || ""))) beeld.hidden = true;
  var bijschrift = art.querySelector('[data-artikel="bijschrift"]');
  if (bijschrift && leeg(bijschrift)) bijschrift.hidden = true;
  if (foto && bijschrift && !bijschrift.hidden && !foto.getAttribute("alt")) {
    foto.setAttribute("alt", bijschrift.textContent.trim());
  }

  var dl = art.querySelector('[data-artikel="download"]');
  if (dl) {
    var href = dl.getAttribute("href") || "";
    var geenBestand = !href || href === "#" || dl.classList.contains("w-dyn-bind-empty");
    // Op een kennisbankdocument staat de downloadkaart er altijd (het
    // document is de reden van de pagina); zonder bestand als "volgt".
    var isDocument = /^\/kennisbank-document\//.test(location.pathname);
    if (geenBestand && !isDocument) dl.hidden = true;
    else {
      dl.hidden = false;
      if (geenBestand) {
        dl.removeAttribute("href");
        dl.setAttribute("aria-disabled", "true");
        dl.classList.add("is-leeg");
      } else {
        dl.setAttribute("download", "");
        dl.setAttribute("target", "_blank");
        dl.setAttribute("rel", "noopener");
        dl.setAttribute("data-barba-prevent", "");
      }
      var ext = (href.split("?")[0].match(/\.([a-z0-9]{2,5})$/i) || [])[1];
      var type = art.querySelector('[data-artikel="download-type"]');
      if (type) {
        var typeTekst = (ext ? ext.toUpperCase() : type.textContent.trim()) || "Bestand";
        type.innerHTML = '<svg aria-hidden="true" width="1.5rem" height="1.5rem" viewBox="0 0 24 24" fill="none">' +
          '<path d="M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5L14 3Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>' +
          '<path d="M14 3v4.5h4.5" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg><span></span>';
        type.querySelector("span").textContent = typeTekst;
      }
      var naam = art.querySelector('[data-artikel="download-naam"]');
      if (naam && leeg(naam)) naam.textContent = "Bijlage";
      var grootte = art.querySelector('[data-artikel="download-grootte"]');
      if (grootte && leeg(grootte)) grootte.hidden = true;
      // Actie wordt een echte knop (zelfde opbouw als .button), pijl omlaag.
      var actie = art.querySelector('[data-artikel="download-actie"]');
      if (actie && !actie.querySelector(".button-pill")) {
        var PIJL = '<svg aria-hidden="true" width="1.5rem" height="1.5rem" viewBox="0 0 24 24" fill="none">' +
          '<path d="M12 4V15M7 10L12 15L17 10M5 20H19" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        actie.classList.add("button");
        actie.innerHTML = '<span class="button-pill"><span class="button-roll"><span class="button-roll-text"></span></span></span>' +
          '<span class="button-arrow">' + PIJL + PIJL.replace("<svg ", '<svg class="button-arrow-in" ') + "</span>";
        actie.querySelector(".button-roll-text").textContent = geenBestand ? "Volgt binnenkort" : "Download";
      }
    }
  }

  var deel = art.querySelector('[data-artikel="deel"]');
  if (!deel) return;
  // Zelfde opbouw als de hoofd-CTA (.button = pill + rondje met icoon),
  // outlined; tekst rolt en het icoon schuift door zoals bij .button.
  if (!deel.querySelector(".button-pill")) {
    var tekst0 = deel.textContent.trim() || "Link kopiëren";
    var ICOON = '<svg aria-hidden="true" width="1.5rem" height="1.5rem" viewBox="0 0 24 24" fill="none">' +
      '<path d="M16 2H8V5H16V2Z" stroke="currentColor" stroke-width="1.2" stroke-miterlimit="10"/>' +
      '<path d="M16 3H17.5L19 4.5V19.5L17.5 21H6.5L5 19.5V4.5L6.5 3H8" stroke="currentColor" stroke-width="1.2" stroke-miterlimit="10"/></svg>';
    deel.classList.add("button");
    deel.innerHTML = '<span class="button-pill is-outline"><span class="button-roll"><span class="button-roll-text"></span></span></span>' +
      '<span class="button-arrow is-outline">' + ICOON + "</span>";
    deel.querySelector(".button-roll-text").textContent = tekst0;
    var ico = deel.querySelector(".button-arrow svg");
    var ico2 = ico.cloneNode(true);
    ico2.classList.add("button-arrow-in");
    ico.parentNode.appendChild(ico2);
  }
  var deelTekst = deel.querySelector(".button-roll-text");
  var label = deelTekst.textContent.trim() || "Link kopiëren";
  var timer;
  var klik = function () {
    var url = location.href.split("#")[0];
    var klaar = function () {
      deel.classList.add("is-gekopieerd");
      deelTekst.textContent = "Gekopieerd";
      clearTimeout(timer);
      timer = setTimeout(function () {
        deel.classList.remove("is-gekopieerd");
        deelTekst.textContent = label;
      }, 2200);
    };
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      navigator.share({ title: document.title, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(klaar, function () {});
    }
  };
  deel.setAttribute("aria-live", "polite");
  deel.addEventListener("click", klik);
  return function () { deel.removeEventListener("click", klik); clearTimeout(timer); };
});

// Contactformulier: de dropdown krijgt zijn opties uit data-opties
// (Webflow kan die headless niet instellen), velden hun placeholder uit
// data-placeholder. ?onderwerp=aansluiten kiest alvast een onderwerp.
LMO.pagina(function contactFormulier(root) {
  var form = root.querySelector('[data-contact="formulier"]');
  if (!form) return;
  form.querySelectorAll("input[data-placeholder], textarea[data-placeholder]").forEach(function (veld) {
    veld.setAttribute("placeholder", veld.getAttribute("data-placeholder"));
  });
  // Webflow-standaard "Example Text" nooit tonen.
  form.querySelectorAll('[placeholder="Example Text"]').forEach(function (veld) { veld.removeAttribute("placeholder"); });
  var gevraagd = "";
  try { gevraagd = (new URLSearchParams(location.search).get("onderwerp") || "").toLowerCase(); } catch (e) {}
  form.querySelectorAll("select[data-opties]").forEach(function (select) {
    if (select.hasAttribute("data-lmo-klaar")) return;
    select.innerHTML = "";
    var leeg = document.createElement("option");
    leeg.value = "";
    leeg.disabled = true;
    leeg.selected = true;
    leeg.textContent = select.getAttribute("data-placeholder") || "Kies een optie";
    select.appendChild(leeg);
    select.getAttribute("data-opties").split("|").forEach(function (tekst) {
      tekst = tekst.trim();
      if (!tekst) return;
      var optie = document.createElement("option");
      optie.value = tekst;
      optie.textContent = tekst;
      if (gevraagd && tekst.toLowerCase().indexOf(gevraagd) === 0) { optie.selected = true; leeg.selected = false; }
      select.appendChild(optie);
    });
    select.setAttribute("data-lmo-klaar", "");
  });
  var opruim = [];
  form.querySelectorAll("select[data-opties]").forEach(function (select) {
    var stop = LMO.keuzelijst(select);
    if (stop) opruim.push(stop);
  });
  return function () { opruim.forEach(function (f) { f(); }); };
});

// Eigen keuzelijst over een <select>: knop + listbox in de huisstijl.
// De echte select blijft (onzichtbaar) in het formulier staan, zodat
// Webflow de waarde verstuurt en "verplicht" blijft werken.
// Toetsen: pijltjes, Home/End, Enter/spatie, Escape, Tab en typen.
LMO.keuzelijst = function (select) {
  if (select.hasAttribute("data-lmo-keuzelijst")) return null;
  select.setAttribute("data-lmo-keuzelijst", "");
  var id = select.id || ("keuze-" + (++LMO.teller));
  if (!select.id) select.id = id;
  var label = select.ownerDocument.querySelector('label[for="' + id + '"]');
  if (label && !label.id) label.id = id + "-label";

  var wrap = document.createElement("div");
  wrap.className = "lmo-select";
  select.parentNode.insertBefore(wrap, select);
  wrap.appendChild(select);
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");

  var knop = document.createElement("button");
  knop.type = "button";
  knop.id = id + "-knop";
  knop.className = "lmo-select__knop";
  knop.setAttribute("aria-haspopup", "listbox");
  knop.setAttribute("aria-expanded", "false");
  knop.setAttribute("aria-controls", id + "-lijst");
  if (label) knop.setAttribute("aria-labelledby", label.id + " " + knop.id);
  knop.innerHTML = '<span class="lmo-select__waarde"></span>' +
    '<svg class="lmo-select__pijl" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    '<path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var waarde = knop.firstChild;

  var lijst = document.createElement("ul");
  lijst.id = id + "-lijst";
  lijst.className = "lmo-select__lijst";
  lijst.setAttribute("role", "listbox");
  lijst.setAttribute("tabindex", "-1");
  lijst.setAttribute("data-lenis-prevent", "");
  if (label) lijst.setAttribute("aria-labelledby", label.id);
  lijst.hidden = true;
  wrap.appendChild(knop);
  wrap.appendChild(lijst);

  var opties = [];
  Array.prototype.forEach.call(select.options, function (o, i) {
    if (o.disabled && o.value === "") return; // placeholder niet als keuze
    var li = document.createElement("li");
    li.id = id + "-optie-" + i;
    li.className = "lmo-select__optie";
    li.setAttribute("role", "option");
    li.setAttribute("data-waarde", o.value);
    li.innerHTML = '<span></span><svg class="lmo-select__vink" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M5 12.5 10 17.5 19 7" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    li.firstChild.textContent = o.textContent;
    lijst.appendChild(li);
    opties.push(li);
  });

  var actief = -1;
  var toon = function () {
    var gekozen = select.selectedIndex >= 0 ? select.options[select.selectedIndex] : null;
    var leeg = !gekozen || gekozen.value === "";
    waarde.textContent = gekozen ? gekozen.textContent : "";
    wrap.classList.toggle("is-leeg", leeg);
    opties.forEach(function (li) {
      li.setAttribute("aria-selected", String(!leeg && li.getAttribute("data-waarde") === select.value));
    });
  };
  var markeer = function (i) {
    if (!opties.length) return;
    actief = Math.max(0, Math.min(opties.length - 1, i));
    opties.forEach(function (li, j) { li.classList.toggle("is-actief", j === actief); });
    lijst.setAttribute("aria-activedescendant", opties[actief].id);
    var li = opties[actief];
    if (li.offsetTop < lijst.scrollTop) lijst.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > lijst.scrollTop + lijst.clientHeight) lijst.scrollTop = li.offsetTop + li.offsetHeight - lijst.clientHeight;
  };
  var isOpen = function () { return !lijst.hidden; };
  var open = function (start) {
    if (isOpen()) return;
    lijst.hidden = false;
    wrap.classList.add("is-open");
    knop.setAttribute("aria-expanded", "true");
    var huidig = -1;
    opties.forEach(function (li, j) { if (li.getAttribute("aria-selected") === "true") huidig = j; });
    markeer(start === "laatste" ? opties.length - 1 : huidig >= 0 ? huidig : 0);
    lijst.focus({ preventScroll: true });
  };
  var sluit = function (focusKnop) {
    if (!isOpen()) return;
    lijst.hidden = true;
    wrap.classList.remove("is-open");
    knop.setAttribute("aria-expanded", "false");
    lijst.removeAttribute("aria-activedescendant");
    if (focusKnop) knop.focus({ preventScroll: true });
  };
  var kies = function (i) {
    var li = opties[i];
    if (!li) return;
    select.value = li.getAttribute("data-waarde");
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
    toon();
    sluit(true);
  };

  var zoek = "", zoekTimer;
  var typ = function (teken) {
    clearTimeout(zoekTimer);
    zoek += teken.toLowerCase();
    zoekTimer = setTimeout(function () { zoek = ""; }, 600);
    for (var k = 0; k < opties.length; k++) {
      if (opties[k].textContent.toLowerCase().indexOf(zoek) === 0) { markeer(k); return true; }
    }
    return false;
  };

  knop.addEventListener("click", function () { isOpen() ? sluit(true) : open(); });
  knop.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open(e.key === "ArrowUp" ? "laatste" : null);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      open(); typ(e.key);
    }
  });
  lijst.addEventListener("keydown", function (e) {
    switch (e.key) {
      case "ArrowDown": e.preventDefault(); markeer(actief + 1); break;
      case "ArrowUp": e.preventDefault(); markeer(actief - 1); break;
      case "Home": e.preventDefault(); markeer(0); break;
      case "End": e.preventDefault(); markeer(opties.length - 1); break;
      case "Enter": case " ": e.preventDefault(); kies(actief); break;
      case "Escape": e.preventDefault(); sluit(true); break;
      case "Tab": sluit(false); break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); typ(e.key); }
    }
  });
  lijst.addEventListener("mousemove", function (e) {
    var li = e.target.closest(".lmo-select__optie");
    if (li) { var j = opties.indexOf(li); if (j !== actief) markeer(j); }
  });
  lijst.addEventListener("click", function (e) {
    var li = e.target.closest(".lmo-select__optie");
    if (li) kies(opties.indexOf(li));
  });
  var buiten = function (e) { if (!wrap.contains(e.target)) sluit(false); };
  document.addEventListener("pointerdown", buiten);
  // Label-klik opent de lijst (de echte select is niet bereikbaar)
  var labelKlik = function (e) { e.preventDefault(); knop.focus(); open(); };
  if (label) label.addEventListener("click", labelKlik);
  // Bij ongeldig versturen: knop markeren en focussen
  var ongeldig = function () { wrap.classList.add("is-fout"); knop.focus(); };
  select.addEventListener("invalid", ongeldig);
  select.addEventListener("change", function () { wrap.classList.remove("is-fout"); toon(); });
  toon();

  return function () {
    document.removeEventListener("pointerdown", buiten);
    if (label) label.removeEventListener("click", labelKlik);
    clearTimeout(zoekTimer);
  };
};

// Agenda-item (Agenda Template): datum met weekdag, aanmeldknop zoals
// de hoofd-CTA (koraal) en bij "Vol" of "Binnenkort" een notitie i.p.v.
// de knop. Foto, tekst en link kopiëren doet nieuwsbericht hierboven.
LMO.pagina(function agendaItem(root) {
  var item = root.querySelector('[data-agenda="item"]');
  if (!item) return;
  var datum = item.querySelector('[data-agenda="datum"]');
  if (datum && datum.textContent.trim() && !datum.hasAttribute("data-nl")) {
    var d = new Date(datum.textContent.trim());
    if (!isNaN(d)) {
      datum.textContent = d.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      datum.setAttribute("data-nl", "");
    }
  }
  var statusEl = item.querySelector('[data-agenda="status"]');
  var status = statusEl ? statusEl.textContent.trim().toLowerCase() : "";
  if (statusEl) statusEl.hidden = true;
  var knop = item.querySelector('[data-agenda="aanmelden"]');
  if (!knop) return;
  var href = knop.getAttribute("href") || "";
  var notitie = status === "vol" ? "Deze bijeenkomst is vol" :
    status === "binnenkort" ? "Aanmelden opent binnenkort" : "";
  if (notitie || !href || href === "#" || knop.classList.contains("w-dyn-bind-empty")) {
    knop.hidden = true;
    if (notitie && !item.querySelector('[data-agenda="notitie"]')) {
      var p = document.createElement("p");
      p.setAttribute("data-agenda", "notitie");
      p.className = "meta-mono";
      p.textContent = notitie;
      knop.parentNode.insertBefore(p, knop.nextSibling);
    }
    return;
  }
  if (knop.classList.contains("button")) return;
  var PIJL = '<svg aria-hidden="true" width="1.5rem" height="1.5rem" viewBox="0 0 24 24" fill="none"><path stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M5 12H19M13 18L19 12L13 6"/></svg>';
  var tekst = (knop.querySelector(".button-pill") || knop).textContent.trim() || "Meld je aan";
  knop.classList.add("button");
  knop.innerHTML = '<span class="button-pill is-coral"><span class="button-roll"><span class="button-roll-text"></span></span></span>' +
    '<span class="button-arrow is-coral">' + PIJL + PIJL.replace("<svg ", '<svg class="button-arrow-in" ') + "</span>";
  knop.querySelector(".button-roll-text").textContent = tekst;
  if (/^https?:/i.test(href) && href.indexOf(location.host) < 0) {
    knop.setAttribute("target", "_blank");
    knop.setAttribute("rel", "noopener");
  }
});

/* Agendalijst (/agenda, CMS): de kaart krijgt de opbouw van de oude
   vaste kaarten (datumblok, label, titel, meta, status), linkt naar de
   eigen pagina en bijeenkomsten van vóór vandaag vallen weg. Zijn er
   dan geen meer, dan verschijnt de lege melding van de lijst. */
LMO.pagina(function agendaLijst(root) {
  var kaarten = root.querySelectorAll('a[data-agenda-kaart="kaart"]');
  if (!kaarten.length) return;
  var vandaag = new Date();
  vandaag.setHours(0, 0, 0, 0);
  var KLEUR = ["", "is-blue", "is-green"];
  var n = 0;
  var lijst = null;
  kaarten.forEach(function (kaart) {
    var item = kaart.closest(".w-dyn-item") || kaart;
    lijst = lijst || kaart.closest(".w-dyn-list");
    if (kaart.hasAttribute("data-lmo-klaar")) { if (!item.hidden) n++; return; }
    var veld = function (naam) {
      var el = kaart.querySelector('[data-agenda-kaart="' + naam + '"]');
      return el && !el.classList.contains("w-dyn-bind-empty") ? el.textContent.trim() : "";
    };
    var d = new Date(veld("datum"));
    if (!isNaN(d) && d < vandaag) { item.hidden = true; kaart.setAttribute("data-lmo-klaar", ""); return; }
    var slug = kaart.getAttribute("data-slug");
    if (slug) kaart.setAttribute("href", "/agenda/" + slug);
    var span = function (klasse, tekst) {
      var el = document.createElement("span");
      if (klasse) el.className = klasse;
      if (tekst != null) el.textContent = tekst;
      return el;
    };
    var samen = function (a, b) { return [a, b].filter(Boolean).join(" · "); };
    var datum = span("event-date" + (KLEUR[n % 3] ? " " + KLEUR[n % 3] : ""));
    if (!isNaN(d)) {
      datum.appendChild(span("event-date-day", String(d.getDate())));
      datum.appendChild(span("event-date-month", d.toLocaleDateString("nl-NL", { month: "short" }).replace(".", "")));
      datum.setAttribute("aria-label", d.toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" }));
    }
    var tekst = span("event-card-text");
    var label = samen(veld("plaats"), veld("soort"));
    if (label) tekst.appendChild(span("meta-mono is-coral", label));
    tekst.appendChild(span("event-card-title", veld("titel")));
    var meta = samen(veld("tijd"), veld("locatie"));
    if (meta) tekst.appendChild(span("event-card-meta", meta));
    var status = veld("status");
    kaart.textContent = "";
    kaart.appendChild(datum);
    kaart.appendChild(tekst);
    if (status) kaart.appendChild(span("tag", status));
    kaart.setAttribute("data-lmo-klaar", "");
    n++;
  });
  var leeg = lijst && lijst.querySelector(".w-dyn-empty");
  if (leeg) leeg.style.display = n ? "" : "block";
});

/* Logo-marquee (home, sectie .logos): vult beide sets met de logo's uit
   de CMS-lijst van gemeenten (.municipalities-data img[data-logo]), in
   hun eigen kleuren. Te weinig logo's voor een volle strook: de lijst
   wordt herhaald (minstens 8 per set). Snelheid: 4 s per logo. */
/* Kruimelpad: "Home" wordt een huisje; de link houdt "Home" als naam. */
LMO.pagina(function kruimelHome(root) {
  root.querySelectorAll('nav.breadcrumb a.breadcrumb-link[href="/"]').forEach(function (a) {
    if (a.classList.contains("is-home")) return;
    a.classList.add("is-home");
    a.setAttribute("aria-label", "Home");
    a.innerHTML = '<svg aria-hidden="true" width="1.125em" height="1.125em" viewBox="0 0 24 24" fill="none">' +
      '<path d="M4 11V21H20V11L12 3L4 11Z" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M9.5 21V13H14.5V21" stroke="currentColor" stroke-width="1.5"/></svg>';
  });
});

/* Nieuwsoverzicht (List/Grid): nieuwste eerst, datum in het Nederlands,
   en een rustig vlak met de soort als een bericht geen foto heeft. */
LMO.pagina(function nieuwsLijst(root) {
  root.querySelectorAll(".list-grid .list-grid__list").forEach(function (lijst) {
    if (lijst.hasAttribute("data-lmo-klaar")) return;
    var items = [].slice.call(lijst.children);
    items.forEach(function (item) {
      var link = item.querySelector("a[data-slug]");
      var slug = link && link.getAttribute("data-slug");
      if (slug && link.getAttribute("href").indexOf(slug) < 0) {
        link.setAttribute("href", "/nieuws/" + slug);
        link.removeAttribute("aria-current");
        link.classList.remove("w--current");
      }
      var el = item.querySelector("[data-lmo-datum]");
      var d = el ? new Date(el.textContent.trim()) : null;
      item._lmoTijd = d && !isNaN(d) ? d.getTime() : 0;
      if (el && item._lmoTijd) {
        el.setAttribute("datetime", d.toISOString());
        el.textContent = d.toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" }).replace(".", "");
      }
      // CTA onderaan de kaart (alleen zichtbaar in de rasterweergave, zie lmo.css)
      if (link && !link.querySelector(".list-grid__cta")) {
        var PIJL = '<svg aria-hidden="true" fill="none" viewBox="0 0 24 24" height="1.5rem" width="1.5rem"><path stroke-linejoin="round" stroke-linecap="round" stroke-width="1.75" stroke="currentColor" d="M5 12H19M13 18L19 12L13 6"/></svg>';
        var cta = document.createElement("span");
        cta.className = "button list-grid__cta";
        cta.setAttribute("aria-hidden", "true");
        cta.innerHTML = '<span class="button-pill"><span class="button-roll"><span class="button-roll-text">Lees bericht</span></span></span>' +
          '<span class="button-arrow">' + PIJL + PIJL.replace("<svg ", '<svg class="button-arrow-in" ') + "</span>";
        link.appendChild(cta);
      }
      var media = item.querySelector(".list-grid__media");
      var img = media && media.querySelector("img");
      if (media && (!img || img.classList.contains("w-dyn-bind-empty") || !img.getAttribute("src"))) {
        if (img) img.remove();
        var soort = item.querySelector(".list-grid__category");
        media.classList.add("is-leeg");
        media.setAttribute("data-soort", soort ? soort.textContent.trim() : "");
      }
    });
    items.sort(function (a, b) { return b._lmoTijd - a._lmoTijd; })
      .forEach(function (item) { lijst.appendChild(item); });
    lijst.setAttribute("data-lmo-klaar", "");
  });
});

/* Gemeenten-overzicht (/gemeenten, "Alle gemeenten op een rij"): de
   tegels komen uit dezelfde CMS-lijst als de kaart (van de homepage als
   die hier niet staat). Bestaande tegels houden hun tekst en krijgen het
   logo; gemeenten die er nog niet staan komen erbij, alfabetisch. */
LMO.pagina(function gemeentenTegels(root) {
  var grid = root.querySelector(".member-grid");
  if (!grid) return;
  var zoek = function (r) { return [].slice.call(r.querySelectorAll(".municipalities-data [data-gemeente]")); };
  var bouw = function (bron) {
    if (!bron.length) return;
    var bestaand = {}, nieuw = [];
    [].forEach.call(grid.querySelectorAll(".member"), function (m) {
      var n = m.querySelector(".member-name");
      if (n) bestaand[n.textContent.trim().toLowerCase()] = m;
    });
    bron.forEach(function (el) {
      var naam = el.dataset.gemeente || "";
      if (!naam) return;
      var logoEl = el.querySelector("img[data-logo]");
      var logo = logoEl && !logoEl.classList.contains("w-dyn-bind-empty") && logoEl.getAttribute("src");
      if (logo && /placeholder/i.test(logo)) logo = "";
      var tegel = bestaand[naam.toLowerCase()];
      if (!tegel) {
        tegel = document.createElement("a");
        tegel.className = "member";
        tegel.href = "/gemeenten/" + (el.dataset.slug || "");
        tegel.innerHTML = '<span class="member-name"></span><img loading="lazy" alt="">';
        tegel.querySelector(".member-name").textContent = naam;
        grid.appendChild(tegel);
        bestaand[naam.toLowerCase()] = tegel;
        nieuw.push(tegel);
      }
      var img = tegel.querySelector("img");
      if (img && logo) { img.src = logo; img.alt = "Logo gemeente " + naam; }
    });
    [].forEach.call(grid.querySelectorAll(".member img"), function (img) {
      if (!img.getAttribute("src")) img.remove();
    });
    [].slice.call(grid.querySelectorAll(".member")).sort(function (a, b) {
      return a.textContent.trim().localeCompare(b.textContent.trim(), "nl");
    }).forEach(function (m) { grid.appendChild(m); });
    // De stagger-animatie verbergt kinderen tot hij speelt; tegels die er
    // later bij komen tonen we zelf, met dezelfde beweging.
    if (!nieuw.length) return;
    var gsap = window.gsap;
    var stil = !gsap || matchMedia("(prefers-reduced-motion: reduce)").matches;
    nieuw.forEach(function (t) { t.style.visibility = "visible"; });
    if (stil) return;
    gsap.from(nieuw, Object.assign({ autoAlpha: 0, y: "1.5rem", duration: 0.7, ease: "power3.out", stagger: 0.06 },
      window.ScrollTrigger ? { scrollTrigger: { trigger: grid, start: "top 85%", once: true } } : {}));
  };
  var bron = zoek(root);
  if (!bron.length && root !== document) bron = zoek(document);
  if (bron.length) return bouw(bron);
  if (!window.fetch || !window.DOMParser) return;
  fetch("/", { credentials: "same-origin" })
    .then(function (r) { return r.ok ? r.text() : ""; })
    .then(function (html) { bouw(zoek(new DOMParser().parseFromString(html, "text/html"))); })
    .catch(function () {});
});

/* ---------------------------------------------------------------
   Praktijkvoorbeelden-overzicht (collectie Praktijkvoorbeelden):
   filterknoppen per thema boven de kaarten, met aantallen.
   ?thema=Taal in de url zet een filter vooraf aan.
   --------------------------------------------------------------- */
LMO.pagina(function praktijkOverzicht(root) {
  var sectie = root.querySelector('[data-pv="sectie"]');
  if (!sectie) return;
  // De kaart linkt naar de collectiepagina; de slug maakt er het juiste item van.
  sectie.querySelectorAll("a[data-pv-slug]").forEach(function (a) {
    var slug = a.getAttribute("data-pv-slug");
    if (slug) a.setAttribute("href", "/praktijkvoorbeeld/" + slug);
  });
  var balk = sectie.querySelector('[data-pv="filters"]');
  var items = Array.prototype.slice.call(sectie.querySelectorAll(".w-dyn-item"));
  if (!balk || !items.length) return;

  var themaVan = function (item) {
    var el = item.querySelector('[data-pv="thema"]');
    return el ? el.textContent.trim() : "";
  };
  var tellingen = {};
  items.forEach(function (item) {
    var t = themaVan(item);
    item.setAttribute("data-pv-thema", t);
    if (t) tellingen[t] = (tellingen[t] || 0) + 1;
  });
  var themas = Object.keys(tellingen).sort(function (a, b) {
    return tellingen[b] - tellingen[a] || a.localeCompare(b, "nl");
  });
  if (themas.length < 2) return;

  balk.textContent = "";
  balk.classList.add("search-filters");
  balk.setAttribute("aria-label", "Filter op thema");
  var knoppen = [];
  var maak = function (label, waarde, aantal) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "search-filter";
    b.setAttribute("data-waarde", waarde);
    b.appendChild(document.createTextNode(label));
    var n = document.createElement("span");
    n.className = "search-filter-count";
    n.textContent = aantal;
    b.appendChild(n);
    b.addEventListener("click", function () { kies(waarde); });
    balk.appendChild(b);
    knoppen.push(b);
  };
  var kies = function (waarde) {
    knoppen.forEach(function (b) {
      var aan = b.getAttribute("data-waarde") === waarde;
      b.classList.toggle("is-active", aan);
      b.setAttribute("aria-pressed", aan ? "true" : "false");
    });
    items.forEach(function (item) {
      item.hidden = !!waarde && item.getAttribute("data-pv-thema") !== waarde;
    });
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  };
  maak("Alles", "", items.length);
  themas.forEach(function (t) { maak(t, t, tellingen[t]); });

  var vooraf = "";
  try { vooraf = new URLSearchParams(location.search).get("thema") || ""; } catch (e) {}
  var match = themas.filter(function (t) { return t.toLowerCase() === vooraf.toLowerCase(); })[0] || "";
  kies(match);
});

LMO.pagina(function logoMarquee(root) {
  var track = root.querySelector(".logos-track");
  if (!track) return;
  var bron = [].slice.call(root.querySelectorAll(".municipalities-data [data-gemeente]"));
  if (!bron.length) bron = [].slice.call(document.querySelectorAll(".municipalities-data [data-gemeente]"));
  var logos = bron.map(function (el) {
    var img = el.querySelector("img[data-logo]");
    var src = img && !img.classList.contains("w-dyn-bind-empty") && img.getAttribute("src");
    if (!src || /placeholder/i.test(src)) return null;
    var v = parseFloat(el.dataset.volgorde);
    return { src: src, naam: el.dataset.gemeente || "", volgorde: isNaN(v) ? 999 : v };
  }).filter(Boolean).sort(function (a, b) { return a.volgorde - b.volgorde; });
  if (!logos.length) return;
  var rij = logos.slice();
  while (rij.length < 8) rij = rij.concat(logos);
  var sets = track.querySelectorAll(".logos-set");
  [].forEach.call(sets, function (set, i) {
    set.innerHTML = "";
    rij.forEach(function (l, j) {
      var img = document.createElement("img");
      img.src = l.src;
      img.className = "municipality-logo";
      img.loading = "eager";
      img.decoding = "async";
      // Alleen de eerste set, eerste ronde is voor schermlezers.
      img.alt = i === 0 && j < logos.length ? "Gemeente " + l.naam : "";
      if (img.alt === "") img.setAttribute("aria-hidden", "true");
      set.appendChild(img);
    });
  });
  track.style.animationDuration = (rij.length * 4) + "s";
  track.setAttribute("data-lmo-logos", String(logos.length));
});

LMO.pagina(function listGridKnoppen(root) {
  // Toggle-knoppen die Webflow als <a> zonder href rendert: knop-rol,
  // focusbaar, Enter/Spatie klikt, en geen sprong naar boven.
  root.querySelectorAll("[data-list-grid-toggle]").forEach(function (k) {
    if (k.tagName === "BUTTON" || k.hasAttribute("data-lmo-knop")) return;
    k.setAttribute("data-lmo-knop", "");
    k.setAttribute("role", "button");
    k.setAttribute("tabindex", "0");
    k.removeAttribute("type");
    k.addEventListener("click", function (e) { e.preventDefault(); });
    k.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); k.click(); }
    });
  });
});

// Osmo-functies zoeken in het hele document; ze draaien bij de eerste
// pagina en na elke paginawissel (als de oude pagina al weg is).
LMO.naWissel(function osmoModules() {
  initDirectionalListHover();
  if (document.querySelector("[data-list-grid-init]")) {
    if (!window.Flip) console.warn("[lmo] GSAP Flip niet geladen: list/grid-toggle staat uit");
    else initListGridToggle();
  }
});




/* ---------------------------------------------------------------
   Paginawissels met Barba — Osmo Supply "Page Name Transition (Wipe)".
   Een donkergroen paneel schuift omhoog, toont de naam van de pagina
   (data-page-name op <main>) en schuift door naar boven; de nieuwe
   pagina komt eronder vandaan. De transitiefuncties (runPage…) zijn
   van Osmo; het opbouwen en opruimen van de LMO-modules en Webflow
   per pagina zit in de hooks hieronder.
   Zonder Barba (of bij een fout) werkt de site met gewone paginaladingen.
   --------------------------------------------------------------- */
var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
(function () {
  var rm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var zet = function (e) { reducedMotion = e.matches; };
  if (rm.addEventListener) rm.addEventListener("change", zet); else if (rm.addListener) rm.addListener(zet);
})();

/* ---------------------------------------------------------------
   Page loader: bij de eerste pageload in een sessie bedekt hetzelfde
   donkergroene paneel als bij paginawissels de pagina; het LMO-logo
   tekent zich (Lottie, lmo-loader-wit.json) en daarna schuift het
   paneel omhoog weg, zoals bij een paginawissel. Een inline script in
   de head zet html.lmo-laden, zodat de CSS de pagina al vóór dit
   script afdekt (geen flits). Zonder Lottie of met reduced motion
   verdwijnt het paneel meteen.
   --------------------------------------------------------------- */
var LMO_LOGO_LOTTIE = {"v":"5.7.4","fr":60,"ip":0,"op":162,"w":991,"h":389,"nm":"LMO loader","ddd":0,"assets":[],"layers":[{"ddd":0,"ind":1,"ty":4,"nm":"L","sr":1,"ks":{"o":{"a":1,"k":[{"t":0,"s":[100],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":118.08,"s":[100],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":144.0,"s":[0]}]},"r":{"a":0,"k":0},"p":{"a":0,"k":[0,0,0]},"a":{"a":0,"k":[0,0,0]},"s":{"a":0,"k":[100,100,100]}},"ao":0,"shapes":[{"ty":"gr","nm":"vulling","it":[{"ty":"sh","ks":{"a":0,"k":{"i":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],"o":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],"v":[[30.0,351.6],[30.0,37.24],[77.85,37.24],[77.85,306.37],[213.95,306.37],[213.95,351.59],[30.0,351.59]],"c":true}}},{"ty":"fl","c":{"a":0,"k":[1,1,1,1]},"o":{"a":1,"k":[{"t":0,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":64.8,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":86.4,"s":[100]}]},"r":1},{"ty":"tr","p":{"a":0,"k":[0,0]},"a":{"a":0,"k":[0,0]},"s":{"a":0,"k":[100,100]},"r":{"a":0,"k":0},"o":{"a":0,"k":100}}]},{"ty":"gr","nm":"lijn","it":[{"ty":"sh","ks":{"a":0,"k":{"i":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],"o":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],"v":[[30.0,351.6],[30.0,37.24],[77.85,37.24],[77.85,306.37],[213.95,306.37],[213.95,351.59],[30.0,351.59]],"c":true}}},{"ty":"tm","s":{"a":0,"k":0},"e":{"a":1,"k":[{"t":0,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":64.8,"s":[100]}]},"o":{"a":0,"k":0},"m":1},{"ty":"st","c":{"a":0,"k":[1,1,1,1]},"o":{"a":0,"k":100},"w":{"a":0,"k":6},"lc":2,"lj":2},{"ty":"tr","p":{"a":0,"k":[0,0]},"a":{"a":0,"k":[0,0]},"s":{"a":0,"k":[100,100]},"r":{"a":0,"k":0},"o":{"a":0,"k":100}}]}],"ip":0,"op":162,"st":0,"bm":0},{"ddd":0,"ind":2,"ty":4,"nm":"M","sr":1,"ks":{"o":{"a":1,"k":[{"t":9.0,"s":[100],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":127.08,"s":[100],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":153.0,"s":[0]}]},"r":{"a":0,"k":0},"p":{"a":0,"k":[0,0,0]},"a":{"a":0,"k":[0,0,0]},"s":{"a":0,"k":[100,100,100]}},"ao":0,"shapes":[{"ty":"gr","nm":"vulling","it":[{"ty":"sh","ks":{"a":0,"k":{"i":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],"o":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],"v":[[260.5,351.6],[260.5,37.24],[324.38,37.24],[421.85,284.2],[423.39,284.2],[520.41,37.24],[584.51,37.24],[584.51,351.6],[537.53,351.6],[537.53,167.2],[539.06,110.78],[537.74,110.78],[441.59,351.6],[403.39,351.6],[307.24,110.78],[305.93,110.78],[307.46,167.2],[307.46,351.6],[260.48,351.6]],"c":true}}},{"ty":"fl","c":{"a":0,"k":[1,1,1,1]},"o":{"a":1,"k":[{"t":9.0,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":73.8,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":95.4,"s":[100]}]},"r":1},{"ty":"tr","p":{"a":0,"k":[0,0]},"a":{"a":0,"k":[0,0]},"s":{"a":0,"k":[100,100]},"r":{"a":0,"k":0},"o":{"a":0,"k":100}}]},{"ty":"gr","nm":"lijn","it":[{"ty":"sh","ks":{"a":0,"k":{"i":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],"o":[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],"v":[[260.5,351.6],[260.5,37.24],[324.38,37.24],[421.85,284.2],[423.39,284.2],[520.41,37.24],[584.51,37.24],[584.51,351.6],[537.53,351.6],[537.53,167.2],[539.06,110.78],[537.74,110.78],[441.59,351.6],[403.39,351.6],[307.24,110.78],[305.93,110.78],[307.46,167.2],[307.46,351.6],[260.48,351.6]],"c":true}}},{"ty":"tm","s":{"a":0,"k":0},"e":{"a":1,"k":[{"t":9.0,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":73.8,"s":[100]}]},"o":{"a":0,"k":0},"m":1},{"ty":"st","c":{"a":0,"k":[1,1,1,1]},"o":{"a":0,"k":100},"w":{"a":0,"k":6},"lc":2,"lj":2},{"ty":"tr","p":{"a":0,"k":[0,0]},"a":{"a":0,"k":[0,0]},"s":{"a":0,"k":[100,100]},"r":{"a":0,"k":0},"o":{"a":0,"k":100}}]}],"ip":0,"op":162,"st":0,"bm":0},{"ddd":0,"ind":3,"ty":4,"nm":"O","sr":1,"ks":{"o":{"a":1,"k":[{"t":18.0,"s":[100],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":136.08,"s":[100],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":162.0,"s":[0]}]},"r":{"a":0,"k":0},"p":{"a":0,"k":[0,0,0]},"a":{"a":0,"k":[0,0,0]},"s":{"a":0,"k":[100,100,100]}},"ao":0,"shapes":[{"ty":"gr","nm":"vulling","it":[{"ty":"sh","ks":{"a":0,"k":{"i":[[45.37,0.0],[31.24,31.32],[0.0,47.42],[-31.39,30.96],[-45.08,0.0],[-31.47,-30.88],[0.0,-47.56],[31.25,-31.46]],"o":[[-45.52,0.0],[-31.25,-31.32],[0.0,-47.42],[31.39,-30.94],[45.08,0.0],[31.46,30.88],[0.0,47.56],[-31.25,31.47]],"v":[[798.76,358.84],[683.62,311.86],[636.75,193.76],[683.84,76.42],[798.54,30.0],[913.35,76.32],[960.55,193.98],[913.68,311.64]],"c":true}}},{"ty":"sh","ks":{"a":0,"k":{"i":[[-32.34,0.0],[-21.66,22.46],[0.0,34.24],[21.88,22.03],[31.9,0.0],[21.87,-22.1],[0.0,-34.25],[-21.73,-22.46]],"o":[[32.34,0.0],[21.66,-22.46],[0.0,-34.24],[-21.88,-22.02],[-31.9,0.0],[-21.88,22.1],[0.0,34.25],[21.73,22.47]],"v":[[798.76,312.74],[879.76,279.05],[912.25,193.99],[879.43,109.14],[798.76,76.1],[717.87,109.25],[685.05,193.77],[717.65,279.05]],"c":true}}},{"ty":"fl","c":{"a":0,"k":[1,1,1,1]},"o":{"a":1,"k":[{"t":18.0,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":82.8,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":104.4,"s":[100]}]},"r":1},{"ty":"tr","p":{"a":0,"k":[0,0]},"a":{"a":0,"k":[0,0]},"s":{"a":0,"k":[100,100]},"r":{"a":0,"k":0},"o":{"a":0,"k":100}}]},{"ty":"gr","nm":"lijn","it":[{"ty":"sh","ks":{"a":0,"k":{"i":[[45.37,0.0],[31.24,31.32],[0.0,47.42],[-31.39,30.96],[-45.08,0.0],[-31.47,-30.88],[0.0,-47.56],[31.25,-31.46]],"o":[[-45.52,0.0],[-31.25,-31.32],[0.0,-47.42],[31.39,-30.94],[45.08,0.0],[31.46,30.88],[0.0,47.56],[-31.25,31.47]],"v":[[798.76,358.84],[683.62,311.86],[636.75,193.76],[683.84,76.42],[798.54,30.0],[913.35,76.32],[960.55,193.98],[913.68,311.64]],"c":true}}},{"ty":"sh","ks":{"a":0,"k":{"i":[[-32.34,0.0],[-21.66,22.46],[0.0,34.24],[21.88,22.03],[31.9,0.0],[21.87,-22.1],[0.0,-34.25],[-21.73,-22.46]],"o":[[32.34,0.0],[21.66,-22.46],[0.0,-34.24],[-21.88,-22.02],[-31.9,0.0],[-21.88,22.1],[0.0,34.25],[21.73,22.47]],"v":[[798.76,312.74],[879.76,279.05],[912.25,193.99],[879.43,109.14],[798.76,76.1],[717.87,109.25],[685.05,193.77],[717.65,279.05]],"c":true}}},{"ty":"tm","s":{"a":0,"k":0},"e":{"a":1,"k":[{"t":18.0,"s":[0],"o":{"x":[0.65],"y":[0]},"i":{"x":[0.35],"y":[1]}},{"t":82.8,"s":[100]}]},"o":{"a":0,"k":0},"m":1},{"ty":"st","c":{"a":0,"k":[1,1,1,1]},"o":{"a":0,"k":100},"w":{"a":0,"k":6},"lc":2,"lj":2},{"ty":"tr","p":{"a":0,"k":[0,0]},"a":{"a":0,"k":[0,0]},"s":{"a":0,"k":[100,100]},"r":{"a":0,"k":0},"o":{"a":0,"k":100}}]}],"ip":0,"op":162,"st":0,"bm":0}]};

function lmoLoader() {
  var html = document.documentElement;
  if (!html.classList.contains("lmo-laden")) return;
  try { sessionStorage.setItem("lmoGezien", "1"); } catch (e) {}
  var gsap = window.gsap;
  var el = document.createElement("div");
  el.className = "lmo-loader";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<div class="lmo-loader__logo"></div>';
  document.body.appendChild(el);
  // Scrollen staat uit zolang het paneel er staat (CSS: html.lmo-scroll-slot).
  html.classList.add("lmo-scroll-slot");
  html.classList.remove("lmo-laden");
  var vrij = function () {
    html.classList.remove("lmo-scroll-slot");
    if (window.lmoLenis) window.lmoLenis.start();
  };

  var main = document.querySelector('[data-barba="container"]') || document.querySelector("main");
  var weg = false;
  var klaar = function () {
    if (weg) return;
    weg = true;
    el.classList.add("is-weg");
    if (reducedMotion || !gsap) { el.remove(); vrij(); return; }
    gsap.to(el, { yPercent: -100, duration: 1, ease: LMO.ease, onComplete: function () { el.remove(); vrij(); } });
    if (main) gsap.from(main, { y: "15vh", duration: 1, ease: LMO.ease, clearProps: "transform" });
  };
  if (reducedMotion || !window.lottie) { setTimeout(klaar, 150); return; }
  try {
    var anim = window.lottie.loadAnimation({
      container: el.firstChild, renderer: "svg", loop: false, autoplay: true,
      animationData: LMO_LOGO_LOTTIE,
      rendererSettings: { preserveAspectRatio: "xMidYMid meet" }
    });
    // Frame 112: alle letters getekend en gevuld; daarna (in het bestand)
    // vervaagt het logo, maar dan schuift het paneel al weg.
    anim.addEventListener("enterFrame", function (e) { if (e.currentTime >= 112) klaar(); });
    anim.addEventListener("data_failed", klaar);
  } catch (e) { klaar(); }
  setTimeout(klaar, 3500);
}

/* Nav-logo: bij hover tekent "LMO" zich opnieuw, met dezelfde Lottie als de
   loader maar donker. Het LMO-deel van de png wordt zolang weggeknipt; de
   kleine tekst rechts blijft staan. Op frame 112 is de Lottie gelijk aan de
   png en wisselen we stil terug. Alleen met muis en zonder 'minder beweging'.
   Plaatsing: de letters lopen in de png van x 0–394 en y 0–139 (van 720 ×
   146); in de Lottie van x 30–960,5 en y 30–358,8 (van 991 × 389). */
LMO.eenmalig(function navLogoTekenen() {
  var link = document.querySelector(".nav-logo-link");
  var img = link && link.querySelector(".nav-logo");
  if (!img || !window.lottie || reducedMotion) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  var DONKER = [0.024, 0.059, 0.02, 1]; // Groen/950 #060f05
  var data = JSON.parse(JSON.stringify(LMO_LOGO_LOTTIE), function (k, v) {
    if (Array.isArray(v) && v.length === 4 && v[0] === 1 && v[1] === 1 && v[2] === 1 && v[3] === 1) return DONKER;
    return v;
  });

  var wrap = document.createElement("span");
  wrap.className = "lmo-navlogo";
  img.parentNode.insertBefore(wrap, img);
  wrap.appendChild(img);
  var vak = document.createElement("span");
  vak.className = "lmo-navlogo__anim";
  vak.setAttribute("aria-hidden", "true");
  wrap.appendChild(vak);

  var anim = null, bezig = false, binnen = false;
  var terug = function () {
    bezig = false;
    if (binnen) return;
    wrap.classList.remove("is-tekenen");
    if (anim) anim.goToAndStop(0, true);
  };
  var teken = function () {
    if (bezig) return;
    if (!anim) {
      anim = window.lottie.loadAnimation({
        container: vak, renderer: "svg", loop: false, autoplay: false, animationData: data,
        rendererSettings: { preserveAspectRatio: "xMidYMid meet" }
      });
      anim.addEventListener("enterFrame", function (e) {
        // bezig eerst uit: goToAndStop vuurt zelf weer enterFrame, anders
        // roept dit zichzelf eindeloos aan en blijft de Lottie hangen.
        if (bezig && e.currentTime >= 112) { bezig = false; anim.goToAndStop(112, true); terug(); }
      });
    }
    bezig = true;
    wrap.classList.add("is-tekenen");
    anim.setSpeed(1.6);
    anim.goToAndPlay(0, true);
  };
  link.addEventListener("mouseenter", function () { binnen = true; teken(); });
  link.addEventListener("mouseleave", function () { binnen = false; if (!bezig) terug(); });
  link.addEventListener("focus", teken);
});

function lmoTransitieMarkup() {
  if (document.querySelector("[data-transition-wrap]")) return;
  var wrap = document.createElement("div");
  wrap.className = "transition";
  wrap.setAttribute("data-transition-wrap", "");
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML =
    '<div data-transition-panel class="transition__panel">' +
      '<span data-transition-label class="transition__label">' +
        '<span data-transition-label-text>Welkom</span>' +
      "</span>" +
    "</div>";
  document.body.appendChild(wrap);
}

function resetPage(container) {
  window.scrollTo(0, 0);
  if (window.lmoLenis) window.lmoLenis.scrollTo(0, { immediate: true, force: true });
  window.gsap.set(container, { clearProps: "position,top,left,right,transform" });
  if (window.lmoLenis) { window.lmoLenis.resize(); window.lmoLenis.start(); }
}

// -----------------------------------------
// PAGE TRANSITIONS (Osmo)
// -----------------------------------------

function runPageOnceAnimation(next) {
  const tl = gsap.timeline();

  tl.call(() => {
    resetPage(next);
  }, null, 0);

  return tl;
}

function runPageLeaveAnimation(current, next) {
  const transitionWrap = document.querySelector("[data-transition-wrap]");
  const transitionPanel = transitionWrap.querySelector("[data-transition-panel]");
  const transitionLabel = transitionWrap.querySelector("[data-transition-label]");
  const transitionLabelText = transitionWrap.querySelector("[data-transition-label-text]");

  let nextPageName = next.getAttribute("data-page-name")
  // Thema-template heeft vast "Thema" als naam: toon de naam van het thema zelf.
  if (nextPageName === "Thema") nextPageName = lmoPaginaNaam(next) || nextPageName;
  // Naar een gemeentepagina: het logo van de gemeente in plaats van de naam.
  const logo = lmoTransitieLogo(next);
  let tekens;
  if (logo) {
    transitionLabelText.textContent = "";
    const img = document.createElement("img");
    img.className = "transition__char transition__logo";
    img.alt = "";
    img.src = logo;
    transitionLabelText.appendChild(img);
    tekens = [img];
  } else {
    tekens = lmoZetLetters(transitionLabelText, nextPageName || lmoPaginaNaam(next) || "Hi there");
  }

  const tl = gsap.timeline({
    defaults: { ease: LMO.ease, duration: 0.6 },
    onComplete: () => { current.remove() }
  });

  if (reducedMotion) {
    // Immediate swap behavior if user prefers reduced motion
    return tl.set(current, { autoAlpha: 0 });
  }

  tl.set(transitionPanel, {
    autoAlpha: 1
  }, 0);

  tl.set(next,{
    autoAlpha: 0
  }, 0);

  tl.fromTo(transitionPanel,{
    yPercent: 0
  },{
    yPercent: -100,
    duration: 0.8,
  }, 0);

  tl.set(transitionLabel, { autoAlpha: 1 }, 0);

  // Letters komen één voor één omhoog zodra het paneel bijna dicht is.
  // Lange namen krijgen samen hooguit 0.4 s spreiding, zodat elke naam
  // even lang stilstaat voordat de pagina opent.
  tl.fromTo(tekens, {
    yPercent: 70,
    autoAlpha: 0
  },{
    yPercent: 0,
    autoAlpha: 1,
    duration: 0.55,
    ease: "power3.out",
    stagger: { each: 0.035, amount: Math.min(0.4, tekens.length * 0.035) }
  }, 0.4);

  tl.fromTo(current,{
    y: "0vh"
  },{
    y: "-15vh",
    duration: 0.8,
  }, 0);

  return tl;
}

function runPageEnterAnimation(next){
  const transitionWrap = document.querySelector("[data-transition-wrap]");
  const transitionPanel = transitionWrap.querySelector("[data-transition-panel]");
  const transitionLabel = transitionWrap.querySelector("[data-transition-label]");

  const tl = gsap.timeline({ defaults: { ease: LMO.ease, duration: 0.6 } });

  if (reducedMotion) {
    // Immediate swap behavior if user prefers reduced motion
    tl.set(next, { autoAlpha: 1 });
    tl.add("pageReady")
    tl.call(resetPage, [next], "pageReady");
    return new Promise(resolve => tl.call(resolve, null, "pageReady"));
  }

  // Pas openen als de naam ~0.4 s heeft stilgestaan (letters klaar op ~1.35 s).
  tl.add("startEnter", 1.75);

  tl.set(next, {
    autoAlpha: 1,
  }, "startEnter");

  tl.fromTo(transitionPanel, {
    yPercent: -100,
  },{
    yPercent: -200,
    duration: 1,
    overwrite: "auto",
    immediateRender: false
  }, "startEnter");

  tl.set(transitionPanel, {
    autoAlpha: 0
  }, ">");

  // De letters gaan mee omhoog met het paneel en vervagen.
  tl.to(transitionLabel.querySelectorAll(".transition__char"), {
    yPercent: -60,
    autoAlpha: 0,
    duration: 0.45,
    ease: "power2.in",
    stagger: { amount: 0.15 },
    overwrite: "auto"
  }, "startEnter-=0.05");
  tl.set(transitionLabel, { autoAlpha: 0 }, "startEnter+=0.55");

  tl.from(next, {
    y: "15vh",
    duration: 1,
  }, "startEnter");

  tl.add("pageReady");
  tl.call(resetPage, [next], "pageReady");

  return new Promise(resolve => {
    tl.call(resolve, null, "pageReady");
  });
}

// Kop opdelen in woorden voor de kop-animatie. Elementen in de kop (links,
// <em>, <br>) blijven staan; alleen tekst wordt per woord verpakt in
// .lmo-kop-woord (masker) > .lmo-kop-binnen (beweegt). Geeft de binnenkanten terug.
function lmoKopWoorden(kop) {
  kop.setAttribute("data-lmo-kop", "");
  var teksten = [];
  var loper = document.createTreeWalker(kop, NodeFilter.SHOW_TEXT);
  while (loper.nextNode()) teksten.push(loper.currentNode);
  var binnen = [];
  teksten.forEach(function (node) {
    var delen = node.nodeValue.split(/(\s+)/);
    if (delen.length === 1 && !delen[0]) return;
    var frag = document.createDocumentFragment();
    delen.forEach(function (deel) {
      if (!deel) return;
      if (/^\s+$/.test(deel)) { frag.appendChild(document.createTextNode(deel)); return; }
      var w = document.createElement("span");
      w.className = "lmo-kop-woord";
      var b = document.createElement("span");
      b.className = "lmo-kop-binnen";
      b.textContent = deel;
      w.appendChild(b);
      frag.appendChild(w);
      binnen.push(b);
    });
    node.parentNode.replaceChild(frag, node);
  });
  return binnen;
}

// Zet de naam in het label als losse letters (per woord gegroepeerd, zodat
// een lange naam alleen tussen woorden afbreekt). Geeft de letters terug.
function lmoZetLetters(el, tekst) {
  el.textContent = "";
  el.setAttribute("aria-label", tekst);
  var letters = [];
  tekst.split(" ").forEach(function (woord, i) {
    if (i) el.appendChild(document.createTextNode(" "));
    var w = document.createElement("span");
    w.className = "transition__word";
    w.setAttribute("aria-hidden", "true");
    Array.from(woord).forEach(function (ch) {
      var l = document.createElement("span");
      l.className = "transition__char";
      l.textContent = ch;
      w.appendChild(l);
      letters.push(l);
    });
    el.appendChild(w);
  });
  return letters;
}

// Logo van de gemeente op de volgende pagina (gemeente-template), of "".
function lmoTransitieLogo(container) {
  var img = container.querySelector('img[data-gemeente="hero-logo"]');
  if (!img || img.classList.contains("w-dyn-bind-empty")) return "";
  var src = img.getAttribute("src") || "";
  return /placeholder/i.test(src) ? "" : src;
}

// Fallback voor de naam als data-page-name ontbreekt (bijv. CMS-pagina's).
function lmoPaginaNaam(container) {
  var h1 = container.querySelector("h1");
  return h1 ? h1.textContent.trim() : "";
}

// Nav: actieve link (w--current, aria-current) volgt de nieuwe URL.
function lmoNavBijwerken() {
  var pad = location.pathname.replace(/\/$/, "") || "/";
  document.querySelectorAll(".nav a[href], .lmo-menu a[href], footer a[href]").forEach(function (a) {
    var url;
    try { url = new URL(a.href, location.href); } catch (e) { return; }
    if (url.origin !== location.origin || url.hash) return;
    var hier = (url.pathname.replace(/\/$/, "") || "/") === pad;
    a.classList.toggle("w--current", hier);
    if (hier) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
}

// Webflow-scripts (formulieren, links) opnieuw starten voor de nieuwe pagina.
function lmoWebflowOpnieuw(nextHtml) {
  try {
    var doc = new DOMParser().parseFromString(nextHtml, "text/html");
    var pagina = doc.documentElement.getAttribute("data-wf-page");
    if (pagina) document.documentElement.setAttribute("data-wf-page", pagina);
    var meta = doc.querySelector('meta[name="description"]');
    var hier = document.querySelector('meta[name="description"]');
    if (meta && hier) hier.setAttribute("content", meta.getAttribute("content"));
  } catch (e) {}
  var wf = window.Webflow;
  if (!wf) return;
  try {
    if (wf.destroy) wf.destroy();
    if (wf.ready) wf.ready();
    var ix2 = wf.require && wf.require("ix2");
    if (ix2 && ix2.init) ix2.init();
  } catch (e) { console.warn("[lmo] Webflow opnieuw starten mislukt", e); }
}

(function boot() {
  if (!window.gsap) {
    if (!boot.wacht) { boot.wacht = true; window.addEventListener("load", boot); }
    else console.warn("[lmo] GSAP niet geladen");
    return;
  }
  if (boot.klaar) return;
  boot.klaar = true;
  var gsap = window.gsap;
  if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);
  document.documentElement.classList.add("lmo-js");

  if (window.CustomEase) {
    gsap.registerPlugin(window.CustomEase);
    window.CustomEase.create("osmo", "0.625, 0.05, 0, 1");
    LMO.ease = "osmo";
  } else LMO.ease = "power3.inOut";

  var start = function () {
    LMO._veilig(lmoLoader);
    LMO._eenmalig.forEach(function (fn) { LMO._veilig(fn); });
    var huidigOpruim = LMO.startPagina(document);
    LMO._naWissel.forEach(function (fn) { LMO._veilig(fn); });

    var container = document.querySelector('[data-barba="container"]');
    if (!window.barba || !container) return;

    // Webflow kan geen attributen op <body> zetten; de wrapper zetten we hier.
    document.body.setAttribute("data-barba", "wrapper");
    lmoTransitieMarkup();
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    var opruimPer = new Map();
    opruimPer.set(container, huidigOpruim);

    window.barba.hooks.before(function () {
      if (LMO.sluitZoeken) LMO._veilig(LMO.sluitZoeken);
      if (LMO.sluitMenu) LMO._veilig(LMO.sluitMenu);
    });
    window.barba.hooks.beforeEnter(function (data) {
      // Bij de eerste pageload (once) is alles al gestart.
      if (!data.current || !data.current.container || opruimPer.has(data.next.container)) return;
      gsap.set(data.next.container, { position: "fixed", top: 0, left: 0, right: 0 });
      if (window.lmoLenis) window.lmoLenis.stop();
      opruimPer.set(data.next.container, LMO.startPagina(data.next.container));
    });
    window.barba.hooks.afterLeave(function (data) {
      var f = opruimPer.get(data.current.container);
      if (f) { f(); opruimPer.delete(data.current.container); }
    });
    window.barba.hooks.enter(function () { lmoNavBijwerken(); });
    window.barba.hooks.afterEnter(function (data) {
      if (!data.current || !data.current.container) return;  // eerste pageload
      lmoWebflowOpnieuw(data.next.html);
      LMO._naWissel.forEach(function (fn) { LMO._veilig(fn); });
      if (window.lmoLenis) { window.lmoLenis.resize(); window.lmoLenis.start(); }
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      // Toegankelijk: focus naar de nieuwe inhoud, zodat schermlezers en
      // toetsenbord bovenaan de nieuwe pagina beginnen.
      var main = data.next.container;
      if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
      main.focus({ preventScroll: true });
      // Link met #anker naar een andere pagina (zoals /#nieuwsbrief): na de
      // wissel naar het blok scrollen, met dezelfde ruimte boven als
      // scroll-padding-top (onder de zwevende nav).
      var hash = (data.next.url && data.next.url.hash) || "";
      if (!hash && data.trigger && data.trigger.getAttribute) {
        var h = data.trigger.getAttribute("href") || "";
        hash = h.indexOf("#") > -1 ? h.split("#")[1] : "";
      }
      var doel = hash ? document.getElementById(decodeURIComponent(hash.replace(/^#/, ""))) : null;
      if (doel) {
        if (location.hash !== "#" + doel.id) history.replaceState(history.state, "", location.pathname + location.search + "#" + doel.id);
        var ruimte = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        requestAnimationFrame(function () {
          if (window.lmoLenis) window.lmoLenis.scrollTo(doel, { offset: -ruimte, duration: 1.2, force: true });
          else window.scrollTo({ top: doel.getBoundingClientRect().top + window.scrollY - ruimte, behavior: "smooth" });
        });
      }
    });

    /* Vangnet voor terug/vooruit. Barba gaat hier niet altijd goed (een
       popstate tijdens een lopende overgang, verkeerde scrollpositie, een
       pagina uit de bfcache die half in een overgang stond). Daarom laden we
       bij terug/vooruit de pagina gewoon opnieuw en zetten we de
       scrollpositie terug die we per adres bijhouden. Een sprong binnen
       dezelfde pagina (alleen een #anker) laten we aan de browser. */
    var SCROLL = "lmoScroll:";
    var adres = function () { return location.pathname + location.search; };
    var sleutel = adres(), bewaren = true;
    var bewaar = function () {
      if (!bewaren) return;
      try { sessionStorage.setItem(SCROLL + sleutel, String(Math.round(window.scrollY))); } catch (e) {}
    };
    var gepland = false;
    window.addEventListener("scroll", function () {
      if (gepland) return;
      gepland = true;
      requestAnimationFrame(function () { gepland = false; bewaar(); });
    }, { passive: true });
    window.addEventListener("pagehide", bewaar);
    window.barba.hooks.before(function () { bewaar(); bewaren = false; });
    window.barba.hooks.after(function () { sleutel = adres(); bewaren = true; bewaar(); });
    var herlaad = function () {
      bewaren = false;
      try { sessionStorage.setItem("lmoTerug", "1"); } catch (e) {}
      location.reload();
    };
    // Vóór barba.init, zodat dit eerder draait dan Barba's eigen popstate.
    window.addEventListener("popstate", function (e) {
      if (adres() === sleutel) return;
      e.stopImmediatePropagation();
      herlaad();
    });
    window.addEventListener("pageshow", function (e) { if (e.persisted) herlaad(); });
    var terug = null;
    try { if (sessionStorage.getItem("lmoTerug")) { sessionStorage.removeItem("lmoTerug"); terug = parseInt(sessionStorage.getItem(SCROLL + sleutel), 10); } } catch (e) {}
    if (terug > 0) {
      var zetTerug = function () {
        window.scrollTo(0, terug);
        if (window.lmoLenis) window.lmoLenis.scrollTo(terug, { immediate: true, force: true });
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      };
      zetTerug();
      if (document.readyState !== "complete") window.addEventListener("load", function () { requestAnimationFrame(zetTerug); });
    }

    try {
      window.barba.init({
        debug: false,
        timeout: 7000,
        preventRunning: true,
        // Lukt het ophalen van een pagina niet, dan gewoon de link volgen.
        requestError: function (trigger, action, url) {
          if (action === "click" && url) { location.href = url; return false; }
        },
        prevent: function (o) {
          var el = o.el;
          return el.hasAttribute("data-barba-prevent") || el.hasAttribute("download") ||
            /\.(pdf|docx?|xlsx?|zip)(\?|$)/i.test(el.getAttribute("href") || "");
        },
        transitions: [
          {
            name: "default",
            sync: true,
            async once(data) {
              return runPageOnceAnimation(data.next.container);
            },
            async leave(data) {
              return runPageLeaveAnimation(data.current.container, data.next.container);
            },
            async enter(data) {
              return runPageEnterAnimation(data.next.container);
            }
          }
        ]
      });
      LMO.barbaActief = true;
    } catch (err) {
      console.warn("[lmo] Barba niet gestart; gewone paginaladingen", err);
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
