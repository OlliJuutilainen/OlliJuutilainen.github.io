/* LuinDocx: Word-tiedosto (.docx, .dotx) Markdowniksi Latomon tekstikenttään. Ladataan vasta, kun Latomoon valitaan tai
   pudotetaan Word-tiedosto.

   mammoth.js lukee tiedoston (otsikko- ja lainaustyylit, Wordin luettelot sisäkkäisyyksineen, alaviitteet, taulukot, linkit,
   lihavointi ja kursiivi), ja Turndown kirjoittaa Markdownin samoin asetuksin kuin leikkuri. Itse tehdään vain se, mitä
   mammoth ei tee:
   - Nimiö: Title-tyyli tai ensimmäinen kappale, joka on asiakirjan ainoa otsikko tasollaan, on #-otsikko. Sitä heti seuraava
     keskitetty kappale (tai Subtitle-tyyli) on kursiivinen alaotsikko. Nimiön ja ensimmäisen väliotsikon väliset lyhyet
     kappaleet (kansilehden tiedot) ovat tietorivejä: tyhjän kappaleen erottamat ryhmät omiksi \-rivikappaleikseen, ja
     kaksoispisteeseen päättyvä rivi (Laatija:) liittyy seuraavaan.
   - Wordin numeroimat otsikot (numerointi otsikkotyylissä) saavat numeronsa tekstiin: 1., 1.1, 1.1.1 kuten Luinin teksteissä.
   - Käsin muotoillut otsikot, kun otsikkotyylejä ei ole käytetty: kokonaan lihavoitu lyhyt kappale ilman loppupistettä.
     Järeys fonttikoosta (suurempi ylemmäs), saman koon numeroitu (1. Johdanto) numerottoman yläpuolelle, ja otsikko, jota
     heti seuraa samanlainen otsikko, on niiden yläotsikko. Otsikko on lähimmän edeltävän järeämmän otsikon alla (taso ei
     hyppää yli). Luinissa on neljä otsikkotasoa.
   - Käsin kirjoitettu luettelo (peräkkäiset kappaleet 1., 2., 3. tai -, •) luetteloksi.
   - Sisällysluettelo pois (Wordin TOC-tyylit), kuvat pois (Luin ei näytä kuvia), alaviitteet [^n]-muotoon, taulukon solujen
     kappaleet riville ja ensimmäinen rivi otsikkoriviksi; yhden sarakkeen taulukko (tekstilaatikko) kappaleiksi.
   Kaavat (OMML) ja tekstilaatikot jäävät pois; mammoth ei lue niitä. Vanhaa .doc-muotoa ei voi lukea. */
