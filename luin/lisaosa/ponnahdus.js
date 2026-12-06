/* Lukimeen-lisäosa: ponnahdusikkuna. Ei taustaskriptiä: ikkuna ajaa leikkurin välilehdellä, jättää tuloksen lisäosan
   muistiin ja avaa Latomon, jonka latomoon.js täyttää. Androidin Firefoxissa ei ole valikko- eikä pikanäppäinrajapintaa,
   joten kaikki tapahtuu tästä ikkunasta.
   Postihuilu (käyttäjän pyynnöt 9.11.2026 ja 10.11.2026; ennen Lähetä postina -valinta): napista aukeavat laatikkolause,
   Soita huilua! ja ohje. Soita huilua! antaa leikkeen Latomolle, joka lähettää sen laatikkoon ja, kun Lisää tämän selaimen
   pinoon heti on valittuna (oletus), avaa sen myös tämän selaimen Luinissa. Ilman sitä teksti ei tule tämän selaimen
   lukulistaan eikä lause jää Latomon muistiin (kaverin kone). Lauseen sääntö ja ohje ovat samat kuin luin/posti.js:ssä
   (kopio, koska lisäosa ei lataa sivuston tiedostoja); lause ja valinnat muistetaan lisäosan muistissa.
   Arvo (0.7.0, käyttäjän pyyntö 12.11.2026): laatikkolause.js on tavulleen sama kopio kuin luin/laatikkolause.js
   (laatikkolause-testi.js tarkistaa); virke näkyy napin vieressä, kunnes kentän lause muuttuu. */
const api = globalThis.browser || globalThis.chrome;
const LATOMO = 'https://ollijuutilainen.github.io/luin/latomo.html#lisaosa';
const TIEDOSTOT = ['kirjastot/Readability.js', 'kirjastot/turndown.js', 'kirjastot/turndown-plugin-gfm.js', 'leike.js'];
const $ = id => document.getElementById(id);
const luku = n => n.toLocaleString('fi-FI') + (n === 1 ? ' sana' : ' sanaa');
let leike = null, arvottu = null, tab = null;

/* Perseuksen valinnat (käyttäjän pyyntö 19.11.2026): kielet (alkuteksti ja käännös lomitettuna, alkuteksti tai käännös) ja
   kirjat (numeronapit ja kaikki). Muutos ajaa leikkurin uudelleen samalla välilehdellä (leike.js lukee valinnat muuttujasta
   __lukimeenPs; teoksen XML on sivun muistissa, joten sitä ei haeta uudelleen). Napit odottavat hetken, jotta useamman kirjan
   napautus tekee yhden ajon. Kielivalinta muistetaan (psKielet), kirjat tulevat aina osoitteesta.
   Kirjanapit ovat päälle–pois-kytkimiä, ja kaikki-nappi tyhjentää valinnan, kun kaikki ovat jo valittuina (käyttäjän päätös:
   ei erillistä tyhjennysnappia). Tyhjällä valinnalla ei leikata, ja poimintanapit odottavat kirjaa (psTyhja()).
   PS_ISO: sanamäärä, jonka ylittyessä ikkuna ehdottaa pienempää pakettia. Valtion kirja on kahdella kielellä noin 31 000
   sanaa, koko teos 305 000; käyttäjän laitteilla koko teos on ollut raskas (19.11.2026). Kun suuret paketit toimivat sulavasti,
   nosta rajaa tai poista huomio. */
const PS_ISO = 60000;
/* Runebergin Raamattu (Uusi testamentti 1938) käyttää samoja valitsimia: kirjat ovat lyhenteinä (leike.ps.nimet, koko nimi
   ruudunlukijalle ja vihjeeksi), ja ryhmät (leike.ps.ryhmat: evankeliumit, kirjeet …) valitsevat kirjat kerralla salmiakkivalintoina.
   Valittuna näkyy ryhmä, jonka kirjat valinta täsmälleen on; kirjanapeilla tehty muu valinta jättää ryhmät valitsematta. Luvun
   sivulla ensimmäinen ryhmä on tämä luku (psValinta.luku: ei kirjoja, leikkuri antaa sivun luvun) ja toinen tämä kirja. */
let psValinta = null, psKesken = false, psAjo = false, psJono = false, psAjastin = null;

