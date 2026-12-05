/* Valintalaatikko (LuinValinnat): Lukimeen-lisäosan ikkunan valinnat noudossa (käyttäjän päätös: laatikko aukeaa myös
   lukemiston otsikkohausta ja Latomon Verkkosivulta-kentästä, kuten lisäosassa). Sovite kertoo tuloksessa tarjolla olevat
   valinnat (ps: Perseuksen kielet ja kirjat, Raamatun kirjat ja ryhmät; tv: Uuden testamentin teksti ja rinnakkaisteksti; lajit:
   alaviitteiden lajit), ja laatikko piirtää niistä samat valitsimet kuin lisäosan ponnahdus.js. Muutos ajaa leikkurin uudelleen
   (isäntä antaa aja-funktion: LuinNouto.leikkaa valinnoin). Logiikka on ponnahdus.js:n kopio (lisäosa ei lataa sivuston
   tiedostoja): muuta yhdessä. Muisti on tämän selaimen localStoragessa (luin-valinnat: Perseuksen kieli, tekstit sivustoittain,
   pois jätetyt lajit), kuten lisäosan storage.local. */
(function () {
  'use strict';
  var MUISTI = 'luin-valinnat';
  // Sama raja kuin ponnahdus.js:n PS_ISO.
  var PS_ISO = 60000;
  var SAL = '<span class="lv-sal"><input type="%T"><svg viewBox="0 0 8 11" aria-hidden="true"><path class="sal-ulko" d="M4 .9L7.2 5.5L4 10.1L.8 5.5Z"/>' +
    '<path class="sal-sisa" d="M4 3.2L5.6 5.5L4 7.8L2.4 5.5Z"/></svg></span>';
  var CSS = [
    '.lv [hidden] { display: none !important; }',
    '.lv-osa { margin: 0 0 12px; padding: 8px 10px 4px; border: 1px solid var(--viiva); }',
    '.lv fieldset { border: 0; margin: 0 0 8px; padding: 0; min-width: 0; }',
    '.lv legend { padding: 0; }',
    '.lv-nimi { display: block; font-size: .76rem; letter-spacing: .08em; text-transform: uppercase; color: var(--harmaa); margin: 0 0 2px; }',
    '.lv label { display: flex; gap: 8px; align-items: center; margin: 0; min-height: 30px; font-size: .86rem; cursor: pointer; }',
    '.lv-sal { position: relative; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 22px; color: var(--harmaa); }',
    '.lv-sal input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }',
    '.lv-sal svg { width: 10px; height: 13.8px; overflow: visible; }',
    '.lv-sal .sal-ulko { fill: none; stroke: currentColor; stroke-width: .9; }',
    '.lv-sal .sal-sisa { fill: none; }',
    '.lv-sal:has(input:checked) { color: var(--muste); }',
    '.lv-sal input:checked + svg .sal-sisa { fill: currentColor; }',
    '.lv-sal input:focus-visible + svg { outline: 2px solid var(--ruoste); outline-offset: 3px; }',
    '.lv-kirjat { display: flex; flex-wrap: wrap; gap: 5px; margin: 4px 0 6px; }',
    '.lv-kirjat button { font: inherit; background: none; cursor: pointer; min-width: 34px; min-height: 34px; padding: 0 6px; font-size: .86rem;',
    '  border: 1px solid var(--viiva); color: var(--harmaa); }',
    '.lv-kirjat button[aria-pressed="true"] { background: var(--muste); border-color: var(--muste); color: var(--paperi); }',
    '.lv-kirjat button.kaikki { padding: 0 10px; }',
    '.lv-ryhmat { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); column-gap: 10px; margin: 2px 0 0; }',
    '.lv-ryhmat label.oma { grid-column: 1 / -1; }',
    '.lv-huomio { font-size: .8rem; font-style: italic; line-height: 1.4; color: var(--harmaa); margin: 2px 0 6px; }',
    '.lv-huomio:empty { display: none; }',
    '.lv-sis { padding-left: 26px; }',
    '.lv-maara { color: var(--harmaa); font-size: .76rem; margin-left: .3em; white-space: nowrap; }',
    '.lv-tv { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); column-gap: 10px; margin: 2px 0 0; }',
    '.lv-variantit { margin: 0 0 6px; }'
  ].join('\n');
  var RAKENNE =
    '<div class="lv-osa lv-ps" hidden>' +
      '<fieldset class="lv-kielet"><legend class="lv-nimi">Kielet</legend>' +
        '<label>' + SAL.replace('%T', 'radio" value="molemmat') + ' <span class="lv-molemmat"></span></label>' +
        '<label>' + SAL.replace('%T', 'radio" value="alku') + ' <span class="lv-alku"></span></label>' +
        '<label>' + SAL.replace('%T', 'radio" value="kaannos') + ' <span>englanninkielinen käännös</span></label></fieldset>' +
      '<fieldset class="lv-ryhmat-osa"><legend class="lv-nimi">Poimitaan</legend><div class="lv-ryhmat"></div></fieldset>' +
      '<fieldset class="lv-kirjat-osa"><legend class="lv-nimi">Kirjat</legend><div class="lv-kirjat"></div>' +
        '<div class="lv-laajuus">' +
          '<label>' + SAL.replace('%T', 'radio" value="yhteen') + ' yhdeksi tekstiksi</label>' +
          '<label>' + SAL.replace('%T', 'radio" value="erikseen') + ' kukin omaksi tekstikseen</label></div></fieldset>' +
      '<p class="lv-huomio"></p></div>' +
    '<div class="lv-osa lv-tvosa" hidden>' +
      '<fieldset><legend class="lv-nimi">Teksti</legend><div class="lv-tv lv-tekstit"></div></fieldset>' +
      '<fieldset><legend class="lv-nimi">Rinnalla</legend><div class="lv-tv lv-rinnalla"></div></fieldset>' +
      '<label class="lv-variantit">' + SAL.replace('%T', 'checkbox') + ' tekstivariantit alaviitteinä</label></div>' +
    '<div class="lv-osa lv-lj" hidden><fieldset><legend class="lv-nimi">Alaviitteet</legend><div class="lv-lajit"></div></fieldset></div>';

  function lueMuisti() { try { return JSON.parse(localStorage.getItem(MUISTI)) || {}; } catch (e) { return {}; } }
  function kirjoita(muutos) {
    var m = lueMuisti();
    Object.keys(muutos).forEach(function (k) { m[k] = muutos[k]; });
    try { localStorage.setItem(MUISTI, JSON.stringify(m)); } catch (e) { /* muisti täynnä: valinta vain tälle kerralle */ }
  }
  function tyyli() {
    if (document.getElementById('lv-tyyli')) return;
    var s = document.createElement('style');
    s.id = 'lv-tyyli'; s.textContent = CSS;
    document.head.appendChild(s);
  }
  function onValintoja(r) { return !!(r && (r.ps || r.tv || r.lajit)); }
  // Ensimmäisen ajon valinnat muistista kuten lisäosan ikkunan aloita(): Perseuksen kieli, tekstit ja lajit.
  function alku() {
    var m = lueMuisti();
    return { ps: m.psKielet ? { kielet: m.psKielet } : null, lajit: m.lajit || {}, tv: m.tv || {} };
  }
  // Valintarivi (salmiakki ja teksti).
  function rivi(tyyppi, nimi, arvo, teksti) {
    var t = document.createElement('template');
    t.innerHTML = '<label>' + SAL.replace('%T', tyyppi) + ' <span></span></label>';
    var l = t.content.firstElementChild, i = l.querySelector('input');
    if (nimi) i.name = nimi;
    if (arvo !== undefined) i.value = arvo;
    l.lastElementChild.textContent = teksti;
    return l;
  }
  var laskuri = 0;

  /* juuri: laatikon elementti. o.aja(valinnat) → lupaus uudesta tuloksesta (tai null), valinnat: { ps, lajit, tv } kuten
     ponnahdus.js:n ajaKerran(). o.tila(kesken, tyhja): isäntä päivittää nappinsa (kesken: poimitaan; tyhja: ei kirjaa
     valittuna). o.tulos(leike): uusi tulos valintojen mukaan. Palauttaa { aseta(leike), valinnat() }. */
  function luo(juuri, o) {
    tyyli();
    var n = ++laskuri, $ = function (s) { return juuri.querySelector(s); };
    juuri.classList.add('lv');
    juuri.innerHTML = RAKENNE;
    // Radioryhmien nimet laatikkokohtaisiksi (Latomossa voi olla kaksi laatikkoa).
    juuri.querySelectorAll('.lv-kielet input').forEach(function (i) { i.name = 'lv-kielet-' + n; });
    juuri.querySelectorAll('.lv-laajuus input').forEach(function (i) { i.name = 'lv-laajuus-' + n; });
    var muisti = lueMuisti();
    var leike = null, psValinta = null, tvValinta = null, tvMuisti = muisti.tv || {}, ljPois = muisti.lajit || {};
    var kesken = false, ajo = false, jono = false, ajastin = null;

    function psTyhja() { return !!(leike && leike.ps && psValinta && !psValinta.luku && !psValinta.kirjat.length); }
    function valinnat() {
      var m = lueMuisti();
      return { ps: psValinta ? { kielet: psValinta.kielet, kirjat: psValinta.kirjat.slice(),
        erikseen: psValinta.erikseen && psValinta.kirjat.length > 1 && !psValinta.luku, luku: !!psValinta.luku }
        : m.psKielet ? { kielet: m.psKielet } : null, lajit: ljPois, tv: tvMuisti };
    }
    function nayta() {
      juuri.hidden = !onValintoja(leike);
      psPiirra(); tvPiirra(); ljPiirra();
      if (o.tila) o.tila(kesken, psTyhja() && !kesken);
    }

    function tvPiirra() {
      var T = leike && leike.tv;
      $('.lv-tvosa').hidden = !T;
      if (!T) return;
      if (!tvValinta) {
        tvValinta = { teksti: T.teksti, rinnalla: T.rinnalla };
        if (typeof (tvMuisti[T.tunnus] || {}).variantit === 'boolean') tvValinta.variantit = tvMuisti[T.tunnus].variantit;
      }
      var avaimet = T.tunnus + ':' + T.tekstit.map(function (x) { return x.avain; }).join();
      var lista = function (s, nimi, rivit) {
        var el = $(s);
        if (el.dataset.tekstit === avaimet) return;
        el.dataset.tekstit = avaimet;
        el.textContent = '';
        rivit.forEach(function (r) { el.appendChild(rivi('radio', nimi + '-' + n, r[0], r[1])); });
      };
      lista('.lv-tekstit', 'lv-teksti', T.tekstit.map(function (x) { return [x.avain, x.nimi]; }));
      lista('.lv-rinnalla', 'lv-rinnalla', [['', 'ei rinnakkaista']].concat(T.tekstit.map(function (x) { return [x.avain, x.nimi]; })));
      $('.lv-tekstit').querySelectorAll('input').forEach(function (i) { i.checked = i.value === tvValinta.teksti; });
      $('.lv-rinnalla').querySelectorAll('input').forEach(function (i) {
        i.checked = i.value === tvValinta.rinnalla;
        i.closest('label').hidden = !!i.value && i.value === tvValinta.teksti;
      });
      $('.lv-variantit').hidden = !T.variantitKun || tvValinta.teksti !== T.variantitKun;
      $('.lv-variantit input').checked = typeof tvValinta.variantit === 'boolean' ? tvValinta.variantit : !!T.variantit;
    }
    function tvMuuta(muutos) {
      var T = leike && leike.tv;
      if (!T || !tvValinta) return;
      if (muutos.teksti && muutos.teksti !== tvValinta.teksti && tvValinta.rinnalla === muutos.teksti) muutos.rinnalla = tvValinta.teksti;
      var uusi = {};
      Object.keys(tvValinta).forEach(function (k) { uusi[k] = tvValinta[k]; });
      Object.keys(muutos).forEach(function (k) { uusi[k] = muutos[k]; });
      tvValinta = uusi;
      var tm = {};
      Object.keys(tvMuisti).forEach(function (k) { tm[k] = tvMuisti[k]; });
      tm[T.tunnus] = tvValinta;
      tvMuisti = tm;
      kirjoita({ tv: tvMuisti });
      muuta();
    }

    function ljPiirra() {
      var L = leike && leike.lajit;
      $('.lv-lj').hidden = !L;
      if (!L) return;
      var lista = $('.lv-lajit'), pois = ljPois[L.tunnus] || [], avain = L.tunnus + ':' + L.lista.map(function (x) { return x.avain; }).join();
      if (lista.dataset.lajit !== avain) {
        lista.dataset.lajit = avain;
        lista.textContent = '';
        var lisaa = function (nimi, maara, data, sis) {
          var l = rivi('checkbox', '', undefined, nimi);
          if (sis) l.className = 'lv-sis';
          Object.keys(data).forEach(function (k) { l.querySelector('input').dataset[k] = data[k]; });
          if (maara) {
            var m = document.createElement('span');
            m.className = 'lv-maara'; m.textContent = maara.toLocaleString('fi-FI');
            l.lastElementChild.append(' ', m);
          }
          lista.appendChild(l);
        };
        if (L.lista.length > 1) lisaa('kaikki', 0, { kaikki: '1' });
        var ryhmat = {};
        L.lista.forEach(function (x) {
          if (!x.ryhma) return lisaa(x.nimi, x.maara, { laji: x.avain });
          if (ryhmat[x.ryhma]) return;
          ryhmat[x.ryhma] = true;
          var jasenet = L.lista.filter(function (y) { return y.ryhma === x.ryhma; });
          if (jasenet.length > 1) lisaa(x.ryhma, 0, { ryhma: x.ryhma });
          jasenet.forEach(function (y) { lisaa(jasenet.length > 1 ? y.nimi : x.ryhma + ': ' + y.nimi, y.maara, { laji: y.avain }, jasenet.length > 1); });
        });
      }
      var mukana = function (k) { return pois.indexOf(k) < 0; };
      lista.querySelectorAll('input').forEach(function (i) {
        var d = i.dataset;
        i.checked = d.laji ? mukana(d.laji) : L.lista.filter(function (x) { return d.kaikki || x.ryhma === d.ryhma; }).every(function (x) { return mukana(x.avain); });
      });
    }
    function ljMuuta(i) {
      var L = leike && leike.lajit;
      if (!L) return;
      var pois = (ljPois[L.tunnus] || []).slice(), d = i.dataset;
      var jasenet = d.laji ? [d.laji] : L.lista.filter(function (x) { return d.kaikki || x.ryhma === d.ryhma; }).map(function (x) { return x.avain; });
      var poista = d.laji ? pois.indexOf(d.laji) < 0 : jasenet.every(function (k) { return pois.indexOf(k) < 0; });
      jasenet.forEach(function (k) {
        var j = pois.indexOf(k);
        if (poista && j < 0) pois.push(k);
        if (!poista && j >= 0) pois.splice(j, 1);
      });
      var uusi = {};
      Object.keys(ljPois).forEach(function (k) { uusi[k] = ljPois[k]; });
      uusi[L.tunnus] = pois;
      ljPois = uusi;
      kirjoita({ lajit: ljPois });
      muuta();
    }

    function psPiirra() {
      var ps = leike && leike.ps;
      $('.lv-ps').hidden = !ps;
      if (!ps) return;
      if (!psValinta) psValinta = { kielet: ps.kielet, kirjat: ps.luku ? [] : ps.valitut.length ? ps.valitut.slice() : ps.kirjat.slice(), erikseen: false, luku: !!ps.luku };
      $('.lv-laajuus').hidden = psValinta.luku || psValinta.kirjat.length < 2;
      $('.lv-laajuus').querySelectorAll('input').forEach(function (r) { r.checked = r.value === (psValinta.erikseen ? 'erikseen' : 'yhteen'); });
      $('.lv-kielet').hidden = !ps.kaannos;
      $('.lv-molemmat').textContent = ps.kieli + ' ja englanti';
      $('.lv-alku').textContent = ps.kieli;
      $('.lv-kielet').querySelectorAll('input').forEach(function (r) { r.checked = r.value === psValinta.kielet; });
      psRyhmat(ps);
      $('.lv-kirjat-osa').hidden = ps.kirjat.length < 2;
      var k = $('.lv-kirjat');
      if (k.dataset.kirjat !== ps.kirjat.join()) {
        k.dataset.kirjat = ps.kirjat.join();
        k.textContent = '';
        ps.kirjat.forEach(function (x) {
          var b = document.createElement('button'), kuvaus = ps.kuvaukset && ps.kuvaukset[x];
          b.type = 'button'; b.textContent = (ps.nimet && ps.nimet[x]) || x; b.dataset.n = x; b.setAttribute('aria-label', kuvaus || 'Kirja ' + x);
          if (kuvaus) b.title = kuvaus;
          k.appendChild(b);
        });
        var kaikki = document.createElement('button');
        kaikki.type = 'button'; kaikki.className = 'kaikki'; kaikki.textContent = 'kaikki';
        k.appendChild(kaikki);
      }
      var kaikkiValittu = psValinta.kirjat.length === ps.kirjat.length;
      k.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.n ? psValinta.kirjat.indexOf(b.dataset.n) >= 0 : kaikkiValittu)); });
      var keinot = [];
      if (ps.kielet === 'molemmat') keinot.push('yksi kieli');
      if (ps.valitut.length !== 1 && ps.kirjat.length > 1 && !leike.sarja) keinot.push('kirja kerrallaan tai kukin omaksi tekstikseen');
      var valmis = !kesken && !psTyhja();
      $('.lv-huomio').textContent = valmis && leike.sarja && leike.sarja.length > 12
        ? 'Pinoon mahtuu tusina tekstiä: pinoon jäävät 12 ensimmäistä kirjaa, ja muut sekä pinon aiemmat tekstit laskeutuvat kellarin veivihyllystöön.'
        : valmis && leike.kokoSanoja > PS_ISO && keinot.length ? 'Iso paketti. Jos lukeminen tökkii, kokeile pienempää: ' + keinot.join(' tai ') + '.' : '';
    }
    function psRyhmat(ps) {
      var ryhmat = ps.ryhmat || [], lista = $('.lv-ryhmat');
      $('.lv-ryhmat-osa').hidden = !ryhmat.length;
      var avain = ryhmat.map(function (r) { return r.avain; }).join();
      if (lista.dataset.ryhmat !== avain) {
        lista.dataset.ryhmat = avain;
        lista.textContent = '';
        ryhmat.forEach(function (r) {
          var l = rivi('radio', 'lv-ryhma-' + n, r.avain, r.nimi);
          if (r.avain === 'luku' || r.avain === 'kirja') l.className = 'oma';
          lista.appendChild(l);
        });
      }
      var sama = function (r) { return r.kirjat.length && r.kirjat.length === psValinta.kirjat.length && r.kirjat.every(function (x) { return psValinta.kirjat.indexOf(x) >= 0; }); };
      var valittu = psValinta.luku ? 'luku' : (ryhmat.filter(sama)[0] || {}).avain;
      lista.querySelectorAll('input').forEach(function (i) { i.checked = i.value === valittu; });
    }

    function muuta() {
      clearTimeout(ajastin);
      ajastin = null;
      kesken = !psTyhja();
      if (kesken) ajastin = setTimeout(leikkaa, 500);
      nayta();
    }
    function leikkaa() {
      ajastin = null;
      if (psTyhja()) { kesken = false; return nayta(); }
      if (ajo) { jono = true; return; }
      ajo = true;
      Promise.resolve().then(function () { return o.aja(valinnat()); }).catch(function () { return null; }).then(function (r) {
        ajo = false;
        if (jono) { jono = false; return leikkaa(); }
        if (ajastin) return;
        kesken = false;
        if (r) { leike = r; if (o.tulos) o.tulos(r); }
        nayta();
      });
    }

    $('.lv-kielet').addEventListener('change', function (e) {
      if (!e.target.checked || !psValinta) return;
      psValinta.kielet = e.target.value;
      kirjoita({ psKielet: e.target.value });
      muuta();
    });
    $('.lv-laajuus').addEventListener('change', function (e) {
      if (!e.target.checked || !psValinta) return;
      psValinta.erikseen = e.target.value === 'erikseen';
      muuta();
    });
    $('.lv-lajit').addEventListener('change', function (e) { if (e.target.matches('input[type="checkbox"]')) ljMuuta(e.target); });
    $('.lv-tekstit').addEventListener('change', function (e) { if (e.target.checked) tvMuuta({ teksti: e.target.value }); });
    $('.lv-rinnalla').addEventListener('change', function (e) { if (e.target.checked) tvMuuta({ rinnalla: e.target.value }); });
    $('.lv-variantit input').addEventListener('change', function (e) { tvMuuta({ variantit: e.target.checked }); });
    $('.lv-ryhmat').addEventListener('change', function (e) {
      var i = e.target;
      if (!i.checked || !psValinta || !leike || !leike.ps) return;
      var r = (leike.ps.ryhmat || []).filter(function (x) { return x.avain === i.value; })[0];
      if (!r) return;
      psValinta.luku = r.avain === 'luku';
      psValinta.kirjat = r.kirjat.slice();
      muuta();
    });
    $('.lv-kirjat').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !psValinta || !leike || !leike.ps) return;
      // Tämä luku -valinnasta kirjanappi aloittaa tyhjästä: napautettu kirja (tai kaikki).
      if (psValinta.luku) { psValinta.luku = false; psValinta.kirjat = []; }
      var kaikki = leike.ps.kirjat;
      if (!b.dataset.n) psValinta.kirjat = psValinta.kirjat.length === kaikki.length ? [] : kaikki.slice();
      else if (psValinta.kirjat.indexOf(b.dataset.n) >= 0) psValinta.kirjat = psValinta.kirjat.filter(function (x) { return x !== b.dataset.n; });
      else psValinta.kirjat = kaikki.filter(function (x) { return x === b.dataset.n || psValinta.kirjat.indexOf(x) >= 0; });
      muuta();
    });

    return {
      aseta: function (r) { leike = r; psValinta = null; tvValinta = null; kesken = false; clearTimeout(ajastin); ajastin = null; nayta(); },
      valinnat: valinnat,
      kesken: function () { return kesken; }
    };
  }

  window.LuinValinnat = { luo: luo, alku: alku, onValintoja: onValintoja };
})();
