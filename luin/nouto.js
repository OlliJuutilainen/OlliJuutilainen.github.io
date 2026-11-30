/* Nouto (LuinNouto): Lukimeen-lisäosan leikkuri ilman lisäosaa. Sivu haetaan välityspalvelimen kautta (worker, reitti
   /api/nouto: vain luettelon tuntemat palvelimet), jäsennetään DOMParserilla ja leikataan samalla leike.js:llä kuin
   lisäosassa. Sivun omat skriptit eivät koskaan aja: DOMParserin asiakirjassa ei ole skriptejä eikä tapahtumia, eikä se lataa
   kuvia tai tyylejä. Leikkuri saa sijainniksi sivun osoitteen ja hakufunktioksi välityspalvelimen (sen omat haut, kuten
   alaviitesivut ja koottavan kirjan luvut, kulkevat samaa tietä). Tulos on sama olio kuin lisäosan ponnahdusikkunalle
   (koko, otsikko, sarja …), jonka Latomo latoo kuten lisäosan leikkeen.

   Leikkuri ei tiedä ajavansa ilman sivua: valintaa ei ole (getSelection null), eikä asiakirjalla ole asettelua
   (getBoundingClientRect antaa nollat: Encyclopedia.comin aihesivulta tulee ensimmäinen artikkeli). Kehyssivun kehyksiä ei
   haeta. */