/* Alaviitteiden lajit (Avoin Kalevala, Ibsen, Bokselskap, Holberg): leikkuri kertoo lähteen huomautuslajit määrineen (leike.lajit), ja ikkuna piirtää niistä
   salmiakkivalinnat. Valinnan muutos ajaa leikkurin uudelleen kuten Perseuksen valinnat (sama ajastin ja jono; leike.js lukee
   pois jätettävät lajit muuttujasta __lukimeenLajit). ljPois: sovitteen tunnus → pois jätetyt lajit; muistetaan (lajit), joten
   uusi laji on oletuksena mukana. Ryhmä (Kalevalan kommentaarit) ja kaikki kytkevät jäsenensä kuten Perseuksen kaikki-nappi: kun kaikki
   ovat mukana, pois; muuten kaikki mukaan. Tyhjä valinta on sallittu (teksti ilman alaviitteitä). */
let ljPois = {};

/* Tekstin valinta (laparola, uskonkirjat): leikkuri kertoo tarjolla olevat tekstit ja tehdyn valinnan (leike.tv), ja ikkuna piirtää
   tekstin ja rinnakkaistekstin salmiakkivalinnat sekä SBL:n tekstivariantit. Muutos ajaa leikkurin uudelleen kuten
   muut valinnat (leike.js lukee valinnat muuttujasta __lukimeenTv). Valinta muistetaan sivustoittain (tv: tunnus → { teksti,
   rinnalla, variantit }); variantit vain, jos niitä on itse muutettu, muuten ne tulevat sivulta. Tekstiksi valittu ei ole
   rinnalla tarjolla; jos se oli rinnalla, entinen teksti siirtyy rinnalle. */
let tvMuisti = {}, tvValinta = null;
/* Toisen sivuston teksti (leike.js utLuku()): leikkuri ei voi hakea toisen sivuston sivua (ei CORS-otsaketta), joten se kertoo
   tarvitsemansa sivut (leike.tv.haettavat). Ikkuna hakee ne lisäosan luvalla (manifestin host_permissions; vain VIERAAT)
   ilman evästeitä ja ajaa leikkurin uudelleen sivuineen (__lukimeenHaetut). Haetut pysyvät ikkunan auki ollessa (osoite → HTML,
   tyhjä: haku epäonnistui, eikä sitä yritetä uudelleen). */
const VIERAAT = ['https://www.laparola.net/greco/', 'https://raamattu.uskonkirjat.net/servlet/'];
const haetut = new Map();

// Sama kuin luin/posti.js: koodi(), valein() ja koodiVirhe().
function koodi(s) {
  s = String(s || '').trim();
  const m = /^https?:\/\/\S*#l=([^&\s]*)$/i.exec(s);
  if (m) { try { s = decodeURIComponent(m[1]); } catch (e) { s = m[1]; } }
  return s.trim().toLowerCase().replace(/\s+/g, '-');
}
function valein(k) { return String(k || '').replace(/([^-])-(?=[^-])/g, '$1 '); }
function koodiVirhe(k) {
  if (!k) return 'Anna laatikkolause.';
  const vaarat = [];
  String(k).replace(/[^a-z0-9-]/g, c => {
    c = /\s/.test(c) ? 'välilyönti' : '”' + c + '”';
    if (!vaarat.includes(c)) vaarat.push(c);
  });
  if (vaarat.length) return 'Laatikkolauseessa saa olla vain kirjaimia a–z, numeroita, yhdysmerkkejä (-) ja välilyöntejä. Ei kelpaa: ' + vaarat.join(', ') + '.';
  if (k.length < 24) return 'Laatikkolauseessa on oltava vähintään 24 merkkiä (nyt ' + k.length + ').';
  if (k.length > 52) return 'Laatikkolauseessa voi olla enintään 52 merkkiä (nyt ' + k.length + ').';
  return '';
}

// Plussa (käyttäjän pyyntö 16.11.2026): Säädä latomossa ja sen alla olevat ovat oletuksena piilossa; valinta muistetaan.
function lisatAuki() { return !$('lisat').hidden; }
function asetaLisat(auki) {
  $('lisat').hidden = !auki;
  $('plussa').setAttribute('aria-expanded', String(auki));
  $('plussa').setAttribute('aria-label', auki ? 'Vähemmän toimintoja' : 'Lisää toimintoja');
}

