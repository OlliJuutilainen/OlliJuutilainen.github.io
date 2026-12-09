/* Tusinasää muutti osoitteeseen tusinasoft.fi. Vanhat nimet (tusinapaja.html, minun-tusinasaa.html, index.html) ovat
   ohjaussivuja, joita ei poisteta: jaetut linkit, QR-koodit ja vanhat Android-sovellukset nojaavat niihin.
   github.io:ssa laitteen muisti (localStorage on alkuperäkohtainen) viedään kerran uuteen osoitteeseen siirto.html:lle,
   joka kirjoittaa sen sinne, ellei siellä jo ole omaa. Muualla (tusinasoft.fi, localhost) ohjataan vain samassa alkuperässä.
   ?- ja #-osa kulkevat mukana. Kirjoitusavain w kulkee vain paneelin muistissa eikä koskaan sään osoitteeseen. */
function muuta(kohde){
  var q = location.search, h = location.hash;
  if (location.hostname !== 'ollijuutilainen.github.io'){ location.replace(kohde + q + h); return; }
  var p = new URLSearchParams({ kohde: kohde });
  if (q) p.set('q', q.slice(1));
  if (h) p.set('h', h.slice(1));
  try {
    if (!localStorage.getItem('tusinasaa.siirretty')){
      var pan = localStorage.getItem('tusinasaa.paneeli'), lin = localStorage.getItem('tusinasaa.linkki');
      if (pan) p.set('p', pan);
      if (lin) p.set('l', lin);
      localStorage.setItem('tusinasaa.siirretty', '1');
    }
  } catch (e) {}
  location.replace('https://tusinasoft.fi/siirto#' + p);
}

/* Ohjelmat, joilla ei ole omaa siirtosivua (VideoKoti, jouluelokuvabingo): github.io:ssa sivu vie annetut localStorage-avaimet
   kerran muisti.html:lle tusinasoft.fi:hin (lippu tusinasoft.muutettu.<kohde> vanhassa alkuperässä) ja sen jälkeen pelkän
   osoitteen. Kohteen pitää olla muisti.html:n luettelossa. Muualla ei tee mitään. */
function muutaMuisti(kohde, avaimet){
  if (location.hostname !== 'ollijuutilainen.github.io') return;
  var p = new URLSearchParams({ k: kohde }), L = 'tusinasoft.muutettu.' + kohde;
  if (location.search) p.set('q', location.search.slice(1));
  if (location.hash) p.set('h', location.hash.slice(1));
  try {
    if (!localStorage.getItem(L)){
      var d = {};
      avaimet.forEach(function(a){ var x = localStorage.getItem(a); if (x != null) d[a] = x; });
      if (Object.keys(d).length) p.set('d', JSON.stringify(d));
      localStorage.setItem(L, '1');
    }
  } catch (e) {}
  location.replace('https://tusinasoft.fi/muisti#' + p);
}