(function () {
  'use strict';
  var VALITYS = 'https://tusinasaa-worker.ollijuutilainen.workers.dev/api/nouto';
  var POHJA = (document.currentScript && document.currentScript.src) || location.href;
  var KIRJASTOT = ['lisaosa/kirjastot/Readability.js', 'lisaosa/kirjastot/turndown.js', 'lisaosa/kirjastot/turndown-plugin-gfm.js'];
  var LEIKE = 'lisaosa/leike.js';
  var ladattu = null;

  var SYY = {
    not_listed: function () { return 'sivusto ei ole lukemiston luettelossa'; },
    upstream: function (j) { return j.status ? 'sivusto vastasi ' + j.status : 'sivustoon ei saatu yhteyttä'; },
    too_large: function () { return 'sivu on liian suuri'; },
    not_text: function () { return 'osoitteessa ei ole tekstiä'; },
    bad_url: function () { return 'osoite ei kelpaa'; },
    redirects: function () { return 'sivusto ohjasi liian monta kertaa'; },
    no_list: function () { return 'luettelo ei ole saatavilla'; }
  };
  function osoite(polku) { return new URL(polku, POHJA).href; }
  function skripti(u) {
    return new Promise(function (ok, ei) {
      var s = document.createElement('script');
      s.src = u; s.onload = ok; s.onerror = function () { ei(new Error('ei latautunut: ' + u)); };
      document.head.appendChild(s);
    });
  }
  // Kirjastot sivun globaaleiksi (Readability, TurndownService, turndownPluginGfm) ja leikkuri funktioksi, jonka parametrit
  // varjostavat sivun omat: document, location, window ja fetch. Leikkurin viimeinen lauseke on lupaus; return sen eteen.
  // Leikkuri muuttuu usein (uudet sovitteet), joten sitä ei pinnata ?v=:llä vaan se tarkistetaan palvelimelta joka kerta
  // (no-cache: muuttumaton tulee välimuistista).
  function lataa() {
    if (ladattu) return ladattu;
    ladattu = Promise.all(KIRJASTOT.map(function (k) { return skripti(osoite(k)); }))
      .then(function () { return fetch(osoite(LEIKE), { cache: 'no-cache' }); })
      .then(function (r) { if (!r.ok) throw new Error('leikkuri ei latautunut (' + r.status + ')'); return r.text(); })
      .then(function (src) {
        var i = src.indexOf('(async () => {');
        if (i < 0) throw new Error('leikkurin alku puuttuu');
        /* jshint evil: true */
        return new Function('document', 'location', 'window', 'fetch', 'DOMParser', 'Readability',
          src.slice(0, i) + 'return ' + src.slice(i) + '\n//# sourceURL=leike.js');
      });
    ladattu.catch(function () { ladattu = null; });
    return ladattu;
  }

  // Osoite rungossa eikä URL:ssa (ei jää pyyntölokeihin); text/plain ei tarvitse esikyselyä.
  function valityksella(u, signal) {
    return fetch(VALITYS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: u, signal: signal, cache: 'no-store' });
  }
  // Leikkurin haut: osoite sivun osoitteesta, vain GET, välityspalvelimen kautta. Vastaus on tavallinen Response.
  function haku(sivu) {
    return function (input, init) {
      var u;
      try { u = new URL(typeof input === 'string' ? input : input.url, sivu).href.split('#')[0]; }
      catch (e) { return Promise.reject(e); }
      if (init && init.method && init.method.toUpperCase() !== 'GET') return Promise.reject(new TypeError('nouto hakee vain GET-pyynnöin'));
      return valityksella(u, init && init.signal);
    };
  }

  // Merkistö: välityspalvelin antaa sivun tavuina ja alkuperäisen Content-Typen. Sen charset, muuten sivun meta ensimmäisestä
  // 2048 tavusta, muuten UTF-8 (kuten selain, joka päättelee sivun merkistön samoin).
  function pura(puskuri, tyyppi) {
    var b = new Uint8Array(puskuri), m = /charset\s*=\s*["']?([\w.:-]+)/i.exec(tyyppi || '');
    if (!m) {
      var alku = new TextDecoder('latin1').decode(b.subarray(0, 2048));
      m = /<meta[^>]+charset\s*=\s*["']?([\w.:-]+)/i.exec(alku);
    }
    var nimi = m ? m[1] : 'utf-8';
    try { return new TextDecoder(nimi).decode(b); } catch (e) { return new TextDecoder('utf-8').decode(b); }
  }
  // Suhteelliset osoitteet (a.href) sivun osoitteesta: DOMParserin asiakirjan osoite on tämän sivun (Latomon), lisäosassa
  // sivun itsensä. Sivun oma suhteellinen base ratkaistaan sivun osoitteesta kuten selaimessa.
  function pohjaksi(d, u) {
    var head = d.head || d.querySelector('head') || d.documentElement, base = d.querySelector('base[href]');
    if (base) base.setAttribute('href', new URL(base.getAttribute('href'), u).href);
    else if (head) {
      base = d.createElementNS(d.documentElement.namespaceURI || 'http://www.w3.org/1999/xhtml', 'base');
      base.setAttribute('href', u);
      head.insertBefore(base, head.firstChild);
    }
    return d;
  }
  function asiakirja(teksti, tyyppi, u) {
    var xml = /application\/xhtml\+xml/i.test(tyyppi || '');
    var d = new DOMParser().parseFromString(teksti, xml ? 'application/xhtml+xml' : 'text/html');
    if (xml && d.getElementsByTagName('parsererror').length) d = new DOMParser().parseFromString(teksti, 'text/html');
    return pohjaksi(d, u);
  }
  // Leikkurin DOMParser ja Readability: lisäosassa niiden asiakirjojen osoite on sivun, täällä Latomon. DOMParserin
  // HTML-asiakirja saa sivun osoitteen pohjaksi (alaviite- ja lukusivujen linkit). Readability poistaa kloonista base-elementin
  // ja lukee baseURI:n ja documentURI:n vasta lopuksi (suhteelliset linkit, #-linkit ennallaan, kun ne ovat samat), joten
  // ne asetetaan asiakirjan omiksi ominaisuuksiksi.
  function jasentimet(sivu) {
    function Jasennin() {}
    Jasennin.prototype.parseFromString = function (t, tyyppi) {
      var d = new DOMParser().parseFromString(t, tyyppi);
      return String(tyyppi).toLowerCase() === 'text/html' ? pohjaksi(d, sivu) : d;
    };
    function Lukija(doc, asetukset) {
      try {
        Object.defineProperty(doc, 'baseURI', { value: sivu, configurable: true });
        Object.defineProperty(doc, 'documentURI', { value: sivu, configurable: true });
      } catch (e) { /* ennallaan */ }
      return new window.Readability(doc, asetukset);
    }
    return { DOMParser: Jasennin, Readability: Lukija };
  }

  // Hakee sivun ja leikkaa sen. Palauttaa leikkurin tuloksen; virhe kertoo syyn (http-tila, ei tuettu, verkko).
  function leikkaa(u, asetukset) {
    var a = asetukset || {};
    var ohi = window.AbortController ? new AbortController() : null, ajastin = ohi && setTimeout(function () { ohi.abort(); }, a.aikaraja || 30000);
    return Promise.all([
      lataa(),
      valityksella(u, ohi ? ohi.signal : undefined).then(function (r) {
        if (!r.ok) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            var e = new Error(SYY[j.error] ? SYY[j.error](j) : 'välityspalvelin vastasi ' + r.status);
            e.tila = j.error === 'upstream' ? j.status : r.status; e.syy = j.error || ''; throw e;
          });
        }
        var lopullinen = r.headers.get('X-Luin-Osoite') || u, tyyppi = r.headers.get('Content-Type') || '';
        return r.arrayBuffer().then(function (b) { return { u: lopullinen, tyyppi: tyyppi, teksti: pura(b, tyyppi) }; });
      })
    ]).then(function (r) {
      clearTimeout(ajastin);
      var leikkuri = r[0], s = r[1], sijainti = new URL(s.u), d = asiakirja(s.teksti, s.tyyppi, s.u);
      // #-osa ei kulje palvelimelle, mutta osa sovitteista lukee sen (HUDOC, Henry Parlands Skrifter); selain pitää sen
      // uudelleenohjauksessa samoin.
      var risu = /#.*$/.exec(u);
      if (risu && !sijainti.hash) sijainti.hash = risu[0];
      var ikkuna = { getSelection: function () { return null; } }, j = jasentimet(sijainti.href);
      return leikkuri(d, sijainti, ikkuna, haku(s.u), j.DOMParser, j.Readability);
    }, function (e) {
      clearTimeout(ajastin);
      if (e && e.name === 'AbortError') { var x = new Error('sivusto ei vastannut'); x.tila = 0; throw x; }
      throw e;
    });
  }

  window.LuinNouto = { leikkaa: leikkaa, VALITYS: VALITYS, _asiakirja: asiakirja, _pura: pura };
})();