function valittu() { return leike && leike.valinta && $('valinta').checked; }
// Perseuksen kirjavalinta tyhjänä: ei leikata, eikä koko leikettä voi poimia (Vain valittu kohta ei riipu kirjoista).
function psTyhja() { return !!(leike && leike.ps && psValinta && !psValinta.luku && !psValinta.kirjat.length); }
function huiluAuki() { return !$('posti-osa').hidden; }

function nayta() {
  const kv = koodiVirhe(koodi($('koodi').value));
  $('arvottu').textContent = arvottu && koodi($('koodi').value) === arvottu.lause ? arvottu.virke : '';
  $('koodi-virhe').textContent = $('koodi').value.trim() ? kv : '';
  if (!leike) return;
  const sanoja = valittu() ? leike.valintaSanoja : leike.kokoSanoja;
  const viitteita = valittu() ? leike.valintaViitteita : leike.kokoViitteita;
  const sarja = !valittu() && leike.sarja;
  $('meta').textContent = [leike.sivusto, sarja ? sarja.length + ' tekstiä' : '', sarja ? luku(sarja.reduce((n, x) => n + x.sanoja, 0)) : sanoja ? luku(sanoja) : '',
    viitteita ? viitteita + (viitteita === 1 ? ' alaviite' : ' alaviitettä') + ' haettu' : ''].filter(Boolean).join(' · ');
  const tyhja = !(valittu() ? leike.valinta : leike.koko), eiKirjaa = psTyhja() && !valittu();
  $('lukimeen').disabled = $('latomoon').disabled = $('lataa').disabled = tyhja || psKesken || eiKirjaa;
  $('soita').disabled = tyhja || !!kv || psKesken || eiKirjaa;
  $('tila').textContent = psKesken ? 'Poimitaan valintojen mukaan…' : eiKirjaa ? 'Valitse ainakin yksi kirja.'
    : tyhja ? 'Sivulta ei löytynyt artikkelia. Maalaa luettava kohta ja avaa ikkuna uudelleen.' : '';
  psPiirra();
  tvPiirra();
  ljPiirra();
}

function tvPiirra() {
  const T = leike && leike.tv;
  $('tv').hidden = !T;
  if (!T) return;
  if (!tvValinta) tvValinta = Object.assign({ teksti: T.teksti, rinnalla: T.rinnalla },
    typeof (tvMuisti[T.tunnus] || {}).variantit === 'boolean' ? { variantit: tvMuisti[T.tunnus].variantit } : {});
  const avaimet = T.tunnus + ':' + T.tekstit.map(x => x.avain).join();
  const lista = (id, nimi, rivit) => {
    const el = $(id);
    if (el.dataset.tekstit === avaimet) return;
    el.dataset.tekstit = avaimet;
    el.textContent = '';
    rivit.forEach(([avain, teksti]) => {
      // Rivi pohjasta (#tv-rivi), ei innerHTML:llä.
      const l = $('tv-rivi').content.firstElementChild.cloneNode(true), i = l.querySelector('input');
      i.name = nimi; i.value = avain;
      l.lastElementChild.textContent = teksti;
      el.appendChild(l);
    });
  };
  lista('tv-tekstit', 'tv-teksti', T.tekstit.map(x => [x.avain, x.nimi]));
  lista('tv-rinnalla', 'tv-rinnalla', [['', 'ei rinnakkaista']].concat(T.tekstit.map(x => [x.avain, x.nimi])));
  document.querySelectorAll('input[name="tv-teksti"]').forEach(i => { i.checked = i.value === tvValinta.teksti; });
  document.querySelectorAll('input[name="tv-rinnalla"]').forEach(i => {
    i.checked = i.value === tvValinta.rinnalla;
    i.closest('label').hidden = !!i.value && i.value === tvValinta.teksti;
  });
  $('tv-variantit-rivi').hidden = !T.variantitKun || tvValinta.teksti !== T.variantitKun;
  $('tv-variantit').checked = typeof tvValinta.variantit === 'boolean' ? tvValinta.variantit : !!T.variantit;
}

function tvMuuta(muutos) {
  const T = leike && leike.tv;
  if (!T || !tvValinta) return;
  if (muutos.teksti && muutos.teksti !== tvValinta.teksti && tvValinta.rinnalla === muutos.teksti) muutos.rinnalla = tvValinta.teksti;
  tvValinta = Object.assign({}, tvValinta, muutos);
  tvMuisti = Object.assign({}, tvMuisti, { [T.tunnus]: tvValinta });
  api.storage.local.set({ tv: tvMuisti });
  psMuuta();
}