(function () {
  'use strict';
  var POHJA = (document.currentScript && document.currentScript.src) || location.href;
  var MAMMOTH = 'mammoth-1.13.0.browser.min.js';
  var TURNDOWN = ['../lisaosa/kirjastot/turndown.js', '../lisaosa/kirjastot/turndown-plugin-gfm.js'];
  var TASOJA = 4;
  var ladattu = null;

  function skripti(polku) {
    return new Promise(function (ok, ei) {
      var s = document.createElement('script');
      s.src = new URL(polku, POHJA).href; s.onload = ok;
      s.onerror = function () { s.remove(); ei(new Error('ei latautunut: ' + polku)); };
      document.head.appendChild(s);
    });
  }
  function lataa() {
    if (ladattu) return ladattu;
    var t = window.TurndownService && window.turndownPluginGfm ? [] : TURNDOWN;
    ladattu = Promise.all([MAMMOTH].concat(t).map(function (p) { return window.mammoth && p === MAMMOTH ? null : skripti(p); }));
    ladattu.catch(function () { ladattu = null; });
    return ladattu;
  }

  // --- mammothin asiakirjapuu ---

  function teksti(x) {
    if (x.type === 'text') return x.value;
    if (x.type === 'tab') return '\t';
    return (x.children || []).map(teksti).join('');
  }
  function ajot(x, acc) {
    acc = acc || [];
    if (x.type === 'run') acc.push(x);
    else (x.children || []).forEach(function (c) { ajot(c, acc); });
    return acc;
  }
  // Kappaleet järjestyksessä; taulukon sisällä olevat merkitään (niistä ei tehdä otsikoita eikä tietorivejä).
  function kappaleet(x, taulukossa, acc) {
    acc = acc || [];
    if (x.type === 'paragraph') { x.luinTaulukossa = !!taulukossa; acc.push(x); return acc; }
    (x.children || []).forEach(function (c) { kappaleet(c, taulukossa || x.type === 'table', acc); });
    return acc;
  }
  function karsi(x) {
    if (x.children) x.children = x.children.filter(function (c) { return !c.luinPois; }).map(karsi);
    return x;
  }
  var RE_NUMEROITU = /^(?:\d+\.(?:\d+\.?)*|[IVXLC]+\.)\s/;
  var RE_SISALLYS = /^toc(?:\s*\d+|\s+heading)?$/i;
  var RE_LAINAUS = /quote|citation|lainaus|block text|sitaatti/i;
  var RE_KUVATEKSTI = /caption|kuvateksti|otsikko.*(taulukko|kuva)/i;

  function muokkaa(d, tila) {
    var kaikki = kappaleet(d), ps = [];
    kaikki.forEach(function (p) {
      var nimi = p.styleName || '';
      if (RE_SISALLYS.test(nimi)) { p.luinPois = true; return; }
      p.luinTeksti = teksti(p).replace(/\s+/g, ' ').trim();
      if (p.luinTaulukossa) {
        // Taulukon otsikkotyylit tavallisiksi kappaleiksi; solun teksti kootaan riville myöhemmin.
        if (/^(heading|title|subtitle)\b/i.test(nimi)) p.styleName = 'LUIN-P';
        return;
      }
      ps.push(p);
    });
    var ei = function (p) { return p.luinTeksti; };
    var sisalto = ps.filter(ei);

    // Tyylitellyt otsikot.
    var tasoOf = function (p) { var m = /^heading\s*(\d)$/i.exec(p.styleName || ''); return m ? +m[1] : 0; };
    var otsikot = sisalto.filter(function (p) { return tasoOf(p); });
    var nimio = sisalto.filter(function (p) { return /^title\b/i.test(p.styleName || ''); })[0] || null;
    var alaots = sisalto.filter(function (p) { return /^subtitle\b/i.test(p.styleName || ''); })[0] || null;
    var siirto = 1;
    if (!nimio && otsikot.length && sisalto[0] === otsikot[0]) {
      var t0 = tasoOf(otsikot[0]);
      if (otsikot.every(function (p) { return p === otsikot[0] || tasoOf(p) > t0; })) { nimio = otsikot[0]; siirto = 1 - t0 + 1; }
    }

    // Käsin muotoillut otsikot vain, jos tyylejä ei ole käytetty.
    var kasin = [];
    if (otsikot.filter(function (p) { return p !== nimio; }).length < 2) {
      sisalto.forEach(function (p, i) {
        if (p === nimio || p === alaots || p.numbering || tasoOf(p) || RE_LAINAUS.test(p.styleName || '')) return;
        var t = p.luinTeksti, a = ajot(p).filter(function (r) { return teksti(r).trim(); });
        if (!a.length || t.length > 120 || /[.:;,]$/.test(t) || !a.every(function (r) { return r.isBold; })) return;
        var koko = Math.max.apply(null, a.map(function (r) { return r.fontSize || 0; }));
        kasin.push({ p: p, i: i, laji: koko * 2 + (RE_NUMEROITU.test(t) ? 1 : 0), koko: koko });
      });
      if (!nimio && kasin.length && kasin[0].i === 0) {
        var k0 = kasin[0];
        if (kasin.every(function (h) { return h === k0 || h.koko < k0.koko; })) { nimio = k0.p; kasin.shift(); }
      }
      alaots = alaotsikko(sisalto, nimio, alaots, tasoOf);
      kasin = kasin.filter(function (h) { return h.p !== alaots; });
      // Otsikko, jota heti seuraa samanlainen otsikko, on niiden yläotsikko. Taso pinosta: otsikko on lähimmän edeltävän
      // järeämmän otsikon alla, joten taso ei hyppää yli (numeroidun luvun alla numeroton on seuraava taso).
      kasin.forEach(function (h, j) { var s = kasin[j + 1]; if (s && s.i === h.i + 1 && s.laji === h.laji) h.laji += 0.5; });
      var pino = [];
      kasin.forEach(function (h) {
        while (pino.length && pino[pino.length - 1].laji <= h.laji) pino.pop();
        h.taso = pino.length ? pino[pino.length - 1].taso + 1 : 2;
        pino.push(h);
        h.p.styleName = 'LUIN-H' + Math.min(h.taso, TASOJA);
      });
    }
    if (nimio) nimio.styleName = 'LUIN-H1';

    alaots = alaotsikko(sisalto, nimio, alaots, tasoOf);
    if (alaots) alaots.styleName = 'LUIN-ALA';

    // Tyyliotsikoiden tasot ja Wordin numerointi.
    var laskurit = [];
    otsikot.forEach(function (p) {
      if (p === nimio) return;
      var taso = Math.min(Math.max(tasoOf(p) + siirto, 2), TASOJA);
      p.styleName = 'LUIN-H' + taso;
      var n = p.numbering;
      if (n && n.isOrdered) {
        var lvl = +n.level || 0;
        laskurit.length = lvl + 1;
        for (var j = 0; j < lvl; j++) laskurit[j] = laskurit[j] || 1;
        laskurit[lvl] = (laskurit[lvl] || 0) + 1;
        tila.numerot.push(lvl ? laskurit.join('.') : laskurit[0] + '.');
      } else tila.numerot.push('');
    });
    if (!otsikot.length || otsikot.length === 1 && otsikot[0] === nimio) tila.numerot = [];

    // Kansilehden tiedot: nimiötä edeltävät lyhyet kappaleet ja sen jälkeiset ensimmäiseen väliotsikkoon tai pitkään
    // kappaleeseen asti (tiivistelmä alkaa).
    if (nimio) {
      var ni = ps.indexOf(nimio), ryhma = true;
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        if (p === nimio || p === alaots) continue;
        var pitka = p.luinTeksti.length > 100 || p.numbering;
        if (i > ni && (/^LUIN-H[2-9]$/.test(p.styleName || '') || pitka)) break;
        if (!p.luinTeksti || pitka || /^LUIN-H/.test(p.styleName || '')) { ryhma = true; continue; }
        p.styleName = ryhma ? 'LUIN-TIETO-ALKU' : 'LUIN-TIETO';
        ryhma = false;
      }
    }
    ps.forEach(function (p) {
      if (/^LUIN-/.test(p.styleName || '')) return;
      if (RE_KUVATEKSTI.test(p.styleName || '')) p.styleName = 'LUIN-KT';
      else if (RE_LAINAUS.test(p.styleName || '')) p.styleName = 'LUIN-LAINAUS';
    });
    return karsi(d);
  }

  // Alaotsikko: Subtitle-tyyli tai nimiötä heti seuraava keskitetty kappale.
  function alaotsikko(sisalto, nimio, alaots, tasoOf) {
    if (alaots || !nimio) return alaots;
    var s1 = sisalto[sisalto.indexOf(nimio) + 1];
    return s1 && s1.alignment === 'center' && !tasoOf(s1) && s1.luinTeksti.length <= 200 ? s1 : null;
  }

  var TYYLIT = [
    "p[style-name='LUIN-H1'] => h1:fresh", "p[style-name='LUIN-H2'] => h2:fresh", "p[style-name='LUIN-H3'] => h3:fresh",
    "p[style-name='LUIN-H4'] => h4:fresh", "p[style-name='LUIN-ALA'] => p.luin-ala:fresh",
    "p[style-name='LUIN-TIETO-ALKU'] => p.luin-tieto.alku:fresh", "p[style-name='LUIN-TIETO'] => p.luin-tieto:fresh",
    "p[style-name='LUIN-LAINAUS'] => blockquote > p:fresh", "p[style-name='LUIN-KT'] => p.luin-kt:fresh",
    "p[style-name='LUIN-P'] => p:fresh"
  ];

  // --- HTML ---

  function pura(el) { while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el); el.remove(); }
  function siivoa(doc, tila) {
    var b = doc.body;
    // Kuva pois (Luin ei näytä kuvia); omalla rivillään oleva kuva jättää Luinin huomautuksen (md.js:n RE_HUOM: lähte-sana).
    doc.querySelectorAll('img').forEach(function (x) {
      var p = x.closest('p'), alt = (x.getAttribute('alt') || '').replace(/[\[\]\\]/g, '').replace(/\s+/g, ' ').trim();
      if (p && !p.textContent.trim() && !p.querySelectorAll('img')[1] && !x.closest('table')) x.replaceWith('[Kuva on lähteessä' + (alt ? ': ' + alt.replace(/\.$/, '') : '') + '.]');
      else x.remove();
    });
    // Kuvateksti kokonaan kursiiviksi (md.js:n kuvateksti(): *Taulukko 1. …*).
    doc.querySelectorAll('p.luin-kt').forEach(function (p) {
      p.querySelectorAll('strong, b, em, i').forEach(pura);
      if (!p.textContent.trim()) { p.remove(); return; }
      var em = doc.createElement('em'); while (p.firstChild) em.appendChild(p.firstChild); p.appendChild(em);
    });
    doc.querySelectorAll('a[href^="#"]').forEach(function (a) {
      if (!/^#(foot|end)note-/.test(a.getAttribute('href'))) pura(a);
    });
    doc.querySelectorAll('a[id]:not([href])').forEach(function (a) { pura(a); });
    // Otsikot: lihavointi pois, Wordin numero eteen.
    var h = b.querySelectorAll('h2, h3, h4');
    if (tila.numerot.length === h.length) h.forEach(function (x, i) { if (tila.numerot[i]) x.insertBefore(doc.createTextNode(tila.numerot[i] + ' '), x.firstChild); });
    b.querySelectorAll('h1, h2, h3, h4').forEach(function (x) { x.querySelectorAll('strong, b').forEach(pura); });
    // Nimiö ja alaotsikko alkuun, kansilehden tiedot niiden perään ryhmittäin.
    var h1 = b.querySelector('h1'), ala = b.querySelector('p.luin-ala');
    if (ala) { ala.querySelectorAll('strong, b, em, i').forEach(pura); var em = doc.createElement('em'); while (ala.firstChild) em.appendChild(ala.firstChild); ala.appendChild(em); }
    var tiedot = Array.prototype.slice.call(b.querySelectorAll('p.luin-tieto')), ryhmat = [];
    tiedot.forEach(function (p) { if (p.classList.contains('alku') || !ryhmat.length) ryhmat.push([]); ryhmat[ryhmat.length - 1].push(p); });
    var ankkuri = ala || h1;
    if (h1 && h1 !== b.firstElementChild) b.insertBefore(h1, b.firstChild);
    if (ala && h1) h1.after(ala);
    ryhmat.forEach(function (r) {
      var uusi = doc.createElement('p'), rivit = [];
      r.forEach(function (p) {
        var ed = rivit[rivit.length - 1];
        if (ed && /:$/.test(ed.textContent.trim()) && p.textContent.indexOf(':') < 0) { ed.appendChild(doc.createTextNode(' ')); while (p.firstChild) ed.appendChild(p.firstChild); }
        else { var s = doc.createElement('span'); while (p.firstChild) s.appendChild(p.firstChild); rivit.push(s); }
        p.remove();
      });
      rivit.forEach(function (s, i) { if (i) uusi.appendChild(doc.createElement('br')); uusi.appendChild(s); });
      if (ankkuri) { ankkuri.after(uusi); ankkuri = uusi; } else b.insertBefore(uusi, b.firstChild);
    });
    // Alaviitteet.
    var viitteet = [];
    doc.querySelectorAll('li[id^="footnote-"], li[id^="endnote-"]').forEach(function (li) {
      li.querySelectorAll('a[href^="#footnote-ref"], a[href^="#endnote-ref"]').forEach(function (a) { a.remove(); });
      viitteet.push({ id: li.id, li: li });
      var ol = li.parentNode; li.remove(); if (ol && !ol.children.length) ol.remove();
    });
    doc.querySelectorAll('a[href^="#footnote-"], a[href^="#endnote-"]').forEach(function (a) {
      var n = viitteet.map(function (v) { return '#' + v.id; }).indexOf(a.getAttribute('href')) + 1, sup = a.closest('sup') || a;
      // Viitemerkin ajo voi olla yläindeksi itsekin: sisäkkäiset sup-elementit pois kerralla.
      while (sup.parentNode.tagName === 'SUP' && sup.parentNode.childNodes.length === 1) sup = sup.parentNode;
      sup.replaceWith(n ? '' + n + '' : '');
    });
    // Taulukot: solun kappaleet ja otsikot riville; yhden sarakkeen taulukko kappaleiksi; ensimmäinen rivi otsikkoriviksi.
    doc.querySelectorAll('table').forEach(function (t) {
      var rivit = t.querySelectorAll('tr');
      if (Array.prototype.every.call(rivit, function (r) { return r.children.length === 1; })) {
        rivit.forEach(function (r) { while (r.firstElementChild.firstChild) t.before(r.firstElementChild.firstChild); });
        t.remove(); return;
      }
      t.querySelectorAll('td, th').forEach(function (c) {
        c.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li').forEach(function (x, i, kaikki) {
          if (i < kaikki.length - 1) x.appendChild(doc.createTextNode(x.tagName === 'LI' ? '; ' : ' '));
        });
        c.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(function (x) { x.querySelectorAll('strong, b').forEach(pura); });
        c.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, ul, ol').forEach(pura);
      });
      if (!t.querySelector('th') && rivit[0]) {
        Array.prototype.slice.call(rivit[0].children).forEach(function (c) {
          var th = doc.createElement('th'); while (c.firstChild) th.appendChild(c.firstChild); c.replaceWith(th);
        });
      }
      // Otsikkorivi on lihava jo sellaisenaan; Wordin lihavointi siinä toistaisi sen.
      t.querySelectorAll('th strong, th b').forEach(pura);
    });
    return viitteet;
  }

  function turndown() {
    var td = new TurndownService({ headingStyle: 'atx', hr: '___', bulletListMarker: '-', codeBlockStyle: 'fenced',
      fence: '```', emDelimiter: '*', strongDelimiter: '**', br: '\\' });
    td.use(window.turndownPluginGfm.gfm);
    td.escape = function (s) { return TurndownService.prototype.escape.call(td, s).replace(/<(?=[A-Za-z/!?])/g, '\\<'); };
    td.addRule('taulukonSolu', {
      filter: ['th', 'td'],
      replacement: function (s, n) {
        var i = Array.prototype.indexOf.call(n.parentNode.childNodes, n);
        return (i === 0 ? '| ' : ' ') + s.replace(/\s*\\?\n+\s*/g, ' ').replace(/\\\|/g, '\u0000').replace(/\|/g, '\\|').replace(/\u0000/g, '\\|').trim() + ' |';
      }
    });
    td.addRule('ylaAla', {
      filter: ['sup', 'sub'],
      replacement: function (s, n) { s = s.trim(); return !s || /\s/.test(s) ? s : (n.nodeName === 'SUP' ? '^' : '~') + s + (n.nodeName === 'SUP' ? '^' : '~'); }
    });
    return td;
  }

  // Käsin kirjoitettu luettelo: vähintään kaksi peräkkäistä kappaletta, joiden numerot jatkuvat tai merkki on sama.
  function kasinLuettelot(md) {
    var kappaleet = md.split(/\n{2,}/), ulos = [], i = 0;
    var nro = function (k) { var m = /^(\d+)\\?\.\s+(?!\s)/.exec(k); return m && k.indexOf('\n') < 0 ? +m[1] : null; };
    var merkki = function (k) { var m = /^(\\-|\\\*|\\\+|[•▪◦–])\s+(?!\s)/.exec(k); return m && k.indexOf('\n') < 0 ? m[1] : null; };
    while (i < kappaleet.length) {
      var j = i + 1, n0 = nro(kappaleet[i]), m0 = merkki(kappaleet[i]);
      if (n0 != null) while (j < kappaleet.length && nro(kappaleet[j]) === n0 + (j - i)) j++;
      else if (m0) while (j < kappaleet.length && merkki(kappaleet[j]) === m0) j++;
      if (j - i >= 2) {
        ulos.push(kappaleet.slice(i, j).map(function (k) {
          return n0 != null ? k.replace(/^(\d+)\\?\.\s+/, '$1. ') : k.replace(/^\S+\s+/, '- ');
        }).join('\n'));
        i = j;
      } else ulos.push(kappaleet[i++]);
    }
    return ulos.join('\n\n');
  }

  function muunna(puskuri) {
    return lataa().then(function () {
      var tila = { numerot: [] };
      return mammoth.convertToHtml({ arrayBuffer: puskuri }, {
        styleMap: TYYLIT,
        transformDocument: function (d) { return muokkaa(d, tila); },
        convertImage: mammoth.images.imgElement(function () { return Promise.resolve({ src: '' }); })
      }).then(function (r) {
        var doc = new DOMParser().parseFromString('<!doctype html><body>' + r.value + '</body>', 'text/html');
        var viitteet = siivoa(doc, tila), td = turndown();
        var md = td.turndown(doc.body.innerHTML)
          .replace(/^(#{1,6} \d+(?:\.\d+)*)\\\./gm, '$1.')
          .replace(/(\d+)/g, '[^$1]');
        md = kasinLuettelot(md);
        if (viitteet.length) {
          md += '\n\n' + viitteet.map(function (v, i) {
            return '[^' + (i + 1) + ']: ' + td.turndown(v.li.innerHTML).replace(/\s*\n+\s*/g, ' ').replace(/(\d+)/g, '[^$1]').trim();
          }).join('\n');
        }
        return md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
      });
    });
  }

  window.LuinDocx = { muunna: muunna };
})();