function ljPiirra() {
  const L = leike && leike.lajit;
  $('lj').hidden = !L;
  if (!L) return;
  const lista = $('lj-lista'), pois = new Set(ljPois[L.tunnus] || []);
  if (lista.dataset.lajit !== L.tunnus + ':' + L.lista.map(x => x.avain).join()) {
    lista.dataset.lajit = L.tunnus + ':' + L.lista.map(x => x.avain).join();
    lista.textContent = '';
    const rivi = (nimi, maara, data, sis) => {
      // Rivi pohjasta (#lj-rivi), ei innerHTML:llä.
      const l = $('lj-rivi').content.firstElementChild.cloneNode(true);
      if (sis) l.className = 'lj-sis';
      Object.assign(l.querySelector('input').dataset, data);
      const t = l.lastElementChild;
      t.textContent = nimi;
      if (maara) { const m = document.createElement('span'); m.className = 'lj-maara'; m.textContent = maara.toLocaleString('fi-FI'); t.append(' ', m); }
      lista.appendChild(l);
    };
    if (L.lista.length > 1) rivi('kaikki', 0, { kaikki: '1' });
    const ryhmat = new Set();
    L.lista.forEach(x => {
      if (!x.ryhma) return rivi(x.nimi, x.maara, { laji: x.avain });
      if (ryhmat.has(x.ryhma)) return;
      ryhmat.add(x.ryhma);
      const jasenet = L.lista.filter(y => y.ryhma === x.ryhma);
      if (jasenet.length > 1) rivi(x.ryhma, 0, { ryhma: x.ryhma });
      jasenet.forEach(y => rivi(jasenet.length > 1 ? y.nimi : x.ryhma + ': ' + y.nimi, y.maara, { laji: y.avain }, jasenet.length > 1));
    });
  }
  const mukana = k => !pois.has(k);
  lista.querySelectorAll('input').forEach(i => {
    const d = i.dataset;
    i.checked = d.laji ? mukana(d.laji) : L.lista.filter(x => d.kaikki || x.ryhma === d.ryhma).every(x => mukana(x.avain));
  });
}

function ljMuuta(i) {
  const L = leike && leike.lajit;
  if (!L) return;
  const pois = new Set(ljPois[L.tunnus] || []), d = i.dataset;
  const jasenet = d.laji ? [d.laji] : L.lista.filter(x => d.kaikki || x.ryhma === d.ryhma).map(x => x.avain);
  if (d.laji ? !pois.has(d.laji) : jasenet.every(k => !pois.has(k))) jasenet.forEach(k => pois.add(k));
  else jasenet.forEach(k => pois.delete(k));
  ljPois = Object.assign({}, ljPois, { [L.tunnus]: [...pois] });
  api.storage.local.set({ lajit: ljPois });
  psMuuta();
}

async function ajaKerran(valinnat) {
  try {
    await api.scripting.executeScript({ target: { tabId: tab.id },
      func: (v, l, t, h) => { globalThis.__lukimeenPs = v; globalThis.__lukimeenLajit = l; globalThis.__lukimeenTv = t; globalThis.__lukimeenHaetut = h; },
      args: [valinnat || null, ljPois, tvMuisti, Object.fromEntries(haetut)] });
    const r = await api.scripting.executeScript({ target: { tabId: tab.id }, files: TIEDOSTOT });
    return r && r[0] && r[0].result;
  } catch (e) { return null; }
}

async function haeVieras(u) {
  if (!VIERAAT.some(v => u.startsWith(v))) return '';
  const ohi = new AbortController(), ajastin = setTimeout(() => ohi.abort(), 20000);
  try {
    const r = await fetch(u, { credentials: 'omit', signal: ohi.signal });
    return r.ok ? await r.text() : '';
  } catch (e) { return ''; } finally { clearTimeout(ajastin); }
}

async function aja(valinnat) {
  const r = await ajaKerran(valinnat);
  const uudet = r && r.tv && Array.isArray(r.tv.haettavat) ? r.tv.haettavat.filter(u => typeof u === 'string' && !haetut.has(u)) : [];
  if (!uudet.length) return r;
  await Promise.all(uudet.map(async u => { haetut.set(u, await haeVieras(u)); }));
  return ajaKerran(valinnat);
}

function psPiirra() {
  const ps = leike && leike.ps;
  $('ps').hidden = !ps;
  if (!ps) return;
  if (!psValinta) psValinta = { kielet: ps.kielet, kirjat: ps.luku ? [] : ps.valitut.length ? ps.valitut.slice() : ps.kirjat.slice(), erikseen: false, luku: !!ps.luku };
  // Laajuus vain, kun valittuna on useampi kirja.
  $('ps-laajuus').hidden = psValinta.luku || psValinta.kirjat.length < 2;
  document.querySelectorAll('input[name="laajuus"]').forEach(r => { r.checked = r.value === (psValinta.erikseen ? 'erikseen' : 'yhteen'); });
  $('ps-kielet').hidden = !ps.kaannos;
  $('ps-molemmat').textContent = ps.kieli + ' ja englanti';
  $('ps-alku').textContent = ps.kieli;
  document.querySelectorAll('input[name="kielet"]').forEach(r => { r.checked = r.value === psValinta.kielet; });
  psRyhmat(ps);
  $('ps-kirjat-osa').hidden = ps.kirjat.length < 2;
  const k = $('ps-kirjat');
  if (k.dataset.kirjat !== ps.kirjat.join()) {
    k.dataset.kirjat = ps.kirjat.join();
    k.textContent = '';
    ps.kirjat.forEach(n => {
      const b = document.createElement('button');
      const kuvaus = ps.kuvaukset && ps.kuvaukset[n];
      b.type = 'button'; b.textContent = (ps.nimet && ps.nimet[n]) || n; b.dataset.n = n; b.setAttribute('aria-label', kuvaus || 'Kirja ' + n);
      if (kuvaus) b.title = kuvaus;
      k.appendChild(b);
    });
    const kaikki = document.createElement('button');
    kaikki.type = 'button'; kaikki.className = 'kaikki'; kaikki.textContent = 'kaikki';
    k.appendChild(kaikki);
  }
  const kaikkiValittu = psValinta.kirjat.length === ps.kirjat.length;
  k.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.n ? psValinta.kirjat.includes(b.dataset.n) : kaikkiValittu)));
  // Huomio vain valmiista leikkeestä: pienempi paketti niillä keinoilla, jotka tässä valinnassa vielä ovat käytössä.
  const keinot = [];
  if (leike.ps.kielet === 'molemmat') keinot.push('yksi kieli');
  if (leike.ps.valitut.length !== 1 && ps.kirjat.length > 1 && !leike.sarja) keinot.push('kirja kerrallaan tai kukin omaksi tekstikseen');
  const valmisLeike = !psKesken && !psTyhja();
  $('ps-huomio').textContent = valmisLeike && leike.sarja && leike.sarja.length > 12
    ? 'Pinoon mahtuu tusina tekstiä: pinoon jäävät 12 ensimmäistä kirjaa, ja muut sekä pinon aiemmat tekstit laskeutuvat kellarin veivihyllystöön.'
    : valmisLeike && leike.kokoSanoja > PS_ISO && keinot.length
    ? 'Iso paketti. Jos lukeminen tökkii, kokeile pienempää: ' + keinot.join(' tai ') + '.' : '';
}

// Ryhmien salmiakkivalinnat (Raamattu) pohjasta #ps-ryhma; tämä luku ja tämä kirja koko leveydeltä.
function psRyhmat(ps) {
  const ryhmat = ps.ryhmat || [], lista = $('ps-ryhmat');
  $('ps-ryhmat-osa').hidden = !ryhmat.length;
  if (lista.dataset.ryhmat !== ryhmat.map(r => r.avain).join()) {
    lista.dataset.ryhmat = ryhmat.map(r => r.avain).join();
    lista.textContent = '';
    ryhmat.forEach(r => {
      const l = $('ps-ryhma').content.firstElementChild.cloneNode(true);
      if (r.avain === 'luku' || r.avain === 'kirja') l.className = 'oma';
      l.querySelector('input').value = r.avain;
      l.lastElementChild.textContent = r.nimi;
      lista.appendChild(l);
    });
  }
  const sama = r => r.kirjat.length && r.kirjat.length === psValinta.kirjat.length && r.kirjat.every(n => psValinta.kirjat.includes(n));
  const valittu = psValinta.luku ? 'luku' : (ryhmat.find(sama) || {}).avain;
  lista.querySelectorAll('input').forEach(i => { i.checked = i.value === valittu; });
}

function psMuuta() {
  clearTimeout(psAjastin);
  psAjastin = null;
  psKesken = !psTyhja();
  if (psKesken) psAjastin = setTimeout(psLeikkaa, 500);
  nayta();
}

async function psLeikkaa() {
  psAjastin = null;
  if (psTyhja()) { psKesken = false; return nayta(); }
  if (psAjo) { psJono = true; return; }
  psAjo = true;
  const r = await aja(psValinta ? { kielet: psValinta.kielet, kirjat: psValinta.kirjat.slice(), erikseen: psValinta.erikseen && psValinta.kirjat.length > 1 && !psValinta.luku,
    luku: !!psValinta.luku } : null);
  psAjo = false;
  if (psJono) { psJono = false; return psLeikkaa(); }
  if (psAjastin) return;
  psKesken = false;
  if (r) { leike = r; $('otsikko').textContent = leike.otsikko; }
  nayta();
  if (!r) $('tila').textContent = 'Poiminta epäonnistui. Avaa ikkuna uudelleen.';
}

function muista() {
  api.storage.local.set({ posti: { on: huiluAuki(), k: koodi($('koodi').value), heti: $('heti').checked } });
}

// avaa: Latomo painaa itse (Avaa lukimessa tai, postin kanssa, lähetyksen). posti: { k, avaaNyt, eiMuistia } tai null.
// lataa (0.8.0): Latomo painaa Lataa .md, jotta tiedosto on Latomon ladoma (leikesiivous, etukenttä), ei raaka leike.
// Taustalla (käyttäjän toive 13.11.2026: Latomoa ei tarvitse nähdä): Latomo avautuu taustavälilehdelle, ja latomoon.js
// sulkee sen latauksen jälkeen. Androidin Firefoxissa ei kokeiltu, joten siellä Latomo avautuu eteen ja jää auki kuten ennen.
const ANDROID = /Android/i.test(navigator.userAgent);
async function laheta(avaa, posti, lataa) {
  $('lukimeen').disabled = $('latomoon').disabled = $('lataa').disabled = $('soita').disabled = true;
  const taustalla = !!lataa && !ANDROID;
  // Sarja (Perseuksen kirjat erikseen): ensimmäinen on md, muut sarjassa; Latomo latoo ne ja luin tuo ne erillisinä.
  const sarja = !valittu() && leike.sarja ? leike.sarja.slice(1).map(x => x.md) : null;
  await api.storage.local.set({ odottaa: { md: valittu() ? leike.valinta : leike.koko, sarja, avaa, posti, lataa: !!lataa, taustalla, aika: Date.now() } });
  await api.tabs.create({ url: LATOMO, active: !taustalla });
  window.close();
}

async function aloita() {
  const { posti, lisat, psKielet, lajit, tv } = await api.storage.local.get(['posti', 'lisat', 'psKielet', 'lajit', 'tv']);
  if (lajit && typeof lajit === 'object') ljPois = lajit;
  if (tv && typeof tv === 'object') tvMuisti = tv;
  asetaLisat(lisat === true);
  $('plussa').addEventListener('click', () => {
    const auki = !lisatAuki();
    asetaLisat(auki);
    api.storage.local.set({ lisat: auki });
  });
  if (posti) {
    $('koodi').value = valein(posti.k || '');
    // Ennen 10.11.2026 valinta oli Älä avaa nyt (alaAvaa) ja Postihuilu Lähetä postina (on).
    $('heti').checked = 'heti' in posti ? !!posti.heti : !posti.alaAvaa;
    if (posti.on) { $('posti-osa').hidden = false; $('postihuilu').setAttribute('aria-expanded', 'true'); }
  }
  $('postihuilu').addEventListener('click', function () {
    const auki = !huiluAuki();
    $('posti-osa').hidden = !auki; this.setAttribute('aria-expanded', String(auki));
    muista(); nayta();
    if (auki && !$('koodi').value) $('koodi').focus();
  });
  $('heti').addEventListener('change', muista);
  $('arvo').addEventListener('click', () => { arvottu = globalThis.LuinLause.arvo(); $('koodi').value = valein(arvottu.lause); muista(); nayta(); });
  $('koodi').addEventListener('input', () => { muista(); nayta(); });
  $('koodi').addEventListener('change', () => { const k = valein(koodi($('koodi').value)); if (k) $('koodi').value = k; muista(); nayta(); });
  $('koodi').addEventListener('keydown', e => { if (e.key === 'Enter' && !$('soita').disabled) $('soita').click(); });
  $('kysy').addEventListener('click', function () {
    const auki = $('ohje').hidden;
    $('ohje').hidden = !auki; this.setAttribute('aria-expanded', String(auki));
  });
  nayta();
  // ?valilehti= antaa testin osoittaa välilehden (testissä ikkuna on itse aktiivinen välilehti).
  const pakko = Number(new URLSearchParams(location.search).get('valilehti'));
  [tab] = pakko ? [await api.tabs.get(pakko)] : await api.tabs.query({ active: true, currentWindow: true });
  leike = await aja(psKielet ? { kielet: psKielet } : null);
  if (!leike) {
    $('otsikko').textContent = 'Tätä sivua ei voi leikata';
    $('tila').textContent = 'Selaimen omat sivut ja lisäosakaupat ovat lisäosilta suljettuja.';
    return;
  }
  $('otsikko').textContent = leike.otsikko;
  if (leike.valinta) { $('valintarivi').hidden = false; $('valinta').checked = true; }
  $('valinta').addEventListener('change', nayta);
  document.querySelectorAll('input[name="kielet"]').forEach(r => r.addEventListener('change', () => {
    if (!r.checked || !psValinta) return;
    psValinta.kielet = r.value;
    api.storage.local.set({ psKielet: r.value });
    psMuuta();
  }));
  document.querySelectorAll('input[name="laajuus"]').forEach(r => r.addEventListener('change', () => {
    if (!r.checked || !psValinta) return;
    psValinta.erikseen = r.value === 'erikseen';
    psMuuta();
  }));
  $('lj-lista').addEventListener('change', e => { if (e.target.matches('input[type="checkbox"]')) ljMuuta(e.target); });
  $('tv-tekstit').addEventListener('change', e => { if (e.target.checked) tvMuuta({ teksti: e.target.value }); });
  $('tv-rinnalla').addEventListener('change', e => { if (e.target.checked) tvMuuta({ rinnalla: e.target.value }); });
  $('tv-variantit').addEventListener('change', e => tvMuuta({ variantit: e.target.checked }));
  $('ps-ryhmat').addEventListener('change', e => {
    const i = e.target;
    if (!i.matches('input[name="ryhma"]') || !i.checked || !psValinta || !leike || !leike.ps) return;
    const r = (leike.ps.ryhmat || []).find(x => x.avain === i.value);
    if (!r) return;
    psValinta.luku = r.avain === 'luku';
    psValinta.kirjat = r.kirjat.slice();
    psMuuta();
  });
  $('ps-kirjat').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !psValinta || !leike || !leike.ps) return;
    // Tämä luku -valinnasta kirjanappi aloittaa tyhjästä: napautettu kirja (tai kaikki).
    if (psValinta.luku) { psValinta.luku = false; psValinta.kirjat = []; }
    const kaikki = leike.ps.kirjat;
    if (!b.dataset.n) psValinta.kirjat = psValinta.kirjat.length === kaikki.length ? [] : kaikki.slice();
    else if (psValinta.kirjat.includes(b.dataset.n)) psValinta.kirjat = psValinta.kirjat.filter(n => n !== b.dataset.n);
    else psValinta.kirjat = kaikki.filter(n => n === b.dataset.n || psValinta.kirjat.includes(n));
    psMuuta();
  });
  $('lukimeen').addEventListener('click', () => laheta(true, null));
  $('lataa').addEventListener('click', () => laheta(false, null, true));
  // Säädä Latomossa (0.8.0; ennen Muokkaa Latomossa) täyttää kelpaavan lauseen valmiiksi, kun Postihuilu on auki, mutta ei lähetä.
  $('latomoon').addEventListener('click', () => {
    const k = koodi($('koodi').value);
    laheta(false, huiluAuki() && !koodiVirhe(k) ? { k, avaaNyt: false } : null);
  });
  $('soita').addEventListener('click', () => {
    const k = koodi($('koodi').value), heti = $('heti').checked;
    if (koodiVirhe(k)) return;
    laheta(true, { k, avaaNyt: heti, eiMuistia: !heti });
  });
  nayta();
}

aloita();
