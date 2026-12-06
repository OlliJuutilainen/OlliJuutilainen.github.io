// Luinin selaintesti. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/testi.js polku/teksti.md [kuvakansio]
// Käynnistää oman tiedostopalvelimen, syöttää tekstin Latomon tavoin (luin-tuonti → #tuo)
// ja mittaa: rakenteen, sivutuksen (leikkautuvat rivit), koon muutoksen paluun samaan
// kohtaan, alleviivauksen ja kirjauksen säilymisen, merkintöjen viennin, aikajanan hypyn, haun,
// paluumajakan, palkit ja navin laatikot (mobiili 412 ja 360 px, työpöytä 1280 ja 1440 px).
// Kuvat kuvakansioon, jos annettu.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const MD = fs.readFileSync(process.argv[2], 'utf8');
const KUVAT = process.argv[3];
const TYYPIT = { '.html': 'text/html', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2', '.png': 'image/png' };

const palvelin = http.createServer((q, r) => {
  const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
  if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYYPIT[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(r);
});

let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }
// Teksti ladottu ja kirjasimet ladattu: raskaassa tekstissä (Burckhardt) ladonta ja kirjasinten jälkilataus siirtävät rivejä
// vielä 600 ms:n jälkeen, jolloin ennen sitä mitatut kohdat eivät osu.
const valmis = async pg => { await pg.waitForFunction(() => document.querySelector('#teksti [data-b]') && document.fonts.status === 'loaded', null, { timeout: 60000 }); await pg.waitForTimeout(150); };
// Palkkien yhteiset laidat (käyttäjän pyyntö 29.10.2026), palkit ja asetukset auki: musteen etäisyys ruudun reunasta laskettuna
// laatikoista ja tunnetuista sivuväleistä (pinomerkin alin kirja 4,425/24 svg:n leveydestä, osion nimi 0,04 em, edistyminen 0,058 em, kiekon kehä 0,84 px svg:n reunan
// sisällä, aikajanan päät ilman tikkuja; sivuvälit ja kehä mitattu pikseleistä 29.10.2026).
// Samalla raksin ja kiekon keskikohdat, navinäkymän värit ja ensimmäisen pääluvun merkki.
// (Päälukujen määrää ei verrata: lomittuvista pääluvuista voi näkyä vain yksi, karsiPaallekkaiset().)
const laidat = pg => pg.evaluate(() => {
  const q = s => document.querySelector(s), R = s => q(s).getBoundingClientRect(), cs = s => getComputedStyle(q(s)), em = s => parseFloat(cs(s).fontSize);
  const vw = document.documentElement.clientWidth, svg = R('#jana-svg'), xr = window.__luin.janaRajat(svg.width), r2 = x => +x.toFixed(2);
  const nakyy = s => q(s).getClientRects().length > 0;
  const sn = nakyy('#sivunapit'), kiekko = R('#lukija .ratas svg');
  // Ahtaassa navinäkymässä (mobiili, navi-alas) kirjanmerkki ja sivunapit ovat piilossa, 360 px:llä myös nuoli; Merkinnät on alapalkissa.
  const v = { km: nakyy('#km-nappi') ? R('#km-nappi svg').left : null, koti: R('.takaisin svg').left + 4.55 * R('.takaisin svg').width / 24,
    kohta: R('#jana-kohta').left + .04 * em('#jana-kohta'), etsi: R('#etsi-avaa').left, jana: svg.left + xr[0] };
  const o = { kiekko: vw - (kiekko.right - .84), pros: vw - (R('#jana-pros').right - .058 * em('#jana-pros')), jana: vw - (svg.left + xr[1]),
    [sn ? 'sivunapit' : 'nuoli']: sn || nakyy('#palkki-nuoli') ? vw - R(sn ? '#sivu-se' : '#palkki-nuoli').right : null };
  for (const k in v) if (v[k] === null) delete v[k]; for (const k in o) if (o[k] === null) delete o[k];
  for (const k in v) v[k] = r2(v[k]); for (const k in o) o[k] = r2(o[k]);
  // Etappimerkkien muste mahtuu janalle, ja ensimmäisen näkyvän pääluvun vasemmalle puolelle mahtuu kuvitteellinen
  // päälukumerkki (käyttäjän pyyntö 30.10.2026). Pääluvun musteen puolileveys = polku + kehän jiiri 1,033 (luin.html janaKarjet()).
  const J = window.__luin.JANA, kR = J.koko[1][0] + 1.033;
  const etapit = [...q('#jana-svg').querySelectorAll('.j1, .j2, .j3')].map(e => { const b = e.getBBox(), j = e.classList.contains('j1') ? 1.033 : 0; return { j1: !!j, v: b.x - j, o: b.x + b.width + j }; });
  const ekaJ1 = etapit.filter(e => e.j1).sort((a, b) => a.v - b.v)[0];
  const mahtuu = etapit.every(e => e.v >= xr[0] - .01 && e.o <= xr[1] + .01) && (!ekaJ1 || ekaJ1.v >= xr[0] + 2 * kR - .01);
  // Sivunappien nuolet ovat askeleen himmeämmät kuin muut navin napit (--huomio, käyttäjän pyyntö 8.11.2026).
  const koe = document.body.appendChild(document.createElement('span')); koe.style.color = 'var(--huomio)';
  const huomio = getComputedStyle(koe).color; koe.remove();
  return { v, o, kiekkoKeski: kiekko.left + kiekko.width / 2, harmaa: cs('.takaisin').color, huomio, kiekkoVari: cs('#lukija .ratas').color, nappiVari: cs('#sivu-ed svg').fill,
    j1: q('#jana-svg').querySelectorAll('.j1').length, j2: q('#jana-svg').querySelectorAll('.j2').length, mahtuu };
});
const raksiKeski = pg => pg.evaluate(() => { const r = document.querySelector('#asetukset .sulje svg').getBoundingClientRect(); return r.left + r.width / 2; });
const laidatOk = (l, vo, oo) => Object.values(l.v).every(x => Math.abs(x - vo) <= .35) && Object.values(l.o).every(x => Math.abs(x - oo) <= .35) &&
  l.kiekkoVari === l.harmaa && l.nappiVari === l.huomio && (l.j1 > 0 || l.j2 > 0) && l.mahtuu && Math.abs(l.raksi - l.kiekkoKeski) < .01;

palvelin.listen(0, async () => {
  const BASE = 'http://localhost:' + palvelin.address().port + '/';
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 412, height: 824 }, acceptDownloads: true })).newPage();
  const sivuvirheet = [];
  p.on('pageerror', e => sivuvirheet.push(e.message));
  const kuva = async n => { if (KUVAT) await p.screenshot({ path: path.join(KUVAT, n + '.png') }); };
  const tila = () => p.evaluate(() => ({ s: window.__luin.tila.sivu, n: window.__luin.tila.sivuja, a: window.__luin.tila.ankkuri }));
  // Mobiilissa (412 px) palkit ovat piilossa, kunnes ne avataan; avaus vain, jos ne ovat kiinni.
  const avaaPalkit = async () => { if (await p.evaluate(() => document.querySelector('#jana').hidden)) await p.click('#ala-nappi'); };
  const asetukset = async () => { await avaaPalkit(); await p.click('#lukija .ratas'); };

  // Valinta näkyvältä sivulta: kappaleen tekstisolmu, jossa on vähintään 40 merkkiä ja jonka valittava alku on sivualueella
  // (kappaleen ensimmäinen solmu voi olla lyhyt, esim. rivinvaihdon edeltä, jolloin valinta jäisi tyhjäksi). Jos sivulla
  // ei ole sopivaa, käännetään seuraavalle.
  await p.addInitScript(() => { window.__testiValinta = ilmanMerkintaa => {
    const L = window.__luin;
    for (let k = 0; k < 30; k++) {
      const sv = document.querySelector('#sivu').getBoundingClientRect();
      for (const el of document.querySelectorAll('#teksti p[data-b]')) {
        if (ilmanMerkintaa && el.querySelector('mark')) continue;
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let t;
        while ((t = tw.nextNode())) {
          if (t.length < 42 || t.parentElement.closest('a, sup, .fnref')) continue;
          const q = document.createRange(); q.setStart(t, 2); q.setEnd(t, 40);
          const r = q.getClientRects()[0];
          if (r && r.left >= sv.left && r.right <= sv.right && r.top >= sv.top && r.bottom <= sv.bottom) return q;
        }
      }
      if (!L.tila || L.tila.sivu >= L.tila.sivuja - 1) break;
      L.sivulle(L.tila.sivu + 1);
    }
  }; });
  await p.goto(BASE + 'luin.html');
  await p.evaluate(md => { localStorage.clear(); localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); }, MD);
  await p.goto('about:blank');
  await p.goto(BASE + 'luin.html#tuo');
  await p.waitForTimeout(600); await valmis(p);

  const r = await p.evaluate(() => {
    const d = window.__luin.nyt().doc;
    return { h2: document.querySelectorAll('#teksti h2').length, h3: document.querySelectorAll('#teksti h3').length,
      viitteet: document.querySelectorAll('.fnref').length, notes: d.notes, lohkot: document.querySelectorAll('#teksti [data-b]').length,
      lahteet: document.querySelectorAll('p.bib').length, varoitukset: d.warnings.length };
  });
  tulos('rakenne', r.viitteet === r.notes && r.lohkot > 0, JSON.stringify(r));
  // Jokainen lähdeviittaus osoittaa kirjallisuusluettelon kohtaan (myös numeroidun luettelon nro-N) tai lyhenteen selitykseen.
  const lv = await p.evaluate(() => { const a = [...document.querySelectorAll('a.lahde')], kohde = x => document.getElementById(x.getAttribute('href').slice(1));
    const ok = k => k && (k.classList.contains('bib') || (/^(lyh|nro)-/.test(k.id) || /^H[2-4]$/.test(k.tagName)) && k.closest('#teksti'));
    return { n: a.length, nro: a.filter(x => /^#nro-/.test(x.getAttribute('href'))).length, lyh: a.filter(x => kohde(x) && !kohde(x).classList.contains('bib') && !/^nro-/.test(kohde(x).id)).length,
      rikki: a.filter(x => !ok(kohde(x))).length }; });
  tulos('lähdeviittaukset', lv.rikki === 0, JSON.stringify(lv));
  await kuva('1-alku');

  // Sivutus: yksikään näkyvän sivun rivi ei saa ulottua sivualueen alle. Valikon alleviivausta
  // varten sukkela alleviivaus pois (oletus on päällä).
  await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset') || '{}'); a.sivutus = 'sivut'; a.auto = 0; a.av = 3; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await p.reload(); await p.waitForTimeout(500);
  const n = (await tila()).n;
  // Sivut käännetään testirajapinnalla: peräkkäiset näppäinpainallukset alle 120 ms:n välein ovat luin.html:lle pidetyn
  // näppäimen toistoa (TOISTO_MS), eivätkä ne käännä sivua.
  const leikattu = await p.evaluate(() => {
    const L = window.__luin, sv = document.querySelector('#sivu').getBoundingClientRect(); let v = 0;
    for (let s = 0; s < L.tila.sivuja; s++) {
      L.sivulle(s);
      const tw = document.createTreeWalker(document.querySelector('#teksti'), NodeFilter.SHOW_TEXT); let t;
      while ((t = tw.nextNode())) { const q = document.createRange(); q.selectNodeContents(t); for (const k of q.getClientRects()) if (k.width && k.left >= sv.left && k.right <= sv.right && k.bottom > sv.bottom + 0.5) v++; }
    }
    return v;
  });
  tulos('sivutus', leikattu === 0, n + ' sivua, leikkautuvia rivejä ' + leikattu);
  // Pääluku alkaa aina uudelta sivulta, ja alaluvun otsikon jälkeen samalla sivulla on vähintään kaksi tekstiriviä
  // (paitsi jos otsikko on sivun ensimmäinen). Rivit lasketaan tekstisolmujen laatikoista, ei koodin omasta mittarista.
  const otsikot = await p.evaluate(() => {
    const art = document.querySelector('#teksti'), ar = art.getBoundingClientRect(), st = window.__luin.tila.stride;
    const sar = r => Math.floor((r.left - ar.left + 2) / st); let h2huono = 0, h3huono = 0;
    for (const h of art.querySelectorAll('h2')) { const pv = h.previousElementSibling; if (pv && pv.tagName !== 'HR') { const rr = pv.getClientRects(); if (sar(rr[rr.length - 1]) >= sar(h.getClientRects()[0])) h2huono++; } }
    for (const h of art.querySelectorAll('h3')) {
      const r0 = h.getClientRects()[0], pp = sar(r0), rivit = new Set(); if (r0.top - ar.top < 2) continue;
      const tw = document.createTreeWalker(art, NodeFilter.SHOW_TEXT); let t;
      while ((t = tw.nextNode())) {
        if (!(h.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) || h.contains(t) || !t.textContent.trim() || t.parentElement.closest('h2,h3,h4,nav,.fntoggle,.sidenote')) continue;
        const q = document.createRange(); q.selectNodeContents(t); for (const k of q.getClientRects()) if (sar(k) === pp && k.height > 4) rivit.add(Math.round((k.top + k.bottom) / 16));
      }
      if (rivit.size < 2) h3huono++;
    }
    return { h2huono, h3huono, siirretty: document.querySelectorAll('h3.sivulle').length };
  });
  tulos('pääluku uudelle sivulle, alaluku ei yksin sivun pohjalle', otsikot.h2huono === 0 && otsikot.h3huono === 0, JSON.stringify(otsikot));

  // Jokaisen sivun kohta vie takaisin samalle sivulle (löysi tavutusrajan ja sisällyssivun viat).
  const harha = await p.evaluate(() => {
    const L = window.__luin, v = [];
    for (let s = 0; s < L.tila.sivuja; s++) {
      L.sivulle(s); const s0 = L.tila.sivu; L.mene(L.tila.ankkuri);
      if (L.tila.sivu !== s0) v.push(s0 + '→' + L.tila.sivu);
    }
    return v;
  });
  tulos('sivun kohta', harha.length === 0, harha.join(', '));

  // Koon muutos ja paluu: sama sivu ja sama ankkuri.
  await p.evaluate(s => window.__luin.sivulle(s), Math.floor(n / 3));
  const ennen = await tila();
  await asetukset();
  for (let i = 0; i < 3; i++) await p.click('#asetukset button[data-askel="1"]');
  for (let i = 0; i < 3; i++) await p.click('#asetukset button[data-askel="-1"]');
  await p.click('#asetukset .sulje'); await p.waitForTimeout(200);
  const jalkeen = await tila();
  tulos('koon paluu', ennen.s === jalkeen.s && ennen.a.b === jalkeen.a.b && ennen.a.o === jalkeen.a.o, 'sivu ' + ennen.s + ' → ' + jalkeen.s);
  await kuva('2-sivu');

  // Navinäkymä (verho) estää valinnasta alleviivaamisen (1.11.2026): suljetaan se ennen valintaa.
  if (await p.evaluate(() => !document.querySelector('#jana').hidden)) await p.click('#ala-nappi');
  // Alleviivaus valinnasta ja säilyminen.
  await p.evaluate(() => {
    const q = window.__testiValinta(false);
    getSelection().removeAllRanges(); getSelection().addRange(q); window.__luin.valinta();
  });
  await p.click('#pop button[data-k="ali"]');
  await p.reload(); await p.waitForTimeout(500);
  tulos('alleviivaus säilyy', await p.evaluate(() => document.querySelectorAll('mark.ali').length > 0));

  // Sukkela alleviivaus: valinta muuttuu heti alleviivaukseksi, mutta ei silloin, kun
  // alleviivaukset on piilotettu tekstistä. Piilotettuina niillä ei ole näkyvää viivaa.
  const autoAli = await p.evaluate(() => {
    const L = window.__luin, a = L.aset, valitse = () => {
      const q = window.__testiValinta(true);
      getSelection().removeAllRanges(); getSelection().addRange(q); L.valinta();
    };
    const n0 = L.nyt().merk.al.length;
    a.auto = 1; document.querySelector('#pop').hidden = true; valitse(); const n1 = L.nyt().merk.al.length;
    const popAuto = !document.querySelector('#pop').hidden;
    document.querySelector('#pop').hidden = true;
    a.alTekstissa = 0; document.documentElement.classList.add('ali-piilo'); valitse(); const n2 = L.nyt().merk.al.length;
    const viiva = getComputedStyle(document.querySelector('mark.ali')).backgroundImage === 'none' ? 'none' : 'underline';
    getSelection().removeAllRanges(); document.querySelector('#pop').hidden = true;
    L.nyt().merk.al.pop(); a.auto = 0; a.alTekstissa = 1; document.documentElement.classList.remove('ali-piilo');
    return { n0, n1, n2, viiva, popAuto };
  });
  tulos('sukkela alleviivaus', autoAli.n1 === autoAli.n0 + 1 && autoAli.n2 === autoAli.n1 && autoAli.viiva === 'none' && !autoAli.popAuto, JSON.stringify(autoAli));

  // Kirjaus valinnasta, säilyminen ja vienti oletusvalinnoilla (alleviivaukset ja kirjaukset).
  await p.evaluate(() => {
    const q = window.__testiValinta(true);
    getSelection().removeAllRanges(); getSelection().addRange(q); window.__luin.valinta();
  });
  await p.click('#pop button[data-k="kir"]');
  await p.keyboard.type('Testikirjaus');
  await p.click('#pop button[data-k="tallenna"]');
  await p.reload(); await p.waitForTimeout(500);
  await asetukset(); await p.click('#vie-osio summary');
  await p.click('#vie');
  const vahv = await p.textContent('#pop .esi');
  const [lataus] = await Promise.all([p.waitForEvent('download'), p.click('#pop button[data-k="ok"]')]);
  const vienti = fs.readFileSync(await lataus.path(), 'utf8');
  await p.click('#asetukset .sulje');
  tulos('kirjaus ja vienti', /\n> .+\n\nTestikirjaus\n/.test(vienti) && !/KIRJANMERKKI/.test(vienti) && / alleviivaukset ja kirjaukset\. Kirjanmerkkejä ja edistymisen tilannetta ei viedä\.$/.test(vahv),
    lataus.suggestedFilename() + ', ' + vienti.split('\n').length + ' riviä | ' + vahv);

  // Tuonti: kirjanmerkki ja lukukohta keskimmäiseen lukuun, vienti edistymisen kanssa, merkinnät
  // tyhjiksi, tuonti tiedostonvalinnasta. Merkintöjen pitää palata samoihin kohtiin.
  const osio = await p.evaluate(() => {
    const L = window.__luin, n = L.nyt(), toc = n.doc.toc, i = Math.floor(toc.length / 2), h = toc[i];
    n.merk.km.push({ id: 'testikm', b: h.b + 1, o: 5, s: n.txt[h.b + 1].slice(5, 45), t: 1, osio: h.text });
    L.mene({ b: h.b + 1, o: 0 });
    return { a: h.b, z: toc[i + 1] ? toc[i + 1].b : 1e9, nimi: h.text, merk: JSON.stringify(n.merk) };
  });
  await p.waitForTimeout(300);
  await asetukset(); await p.click('#vie-osio summary');
  await p.click('#vie-valinnat button[data-vie="vieKm"]'); await p.click('#vie-valinnat button[data-vie="vieEd"]');
  await p.click('#vie');
  const [lataus2] = await Promise.all([p.waitForEvent('download'), p.click('#pop button[data-k="ok"]')]);
  const vienti2 = fs.readFileSync(await lataus2.path(), 'utf8');
  await p.evaluate(() => { const n = window.__luin.nyt(); localStorage.setItem('luin-merkit:' + n.e.id, '{}'); });
  await p.reload(); await p.waitForTimeout(500);
  // Osittainen tuonti: kirjanmerkit ja edistymisen tilanne pois. Vahvistus kertoo, mitä jätetään
  // huomiotta, ja tiedostosta tulevat vain alleviivaukset ja kirjaukset.
  await asetukset(); await p.click('#tuo-osio summary');
  await p.click('#tuo-valinnat button[data-tuo="km"]'); await p.click('#tuo-valinnat button[data-tuo="ed"]');
  await p.click('#tuo');
  const vahv2 = await p.textContent('#pop .esi');
  const [valitsin] = await Promise.all([p.waitForEvent('filechooser'), p.click('#pop button[data-k="ok"]')]);
  await valitsin.setFiles({ name: 'merkinnat.md', mimeType: 'text/markdown', buffer: Buffer.from(vienti2) });
  await p.waitForFunction(() => document.querySelector('#tuo-tieto').textContent);
  const osit = await p.evaluate(() => { const m = window.__luin.nyt().merk;
    return { al: m.al.length, km: m.km.length, siirry: !!document.querySelector('#tuo-tieto button[data-siirry]'), tieto: document.querySelector('#tuo-tieto').textContent }; });
  tulos('osittainen tuonti', osit.al > 0 && osit.km === 0 && !osit.siirry &&
    vahv2 === 'Olet tuomassa tiedostosta alleviivaukset ja kirjaukset. Tiedoston mahdollisia kirjanmerkkejä ja edistymisen tilannetta ei tuoda.',
    JSON.stringify(osit) + ' | ' + vahv2);
  // Ilman valintoja nappia ei voi painaa.
  const pois = await p.evaluate(() => {
    const paina = (s, pois) => { let b; while ((b = [...document.querySelectorAll(s + ' button[aria-pressed="true"]')].find(x => !pois.includes(x.dataset.vie)))) b.click(); };
    paina('#tuo-valinnat', []); paina('#vie-valinnat', ['vieEd']);
    const r = { tuo: document.querySelector('#tuo').disabled, vie: document.querySelector('#vie').disabled,
      vieEd: document.querySelector('#vie-valinnat button[data-vie="vieEd"]').getAttribute('aria-pressed') };
    document.querySelector('#vie-valinnat button[data-vie="vieAl"]').click(); document.querySelector('#vie-valinnat button[data-vie="vieKi"]').click();
    r.palautettu = !document.querySelector('#vie').disabled;
    return r; });
  tulos('napit pois ilman valintoja', pois.tuo && pois.vie && pois.vieEd === 'true' && pois.palautettu, JSON.stringify(pois));
  await p.evaluate(() => { const n = window.__luin.nyt(); localStorage.setItem('luin-merkit:' + n.e.id, '{}'); });
  await p.reload(); await p.waitForTimeout(500);
  // Kaikki valittuna (oletus avattaessa) tuonti ei kysy vahvistusta vaan avaa tiedostonvalinnan.
  await asetukset(); await p.click('#tuo-osio summary');
  const [valitsin2] = await Promise.all([p.waitForEvent('filechooser'), p.click('#tuo')]);
  const popAuki = await p.isVisible('#pop');
  await valitsin2.setFiles({ name: 'merkinnat.md', mimeType: 'text/markdown', buffer: Buffer.from(vienti2) });
  await p.waitForSelector('#tuo-tieto button[data-siirry]');
  tulos('tuonti ilman vahvistusta', !popAuki);
  await p.evaluate(m => { window.__alkup = m; }, osio.merk);
  const vrt = await p.evaluate(() => {
    const m = window.__luin.nyt().merk, k = x => JSON.stringify({ al: x.al.map(h => [h.segs.map(s => [s.b, s.s, s.e]), h.n]), km: x.km.map(q => [q.b, q.o]) });
    return { tieto: document.querySelector('#tuo-tieto').textContent, merkit: document.querySelectorAll('mark.ali').length, sama: k(m) === k(JSON.parse(window.__alkup)) };
  });
  // Kuittaus peittää Tuo-napin, ja sen kyltti vie tuotuun sijaintiin.
  const kuittaus = await p.evaluate(() => {
    const pop = document.querySelector('#pop'), r = pop.getBoundingClientRect(), t = document.querySelector('#tuo').getBoundingClientRect();
    const keski = document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2);
    return { auki: !pop.hidden && pop.classList.contains('tuotu'), peittaa: pop.contains(keski), ots: pop.querySelector('.t-ots').textContent,
      kyltti: !!pop.querySelector('button.kyltti'), r: [r.left, r.top, r.width, r.height].map(Math.round) };
  });
  tulos('tuonnin kuittaus', kuittaus.auki && kuittaus.peittaa && kuittaus.ots === 'Merkinnät tuotu' && kuittaus.kyltti, JSON.stringify(kuittaus));
  await kuva('tuonnin-kuittaus');
  await p.click('#pop button.kyltti'); await p.waitForTimeout(400);
  const perilla = (await tila()).a;
  tulos('merkintöjen tuonti', vrt.sama && vrt.merkit > 0 && vienti2.includes('Sijainti: ') && vienti2.includes(osio.nimi) && /<!-- kohta/.test(vienti2) &&
    perilla.b >= osio.a && perilla.b < osio.z, vrt.tieto + ' | siirtymä lohkoon ' + perilla.b + ' (' + osio.nimi + ')');

  // Aikajana: viimeisen piirretyn luvun merkki vie sen otsikkoon (viimeinen pääluku ei aina mahdu janan loppuun).
  await avaaPalkit();
  const kohde = await p.evaluate(() => {
    // Ylin tekstissä oleva taso (Beauvoirin kaltaisessa tekstissä luvut ovat osioita, md.js laske).
    const sel = ['.j1', '.j2', '.j3'].find(c => document.querySelector('#jana-svg ' + c));
    const g = [...document.querySelectorAll('#jana-svg ' + sel)].map(e => e.parentNode).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).pop();
    const bb = g.getBoundingClientRect(); return { x: bb.left + bb.width / 2, y: bb.top + bb.height / 2, nimi: g.querySelector('title').textContent };
  });
  await p.mouse.click(kohde.x, kohde.y); await p.waitForTimeout(150);
  tulos('aikajanan hyppy', (await p.textContent('#jana-kohta')) === kohde.nimi, kohde.nimi);
  await kuva('3-aikajana');

  // Haku: osumien määrä sama kuin riippumattomalla säännöllisellä lausekkeella (sanan alku,
  // fraasi peräkkäin, lainausmerkeissä kokonainen sana), ja osuman valinta vie sen sivulle ja
  // korostaa juuri sen; Enter vie seuraavaan.
  const haku = await p.evaluate(() => {
    const L = window.__luin, n = L.nyt(), K = '[\\p{L}\\p{N}\\p{M}]', v = [];
    const sanat = n.txt.map(t => t.match(/[\p{L}\p{N}\p{M}]+/gu) || []);
    // Fraasin sanat kolmanneksen jälkeisestä lohkosta, jonka neljännen sanan alku esiintyy ainakin kolmesti.
    const laske = re => n.txt.reduce((a, t) => a + (t.match(re) || []).length, 0);
    const b = sanat.findIndex((s, i) => i > n.txt.length / 3 && s.length > 8 && s[3].length >= 6 && s[4].length >= 4 &&
      laske(new RegExp('(?<!' + K + ')' + s[3].slice(0, 4), 'giu')) >= 3);
    const w = sanat[b];
    const kokeet = [
      [w[3].slice(0, 4), new RegExp('(?<!' + K + ')' + w[3].slice(0, 4), 'giu')],
      ['"' + w[3] + '"', new RegExp('(?<!' + K + ')' + w[3] + '(?!' + K + ')', 'giu')],
      [w[3] + ' ' + w[4].slice(0, 3), new RegExp('(?<!' + K + ')' + w[3] + K + '*[^\\p{L}\\p{N}\\p{M}]+' + w[4].slice(0, 3), 'giu')],
      ['”' + w[3] + '” ' + w[4], new RegExp('(?<!' + K + ')' + w[3] + '[^\\p{L}\\p{N}\\p{M}]+' + w[4], 'giu')]];
    kokeet.forEach(([q, re]) => { const a = L.etsi(q).n, c = laske(re); if (a !== c || !a) v.push(q + ': ' + a + ' ≠ ' + c); });
    // Alaviitteet mukaan: osumia on lisäksi alaviitteiden teksteissä (ilman numeroa ja tavuviivoja).
    const viit = [...document.querySelectorAll('#teksti .sidenote')].map(s => { const c = s.cloneNode(true); c.querySelector('.fnnum')?.remove(); return c.textContent.replace(/\u00ad/g, ''); });
    const laskeV = re => viit.reduce((a, t) => a + (t.match(re) || []).length, 0);
    kokeet.forEach(([q, re]) => { const a = L.etsi(q, 1).n, c = laske(re) + laskeV(re); if (a !== c) v.push(q + ' (alaviitteet): ' + a + ' ≠ ' + c); });
    return { v, q: w[3].slice(0, 4) };
  });
  await p.click('#etsi-avaa'); await p.keyboard.type(haku.q); await p.waitForTimeout(300);
  const osumia = await p.locator('#haku .osuma').count(), valittava = Math.min(2, osumia - 1);
  await p.click('#haku .osuma[data-i="' + valittava + '"]'); await p.waitForTimeout(150);
  const hv = await p.evaluate(i => {
    const L = window.__luin, h = L.nyt().haku, o = h.osumat[i], hl = CSS.highlights.get('haku'), r = hl && [...hl][0];
    const rr = r && r.getBoundingClientRect(), sv = document.querySelector('#sivu').getBoundingClientRect();
    return { kiinni: document.querySelector('#haku').hidden, teksti: r && r.toString().replace(/\u00ad/g, ''), odotus: o.n ? null : L.nyt().txt[o.b].slice(o.s, o.e),
      nakyy: !!rr && rr.left >= sv.left && rr.right <= sv.right && rr.top >= sv.top && rr.bottom <= sv.bottom, kohta: L.tila.ankkuri.b === o.b && L.tila.ankkuri.o === o.a, viite: !!o.n };
  }, valittava);
  await p.click('#etsi-avaa'); await p.waitForTimeout(100);
  const merkitty = await p.evaluate(() => document.querySelector('#haku .osuma[aria-current]')?.dataset.i);
  await p.click('#haku input'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  const seur = await p.evaluate(() => window.__luin.nyt().haku.valittu);
  tulos('haku', !haku.v.length && !hv.viite && hv.kiinni && hv.teksti === hv.odotus && hv.nakyy && hv.kohta && merkitty === String(valittava) && seur === (valittava + 1) % osumia,
    haku.v.join(', ') || haku.q + ': ' + osumia + ' osumaa, valittu ' + (valittava + 1) + '. näkyy ja on korostettu, Enter → ' + (seur + 1) + '.');

  // Alaviitteen osuma sivutettuna: sanalle, jota on vain alaviitteissä, valinta avaa alaviitteen
  // ponnahduslaatikkoon viitenumeron sivulla ja korostaa osuman siinä. Kytkin alaviitteet pois
  // poistaa osumat ja tallentuu; takaisin päälle palauttaa ne.
  await p.evaluate(() => document.body.click()); await p.waitForTimeout(100);
  const vq = await p.evaluate(() => {
    const L = window.__luin, n = L.nyt();
    for (const s of document.querySelectorAll('#teksti .sidenote')) {
      const c = s.cloneNode(true); c.querySelector('.fnnum')?.remove();
      for (const w of c.textContent.replace(/\u00ad/g, '').match(/[\p{L}]{8,}/gu) || []) if (!L.etsi(w).n && L.etsi(w, 1).n) return w;
    }
  });
  await p.click('#etsi-avaa'); await p.fill('#haku input', vq); await p.waitForTimeout(300);
  await p.click('#haku .osuma[data-i="0"]'); await p.waitForTimeout(200);
  const va = await p.evaluate(() => {
    const L = window.__luin, h = L.nyt().haku, o = h.osumat[0], pop = document.querySelector('#pop'), hl = CSS.highlights.get('haku'), r = hl && [...hl][0];
    const rr = r && r.getBoundingClientRect(), pr = pop.getBoundingClientRect(), fn = document.querySelector('#teksti label.fnref[for="fn' + o.n + '"]').getBoundingClientRect();
    const sv = document.querySelector('#sivu').getBoundingClientRect();
    return { n: o.n, viite: !pop.hidden && pop.classList.contains('viite'), teksti: r && r.toString().replace(/\u00ad/g, ''),
      sisalla: !!rr && pop.contains(r.startContainer) && rr.top >= pr.top && rr.bottom <= pr.bottom, fnSivulla: fn.left >= sv.left && fn.right <= sv.right };
  });
  await p.evaluate(() => document.body.click()); await p.waitForTimeout(100);
  await p.click('#etsi-avaa'); await p.click('#haku .h-viit'); await p.waitForTimeout(200);
  const vk = await p.evaluate(() => ({ osumia: document.querySelectorAll('#haku .osuma').length, painettu: document.querySelector('#haku .h-viit').getAttribute('aria-pressed'),
    tallessa: JSON.parse(localStorage.getItem('luin-asetukset')).hakuViit, auki: !document.querySelector('#haku').hidden }));
  await p.click('#haku .h-viit'); await p.waitForTimeout(200);
  const vk2 = await p.locator('#haku .osuma').count();
  await p.click('#haku .sulje');
  tulos('alaviitehaku', va.viite && va.teksti && va.teksti.toLowerCase() === vq.toLowerCase() && va.sisalla && va.fnSivulla && vk.osumia === 0 && vk.painettu === 'false' && vk.tallessa === 0 && vk.auki && vk2 > 0,
    vq + ': alaviite ' + va.n + ' ponnahduslaatikossa, korostus ' + JSON.stringify(va.teksti) + (va.sisalla ? ' laatikossa' : ' EI laatikossa') + '; kytkin pois → ' + vk.osumia + ' osumaa, päälle → ' + vk2 + '.');

  // Aikajanan veto sivutettuna: voimassa oleva kohta ja sivu pysyvät vedon ajan, vedettävä
  // osoitin hyppää sivun alusta toiseen, ja irrotus vie sille sivulle. Jokaisen sivun alku vie
  // takaisin samalle sivulle.
  const alut = await p.evaluate(() => {
    const L = window.__luin, v = [];
    for (let i = 0; i < L.tila.sivuja; i++) { L.mene(L.sivunAlku(i)); if (L.tila.sivu !== i) v.push(i + '→' + L.tila.sivu); }
    return v;
  });
  tulos('sivujen alut', alut.length === 0, alut.slice(0, 6).join(', '));
  const veto = async (x0, x1, askelia) => {
    // Aikajanan päät palkkien laidoissa ja janan korkeus (luin.html: janaRajat, JANA.y; 29.10.2026).
    const r = await p.evaluate(() => { const b = document.querySelector('#jana-svg').getBoundingClientRect(), L = window.__luin, xr = L.janaRajat(b.width);
      return { l: b.left, w: b.width, y: b.top + L.JANA.y, x0: xr[0], x1: xr[1] }; });
    const ennen = await p.evaluate(() => ({ s: window.__luin.tila.sivu, a: JSON.stringify(window.__luin.tila.ankkuri), y: scrollY }));
    await p.mouse.move(r.l + x0 * r.w, r.y); await p.mouse.down();
    // xv: osoittimen paikat vasta, kun painallus on vetoa (luin.html JANA_VETO_PX = 10 px sivusuunnassa).
    const xt = new Set(), xv = new Set(); let pysyi = true, haamu = true, raja = true;
    for (let i = 1; i <= askelia; i++) {
      const dx = (x1 - x0) * i / askelia * r.w;
      await p.mouse.move(r.l + x0 * r.w + dx, r.y); await p.waitForTimeout(20);
      const t = await p.evaluate(() => ({ s: window.__luin.tila.sivu, a: JSON.stringify(window.__luin.tila.ankkuri), y: scrollY,
        g: document.querySelector('#j-veto')?.getAttribute('transform'), h: !!document.querySelector('#jana-svg .haamu'),
        l: document.querySelector('#j-luettu')?.getAttribute('d'),
        e: [...document.querySelectorAll('#jana-svg g[data-f]')].map(g => [+g.dataset.f, g.classList.contains('tuleva')]) }));
      if (t.s !== ennen.s || t.a !== ennen.a || t.y !== ennen.y) pysyi = false;
      if (!t.g || !t.h) haamu = false; else { xt.add(parseFloat(t.g.slice(10))); if (Math.abs(dx) >= 10) xv.add(parseFloat(t.g.slice(10))); }
      // Luetun osan raja seuraa vedettävää osoitinta (käyttäjän pyyntö 22.10.2026).
      if (t.g) {
        const gx = parseFloat(t.g.slice(10)), lx = parseFloat(t.l.split('H').pop()), f = (gx - r.x0) / (r.x1 - r.x0);
        if (Math.abs(gx - lx) > 0.01 || t.e.some(([ef, tul]) => tul !== ef > f + 1e-9)) raja = false;
      }
    }
    await p.mouse.up(); await p.waitForTimeout(150);
    const jalkeen = await p.evaluate(() => ({ s: window.__luin.tila.sivu, a: window.__luin.tila.ankkuri, y: scrollY,
      g: !!document.querySelector('#j-veto'), h: !!document.querySelector('#jana-svg .haamu') }));
    return { ennen, xt: [...xt], xv: [...xv], pysyi, haamu, raja, jalkeen, r };
  };
  // Sivutettuna veto pysähtyy vain portaille (janaPysakit(): tekstin alku, luvut ja osiot, kirjanmerkit, majakka, voimassa oleva
  // kohta, viimeinen sivu ja väliportaat; kohdat eivät ole portaita), myös kun aikajanalla näkyvät vain pääluvut eikä
  // kirjanmerkkejä. Portaat luetaan ennen vetoa, koska irrotus siirtää voimassa olevan kohdan (porras) ja majakan.
  await p.evaluate(() => { const L = window.__luin; L.aset.janaTasot = [1]; L.aset.kmJanalla = 0; L.mene({ b: 0, o: 0 }); });
  await p.waitForTimeout(100);
  const pys = await p.evaluate(() => { const L = window.__luin, n = L.nyt(), o = k => (n.cum[k.b] + k.o) / n.total;
    const b = document.querySelector('#jana-svg').getBoundingClientRect(), xr = L.janaRajat(b.width);
    return L.janaPysakit().map(m => { const t = m.k.o === 0 && n.doc.toc.find(t => t.b === m.k.b);
      return { x: xr[0] + o(m.k) * (xr[1] - xr[0]), k: m.k.b + ':' + m.k.o, lvl: t ? t.lvl : 0 }; }); });
  const vs = await veto(0.2, 0.3, 40);
  await p.evaluate(() => { const L = window.__luin; L.aset.janaTasot = [1, 2, 3]; L.aset.kmJanalla = 1; });
  const pysakki = x => pys.find(s => Math.abs(s.x - x) < 0.01);
  const kvantti = vs.xv.length > 0 && vs.xv.every(x => pysakki(x)), piilotettu = vs.xv.some(x => (pysakki(x) || {}).lvl === 2);
  const perille = pys.some(s => s.k === vs.jalkeen.a.b + ':' + vs.jalkeen.a.o);
  tulos('aikajanan veto sivutettuna', vs.pysyi && vs.haamu && vs.raja && kvantti && piilotettu && perille && !vs.jalkeen.g && !vs.jalkeen.h && vs.jalkeen.s !== vs.ennen.s,
    'sivu ' + (vs.ennen.s + 1) + ' → ' + (vs.jalkeen.s + 1) + ', vedon paikkoja ' + vs.xv.length + ' (' + vs.xt.length + ' / 40 askelta)' +
    (kvantti ? ', kaikki portaita' : ', EI portaita') + (piilotettu ? ', myös piilotettuja osioita' : ', ei piilotettuja osioita') + (perille ? ', irrotus portaalle' : ', irrotus EI portaalle'));

  // Kirjanmerkin nauha kappaleen alussa: ensimmäisen rivin yläpuolella tai sisennyksessä, ei
  // reunuksessa eikä tekstin päällä. Oletuskoossa tilaa on joka lohkon yläpuolella, paitsi
  // sisennystilassa kappaleeseen kiinni olevalla koodilohkolla (pre), joka saa olla reunuksessa.
  // Molemmat kappalejaot, jokainen sivu, kirjanmerkki joka lohkon alussa.
  const kappalejako = async kpl => {
    await asetukset(); await p.click('#asetukset [data-a="kappale"] button[data-arvo="' + kpl + '"]');
    await p.click('#asetukset .sulje'); await p.waitForTimeout(100);
  };
  // Reunukseen nauha saa mennä vain, kun kappaleen yläpuolella ei ole tilaa (otsikon alla; luin.html merkitsee data-ahdas).
  const nauhat = { yla: 0, sis: 0, ahdas: 0, reunus: [], paalla: [] };
  for (const kpl of ['vali', 'sisennys']) {
    await kappalejako(kpl);
    const v = await p.evaluate(kpl => {
      const L = window.__luin, n = L.nyt(), alkup = n.merk.km, v = { yla: 0, sis: 0, ahdas: 0, reunus: [], paalla: [] };
      n.merk.km = n.blocks.map((el, b) => ({ id: 'k' + b, b, o: 0, s: n.txt[b].slice(0, 40), t: 0, osio: '' }));
      for (let s = 0; s < L.tila.sivuja; s++) {
        L.mene(L.sivunAlku(s));
        const rivit = [];
        const tw = document.createTreeWalker(document.querySelector('#teksti'), NodeFilter.SHOW_TEXT); let t;
        while ((t = tw.nextNode())) {
          if (t.parentElement.closest('.sidenote,.luin-ui,input') || !t.nodeValue.trim()) continue;
          const fs = parseFloat(getComputedStyle(t.parentElement).fontSize), q = document.createRange(); q.selectNodeContents(t);
          for (const x of q.getClientRects()) rivit.push({ l: x.left, r: x.right, t: x.top + 0.41 * fs, b: x.bottom - 0.09 * fs });
        }
        document.querySelectorAll('.km').forEach(m => {
          const b = +m.dataset.k.slice(1), el = n.blocks[b], mr = m.getBoundingClientRect();
          const tt = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let e;
          while ((e = tt.nextNode()) && e.parentElement.closest('.sidenote,.fnref,.luin-ui,input'));
          const q = document.createRange(); q.setStart(e, 0); q.setEnd(e, 1); const rs = q.getClientRects(), fr = rs[rs.length - 1];
          const fs = parseFloat(getComputedStyle(e.parentElement).fontSize);
          if (mr.bottom <= fr.top + 0.41 * fs + 0.5 && Math.abs(mr.left - fr.left) < 0.5) v.yla++;
          else if (mr.right <= fr.left && mr.left >= el.getBoundingClientRect().left) v.sis++;
          else if (m.hasAttribute('data-ahdas')) v.ahdas++;
          else if (el.tagName !== 'PRE') v.reunus.push(kpl + ' ' + b);
          if (rivit.some(x => x.r > mr.left + 0.5 && x.l < mr.right - 0.5 && x.b > mr.top + 0.5 && x.t < mr.bottom - 0.5)) v.paalla.push(kpl + ' ' + b);
        });
      }
      n.merk.km = alkup; L.mene(L.tila.ankkuri);
      return v;
    }, kpl);
    nauhat.yla += v.yla; nauhat.sis += v.sis; nauhat.ahdas += v.ahdas; nauhat.reunus.push(...v.reunus); nauhat.paalla.push(...v.paalla);
  }
  await kappalejako('vali');
  tulos('kirjanmerkin nauha kappaleen alussa', !nauhat.reunus.length && !nauhat.paalla.length,
    'yläpuolella ' + nauhat.yla + ', sisennyksessä ' + nauhat.sis + ', ahtaassa reunuksessa ' + nauhat.ahdas + (nauhat.reunus.length ? ', reunuksessa ' + nauhat.reunus.slice(0, 4) : '') + (nauhat.paalla.length ? ', tekstin päällä ' + nauhat.paalla.slice(0, 4) : ''));

  // Kirjanmerkkinappi (käyttäjän päätös 22.10.2026): merkki näkymän ylimmän kappalejaon alkuun. Jos sivulla ei
  // ole yhtään kappaleen alkua, merkki tulee edelliseen kappalejakoon ja näkymä siirtyy taaksepäin sivunkäännöin.
  const alkuSivulla = () => p.evaluate(() => { const L = window.__luin, n = L.nyt(), al = document.querySelector('#teksti, article, main') && 0, a = L.tila;
    const art = n.blocks[0].parentElement, l = art.getBoundingClientRect().left;
    for (let b = 0; b < n.blocks.length; b++) { const r = n.blocks[b].getClientRects()[0]; if (r && Math.floor((r.left - l + 2) / a.stride) === a.sivu) return b; } return -1; });
  const kesken = await p.evaluate(() => { const L = window.__luin; for (let s = 3; s < L.tila.sivuja; s++) { L.mene(L.sivunAlku(s)); if (L.tila.ankkuri.o > 0) return { s, b: L.tila.ankkuri.b }; } });
  const odotettu = await alkuSivulla();
  const kmEnnen = await p.evaluate(() => window.__luin.nyt().merk.km.length);
  await p.click('#km-nappi'); await p.waitForTimeout(100);
  const kmNyt = await p.evaluate(() => ({ s: window.__luin.tila.sivu, km: window.__luin.nyt().merk.km.map(k => k.b + ':' + k.o), lit: document.querySelector('#km-nappi').getAttribute('aria-pressed'), nauhoja: document.querySelectorAll('.km').length }));
  await p.click('#km-nappi'); await p.waitForTimeout(100);
  const kmPois = await p.evaluate(() => window.__luin.nyt().merk.km.length);
  tulos('kirjanmerkki ylimpään sivulla alkavaan kappaleeseen', odotettu > kesken.b && kmNyt.s === kesken.s && kmNyt.km.indexOf(odotettu + ':0') >= 0 && kmNyt.lit === 'true' && kmNyt.nauhoja >= 1 && kmPois === kmEnnen,
    'sivu ' + (kesken.s + 1) + ', kirjanmerkki ' + odotettu + ':0 (kesken ollut ' + kesken.b + '), toinen painallus poisti');
  // Sivu ilman kappaleen alkua: etsitään sivu, jolla alkuSivulla() on -1, ja tarkistetaan paluu edelliseen kappalejakoon.
  const tyhja = await p.evaluate(() => { const L = window.__luin, n = L.nyt(), l = n.blocks[0].parentElement.getBoundingClientRect().left;
    const alut = new Set(n.blocks.map(el => { const r = el.getClientRects()[0]; return r ? Math.floor((r.left - l + 2) / L.tila.stride) : -1; }));
    for (let s = 1; s < L.tila.sivuja; s++) if (!alut.has(s)) { L.mene(L.sivunAlku(s)); if (!L.tila.ankkuri.ed && L.tila.sivu === s) return { s, b: L.tila.ankkuri.b }; } return null; });
  if (tyhja) {
    await p.click('#km-nappi'); await p.waitForTimeout(100);
    const t2 = await p.evaluate(() => ({ s: window.__luin.tila.sivu, km: window.__luin.nyt().merk.km.map(k => k.b + ':' + k.o) }));
    tulos('kirjanmerkki edelliseen kappalejakoon, kun sivulla ei ole alkua', t2.s < tyhja.s && t2.km.indexOf(tyhja.b + ':0') >= 0, 'sivu ' + (tyhja.s + 1) + ' → ' + (t2.s + 1) + ', kirjanmerkki ' + tyhja.b + ':0');
    await p.click('#km-nappi'); await p.waitForTimeout(100);
  } else console.log('HUOM  ei sivua ilman kappaleen alkua tässä tekstissä');

  // Vieritys: luettu kohta → mene() → sama kohta (ei ajaudu riviä ylöspäin).
  await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset')); a.sivutus = 'vieritys'; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await p.reload(); await p.waitForTimeout(400);
  const ajautuma = await p.evaluate(() => {
    const L = window.__luin, H = document.documentElement.scrollHeight, v = [];
    for (let y = 0; y < H - innerHeight; y += 377) {
      window.scrollTo(0, y); const a = L.nykyinenKohta(); L.mene(a); const c = L.nykyinenKohta();
      if (a.b !== c.b || a.o !== c.o) v.push(y + ': ' + a.b + '/' + a.o + ' → ' + c.b + '/' + c.o);
    }
    return v;
  });
  tulos('vierityksen kohta', ajautuma.length === 0, ajautuma.slice(0, 4).join(', '));

  // Alaviitteen osuma vierityksessä: kapealla ruudulla alaviite avautuu tekstin sisään, ja sekä
  // viitenumero että korostettu osuma ovat yläpalkin ja alapalkin välissä.
  await avaaPalkit(); await p.waitForTimeout(150);
  await p.click('#etsi-avaa'); await p.fill('#haku input', vq); await p.waitForTimeout(300);
  await p.click('#haku .osuma[data-i="0"]'); await p.waitForTimeout(200);
  const vav = await p.evaluate(() => {
    const L = window.__luin, o = L.nyt().haku.osumat[0], hl = CSS.highlights.get('haku'), r = hl && [...hl][0], rr = r && r.getBoundingClientRect();
    const yla = document.querySelector('.ylapalkki').getBoundingClientRect().bottom, ala = document.querySelector('#ala').getBoundingClientRect().top;
    const fn = document.querySelector('#teksti label.fnref[for="fn' + o.n + '"]').getBoundingClientRect(), huom = document.querySelector('#teksti .sidenote[data-n="' + o.n + '"]');
    return { auki: document.querySelector('#fn' + o.n).checked && getComputedStyle(huom).display === 'block', korostus: !!r && huom.contains(r.startContainer),
      nakyy: !!rr && rr.top >= yla && rr.bottom <= ala, fn: fn.top >= yla && fn.bottom <= ala, y: rr && [Math.round(fn.top), Math.round(rr.top), Math.round(ala)] };
  });
  tulos('alaviitehaku vierityksessä', vav.auki && vav.korostus && vav.nakyy && vav.fn, JSON.stringify(vav));
  await p.reload(); await p.waitForTimeout(400);

  // Aikajanan veto vierityksessä: sivu ei vierity vedon aikana, osoitin liikkuu vapaasti.
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(100);
  await avaaPalkit();
  const vv = await veto(0.2, 0.3, 40);
  tulos('aikajanan veto vierityksessä', vv.pysyi && vv.haamu && vv.raja && !vv.jalkeen.g && !vv.jalkeen.h && vv.jalkeen.y > vv.ennen.y && vv.xt.length > 2 && vv.xt.every((x, i) => !i || x > vv.xt[i - 1]),
    'scrollY ' + vv.ennen.y + ' → ' + Math.round(vv.jalkeen.y) + ', osoittimen paikkoja ' + vv.xt.length + ' / 40 askelta');

  // Vierityksessä ei ole magneettia: napautus 5 px pääluvun merkin oikealla puolella vie
  // suhteelliseen kohtaan eikä otsikkoon.
  const mg = await p.evaluate(() => { const L = window.__luin, n = L.nyt(), t = n.doc.toc.filter(x => x.lvl === 1)[3];
    const b = document.querySelector('#jana-svg').getBoundingClientRect(), xr = L.janaRajat(b.width), w = xr[1] - xr[0];
    return { x: b.left + xr[0] + (n.cum[t.b] / n.total) * w + 5, y: b.top + L.JANA.y, b: t.b, w, x0: xr[0] }; });
  await p.mouse.click(mg.x, mg.y); await p.waitForTimeout(150);
  const mgA = await p.evaluate(m => { const L = window.__luin, n = L.nyt(), a = L.tila.ankkuri, r = document.querySelector('#jana-svg').getBoundingClientRect();
    return { k: a.b + ':' + a.o, ero: r.left + m.x0 + (n.cum[a.b] + a.o) / n.total * m.w - m.x }; }, mg);
  tulos('ei magneettia vierityksessä', mgA.k !== mg.b + ':0' && Math.abs(mgA.ero) < 1.5, 'otsikko ' + mg.b + ':0, perillä ' + mgA.k + ', ero napautukseen ' + mgA.ero.toFixed(2) + ' px');

  // Kirjanmerkin nauha (käyttäjän pyyntö 4.11.2026): osuma nauhaan vie tasan kirjanmerkkiin myös 2,5 px keskeltä
  // (nauha 6,2 px), mutta saman x:n napautus viivalla vie yhä suhteelliseen kohtaan. Kirjanmerkki on pääluvun
  // jälkeisen kappaleen alussa, joten sivutettuna lähin pysäkki olisi otsikko.
  const kmj = await p.evaluate(() => { const L = window.__luin, n = L.nyt(), t = n.doc.toc.filter(x => x.lvl === 1)[3], b = t.b + 1;
    n.merk.km.push({ id: 'testikm-jana', b, o: 0, s: n.txt[b].slice(0, 40), t: 1, osio: t.text }); L.mene({ b: 0, o: 0 });
    return { b, f: n.cum[b] / n.total }; });
  await p.waitForTimeout(300);
  const kmjNapsu = async (dx, y) => {
    await p.evaluate(() => window.__luin.mene({ b: 0, o: 0 })); await p.waitForTimeout(300);
    const r = await p.evaluate(f => { const L = window.__luin, b = document.querySelector('#jana-svg').getBoundingClientRect(), xr = L.janaRajat(b.width);
      const x = b.left + xr[0] + f * (xr[1] - xr[0]), e = [...document.querySelectorAll('#jana-svg .j-km')].find(e => { const q = e.getBoundingClientRect(); return Math.abs((q.left + q.right) / 2 - x) < .5; });
      return { x, top: b.top, piirretty: !!e }; }, kmj.f);
    await p.mouse.click(r.x + dx, r.top + y); await p.waitForTimeout(300);
    const a = await p.evaluate(() => window.__luin.tila.ankkuri);
    return { k: a.b + ':' + a.o, piirretty: r.piirretty };
  };
  const JK = await p.evaluate(() => window.__luin.JANA), kmjT = [await kmjNapsu(-2.5, JK.km + 4), await kmjNapsu(2.5, JK.km + 4), await kmjNapsu(2.5, JK.y)];
  await p.evaluate(() => { const L = window.__luin, n = L.nyt(); n.merk.km = n.merk.km.filter(k => k.id !== 'testikm-jana'); L.mene({ b: 0, o: 0 }); });
  await p.waitForTimeout(300);
  tulos('kirjanmerkin nauha aikajanalla', kmjT[0].piirretty && kmjT[0].k === kmj.b + ':0' && kmjT[1].k === kmj.b + ':0' && kmjT[2].k !== kmj.b + ':0',
    'kirjanmerkki ' + kmj.b + ':0; nauha −2,5 px → ' + kmjT[0].k + ', +2,5 px → ' + kmjT[1].k + ', viiva +2,5 px → ' + kmjT[2].k);

  // Paluumajakka: hyppy jättää majakan (laatikon tekstin sisäinen linkki, haku ja aikajana ≥ 50 %), paluu vie samaan kohtaan ja poistaa sen,
  // pieni hyppy ei jätä.
  const mj = await p.evaluate(async () => {
    const L = window.__luin, n = L.nyt().blocks.length, nakyy = () => !document.getElementById('majakka').hidden;
    const odota = () => new Promise(r => setTimeout(r, 300));
    // Edellisen hypyn hiljainen jakso (250 ms) ohittaisi vierityksen, jolloin ankkuri jäisi vanhaksi.
    await odota(); window.scrollTo(0, 1000); await odota();
    const a = Object.assign({}, L.tila.ankkuri), y = scrollY;
    L.hyppaa({ b: n - 1, o: 0 }, false, false, 'linkki'); await odota();
    const iso = nakyy();
    // Lähtökohta jäi taakse: nuoli ylös.
    const ylos = document.getElementById('majakka').classList.contains('ylos');
    document.getElementById('majakka-palaa').click(); await odota();
    const takaisin = L.tila.ankkuri.b === a.b && L.tila.ankkuri.o === a.o && Math.abs(scrollY - y) < 2 && !nakyy();
    // Aikajanalta tehty hyppy: alle 10 % ei jätä mitään, 10–50 % vain kummitusmerkin, yli 50 % myös laatikon (22.10.2026).
    const N = L.nyt(), kummi = () => !!L.majakka() && !!document.querySelector('#jana-svg .j-majakka');
    const kohdassa = osuus => { const i = N.cum.findIndex(c => c / N.total >= osuus); return Math.max(i, 1); };
    const hyppyJanalta = async (lahto, osuus) => {
      window.scrollTo(0, 0); await odota(); await odota();
      L.hyppaa({ b: lahto, o: 0 }); await odota(); await odota();
      L.hyppaa({ b: kohdassa(osuus), o: 0 }, false, false, 'jana'); await odota();
      return { maj: !!L.majakka(), laatikko: nakyy() };
    };
    const j5 = await hyppyJanalta(0, 0.05), j30 = await hyppyJanalta(0, 0.3), j90 = await hyppyJanalta(0, 0.9);
    const pieni = !j5.maj, alle50 = j30.maj && !j30.laatikko, yli50 = j90.maj && j90.laatikko && kummi();
    // Muu kuin aikajanan hyppy ei kuulu kynnyksiin: pieni siirtymäkin jättää kummituksen, mutta ei laatikkoa.
    window.scrollTo(0, 0); await odota(); await odota();
    L.hyppaa({ b: kohdassa(0.05), o: 0 }); await odota();
    const muu = kummi() && !nakyy();
    // Lähdeviittaus jättää laatikon pienelläkin siirtymällä.
    window.scrollTo(0, 0); await odota(); await odota();
    L.hyppaa({ b: kohdassa(0.05), o: 0 }, false, false, 'linkki'); await odota();
    const lahde = kummi() && nakyy();
    // Haku jättää laatikon (toistaiseksi, 6.11.2026).
    window.scrollTo(0, 0); await odota(); await odota();
    L.hyppaa({ b: kohdassa(0.05), o: 0 }, true); await odota();
    const haku = kummi() && nakyy();
    return { iso, ylos, takaisin, pieni, alle50, yli50, muu, lahde, haku, j5, j30, j90 };
  });
  tulos('paluumajakka', mj.iso && mj.ylos && mj.takaisin && mj.pieni && mj.alle50 && mj.yli50 && mj.muu && mj.lahde && mj.haku, JSON.stringify(mj));

  // Sisällysluettelon linkki ei jätä majakkaa, vaikka vie kirjan loppuun (22.10.2026).
  const sl = await p.evaluate(async () => {
    const L = window.__luin, odota = () => new Promise(r => setTimeout(r, 300)), nav = [...document.querySelectorAll('nav.sisallys a[data-go]')];
    if (!nav.length) return { ohitettu: true };
    // Palkit auki: tekstialueen linkki ei toimi (26.10.2026), joten ne suljetaan ensin.
    if (!document.querySelector('#jana').hidden) document.querySelector('#ala-nappi').click();
    window.scrollTo(0, 0); await odota(); await odota();
    nav[nav.length - 1].click(); await odota();
    return { linkkeja: nav.length, siirtyi: scrollY > 2 * innerHeight, majakka: !document.getElementById('majakka').hidden };
  });
  tulos('sisällysluettelo ei jätä majakkaa', sl.ohitettu || sl.siirtyi && !sl.majakka, JSON.stringify(sl));

  // Lähdeviittaus (alaviite → kirjallisuus) jättää majakan aina, myös alle puolen kirjan matkalla.
  const lahdeV = await p.evaluate(async () => {
    const L = window.__luin, odota = () => new Promise(r => setTimeout(r, 300)), N = L.nyt();
    const linkit = [...document.querySelectorAll('#teksti a.lahde[href^="#kirj-"]')].filter(a => { const t = document.getElementById(a.getAttribute('href').slice(1)); return t && t.dataset.b; });
    if (!linkit.length) return { ohitettu: true };
    window.scrollTo(0, 0); await odota(); await odota();
    // Lyhin matka: sääntö ei saa riippua etäisyydestä.
    const d = a => Math.abs(N.cum[+a.closest('[data-b]').dataset.b] - N.cum[+document.getElementById(a.getAttribute('href').slice(1)).dataset.b]);
    linkit.sort((x, y) => d(x) - d(y));
    const a = linkit[0], b0 = +a.closest('[data-b]').dataset.b, bt = +document.getElementById(a.getAttribute('href').slice(1)).dataset.b;
    L.hyppaa({ b: b0, o: 0 }); await odota();
    a.click(); await odota();
    return { matka: +Math.abs((N.cum[b0] - N.cum[bt]) / N.total).toFixed(2), majakka: !document.getElementById('majakka').hidden };
  });
  tulos('lähdeviittaus jättää majakan', lahdeV.ohitettu || lahdeV.majakka, JSON.stringify(lahdeV));

  // Alaviitteen lyhennelinkki (md.js, viittaukset()) vie lyhenteen selitykseen, ja paluu vie takaisin. Nuoli osoittaa
  // lähtökohtaan: alas, kun selitysosio on ennen linkkiä (tutkielma), ylös, kun se on kirjallisuusluettelossa (SEP:n Dewey).
  const ly = await p.evaluate(async () => {
    const L = window.__luin, odota = () => new Promise(r => setTimeout(r, 300));
    const linkit = [...document.querySelectorAll('#teksti a.lahde')].filter(x => !document.getElementById(x.getAttribute('href').slice(1)).classList.contains('bib'));
    if (!linkit.length) return { ohitettu: true };
    const a = linkit[linkit.length - 1], kohde = document.getElementById(a.getAttribute('href').slice(1));
    const b0 = +a.closest('[data-b]').dataset.b;
    L.hyppaa({ b: b0, o: 0 }); await odota();
    a.click(); await odota();
    const mj = document.getElementById('majakka'), perilla = L.tila.ankkuri.b === +kohde.dataset.b;
    const nuoli = mj.hidden ? null : mj.classList.contains('ylos') ? 'ylos' : 'alas', odotettu = b0 > +kohde.dataset.b ? 'alas' : 'ylos';
    document.getElementById('majakka-palaa').click(); await odota();
    return { linkkeja: linkit.length, perilla, nuoli, odotettu, takaisin: L.tila.ankkuri.b === b0 };
  });
  tulos('lyhennelinkki', ly.ohitettu || ly.perilla && ly.nuoli === ly.odotettu && ly.takaisin, JSON.stringify(ly));

  // Palkit (käyttäjän päätökset 22.10.2026). Mobiilissa (kosketusnäyttö, 412 px) yläpalkki ja aikajanakerros ovat
  // piilossa, ja alakaistan napautus avaa ja sulkee ne yhdessä; tekstin napautus, vieritys ja sivunkääntö eivät
  // vaikuta niihin. Kirjanmerkki on kaistan vasemmassa reunassa oma neliönsä (27.10.2026), palkkinuoli palkkien oikeassa
  // laidassa (29.10.2026), sivunapit (jos valittu) nuolen oikealla puolella. Sivutettuna reunat kääntävät sivua.
  // Palkkien avaus ei poista paluumajakkaa.
  const m = await (await b.newContext({ viewport: { width: 412, height: 824 }, hasTouch: true })).newPage();
  m.on('pageerror', e => sivuvirheet.push(e.message));
  await m.goto(BASE + 'luin.html');
  // av 6 -tallennus vanhoilla valinnoilla: av 7 asettaa 7.11.2026 päätetyt oletukset kerran.
  // Aikajanan kaikki tasot (av 7) vaihtuvat kosketusnäytöllä luvuiksi ja osioiksi (av 9, av 11: janaTasot [1, 2]).
  await m.evaluate(md => { localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ av: 6, sivunapit: 0, sivuReuna: 0, sivuPyyhka: 0, kappale: 'rako', auto: 1, janaTaso: 2, sivutus: 'vieritys' })); }, MD);
  await m.goto(BASE + 'luin.html#tuo'); await m.waitForTimeout(600); await valmis(m);
  await m.reload(); await m.waitForTimeout(400);
  const siirto = await m.evaluate(() => { const a = window.__luin.aset; return { n: a.sivunapit, r: a.sivuReuna, p: a.sivuPyyhka, k: a.kappale, au: a.auto, j: a.janaTasot.join(''), s: a.sivutus, av: a.av }; });
  tulos('av 7: sivunkäännön tavat, sisennys, ei sukkelaa, kaikki tasot kerran; sivutus säilyy', siirto.n === 1 && siirto.r === 1 && siirto.p === 1 && siirto.k === 'sisennys' && siirto.au === 0 && siirto.j === '12' && siirto.s === 'vieritys' && siirto.av >= 7, JSON.stringify(siirto));
  // Kaistan napautus nuolen kohdalta (koko kaista on nappi; nuoli ei ota napautuksia).
  const nuoliKohta = () => m.evaluate(() => { const r = document.querySelector('#palkki-nuoli').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const kaista = async () => { const k = await nuoliKohta(); await m.mouse.click(k.x, k.y); await m.waitForTimeout(100); };
  const avaaPalkitM = async () => { if (await m.evaluate(() => document.querySelector('#jana').hidden)) await kaista(); };
  const asetuksetM = async () => { await avaaPalkitM(); await m.click('#lukija .ratas'); };
  const palkit = () => m.evaluate(() => { const n = getComputedStyle(document.querySelector('#palkki-nuoli'));
    return { yla: getComputedStyle(document.querySelector('.ylapalkki')).display !== 'none',
      jana: !document.querySelector('#jana').hidden, s: window.__luin.tila.sivu, alas: n.transform !== 'none', tayte: n.fill }; });
  await m.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset')); a.sivutus = 'vieritys'; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await m.reload(); await m.waitForTimeout(400);
  await m.evaluate(() => { window.__luin.mene({ b: 30, o: 0 }); }); await m.waitForTimeout(300);
  const pv0 = await palkit();
  const keski = { x: 206, y: 300 };
  await m.mouse.click(keski.x, keski.y); await m.waitForTimeout(100);
  const pvT = await palkit();
  await kaista();
  const pv1 = await palkit();
  await m.mouse.click(keski.x, keski.y); await m.waitForTimeout(100);
  const pv1b = await palkit();   // tekstin napautus sulkee auki olevat palkit (26.10.2026)
  await kaista();
  await kaista();
  const pv2 = await palkit();
  await kaista();
  await m.mouse.wheel(0, 400); await m.waitForTimeout(200);
  const pv3 = await palkit();
  await kaista();
  await m.mouse.wheel(0, 400); await m.waitForTimeout(200);
  const pv4 = await palkit();
  tulos('mobiilin palkit vierityksessä', !pv0.yla && !pv0.jana && !pvT.jana && pv1.yla && pv1.jana && !pv1b.jana && !pv1b.yla && !pv2.yla && !pv2.jana && pv3.jana && !pv4.jana && !pv4.yla,
    [pv0, pvT, pv1, pv1b, pv2, pv3, pv4].map(x => (x.yla ? 'Y' : '-') + (x.jana ? 'J' : '-')).join(' → '));
  tulos('palkkinuoli kääntyy', !pv0.alas && pv1.alas && !pv2.alas,
    JSON.stringify([pv0, pv1, pv2].map(x => x.alas)));
  // Kirjanmerkkilohko vasemmassa reunassa (symbolista yhtä kauas palkin reunaan ja erottimeen, 17 px; 28.10.2026), nuoli tai sivunappien laatikko
  // palkkien oikeassa laidassa 17 px ruudun reunasta ja Merkinnät/Etsi omalla rivillään aikajanan alla palkkien vasemmassa laidassa 17 px
  // ruudun reunasta (29.10.2026; ennen nuoli tekstipalstan linjassa ja laatikot ruudun reunassa).
  const linja = async () => {
    if (!(await m.evaluate(() => document.querySelector('#jana').hidden))) await kaista();
    const kiinni = await m.evaluate(() => {
    const q = s => document.querySelector(s).getBoundingClientRect(), art = document.querySelector('#teksti'), sv = q('#sivu');
    // Sivutettuna #teksti on palstojen levyinen ja siirretty; näkyvä palsta on #sivu + marginLeft, leveys style.width.
    const t = document.body.classList.contains('sivutus') ? { left: sv.left + parseFloat(art.style.marginLeft), right: sv.left + parseFloat(art.style.marginLeft) + parseFloat(art.style.width) } : q('#teksti'), kmb = q('#km-nappi'), km = q('#km-nappi svg'), n = q('.jana-napit'), sn = document.querySelector('#sivunapit');
    // Nuolen viewBox on musteen rajat viivan ulkoreunoineen: laatikon reuna = musteen reuna. Sivunappien näkyvä
    // laatikko on nappien reunoissa (#sivunapit on napautusalue ruudun reunaan asti).
    const nu = q('#palkki-nuoli'), snr = sn.hidden ? null : q('#sivu-se'), ala = q('#ala'), rivi = q('#ala-rivi'), js = q('#jana-svg');
    return { kmLohko: [kmb.left, +kmb.width.toFixed(2), +kmb.height.toFixed(2)], kmValit: [+(km.left - kmb.left).toFixed(2), +(kmb.right - 1 - km.right).toFixed(2)],
      nuoli: +(innerWidth - (snr || nu).right).toFixed(2), snNuoli: snr && +(q('#sivu-ed').left - nu.right).toFixed(2),
      kerros: Math.round(innerHeight - ala.top) }; });
    // Navi auki: laatikkonapit alapalkissa palkkien vasemmassa laidassa ja kaistan keskellä (ahdas navinäkymä 6.11.2026).
    await avaaPalkitM(); await m.waitForTimeout(100);
    const auki = await m.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), merk = q('#etsi-avaa'), rivi = q('#ala-rivi'),
      bt = parseFloat(getComputedStyle(document.querySelector('#ala-rivi')).borderTopWidth), nu = q('#palkki-nuoli'), et = q('#merk-avaa');
      return { alas: document.body.classList.contains('navi-alas') && !!document.querySelector('#ala-rivi #merk-avaa'),
        napit: [merk.left, +((merk.top + merk.bottom) / 2 - (rivi.top + bt + rivi.bottom) / 2).toFixed(2), +(nu.left - et.right).toFixed(2)],
        piilossa: ['#km-nappi', '#sivunapit'].every(s => !document.querySelector(s).getClientRects().length) }; });
    return Object.assign(kiinni, auki); };
  const lvv = await linja();
  // Paluumajakka säilyy, kun palkit avataan kaistasta.
  await kaista();
  const mjp = await m.evaluate(async () => { const L = window.__luin; L.hyppaa({ b: L.nyt().blocks.length - 1, o: 0 }); await new Promise(r => setTimeout(r, 300)); return !!L.majakka(); });
  await kaista();
  const mjp2 = await m.evaluate(() => !!window.__luin.majakka() && !document.querySelector('#jana').hidden);
  tulos('palkkien avaus ei poista majakkaa', mjp && mjp2);
  // Sivutettuna, sivunapit valittuina.
  await m.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset')); a.sivutus = 'sivut'; a.sivunapit = 1; a.av = 5; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await m.reload(); await m.waitForTimeout(400);
  await m.evaluate(() => { window.__luin.mene({ b: 30, o: 0 }); }); await m.waitForTimeout(200);
  const ps0 = await palkit();
  await m.mouse.click(206, 300); await m.waitForTimeout(100);
  const psT = await palkit();
  await kaista();
  const ps1 = await palkit();
  // Ahtaassa navinäkymässä (6.11.2026) alapalkissa ei ole sivunappeja; näppäimet kääntävät sivua navin pysyessä auki.
  const psPiilo = await m.evaluate(() => ['#km-nappi', '#sivunapit'].every(s => !document.querySelector(s).getClientRects().length));
  await m.keyboard.press('PageDown'); await m.waitForTimeout(100);
  const ps2 = await palkit();
  await m.mouse.click(390, 300); await m.waitForTimeout(100);
  const ps3 = await palkit();   // reunanapautus palkit auki: vain sulkee, ei käännä (26.10.2026)
  await kaista();
  await m.keyboard.press('PageUp'); await m.waitForTimeout(100);
  const ps4 = await palkit();
  // Paljaan kaistan napautus (Merkintöjen ja nuolen välistä; napit Etsi, Sisälmys, Merkinnät 7.11.2026) sulkee palkit.
  const kx = await m.evaluate(() => { const n = document.querySelector('#merk-avaa').getBoundingClientRect(), s = document.querySelector('#palkki-nuoli').getBoundingClientRect(); return (n.right + s.left) / 2; });
  await m.mouse.click(kx, 824 - 22); await m.waitForTimeout(100);
  const ps5 = await palkit();
  tulos('mobiilin palkit sivutettuna', psPiilo && !ps0.jana && !psT.jana && psT.s === ps0.s && ps1.yla && ps1.jana && ps2.jana && ps2.s === ps1.s + 1 && !ps3.jana && ps3.s === ps2.s && ps4.jana && ps4.s === ps3.s - 1 && !ps5.jana && !ps5.yla,
    [ps0, psT, ps1, ps2, ps3, ps4, ps5].map(x => (x.yla ? 'Y' : '-') + (x.jana ? 'J' : '-') + x.s).join(' → '));
  const ls = await linja();
  const lohkoOk = l => l.kmLohko[0] === 0 && l.kmLohko[2] === 43 && l.kmValit[0] === 17 && l.kmValit[1] === 23 && Math.abs(l.nuoli - 17) < 0.6 &&
    l.alas && l.piilossa && l.napit[0] === 17 && Math.abs(l.napit[1]) < 0.6 && l.napit[2] >= 24;
  tulos('kirjanmerkkilohko, nuoli ja laatikkonapit alapalkissa (412 px)', lohkoOk(lvv) && lohkoOk(ls) && lvv.snNuoli === null && Math.abs(ls.snNuoli - 24) < 0.6,
    'vieritys ' + JSON.stringify(lvv) + ', sivut ' + JSON.stringify(ls));
  // Sivunappien ja kirjanmerkin ympäriltä ei avaudu aikajana (27.10.2026): napin ylä- ja alapuoli sekä oikean napin
  // oikea puoli ruudun reunaan asti kääntävät sivua, kirjanmerkkilohkon vasen reuna kuuluu kirjanmerkille.
  if (await m.evaluate(() => !document.querySelector('#jana').hidden)) await kaista();
  const osumat = await m.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), ed = q('#sivu-ed'), se = q('#sivu-se'), r = q('#ala-rivi');
    const id = (x, y) => { const e = document.elementFromPoint(x, y); return e && (e.closest('button, #sivunapit') || e).id; };
    return { reuna: id(innerWidth - 1, r.top + r.height / 2), yliSe: id(se.left + 5, r.top + 2), alleEd: id(ed.left + 5, r.bottom - 1), vasen: id(1, r.top + r.height / 2),
      raot: [+(ed.top - r.top).toFixed(1), +(r.bottom - ed.bottom).toFixed(1)] }; });
  if (await m.evaluate(() => !document.querySelector('#jana').hidden)) await kaista();
  const na0 = await palkit();
  const rr = await m.evaluate(() => document.querySelector('#ala-rivi').getBoundingClientRect().bottom);
  await m.mouse.click(411, rr - 3); await m.waitForTimeout(100);
  const na1 = await palkit();
  const edx = await m.evaluate(() => document.querySelector('#sivu-ed').getBoundingClientRect().left + 5);
  await m.mouse.click(edx, rr - 1); await m.waitForTimeout(100);
  const na2 = await palkit();
  // Napit ovat koko alapalkin korkuiset (käyttäjän pyyntö 16.11.2026), joten napin ylä- ja alalaita osuvat nappiin itseensä.
  tulos('sivunappien ja kirjanmerkin napautusalueet', osumat.reuna === 'sivunapit' && ['sivunapit', 'sivu-se'].includes(osumat.yliSe) && ['sivunapit', 'sivu-ed'].includes(osumat.alleEd) && osumat.vasen === 'km-nappi' &&
    !na1.jana && na1.s === na0.s + 1 && !na2.jana && na2.s === na0.s, JSON.stringify({ osumat, s: [na0.s, na1.s, na2.s], jana: [na1.jana, na2.jana] }));
  // Sivunvaihtopainikkeet asetuksista: kytkin on Sivut-sanan alla, ja vierityksessä se on pois käytöstä.
  await asetuksetM();
  const kyt = await m.evaluate(() => { const s = document.querySelector('#asetukset button[data-arvo="sivut"]').getBoundingClientRect(), k = document.querySelector('#sivunapit-kytkin button[data-kytkin="sivunapit"]');
    return { ero: +(k.getBoundingClientRect().left - s.left).toFixed(1), pois: k.disabled }; });
  await m.click('#sivunapit-kytkin button[data-kytkin="sivunapit"]'); await m.click('#asetukset .sulje'); await m.waitForTimeout(100);
  const ilman = await m.evaluate(() => ({ piilo: document.querySelector('#sivunapit').hidden, tallessa: JSON.parse(localStorage.getItem('luin-asetukset')).sivunapit }));
  await asetuksetM(); await m.click('#sivunapit-kytkin button[data-kytkin="sivunapit"]'); await m.click('#asetukset [data-a="sivutus"] button[data-arvo="vieritys"]'); await m.waitForTimeout(100);
  // Asetukset pysyvät auki Liikkumisen vaihtuessa.
  // Vierityksessä kytkin on pois käytöstä luokalla pois (7.11.2026 alkaen sen napautus valitsee sivunkäännön), ei disabled-ominaisuudella.
  const kytPois = await m.evaluate(() => document.querySelector('#sivunapit-kytkin button[data-kytkin="sivunapit"]').classList.contains('pois'));
  await m.click('#asetukset .sulje');
  // Raskas teksti (Burckhardt) asetellaan vasta Asetusten sulkeutuessa (lykatty), joten sivunapit katoavat vasta silloin.
  await m.waitForFunction(() => document.querySelector('#sivunapit').hidden, null, { timeout: 5000 }).catch(() => {});
  const kytV = { pois: kytPois, nakyy: await m.evaluate(() => !document.querySelector('#sivunapit').hidden) };
  tulos('sivunvaihtopainikkeiden kytkin', Math.abs(kyt.ero - 16) < 0.6 && !kyt.pois && ilman.piilo && ilman.tallessa === 0 && kytV.pois && !kytV.nakyy, JSON.stringify({ kyt, ilman, kytV }));
  await m.context().close();

  // 360 px leveällä marginaalilla ja sivunapeilla: Merkinnät ja Etsi eivät mene kelluvien päälle.
  const mob360 = await (await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true })).newPage();
  mob360.on('pageerror', e => sivuvirheet.push(e.message));
  await mob360.goto(BASE + 'luin.html');
  await mob360.evaluate(md => { localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ sivutus: 'sivut', marginaali: 'levea', sivunapit: 1, av: 5 })); }, MD);
  // #tuo on samassa dokumentissa, joten asetukset luetaan vasta uudelleenlatauksessa.
  await mob360.goto(BASE + 'luin.html#tuo'); await mob360.waitForTimeout(600); await mob360.reload(); await mob360.waitForTimeout(600); await valmis(mob360);
  const vapaa360 = () => mob360.evaluate(() => { const k = document.querySelector('#km-nappi').getBoundingClientRect(), n = document.querySelector('#palkki-nuoli').getBoundingClientRect(); return { x: (k.right + n.left) / 2, y: k.top + k.height / 2 }; });
  const kaista360 = async () => { const v = await vapaa360(); await mob360.mouse.click(v.x, v.y); await mob360.waitForTimeout(100); };
  // Sivunapit ovat koko alapalkin korkuiset (käyttäjän pyyntö 16.11.2026; ennen laatikoiden 34 px). Yläreuna on palkin yläviivan
  // päällä (margin-top: -1px), joten nappi on rivin korkeus + 1 px.
  const seK = await mob360.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(); return +(q('#sivu-se').height - q('#ala-rivi').height).toFixed(2); });
  await kaista360();
  // Ahdas navinäkymä (käyttäjän pyyntö 6.11.2026): 360 px:llä laatikkonapit mahtuvat alapalkkiin vain ilman palkkinuolta;
  // kirjanmerkki ja sivunapit ovat piilossa, eikä aikajanan alle jää riviä. Siirtymien kumousta ei ole (poistettu 6.11.2026).
  const m3 = await mob360.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), nakyy = s => document.querySelector(s).getClientRects().length > 0;
    const napit = ['#etsi-avaa', '#sis-avaa', '#merk-avaa'].map(q), pa = (a, c) => a.right > c.left && a.left < c.right && a.bottom > c.top && a.top < c.bottom;
    return { alas: !!document.querySelector('#ala-rivi #etsi-avaa'), nuoli: nakyy('#palkki-nuoli'), km: nakyy('#km-nappi'), sn: nakyy('#sivunapit'),
      paalla: pa(napit[0], napit[1]) || pa(napit[1], napit[2]), oikea: +(innerWidth - napit[2].right).toFixed(2), korkeus: [document.querySelector('#merk-avaa').getBoundingClientRect().height],
      rivi: getComputedStyle(document.querySelector('.jana-napit')).display, kumo: !!document.querySelector('#kumonapit, #kumo-kytkin') }; });
  m3.korkeus.unshift(seK);
  tulos('laatikkonapit alapalkissa ilman nuolta (360 px), aikajanan alla ei riviä', m3.alas && !m3.nuoli && !m3.km && !m3.sn && !m3.paalla && m3.oikea >= 17 &&
    m3.rivi === 'none' && !m3.kumo, JSON.stringify(m3));
  // Mobiilissa laidat 17 px kummallakin puolella marginaalista riippumatta (tässä Reilu).
  const l3 = await laidat(mob360); await mob360.click('#lukija .ratas'); l3.raksi = await raksiKeski(mob360); await mob360.click('#asetukset .sulje');
  tulos('palkkien laidat mobiilissa (360 px, sivunapit)', laidatOk(l3, 17, 17), JSON.stringify(l3));
  tulos('sivunapit alapalkin korkuiset', m3.korkeus[0] >= 0 && m3.korkeus[0] <= 1, JSON.stringify(m3));
  // Sisälmys (4.11.2026): Etsin ja Merkintöjen välissä samalla rivillä (5.11.2026; järjestys 7.11.2026), laatikko auki napista; napin painallus
  // uudelleen sulkee vain laatikon (navi auki, sivu sama; mobiilissa laatikko peittää koko tekstialueen 6.11.2026 alkaen,
  // joten tekstin napautusta ei voi kokeilla); raksi sulkee; kohdan valinta hyppää ja jättää majakan, mutta ei Palaa takaisin
  // -laatikkoa (käyttäjän päätös 6.11.2026).
  const sisT = () => mob360.evaluate(() => ({ navi: !document.querySelector('#jana').hidden, pop: document.querySelector('#sisalmys').hidden ? '' : 'sisalmys', s: window.__luin.tila.sivu, maj: !!window.__luin.majakka(), laatikko: !document.querySelector('#majakka').hidden }));
  if (await mob360.evaluate(() => document.querySelector('#jana').hidden)) await kaista360();
  const sg = await mob360.evaluate(() => { const e = document.querySelector('#merk-avaa').getBoundingClientRect(), s = document.querySelector('#sis-avaa').getBoundingClientRect(); return { oikealla: e.left > s.right, rivi: s.top === e.top, h: s.height === e.height }; });
  await mob360.click('#sis-avaa'); await mob360.waitForTimeout(100);
  const ss1 = await sisT();
  await mob360.click('#sis-avaa'); await mob360.waitForTimeout(100);
  const ss2 = await sisT();
  await mob360.click('#sis-avaa'); await mob360.click('#sisalmys .sulje'); await mob360.waitForTimeout(100);
  const ss3 = await sisT();
  await mob360.click('#sis-avaa'); await mob360.click('#sisalmys .s-kohta:last-child'); await mob360.waitForTimeout(300);
  const ss4 = await sisT();
  // Lähdeviittauksen laatikko seuraavaa testiä varten (laatikon alareunus 10 px sen yläpuolella).
  await mob360.evaluate(async () => { window.__luin.hyppaa({ b: 0, o: 0 }, false, false, 'linkki'); await new Promise(r => setTimeout(r, 300)); });
  // Navin laatikot mobiilissa (käyttäjän pyyntö 5.11.2026): yksi kerrallaan ruudun reunasta reunaan, yläpalkin ja navin
  // välissä ilman rakoa ja reunusta (6.11.2026; Palaa takaisin -laatikon ollessa näkyvissä reunus 10 px sen yläpuolella);
  // toisen napin painallus vaihtaa laatikon samaan tilaan, saman napin painallus sulkee.
  const lkT = () => mob360.evaluate(() => {
    const R = s => document.querySelector(s).getBoundingClientRect(), a = {};
    for (const id of ['merkinnat', 'haku', 'sisalmys']) if (!document.getElementById(id).hidden) { const r = R('#' + id), c = getComputedStyle(document.getElementById(id));
      a[id] = [r.left, r.right, r.top, r.bottom].map(Math.round).concat([c.borderTopWidth, c.borderRightWidth, c.borderBottomWidth, c.borderLeftWidth].join(' ')); }
    // Palaa takaisin -laatikko (edellisen testin hyppy) nostaa alarajaa.
    const mj = document.querySelector('#majakka');
    const vari = s => getComputedStyle(document.querySelector(s)).color;
    return { a, yp: R('.ylapalkki').bottom, ala: (mj.hidden ? R('#ala') : R('#majakka')).top, maj: !mj.hidden, ae: ['#merk-avaa', '#etsi-avaa', '#sis-avaa'].map(s => document.querySelector(s).getAttribute('aria-expanded')[0]).join(''),
      jana: document.querySelector('#jana-svg').getClientRects().length > 0, varit: ['#merk-avaa', '#sis-avaa', '#etsi-avaa'].map(vari),
      viivat: [getComputedStyle(document.querySelector('#ala')).borderTopWidth, getComputedStyle(document.querySelector('#ala-rivi')).borderTopColor] };
  });
  await mob360.click('#merk-avaa'); await mob360.waitForTimeout(100); const lk1 = await lkT();
  await mob360.click('#sis-avaa'); await mob360.waitForTimeout(100); const lk2 = await lkT();
  await mob360.click('#sis-avaa'); await mob360.waitForTimeout(100); const lk3 = await lkT();
  // Laatikon ollessa auki aikajana on piilossa, ja vain auki olevan laatikon nappi on himmennetty (muut keskenään samaa väriä).
  const himmea = (t, i) => { const muut = t.varit.filter((c, j) => j !== i); return muut.every(c => c === muut[0]) && t.varit[i] !== muut[0]; };
  const lkOk = (t, id) => !t.jana && himmea(t, ['merkinnat', 'sisalmys', 'haku'].indexOf(id)) && t.viivat[1] === 'rgba(0, 0, 0, 0)' && Object.keys(t.a).join() === id && t.a[id][0] === 0 && t.a[id][1] === 360 && t.a[id][2] === t.yp && t.a[id][3] === t.ala - (t.maj ? 10 : 0) &&
    t.a[id][4] === (t.maj ? '0px 0px 1px 0px' : '0px 0px 0px 0px');
  // Paljaan alapalkin napautus laatikon ollessa auki vie suoraan lukunäkymään (käyttäjän pyyntö 6.11.2026).
  await mob360.click('#etsi-avaa'); await mob360.waitForTimeout(100); const lk4 = await lkT();
  const paljas = await mob360.evaluate(() => { const e = document.querySelector('#merk-avaa').getBoundingClientRect(), r = document.querySelector('#ala-rivi').getBoundingClientRect();
    return { x: (e.right + 6 + r.right) / 2, y: r.top + r.height / 2 }; });
  await mob360.mouse.click(paljas.x, paljas.y); await mob360.waitForTimeout(100);
  const lk5 = await mob360.evaluate(() => ({ navi: !document.querySelector('#jana').hidden, yla: getComputedStyle(document.querySelector('.ylapalkki')).display !== 'none',
    auki: ['merkinnat', 'sisalmys', 'haku'].filter(id => !document.getElementById(id).hidden), km: document.querySelector('#km-nappi').getClientRects().length > 0 }));
  await kaista360();
  const lk6 = await lkT();
  tulos('navin laatikot mobiilissa yksi kerrallaan', lkOk(lk1, 'merkinnat') && lk1.ae === 'tff' && lkOk(lk2, 'sisalmys') && lk2.ae === 'fft' && !Object.keys(lk3.a).length && lk3.ae === 'fff' && lk3.jana,
    JSON.stringify([lk1, lk2, lk3]));
  tulos('paljas alapalkki sulkee laatikon ja navin', lkOk(lk4, 'haku') && !lk5.navi && !lk5.yla && !lk5.auki.length && lk5.km && lk6.jana && lk6.varit.every(c => c === lk6.varit[0]),
    JSON.stringify({ lk4, lk5, lk6 }));
  tulos('Sisälmys', sg.oikealla && sg.rivi && sg.h && /sisalmys/.test(ss1.pop) && ss1.navi && !ss2.pop && ss2.navi && ss2.s === ss1.s && !ss3.pop && ss3.navi && !ss4.pop && ss4.navi && ss4.s > ss1.s && ss4.maj && !ss4.laatikko,
    JSON.stringify({ sg, ss1, ss2, ss3, ss4 }));
  await mob360.context().close();

  // Light Phone (360 × 413, 29.10.2026). Vierityksessä sivu ei levene sivusuunnassa: ylipitkät sanat ja osoitteet katkeavat
  // (SEP:n Dewey-leike oli 690 px leveä), myös suurimmalla kirjasinkoolla. Verkkolinkit ovat oletuksena tavallista tekstiä,
  // myös kirjallisuusluettelon (käyttäjän päätös 30.10.2026). Asetukset, jotka eivät muuta asettelua (verkkolinkit, teema, aikajana), eivät
  // asettele tekstiä uudelleen (Deweyllä sivutettuna jokainen napautus kesti 3,3 s); marginaali asettelee.
  const lp = await (await b.newContext({ viewport: { width: 360, height: 413 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
  lp.on('pageerror', e => sivuvirheet.push(e.message));
  await lp.goto(BASE + 'luin.html');
  await lp.evaluate(md => { localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ koko: 32, av: 5 })); }, MD);
  await lp.goto(BASE + 'luin.html#tuo'); await lp.waitForTimeout(600); await lp.reload(); await lp.waitForTimeout(600); await valmis(lp);
  const leveys = () => lp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const yli32 = await leveys();
  await lp.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset')); a.koko = 19; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await lp.reload(); await lp.waitForTimeout(600);
  const yli19 = await leveys();
  tulos('vierityksessä ei vaakavieritystä (360 px, koko 32 ja 19)', yli32 === 0 && yli19 === 0, 'ylitys ' + yli32 + ' ja ' + yli19 + ' px');
  const linkit = () => lp.evaluate(() => {
    const A = [...document.querySelectorAll('#teksti a')], ulko = a => !/^#/.test(a.getAttribute('href') || a.dataset.href || '#');
    return { ulko: A.filter(ulko).length, toimii: A.filter(a => ulko(a) && a.hasAttribute('href')).length };
  });
  const vl0 = await linkit();
  await lp.evaluate(() => document.querySelector('#lukija .ratas').click());
  const as0 = await lp.evaluate(() => window.__luin.tila.asetteluja);
  await lp.click('#asetukset [data-kytkin="verkkolinkit"]');
  await lp.click('#asetukset [data-a="teema"] button[data-arvo="tumma"]');
  await lp.click('#asetukset [data-a="janaTasot"] button[data-arvo="2"]');
  const as1 = await lp.evaluate(() => window.__luin.tila.asetteluja), vl1 = await linkit();
  await lp.click('#asetukset [data-a="marginaali"] button[data-arvo="reilu"]');
  const as2 = await lp.evaluate(() => window.__luin.tila.asetteluja);
  await lp.click('#asetukset [data-kytkin="verkkolinkit"]');
  const vl2 = await linkit(), vlTallessa = await lp.evaluate(() => JSON.parse(localStorage.getItem('luin-asetukset')).verkkolinkit);
  tulos('verkkolinkit oletuksena pois, kytkin palauttaa kaikki', vl0.toimii === 0 && vl1.toimii === vl1.ulko && vl2.toimii === 0 && vlTallessa === 0,
    JSON.stringify({ vl0, vl1, vl2 }));
  tulos('asetus asettelee tekstin vain, jos asettelu muuttuu', as1 === as0 && as2 === as0 + 1, 'asetteluja ' + [as0, as1, as2].join(' → '));
  await lp.context().close();

  // Työpöytä: palkit pysyviä, alapalkissa ei osion nimeä eikä natsaa, palkin napautus avaa ja sulkee aikajanan,
  // palkkinuoli kääntyy, tekstin napautus vierityksessä ei tee mitään.
  const tp = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  tp.on('pageerror', e => sivuvirheet.push(e.message));
  await tp.goto(BASE + 'luin.html');
  await tp.evaluate(md => { localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ av: 4 })); }, MD);
  await tp.goto(BASE + 'luin.html#tuo'); await tp.waitForTimeout(600); await valmis(tp);
  const tila2 = () => tp.evaluate(() => ({ yla: getComputedStyle(document.querySelector('.ylapalkki')).display !== 'none', jana: !document.querySelector('#jana').hidden,
    mob: document.body.classList.contains('mobiili'), teksti: document.querySelector('#ala-rivi').innerText.trim(), pros: getComputedStyle(document.querySelector('#jana-pros')).display !== 'none' && /^\d+ %$/.test(document.querySelector('#jana-pros').textContent), ala: !document.querySelector('#ala-pros'),
    nuoli: (n => n.display === 'none' ? 'ei' : (n.transform !== 'none' ? 'alas' : 'ylös'))(getComputedStyle(document.querySelector('#palkki-nuoli'))) }));
  const t0 = await tila2();
  await tp.mouse.click(640, 400); await tp.waitForTimeout(100);
  const t1 = await tila2();
  await tp.mouse.click(640, 785); await tp.waitForTimeout(100);
  const t2 = await tila2();
  await tp.mouse.click(640, 785); await tp.waitForTimeout(100);
  const t3 = await tila2();
  tulos('työpöydän palkit', !t0.mob && t0.yla && !t0.jana && t0.teksti === '' && t0.ala && !t1.jana && t2.jana && t2.pros && t2.yla && !t3.jana,
    JSON.stringify([t0, t1, t2, t3].map(x => (x.yla ? 'Y' : '-') + (x.jana ? 'J' : '-') + ' "' + x.teksti + '"')));
  // Palkkinuoli myös työpöydällä (käyttäjän vaatimus 22.10.2026): kiinni ylös ja ontto, auki alas ja täytetty.
  tulos('työpöydän palkkinuoli', t0.nuoli === 'ylös' && t2.nuoli === 'alas' && t3.nuoli === 'ylös', [t0, t2, t3].map(x => x.nuoli).join(' → '));
  // Työpöydällä vasen laita 24 px (kirjanmerkkinapin symboli) ja oikea 29 px (kiekko ja ruoto).
  await tp.mouse.click(640, 785); await tp.waitForTimeout(100);
  const lt = await laidat(tp); await tp.click('#lukija .ratas'); lt.raksi = await raksiKeski(tp); await tp.click('#asetukset .sulje');
  await tp.mouse.click(640, 785); await tp.waitForTimeout(100);
  tulos('palkkien laidat työpöydällä', laidatOk(lt, 24, 29), JSON.stringify(lt));
  // Sivutettuna työpöydällä keskiklikkaus ei avaa aikajanaa (hiirellä kauhea tapa), reunat kääntävät sivua.
  // Kapea hiiri-ikkuna (690 px) on työpöytä: palkit pysyvät.
  await tp.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset')); a.sivutus = 'sivut'; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await tp.reload(); await tp.waitForTimeout(400);
  // Lohko 30 on leipätekstiä (alussa sisällysluettelon linkit).
  const s0 = await tp.evaluate(() => { window.__luin.mene({ b: 30, o: 0 }); return window.__luin.tila.sivu; });
  await tp.mouse.click(1200, 400); await tp.waitForTimeout(100);
  await tp.mouse.click(640, 400); await tp.waitForTimeout(100);
  const t4 = await tila2(), s1 = await tp.evaluate(() => window.__luin.tila.sivu);
  await tp.setViewportSize({ width: 690, height: 800 }); await tp.waitForTimeout(400);
  const t5 = await tila2();
  tulos('työpöydän keskiklikkaus ja kapea ikkuna', !t4.jana && t4.yla && s1 === s0 + 1 && !t5.mob && t5.yla, JSON.stringify({ s0, s1, t4, t5 }));
  // Navin laatikot työpöydällä (käyttäjän pyyntö 5.11.2026): leveällä kolme rinnakkain nappien järjestyksessä (Merkinnät
  // vasemmassa laidassa, Sisälmys keskellä, Etsi oikeassa laidassa; järjestys vaihdettu 5.11.2026; 7.11.2026 alkaen Etsi
  // vasemmalla ja Merkinnät oikealla) yläpalkin ja navin
  // välissä ilman rakoa, vierekkäisten reunukset päällekkäin ja ruudun reunassa ei reunusta (6.11.2026). Marginaaleissa
  // (7.11.2026, sivutettuna 1440 px): Sisälmys palstan levyinen 5 px:n kaistaleineen (0,3125rem), Etsi ja Merkinnät kiinni
  // siinä; ilman Sisälmystä Etsi ja Merkinnät yhtä kaukana palstasta, vähintään kaistaleen päässä. Etsin sulkemisen jälkeen sen kohdalla näkyvän tekstin
  // napautus sulkee Sisälmyksen, ei Merkintöjä eikä navia. Kavennus jättää viimeksi avatun koko leveydelle; navin sulku sulkee laatikot.
  await tp.setViewportSize({ width: 1440, height: 900 }); await tp.waitForTimeout(400);
  await tp.mouse.click(720, 885); await tp.waitForTimeout(100);
  const ltT = () => tp.evaluate(() => {
    const R = s => document.querySelector(s).getBoundingClientRect(), a = {};
    for (const id of ['merkinnat', 'haku', 'sisalmys']) if (!document.getElementById(id).hidden) { const r = R('#' + id), c = getComputedStyle(document.getElementById(id));
      a[id] = [r.left, r.right, r.top, r.bottom].map(Math.round).concat([c.borderLeftWidth, c.borderRightWidth, c.borderTopWidth, c.borderBottomWidth].map(parseFloat)); }
    return { a, yp: R('.ylapalkki').bottom, ala: R('#ala').top, navi: !document.querySelector('#jana').hidden,
      ae: ['#merk-avaa', '#etsi-avaa', '#sis-avaa'].map(s => document.querySelector(s).getAttribute('aria-expanded')[0]).join(''),
      p: window.__luin.aset.sivutus === 'sivut' ? (l => [l, l + window.__luin.tila.W])(R('#sivu').left + parseFloat(document.querySelector('#teksti').style.marginLeft)).map(Math.round) : null };
  });
  for (const s of ['#merk-avaa', '#sis-avaa', '#etsi-avaa']) { await tp.click(s); await tp.waitForTimeout(100); }
  const lt1 = await ltT(), [M, H, S] = [lt1.a.merkinnat, lt1.a.haku, lt1.a.sisalmys], P = lt1.p || [];
  await tp.click('#sis-avaa'); await tp.waitForTimeout(100);
  const lt0 = await ltT(), [M0, H0] = [lt0.a.merkinnat, lt0.a.haku];
  await tp.click('#sis-avaa'); await tp.waitForTimeout(100);
  const rinn = !!(M && H && S && M0 && H0) && P.length && H[0] === 0 && H[1] === P[0] - 5 && S[0] === P[0] - 6 && S[1] === P[1] + 6 && M[0] === P[1] + 5 && M[1] === 1440 &&
    H.slice(4).join() === '0,1,0,0' && S.slice(4).join() === '1,1,0,0' && M.slice(4).join() === '1,0,0,0' &&
    [M, H, S].every(r => r[2] === lt1.yp && r[3] === lt1.ala) && lt1.ae === 'ttt' &&
    H0[0] === 0 && P[0] - H0[1] >= 5 && M0[1] === 1440 && P[0] - H0[1] === M0[0] - P[1] && M0.slice(4).join() === '1,0,0,0';
  await tp.click('#etsi-avaa'); await tp.waitForTimeout(100);
  await tp.mouse.click(200, 400); await tp.waitForTimeout(100);
  const lt2 = await ltT();
  await tp.click('#sis-avaa'); await tp.waitForTimeout(100);
  await tp.setViewportSize({ width: 800, height: 900 }); await tp.waitForTimeout(400);
  const lt3 = await ltT();
  await tp.click('#etsi-avaa'); await tp.waitForTimeout(100);
  const lt4 = await ltT();
  await tp.mouse.click(400, 885); await tp.waitForTimeout(100);
  const lt5 = await ltT();
  tulos('navin laatikot työpöydällä', rinn && Object.keys(lt2.a).join() === 'merkinnat' && lt2.navi && lt2.ae === 'tff' &&
    Object.keys(lt3.a).join() === 'sisalmys' && lt3.a.sisalmys[0] === 0 && lt3.a.sisalmys[1] === 800 && lt3.a.sisalmys.slice(4).join() === '0,0,0,0' && lt3.ae === 'fft' &&
    Object.keys(lt4.a).join() === 'haku' && lt4.ae === 'ftf' && !lt5.navi && !Object.keys(lt5.a).length && lt5.ae === 'fff',
    JSON.stringify([lt1, lt0, lt2, lt3, lt4, lt5].map(x => x.a)) + ' palsta ' + P + ' ' + [lt1, lt2, lt3, lt4, lt5].map(x => x.ae).join(','));
  // Etsi tekstin vieressä (käyttäjän päätös 5.11.2026): 1440 px:llä hyppy leipätekstin osumaan (napautus tai Enter) jättää
  // Etsin auki, kun se on palstan ulkopuolella, ja sulkee muut laatikot; valittu osuma merkitään listaan ja kenttä pitää
  // kohdistuksen. 800 px:llä (yksi kerrallaan) osuma sulkee Etsin kuten ennen.
  const etT = () => tp.evaluate(() => {
    const q = s => document.querySelector(s), t = q('#teksti').getBoundingClientRect(), e = q('#haku').getBoundingClientRect(), c = q('#haku .osuma[aria-current]');
    return { auki: ['merkinnat', 'sisalmys', 'haku'].filter(id => !q('#' + id).hidden).join(), erillaan: e.right <= t.left + .5 || e.left >= t.right - .5, cur: c && +c.dataset.i,
      valittu: window.__luin.nyt().haku.valittu, fokus: document.activeElement === q('#haku input') };
  });
  const etLehti = () => tp.evaluate(() => { const O = window.__luin.nyt().haku.osumat, i = O.findIndex((o, j) => !o.n && O[j + 1] && !O[j + 1].n); return i < 0 ? [] : [i, i + 1]; });
  await tp.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset')); a.sivutus = 'vieritys'; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await tp.setViewportSize({ width: 1440, height: 900 }); await tp.reload(); await tp.waitForTimeout(600);
  await tp.mouse.click(720, 885); await tp.waitForTimeout(100);
  for (const s of ['#merk-avaa', '#sis-avaa', '#etsi-avaa']) { await tp.click(s); await tp.waitForTimeout(100); }
  await tp.fill('#haku input', haku.q); await tp.waitForTimeout(300);
  const etI = await etLehti();
  await tp.click('#haku .osuma[data-i="' + etI[0] + '"]'); await tp.waitForTimeout(200);
  const et1 = await etT();
  await tp.focus('#haku input'); await tp.keyboard.press('Enter'); await tp.waitForTimeout(200);
  const et2 = await etT();
  await tp.setViewportSize({ width: 800, height: 900 }); await tp.waitForTimeout(400);
  if (await tp.evaluate(() => document.querySelector('#haku').hidden)) { await tp.click('#etsi-avaa'); await tp.waitForTimeout(150); }
  await tp.click('#haku .osuma[data-i="' + etI[0] + '"]'); await tp.waitForTimeout(200);
  const et3 = await etT();
  tulos('Etsi jää tekstin viereen', etI.length >= 2 && et1.auki === 'haku' && et1.erillaan && et1.cur === etI[0] && et1.valittu === etI[0] &&
    et2.auki === 'haku' && et2.valittu === etI[0] + 1 && et2.cur === et2.valittu && et2.fokus && et3.auki === '' && et3.valittu === etI[0],
    JSON.stringify({ etI, et1, et2, et3 }));
  await tp.context().close();

  // Maalauskone (pilotti 5.11.2026): Luinin oma maalaus tarttuu sanoihin ilman selaimen valintaa, kahvat ovat
  // merkkien reunoilla ja niiden veto säätää aluetta; kosketuksella pitkä painallus ja veto maalaavat, napautus ja
  // vieritys eivät. Valikon lisät: kopio viitteellä, sanakirja (Wiktionary siepattuna) ja käännös (DeepL-osoite).
  {
  const mk = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await mk.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.slice(0, -1) });
  const mp = await mk.newPage();
  mp.on('pageerror', e => sivuvirheet.push(e.message));
  const skHaut = [];
  await mp.route('https://en.wiktionary.org/**', r => {
    const w = decodeURIComponent(r.request().url().split('/').pop()); skHaut.push(w);
    const j = w === 'perusmuoto' ? { fi: [{ partOfSpeech: 'Noun', language: 'Finnish', definitions: [{ definition: 'base form' }] }] }
      : { fi: [{ partOfSpeech: 'Noun', language: 'Finnish', definitions: [{ definition: '<a href="/wiki/Appendix:Glossary#x">genitive</a> of <i><a href="/wiki/perusmuoto#Finnish">perusmuoto</a></i>' }] }] };
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(j) });
  });
  await mp.addInitScript(() => { window.__avattu = []; window.open = u => { window.__avattu.push(u); return null; }; });
  await mp.goto(BASE + 'luin.html');
  // Maalaustestit olettavat sukkelan alleviivauksen (oletuksena pois 7.11.2026 alkaen). about:blank välissä, jotta sivu
  // latautuu uudelleen ja lukee asetukset: pelkkä #tuo samaan osoitteeseen ei lataa sivua.
  await mp.evaluate(md => { localStorage.clear(); localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ av: 7, auto: 1 })); }, MD);
  await mp.goto('about:blank'); await mp.goto(BASE + 'luin.html#tuo'); await mp.waitForTimeout(600); await valmis(mp);
  // Käännös ei ole oletuksena valikossa (av 6, käyttäjän päätös 5.11.2026); kytketään päälle valikon järjestystä ja DeepL:ää varten.
  await mp.evaluate(() => { window.__luin.aset.kaannos = 1; });
  // Pitkän kappaleen sanojen keskikohdat (sanan kolmas merkki), kappale ruudun keskellä.
  const sanat = () => mp.evaluate(() => {
    const el = [...document.querySelectorAll('#teksti p[data-b]')].find(x => x.textContent.length > 300 && !x.querySelector('mark'));
    el.scrollIntoView({ block: 'center' });
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), out = []; let t;
    while ((t = tw.nextNode())) { if (t.parentElement.closest('.sidenote, .fnref')) continue; const re = /[\p{L}]{6,}/gu; let m;
      while ((m = re.exec(t.data))) { const q = document.createRange(); q.setStart(t, m.index + 2); q.setEnd(t, m.index + 3); const r = q.getClientRects()[0]; if (r) out.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: m[0] }); } }
    return { b: +el.dataset.b, s: out };
  });
  const mtila = () => mp.evaluate(() => {
    const L = window.__luin, n = L.nyt(), al = n.merk.al, h = al[al.length - 1], K = document.querySelectorAll('.kahva');
    const reunat = h ? h.segs.every(s => { const t = n.txt[s.b], w = /[\p{L}\p{N}]/u; return !(w.test(t[s.s - 1] || '') && w.test(t[s.s])) && !(w.test(t[s.e] || '') && w.test(t[s.e - 1])); }) : false;
    const mk = h && [...document.querySelectorAll('mark.ali[data-h="' + h.id + '"]')], eka = mk && mk.length && mk[0].getClientRects()[0], vika = mk && mk.length && [...mk[mk.length - 1].getClientRects()].pop();
    return { n: al.length, x: h ? h.segs.map(s => s.x).join(' ') : '', reunat, sel: getSelection().toString(), kahvat: !document.querySelector('#kahvat').hidden,
      kahvaEro: eka ? [Math.abs(K[0].getBoundingClientRect().left - eka.left - parseFloat(getComputedStyle(mk[0]).paddingLeft)), Math.abs(K[1].getBoundingClientRect().left - vika.right + parseFloat(getComputedStyle(mk[mk.length - 1]).paddingRight))].map(v => +v.toFixed(2)) : null,
      luonnos: document.querySelectorAll('mark.luonnos').length, pop: document.querySelector('#pop').hidden ? '' : document.querySelector('#pop').className };
  });
  const veda = async (a, z) => { await mp.mouse.move(a.x, a.y); await mp.mouse.down(); await mp.mouse.move(z.x, z.y, { steps: 8 }); await mp.mouse.up(); await mp.waitForTimeout(250); };
  let sw = await sanat();
  await veda(sw.s[2], sw.s[5]);
  const m0 = await mtila();
  // Kahvat vasta alleviivauksen napautuksesta (käyttäjän päätös 5.11.2026).
  await mp.mouse.click(sw.s[3].x, sw.s[3].y); await mp.waitForTimeout(200);
  const m1 = await mtila();
  // Kahvan pääty (käyttäjän päätös): hiusviiva sanavälissä, ote rivin keskellä ulospäin ja kursorina ulospäin osoittava nuoli.
  // Viiva ja pääty ovat merkin omaa taustaa (luokat k-alku / k-loppu).
  const ks = await mp.evaluate(() => [...document.querySelectorAll('.kahva')].map(k => {
    const top = parseFloat(k.style.top), kh = parseFloat(k.style.getPropertyValue('--kh')), x = parseFloat(k.style.left), s = k.dataset.paa === 'loppu' ? 1 : -1;
    const o = k.querySelector('.k-ote'), r = o.getBoundingClientRect();
    return { oteY: +(r.top + r.height / 2 - top - kh / 2).toFixed(2), oteUlos: s * (r.left + r.width / 2 - x) > 0, kursori: getComputedStyle(o).cursor };
  }));
  const paat = await mp.evaluate(() => [document.querySelectorAll('mark.k-alku').length, document.querySelectorAll('mark.k-loppu').length]);
  tulos('kahva: ote rivin keskellä ulospäin, nuolikursori', ks.length === 2 && paat[0] === 1 && paat[1] === 1 && ks.every(k => Math.abs(k.oteY) < .3 && k.oteUlos) &&
    ks[0].kursori === 'w-resize' && ks[1].kursori === 'e-resize', JSON.stringify({ ks, paat }));
  // Pääty mitataan kuvasta laitepikseleinä (tiheydellä 1 ja 2, ruosteella ja okralla): pystyviiva on --ali-vw:n levyinen eli
  // 1 CSS-pikseli, alleviivaus päättyy siihen ilman tynkää tai rakoa, viiva ei siirry päätyluokasta, pystyviiva ulottuu viivan alle
  // ja ylös muttei oman rivinsä sisältöalueen yläpuolelle, yläpään T on yhtä leveä kummallakin puolella (--ali-tv) ja alapään
  // kaari ulottuu pystyviivan kummallekin puolelle. Alleviivauksen kaista luetaan kuvasta ilman päätyluokkaa.
  const pcdp = await mk.newCDPSession(mp);
  // Kuva CDP:llä: Playwrightin kuvakaappaus ei noudata CDP:n tiheyttä. Rajaus on dokumentin koordinaateissa.
  const kuvaa = async c => { const v = await mp.evaluate(() => [visualViewport.pageLeft, visualViewport.pageTop]);
    return (await pcdp.send('Page.captureScreenshot', { format: 'png', clip: { x: c.x + v[0], y: c.y + v[1], width: c.width, height: c.height, scale: 1 } })).data; };
  const paatyKuva = async (tiheys, okra) => {
    await pcdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: tiheys, mobile: false });
    await mp.evaluate(o => { const h = window.__luin.kahvat(); document.querySelectorAll('mark.ali[data-h="' + h.id + '"]').forEach(m => m.classList.toggle('okra', o)); window.dispatchEvent(new Event('scroll')); }, okra);
    await mp.waitForTimeout(120);
    const g = await mp.evaluate(() => [...document.querySelectorAll('.kahva')].map(k => { const m = document.querySelector('mark.k-' + k.dataset.paa);
      return { x: parseFloat(k.style.left), y: parseFloat(k.style.top), h: parseFloat(k.style.getPropertyValue('--kh')), s: k.dataset.paa === 'loppu' ? 1 : -1, paa: k.dataset.paa,
        fs: parseFloat(getComputedStyle(m).fontSize), vw: parseFloat(m.style.getPropertyValue('--ali-vw')), tv: parseFloat(m.style.getPropertyValue('--ali-tv')) }; }));
    const out = [];
    for (const k of g) {
      const clip = { x: Math.floor(k.x - 20), y: Math.floor(k.y) - 6, width: 40, height: Math.ceil(k.h + .3 * k.fs) + 12 };
      const b1 = await kuvaa(clip);
      await mp.evaluate(p => document.querySelector('mark.k-' + p).classList.remove('k-' + p), k.paa);
      const b0 = await kuvaa(clip);
      await mp.evaluate(() => window.dispatchEvent(new Event('scroll'))); await mp.waitForTimeout(80);
      const [[m1, m1p], [m0]] = await mp.evaluate(async ([kuvat, okra]) => Promise.all(kuvat.map(async b64 => {
        const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
        const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; const q = c.getContext('2d'); q.drawImage(bm, 0, 0);
        const d = q.getImageData(0, 0, c.width, c.height).data;
        const vari = (x, y) => { const i = (y * c.width + x) * 4, R = d[i], G = d[i + 1], B = d[i + 2]; return okra ? R > 150 && G > 100 && B < 110 && R - B > 70 : R - B > 45 && G < R - 25; };
        // Pehmeä maski kaarelle: sen terävät kärjet ovat tiheydellä 1 osittain peittäviä pikseleitä, joita tiukka maski ei tunnista.
        const savy = (x, y) => { const i = (y * c.width + x) * 4; return d[i] - d[i + 2] > 30 && d[i + 1] < d[i]; };
        const rivit = [], rivitP = []; for (let y = 0; y < c.height; y++) { let r = '', q = ''; for (let x = 0; x < c.width; x++) { r += vari(x, y) ? '#' : '.'; q += savy(x, y) ? '#' : '.'; } rivit.push(r); rivitP.push(q); }
        return [rivit, rivitP];
      })), [[b1, b0], okra]);
      const sc = tiheys, W = m1[0].length, H = m1.length, pitka = k.fs * sc * .8, X = [...Array(W).keys()];
      const sar = m => X.map(x => { let ala = -1, yla = -1, n = 0; for (let y = 0; y < H; y++) if (m[y][x] === '#') { ala = y; if (yla < 0) yla = y; n++; } return [ala, yla, n]; });
      const s1 = sar(m1), pysty = X.filter(x => s1[x][2] > pitka), p = pysty[0], pz = pysty[pysty.length - 1];
      const xs = k.s > 0 ? 1 : W - 2, kaistaR = [...Array(H).keys()].filter(y => m0[y][xs] === '#'), v1 = kaistaR[0], v2 = kaistaR[kaistaR.length - 1];
      if (p === undefined || v1 === undefined) { out.push({ paa: k.paa, ei: p === undefined ? 'pystyviivaa ei löydy' : 'kaistaa ei löydy' }); continue; }
      const kaista = (m, x) => { for (let y = v1; y <= v2; y++) if (m[y][x] === '#') return true; return false; };
      const ulko = X.filter(x => (k.s > 0 ? x > pz : x < p) && kaista(m1, x));
      const pohja = (m, x) => { let y = v1; if (m[y][x] !== '#') return -1; while (y + 1 < H && m[y + 1][x] === '#') y++; return y; };
      const siirto = X.filter(x => (k.s > 0 ? x < p - 6 * sc : x > pz + 6 * sc) && pohja(m0, x) !== pohja(m1, x));
      const t0 = s1[p][1]; let tL = p, tR = pz; while (tL > 0 && m1[t0][tL - 1] === '#') tL--; while (tR < W - 1 && m1[t0][tR + 1] === '#') tR++;
      const kaari = puoli => X.filter(x => (puoli < 0 ? x < p : x > pz) && [...Array(H).keys()].some(y => y > v2 + 1 && y <= s1[p][0] + .2 * k.fs * sc && m1p[y][x] === '#')).length;
      out.push({ paa: k.paa, leveys: pysty.length, odotus: Math.round(k.vw * sc), yhtena: pz - p + 1 === pysty.length, tynka: ulko.length, rako: !kaista(m1, k.s > 0 ? p - 1 : pz + 1),
        siirto: siirto.length, ali: +((s1[p][0] - v2) / sc / k.fs).toFixed(3), yla: +((clip.y + t0 / sc - k.y) / k.fs).toFixed(3),
        t: [p - tL, tR - pz], tOdotus: Math.round(k.tv * sc), kaari: [kaari(-1), kaari(1)] });
    }
    return out;
  };
  const pt = [];
  for (const tiheys of [1, 2]) for (const okra of [false, true]) pt.push({ tiheys, okra, r: await paatyKuva(tiheys, okra) });
  await pcdp.send('Emulation.clearDeviceMetricsOverride');
  await mp.evaluate(() => { const h = window.__luin.kahvat(); document.querySelectorAll('mark.ali[data-h="' + h.id + '"]').forEach(m => m.classList.remove('okra')); window.dispatchEvent(new Event('scroll')); });
  await mp.waitForTimeout(120);
  tulos('kahvan pääty: pystyviiva, T ja kaari ilman tynkää ja rakoa, viiva paikallaan', pt.every(t => t.r.length === 2 && t.r.every(r => r.leveys === r.odotus && r.yhtena && r.leveys === t.tiheys && r.tynka === 0 && !r.rako &&
    r.siirto === 0 && r.ali >= .18 && r.ali <= .32 && r.yla > 0 && r.yla < .3 && r.t[0] === r.tOdotus && r.t[1] === r.tOdotus && r.kaari[0] > 0 && r.kaari[1] > 0)), JSON.stringify(pt));
  const oma = await mp.evaluate(() => [document.documentElement.classList.contains('oma-maalaus'), getComputedStyle(document.querySelector('#teksti')).userSelect]);
  tulos('Luinin maalaus sanarajoihin ilman selaimen valintaa', oma[0] && oma[1] === 'none' && m0.n === 1 && m0.reunat && m0.sel === '' && !m0.kahvat && !m0.pop &&
    m1.kahvat && m1.kahvaEro.every(v => v < .5) && /rivi/.test(m1.pop), JSON.stringify({ oma, m0, m1 }));
  // Loppukahvan veto kaksi sanaa eteenpäin (kahvan ja sormen ero säilyy).
  const lk = await mp.evaluate(() => { const r = document.querySelector('.kahva[data-paa="loppu"] .k-ote').getBoundingClientRect(); return { x: r.left + 22, y: r.top + 8 }; });
  await veda(lk, { x: lk.x + sw.s[7].x - sw.s[5].x, y: lk.y + sw.s[7].y - sw.s[5].y });
  const m2piilo = await mp.evaluate(() => document.querySelector('#kahvat').hidden);
  await mp.mouse.click(sw.s[3].x, sw.s[3].y); await mp.waitForTimeout(200);
  const m2 = await mtila();
  const m2t = await mp.evaluate(() => { const n = window.__luin.nyt(), m = JSON.parse(localStorage.getItem('luin-merkit:' + n.e.id)); return m.al[m.al.length - 1].segs.map(s => s.x).join(' '); });
  tulos('loppukahvan veto', !m2piilo && m2.kahvat && m2.n === 1 && m2.x.length > m1.x.length && m2.x.indexOf(m1.x) === 0 && m2.reunat && m2.kahvaEro.every(v => v < .5) && m2t === m2.x, JSON.stringify({ ennen: m1.x, jalkeen: m2.x }));
  // Hiirellä ei suurennuslasia (osoitin ei peitä tekstiä); takaisin lähtökohtaan sama alue.
  const lk2 = await mp.evaluate(() => { const r = document.querySelector('.kahva[data-paa="loppu"] .k-ote').getBoundingClientRect(); return { x: r.left + 22, y: r.top + 8 }; });
  await mp.mouse.move(lk2.x, lk2.y); await mp.mouse.down(); await mp.mouse.move(lk2.x - 40, lk2.y, { steps: 4 });
  const hiiriLupa = await mp.evaluate(() => !document.querySelector('#lupa').hidden);
  const hiiriVeto = await mp.evaluate(() => ({ viiva: [...document.querySelectorAll('mark.ali')].map(m => (b => b === 'none' ? 'none' : /repeating/.test(b) ? 'dashed' : 'solid')(getComputedStyle(m).backgroundImage)).join(), kahvat: getComputedStyle(document.querySelector('.kahva')).visibility }));
  await mp.mouse.move(lk2.x, lk2.y, { steps: 4 }); await mp.mouse.up(); await mp.waitForTimeout(200);
  const m2b = await mtila();
  const hiiriJalkeen = await mp.evaluate(() => document.querySelector('#kahvat').hidden);
  tulos('hiirellä ei suurennuslasia', !hiiriLupa && m2b.x === m2.x, JSON.stringify({ hiiriLupa, x: m2b.x }));
  // Kahvat pysyvät näkyvissä vedon aikana ja jälkeen, alleviivaus yhtenäinen (käyttäjän päätös 5.11.2026).
  tulos('alleviivauksen veto: kahvat näkyvissä koko ajan, viiva yhtenäinen', /^solid(,solid)*$/.test(hiiriVeto.viiva) && hiiriVeto.kahvat === 'visible' && !hiiriJalkeen && m2b.kahvat, JSON.stringify({ hiiriVeto, hiiriJalkeen }));
  // Ilman sukkelaa: luonnos ja valikko; Esc poistaa luonnoksen.
  await mp.evaluate(() => { window.__luin.aset.auto = 0; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  sw = await sanat();
  await veda(sw.s[1], sw.s[3]);
  const m3 = await mtila();
  // Valikon järjestys (käyttäjän päätös 5.11.2026): alleviivaus, kirjaus, sanaselitys (enintään 10 sanaa), käännös, kopio; ei kirjanmerkkiä.
  // Viimeisenä raksi (käyttäjän pyyntö 7.11.2026).
  const jarj = await mp.evaluate(() => [...document.querySelectorAll('#pop button[data-k]')].map(b => b.dataset.k).join());
  await mp.mouse.click(sw.s[2].x, sw.s[2].y); await mp.waitForTimeout(200);
  const m3b = await mtila();
  await mp.keyboard.press('Escape'); await mp.waitForTimeout(100);
  const m4 = await mtila();
  tulos('luonnos ja valikko ilman sukkelaa', m3.luonnos > 0 && m3.n === 1 && /rivi/.test(m3.pop) && !m3.kahvat && jarj === 'ali,kir,sk,kaanna,kopioi,sulje' && m3b.kahvat && m3b.luonnos > 0 &&
    m4.luonnos === 0 && !m4.kahvat && !m4.pop, JSON.stringify({ m3, jarj, kahvatNapautuksesta: m3b.kahvat, m4 }));
  // Raksi sulkee valikon kuten napautus muualle: luonnos ja kahvat pois, ei alleviivausta (käyttäjän pyyntö 7.11.2026).
  sw = await sanat();
  await veda(sw.s[1], sw.s[3]);
  await mp.mouse.click(sw.s[2].x, sw.s[2].y); await mp.waitForTimeout(200);
  const r0 = await mtila();
  await mp.click('#pop button[data-k="sulje"]'); await mp.waitForTimeout(200);
  const r1 = await mtila();
  tulos('valinnan valikon raksi sulkee', /rivi/.test(r0.pop) && r0.kahvat && r0.luonnos > 0 && !r1.pop && !r1.kahvat && r1.luonnos === 0 && r1.n === r0.n,
    JSON.stringify({ r0, r1 }));
  // Käyttäjän pyyntö 6.11.2026: yhden sanan luonnos, joka laajennettiin kahvasta ja supistettiin takaisin yhteen sanaan,
  // on valinta kuten mikä tahansa: valikko, ei sanaselitystä, Sukkelalla tai ilman.
  const supista = async sukSana => {
    await mp.evaluate(s => { window.__luin.aset.sukSana = s; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }, sukSana);
    const w = await sanat(); await veda(w.s[4], w.s[5]);
    await mp.mouse.click(w.s[4].x, w.s[4].y); await mp.waitForTimeout(200);
    const o = await mp.evaluate(() => { const k = document.querySelector('.kahva[data-paa="loppu"]'), r = k.querySelector('.k-ote').getBoundingClientRect();
      return { x: r.left + 22, y: r.top + 8, hx: parseFloat(k.style.left), hy: parseFloat(k.style.top) + (parseFloat(k.style.getPropertyValue('--kh')) || 20) / 2 }; });
    const laaj = await mtila();
    await veda(o, { x: w.s[4].x + (o.x - o.hx), y: w.s[4].y + (o.y - o.hy) });
    const lopuksi = await mtila();
    const sana = await mp.evaluate(() => ({ luonnos: [...document.querySelectorAll('mark.luonnos')].map(m => m.textContent).join('').replace(/­/g, ''), pop: document.querySelector('#pop').hidden ? '' : document.querySelector('#pop').className }));
    await mp.keyboard.press('Escape');
    return { laaj, lopuksi, sana };
  };
  const su1 = await supista(1), su0 = await supista(0);
  tulos('supistus takaisin yhteen sanaan avaa valikon (Sukkela päällä tai pois)', /rivi/.test(su1.laaj.pop) && su1.sana.luonnos.length > 0 && !/ /.test(su1.sana.luonnos.trim()) && /rivi/.test(su1.sana.pop) &&
    /rivi/.test(su0.sana.pop), JSON.stringify({ su1, su0 }));
  // Käyttäjän pyyntö 6.11.2026: hiiren tuplaklikkauksen toisella painalluksella aloitettu maalaus, joka palaa samaan sanaan, ei
  // avaa sanaselitystä (dblclick tulee maalauksen jälkeen): ilman sukkelaa alleviivausta valikko.
  {
    await mp.evaluate(() => { window.__luin.aset.sukSana = 1; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    const w = await sanat(), c = w.s[2], d = w.s[5];
    await mp.mouse.move(c.x, c.y); await mp.mouse.down(); await mp.mouse.up(); await mp.mouse.down({ clickCount: 2 });
    await mp.mouse.move(d.x, d.y, { steps: 8 }); await mp.mouse.move(c.x, c.y, { steps: 8 }); await mp.mouse.up({ clickCount: 2 }); await mp.waitForTimeout(300);
    const tv = await mp.evaluate(() => ({ luonnos: [...document.querySelectorAll('mark.luonnos')].map(m => m.textContent).join('').replace(/\u00ad/g, ''), pop: document.querySelector('#pop').hidden ? '' : document.querySelector('#pop').className }));
    await mp.keyboard.press('Escape');
    tulos('hiiren tuplaklikkausveto takaisin sanaan: valikko, ei sanaselitystä', tv.luonnos.length > 0 && !/ /.test(tv.luonnos.trim()) && /rivi/.test(tv.pop), JSON.stringify(tv));
  }
  await mp.evaluate(() => { window.__luin.aset.sukSana = 1; });
  // Käyttäjän pyyntö 6.11.2026: loppukahvan veto edellisen kappaleen viimeisen rivin viimeisen sanan oikealle puolelle päättää
  // alleviivauksen sen sanan loppuun, vaikka kappaleen lopussa on alaviiteviite (osuma viitteeseen ohitettiin ennen).
  {
    const kk = await b.newContext({ viewport: { width: 412, height: 824 } }), kq = await kk.newPage();
    await kq.goto(BASE + 'luin.html');
    await kq.evaluate(md => { localStorage.clear(); localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ av: 7, auto: 1 })); }, MD);
    await kq.goto('about:blank'); await kq.goto(BASE + 'luin.html#tuo'); await kq.waitForTimeout(600); await valmis(kq);
    const g = await kq.evaluate(() => {
      const ps = [...document.querySelectorAll('#teksti p[data-b]')], ar = document.querySelector('#teksti').getBoundingClientRect();
      const rivit = el => { const r = document.createRange(); r.selectNodeContents(el); const o = {};
        [...r.getClientRects()].filter(x => x.width).forEach(x => { const k = Math.round(x.top), q = o[k] || (o[k] = { l: x.left, r: x.right, t: x.top, h: x.height }); q.l = Math.min(q.l, x.left); q.r = Math.max(q.r, x.right); });
        return Object.values(o).sort((a, c) => a.t - c.t); };
      for (let i = 0; i < ps.length - 1; i++) {
        const el = ps[i], nx = ps[i + 1];
        if (!el.querySelector('.fnref') || +nx.dataset.b !== +el.dataset.b + 1) continue;
        el.scrollIntoView({ block: 'center' });
        const A = rivit(el), C = rivit(nx), yl = A[A.length - 1];
        const c = document.caretRangeFromPoint(yl.r + 20, yl.t + 13), f = c && (c.startContainer.nodeType === 1 ? c.startContainer : c.startContainer.parentElement).closest('.fnref');
        if (!f || A.length < 3 || yl.r > ar.right - 40) continue;
        return { b: +el.dataset.b, A, C, yl, ar: ar.right };
      }
      return null;
    });
    const tulosSegs = () => kq.evaluate(() => { const h = window.__luin.nyt().merk.al.slice(-1)[0]; return h ? h.segs.map(s => s.b + ':' + s.s + '-' + s.e).join(' ') : ''; });
    const ote = () => kq.evaluate(() => { const k = document.querySelector('.kahva[data-paa="loppu"]'), r = k.querySelector('.k-ote').getBoundingClientRect();
      return { x: r.left + 20, y: r.top + 20, hx: parseFloat(k.style.left), hy: parseFloat(k.style.top) + (parseFloat(k.style.getPropertyValue('--kh')) || 20) / 2 }; });
    const ulos = [];
    if (g) {
      const m = kq.mouse, A = g.A, C = g.C;
      await m.move(A[0].l + 14, A[0].t + A[0].h / 2); await m.down(); await m.move(C[0].l + 60, C[0].t + C[0].h / 2, { steps: 8 }); await m.up(); await kq.waitForTimeout(250);
      await m.click(A[0].l + 30, A[0].t + A[0].h / 2); await kq.waitForTimeout(250);
      const alussa = await tulosSegs();
      for (const tx of [g.yl.r - 6, g.yl.r + 20, g.ar - 4]) {
        const o = await ote();
        await m.move(o.x, o.y); await m.down(); await m.move(tx + (o.x - o.hx), g.yl.t + 13 + (o.y - o.hy)); await kq.waitForTimeout(100);
        ulos.push(await tulosSegs()); await m.up(); await kq.waitForTimeout(100);
        const o3 = await ote();
        await m.move(o3.x, o3.y); await m.down(); await m.move(C[0].l + 90 + (o3.x - o3.hx), C[0].t + 14 + (o3.y - o3.hy), { steps: 10 }); await m.up(); await kq.waitForTimeout(150);
      }
      ulos.unshift(alussa);
    }
    tulos('loppukahvan veto kappaleen viimeisen sanan oikealle puolelle (loppuviite)', !!g && /^\d+:0-\d+ \d+:0-\d+$/.test(ulos[0]) && ulos.slice(1).every(u => /^\d+:0-\d+$/.test(u) && u.split(/[:-]/)[0] == g.b), JSON.stringify({ b: g && g.b, ulos }));
    await kk.close();
  }
  // Kopio viitteellä: lyhyt (Sukunimi vuosi, luku) ja pitkä (koko viite ja luku).
  const kopioi = async tapa => {
    await mp.evaluate(t => { window.__luin.aset.kopioViite = t; }, tapa);
    const w = await sanat(); await veda(w.s[1], w.s[3]); await mp.click('#pop button[data-k="kopioi"]'); await mp.waitForTimeout(150);
    const r = await mp.evaluate(() => ({ leike: '', ote: [...document.querySelectorAll('mark.luonnos')].map(m => m.textContent).join('').replace(/­/g, ''),
      lyhyt: window.__luin.lyhytViite(), viite: (window.__luin.nyt().e.viite || '').replace(/\*/g, ''), loc: (window.__luin.paikannin(+document.querySelector('mark.luonnos').closest('[data-b]').dataset.b) || {}).s || '' }));
    r.leike = await mp.evaluate(() => navigator.clipboard.readText());
    await mp.keyboard.press('Escape');
    return r;
  };
  const ikoni = async t => { await mp.evaluate(t => { window.__luin.aset.kopioViite = t; }, t); const w = await sanat(); await veda(w.s[1], w.s[3]);
    const n = await mp.evaluate(() => document.querySelectorAll('#pop button[data-k="kopioi"] svg path').length); await mp.keyboard.press('Escape'); return n; };
  const ikonit = [await ikoni('ei'), await ikoni('lyhyt'), await ikoni('pitka')];
  const kl = await kopioi('lyhyt'), kp = await kopioi('pitka');
  tulos('kopio viitteellä', kl.leike === kl.ote + ' (' + kl.lyhyt + (kl.loc ? ', ' + kl.loc : '') + ')' && kp.leike.indexOf(kp.ote + '\n\n' + kp.viite) === 0 && (!kp.loc || kp.leike.endsWith(' ' + kp.loc)),
    JSON.stringify({ lyhyt: kl.leike.slice(-60), pitka: kp.leike.slice(-80) }));
  tulos('kopion ikoni kertoo viitteen', ikonit[0] === 0 && ikonit[1] === 1 && ikonit[2] === 1, JSON.stringify(ikonit));
  await mp.evaluate(() => { window.__luin.aset.kopioViite = 'ei'; });
  // Sanaselitys: työpöydän tuplaklikkaus avaa sen suoraan (ei valikkoa, ei alleviivausta); perusmuoto on napautettava,
  // takaisin ei pääse (käyttäjän linjaus 5.11.2026: Luin ei ole selain), lisää vie sanan Wikisanakirjan sivulle.
  sw = await sanat();
  const nEnnen = (await mtila()).n;
  // Pienellä alkava sana: isolla alkavasta sanaselitys hakee myös pienellä kirjoitetun (Germany, germany), ja tekosanakirja
  // vastaa kaikkeen, jolloin osumia olisi kaksi.
  const skSana = sw.s.find((x, i) => i >= 4 && /^\p{Ll}/u.test(x.w)) || sw.s[4];
  await mp.mouse.dblclick(skSana.x, skSana.y); await mp.waitForTimeout(350);
  const sk1 = await mp.evaluate(() => ({ luokka: document.querySelector('#pop').className, teksti: document.querySelector('#pop').innerText, linkit: [...document.querySelectorAll('#pop button.sk-sana')].map(x => x.dataset.sana),
    takaisin: !!document.querySelector('#pop .sk-takaisin'), lisaa: (document.querySelector('#pop a.sk-lisa') || {}).href || '' }));
  const sk1t = await mtila();
  await mp.click('#pop button.sk-sana'); await mp.waitForTimeout(300);
  const sk2 = await mp.evaluate(() => document.querySelector('#pop').innerText);
  const sk3 = await mp.evaluate(() => ({ ots: document.querySelector('#pop .sk-o').textContent, takaisin: !!document.querySelector('#pop .sk-takaisin') }));
  tulos('sanakirja tuplaklikkauksesta', /sanakirja/.test(sk1.luokka) && sk1t.n === nEnnen && !sk1t.kahvat && sk1.linkit.join() === 'perusmuoto' && /genitive of perusmuoto/.test(sk1.teksti) &&
    !sk1.takaisin && /^https:\/\/en\.wiktionary\.org\/wiki\//.test(sk1.lisaa) && !/valikko|englanninkielinen/.test(sk1.teksti) && /base form/.test(sk2) && !/‹/.test(sk2) && sk3.ots === 'perusmuoto' && !sk3.takaisin && skHaut.filter(h => !/api\.php/.test(h)).length === 2,
    JSON.stringify({ linkit: sk1.linkit, haut: skHaut, lisaa: sk1.lisaa }));
  await mp.keyboard.press('Escape');
  // Käännös: DeepL:n osoite lähde- ja kohdekielellä, / kenoviivalla.
  sw = await sanat(); await veda(sw.s[1], sw.s[2]);
  const kaannaVihje = await mp.evaluate(() => document.querySelector('#pop button[data-k="kaanna"]').title);
  tulos('käännösnapin vihje kertoo DeepL:n ja uuden välilehden', /DeepL/.test(kaannaVihje) && /välilehte/.test(kaannaVihje), kaannaVihje);
  await mp.click('#pop button[data-k="kaanna"]');
  const dl = await mp.evaluate(() => window.__avattu.pop() || '');
  // Kohdekieli: suomesta latinaksi (käyttäjän pyyntö 10.11.2026), muista suomeksi.
  tulos('käännös DeepL-osoitteeseen', /^https:\/\/www\.deepl\.com\/translator#(fi\/la|(en|de|fr|sv|la)\/fi)\/[^/]+$/.test(dl), dl.slice(0, 90));
  await mp.keyboard.press('Escape');
  // Selaimen tapa: teksti valittavissa kuten ennen.
  await mp.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset')); a.maalaus = 'selain'; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await mp.reload(); await mp.waitForTimeout(400);
  const st = await mp.evaluate(() => [document.documentElement.classList.contains('oma-maalaus'), getComputedStyle(document.querySelector('#teksti')).userSelect]);
  tulos('selaimen maalaus', !st[0] && st[1] !== 'none', JSON.stringify(st));
  await mk.close();
  // Kosketus: pitkä painallus ja veto maalaavat, napautus ja vieritys eivät.
  const kk = await b.newContext({ viewport: { width: 412, height: 824 }, hasTouch: true, isMobile: true });
  const kp2 = await kk.newPage();
  kp2.on('pageerror', e => sivuvirheet.push(e.message));
  const cdp = await kk.newCDPSession(kp2);
  await kp2.route('https://en.wiktionary.org/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ fi: [{ partOfSpeech: 'Noun', language: 'Finnish', definitions: [{ definition: 'test' }] }] }) }));
  const kosk = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await kp2.goto(BASE + 'luin.html');
  // Vieritys ja sukkela alleviivaus: kosketusnäytön ensikäytön oletus on 7.11.2026 alkaen sivunkääntö ilman sukkelaa.
  await kp2.evaluate(md => { localStorage.clear(); localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ av: 7, auto: 1, sivutus: 'vieritys' })); }, MD);
  await kp2.goto('about:blank'); await kp2.goto(BASE + 'luin.html#tuo'); await kp2.waitForTimeout(600); await valmis(kp2);
  await kp2.evaluate(() => { window.__luin.aset.kaannos = 1; });
  const ksanat = await kp2.evaluate(() => {
    const el = [...document.querySelectorAll('#teksti p[data-b]')].find(x => x.textContent.length > 300);
    window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 200);
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), out = []; let t;
    while ((t = tw.nextNode())) { if (t.parentElement.closest('.sidenote, .fnref')) continue; const re = /[\p{L}]{6,}/gu; let m;
      while ((m = re.exec(t.data))) { const q = document.createRange(); q.setStart(t, m.index + 2); q.setEnd(t, m.index + 3); const r = q.getClientRects()[0]; if (r) out.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); } }
    return out;
  });
  const kn = () => kp2.evaluate(() => ({ n: window.__luin.nyt().merk.al.length, x: (window.__luin.nyt().merk.al.slice(-1)[0] || { segs: [] }).segs.map(s => s.x).join(' '), y: scrollY }));
  const [ka, kz] = [ksanat[1], ksanat[4]];
  await kosk('touchStart', ka.x, ka.y); await kp2.waitForTimeout(80); await kosk('touchEnd'); await kp2.waitForTimeout(500);
  const kt0 = await kn();
  await kosk('touchStart', ka.x, ka.y); for (let i = 1; i <= 6; i++) { await kosk('touchMove', ka.x, ka.y - i * 25); await kp2.waitForTimeout(20); } await kosk('touchEnd'); await kp2.waitForTimeout(700);
  const kt1 = await kn();
  await kp2.evaluate(y => window.scrollTo(0, y), kt0.y); await kp2.waitForTimeout(200);
  await kosk('touchStart', ka.x, ka.y); await kp2.waitForTimeout(600);
  for (let i = 1; i <= 8; i++) { await kosk('touchMove', ka.x + (kz.x - ka.x) * i / 8, ka.y + (kz.y - ka.y) * i / 8); await kp2.waitForTimeout(30); }
  await kosk('touchEnd'); await kp2.waitForTimeout(300);
  const kt2 = await kn();
  const kk2 = await kp2.evaluate(() => !document.querySelector('#kahvat').hidden);
  tulos('kosketusmaalaus', kt0.n === 0 && kt1.n === 0 && kt1.y !== kt0.y && kt2.n === 1 && kt2.x.split(' ').length >= 3 && !kk2, JSON.stringify({ napautus: kt0.n, vieritys: [kt1.n, kt0.y, kt1.y], maalaus: kt2.x, kahvat: kk2 }));
  // Sukkela sanaselitys (oletus): pelkkä pitkä painallus sanaan (ei vetoa) avaa vain sanakirjan, ei alleviivausta eikä kahvoja.
  // Pois päältä sama painallus avaa valikon sanakirjoineen, ja luonnoksen napautus tuo kahvat.
  const [kb] = [ksanat[7]];
  const kTila = () => kp2.evaluate(() => ({ n: window.__luin.nyt().merk.al.length, luonnos: document.querySelectorAll('mark.luonnos').length, kahvat: !document.querySelector('#kahvat').hidden,
    pop: document.querySelector('#pop').hidden ? '' : document.querySelector('#pop').className, napit: [...document.querySelectorAll('#pop button[data-k]')].map(b => b.dataset.k).join() }));
  await kosk('touchStart', kb.x, kb.y); await kp2.waitForTimeout(600); await kosk('touchEnd'); await kp2.waitForTimeout(400);
  const kt3 = await kTila();
  await kp2.keyboard.press('Escape');
  await kp2.evaluate(() => { window.__luin.aset.sukSana = 0; });
  await kosk('touchStart', kb.x, kb.y); await kp2.waitForTimeout(600); await kosk('touchEnd'); await kp2.waitForTimeout(300);
  const kt4 = await kTila();
  await kosk('touchStart', kb.x, kb.y); await kp2.waitForTimeout(60); await kosk('touchEnd'); await kp2.waitForTimeout(400);
  const kt5 = await kTila();
  tulos('pitkä painallus sanaan: sukkela sanaselitys', kt3.n === kt2.n && /sanakirja/.test(kt3.pop) && kt3.luonnos > 0 && !kt3.kahvat &&
    kt4.n === kt2.n && kt4.napit === 'ali,kir,sk,kaanna,kopioi,sulje' && !kt4.kahvat && kt5.kahvat, JSON.stringify({ kt3, kt4, kahvatNapautuksesta: kt5.kahvat }));
  // Suurennuslasi (pilotti 5.11.2026): kosketusvedossa kahvan rivi 1,25-kertaisena rivin yläpuolella, noin kahdeksan
  // kirjaimen levyisenä. Klooni rivittyy kuten alkuperäinen, varsi on kahvan pään kohdalla, ja lasi lähtee vedon
  // päättyessä. Kohta luetaan kahvan otealueen läpi: veto suoraan riviä alemmas etenee (ennen ote peitti alemman rivin).
  const lupaTila = () => kp2.evaluate(() => {
    const L = document.querySelector('#lupa'), n = window.__luin.nyt(), h = window.__luin.kahvat();
    const sg = h ? h.segs : [], z = sg[sg.length - 1], x = sg.map(s => s.x).join(' ');
    const paikat = el => { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), out = []; let t;
      while ((t = tw.nextNode())) { if (t.parentElement.closest('.sidenote,.fnref,.luin-ui,input')) continue;
        for (let i = 0; i < t.data.length; i++) { if (t.data.charCodeAt(i) === 0xAD) continue; const q = document.createRange(); q.setStart(t, i); q.setEnd(t, i + 1); const rs = q.getClientRects(); out.push(rs[rs.length - 1] || null); } }
      return out; };
    const po = z ? paikat(n.blocks[z.b]) : [], lop = z && po[Math.max(z.s, z.e - 1)];
    if (!z || L.hidden) return { lupa: false, x, riviYla: lop ? lop.top : null };
    const lr = L.getBoundingClientRect(), juuri = L.querySelector('.l-sisus').firstElementChild, pk = paikat(juuri), or = n.blocks[z.b].getBoundingClientRect(), kr = juuri.getBoundingClientRect();
    let ero = 0;
    po.forEach((r, i) => { const k = pk[i]; if (!r || !k || !r.width) return; ero = Math.max(ero, Math.abs(r.left - or.left - (k.left - kr.left) / 1.25), Math.abs(r.top - or.top - (k.top - kr.top) / 1.25)); });
    const vr = L.querySelector('.l-varsi').getBoundingClientRect(), klop = pk[Math.max(z.s, z.e - 1)];
    // Odotettu koko (luin.html lupaPaikka()): leveys 8 × 0,546 em, korkeus ylemmän rivin perusviivan yläpuolelta (0,12 em)
    // alleviivauksen alle (0,1 em), kerrottuna 1,25:llä; reunus 2 px.
    const em = parseFloat(getComputedStyle(document.querySelector('#teksti')).fontSize), cs = getComputedStyle(n.blocks[z.b]), fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight);
    const wOd = Math.round(8 * .546 * em * 1.25) + 2, hOd = Math.round((lop.height * 6 / 28 + lh + .22 * fs) * 1.25) + 2;
    return { lupa: true, x, riviYla: lop.top, w: lr.width, h: lr.height, wOd, hOd, ylapuolella: lr.bottom <= lop.top, ero: +ero.toFixed(2), varsi: +Math.abs(vr.left + vr.width / 2 - klop.right).toFixed(2),
      varsiLasissa: vr.left > lr.left && vr.right < lr.right, varjo: getComputedStyle(L).boxShadow, pointer: getComputedStyle(L).pointerEvents };
  });
  const kote = () => kp2.evaluate(() => { const k = document.querySelector('.kahva[data-paa="loppu"]'), r = k.querySelector('.k-ote').getBoundingClientRect(); return { x: r.left + 26, y: r.top + 12, kx: parseFloat(k.style.left) }; });
  // Pinossa (käyttäjän päätös 5.11.2026): oletuksena ei lasia; muut tarkistukset koukulla päällä.
  const lo = await kote();
  await kosk('touchStart', lo.x, lo.y); await kp2.waitForTimeout(100);
  const pinoLupa = await kp2.evaluate(() => !document.querySelector('#lupa').hidden);
  await kosk('touchEnd'); await kp2.waitForTimeout(300);
  tulos('suurennuslasi pinossa', !pinoLupa, JSON.stringify({ pinoLupa }));
  await kp2.evaluate(() => window.__luin.lupa(true));
  await kosk('touchStart', lo.x, lo.y); await kp2.waitForTimeout(100);
  const lu0 = await lupaTila();
  // Sormi seuraavan sanan kohdalle (sana voi olla rivin lopussa, joten pelkkä siirto oikealle ei riitä).
  await kosk('touchMove', lo.x + ksanat[8].x - kb.x, lo.y + ksanat[8].y - kb.y); await kp2.waitForTimeout(100);
  const lu1 = await lupaTila(), lo1 = await kote();
  const vedossa = await kp2.evaluate(() => ({ nak: [...document.querySelectorAll('.kahva')].map(k => getComputedStyle(k).visibility).join(),
    viiva: [...document.querySelectorAll('mark.ali')].filter(m => m.classList.contains('luonnos') || m.classList.contains('vedossa')).map(m => (b => b === 'none' ? 'none' : /repeating/.test(b) ? 'dashed' : 'solid')(getComputedStyle(m).backgroundImage)).join() }));
  // Sormi tasan kahvan päälle ja suoraan riviä alemmas.
  await kosk('touchMove', lo1.kx + (lo.x - lo.kx), lo1.y); await kp2.waitForTimeout(100);
  const lu2 = await lupaTila();
  await kosk('touchMove', lo1.kx + (lo.x - lo.kx), lo1.y + 31); await kp2.waitForTimeout(100);
  const lu3 = await lupaTila();
  await kosk('touchEnd'); await kp2.waitForTimeout(300);
  const lu4 = await lupaTila();
  tulos('suurennuslasi kahvan kosketusvedossa', [lu0, lu1, lu3].every(t => t.lupa && Math.abs(t.w - t.wOd) <= 1 && Math.abs(t.h - t.hOd) <= 1 && t.ylapuolella && t.ero < .5 && t.varsi < .5 && t.varsiLasissa &&
    t.varjo === 'none' && t.pointer === 'none') && lu1.x.length > lu0.x.length && !lu4.lupa, JSON.stringify({ lu0, lu1, lu4: lu4.lupa }));
  const jalkeen = await kp2.evaluate(() => document.querySelector('#kahvat').hidden);
  tulos('kosketusveto: kahvat näkyvissä vedon aikana ja jälkeen', vedossa.nak === 'visible,visible' && !jalkeen, JSON.stringify({ vedossa, jalkeen }));
  tulos('kahvan veto riviä alemmas otealueen läpi', lu3.x.length > lu2.x.length && lu3.riviYla > lu2.riviYla + 20, JSON.stringify({ ennen: lu2.x.slice(-30), jalkeen: lu3.x.slice(-30), rivi: [lu2.riviYla, lu3.riviYla] }));
  // Käyttäjän pyyntö 6.11.2026: pitkä painallus, veto eteenpäin ja takaisin samaan sanaan on maalaus eikä sanan valinta:
  // sukkelana alleviivaus sille sanalle, ilman sukkelaa valikko. Sukkela sanaselitys on päällä kummassakin.
  const edesTakaisin = async auto => {
    await kp2.keyboard.press('Escape');
    await kp2.evaluate(a => { window.__luin.aset.sukSana = 1; window.__luin.aset.auto = a; }, auto);
    const [a, z] = [ksanat[10], ksanat[13]], ennen = await kTila();
    await kosk('touchStart', a.x, a.y); await kp2.waitForTimeout(600);
    for (let i = 1; i <= 8; i++) { await kosk('touchMove', a.x + (z.x - a.x) * i / 8, a.y + (z.y - a.y) * i / 8); await kp2.waitForTimeout(30); }
    const kesken = await kp2.evaluate(() => [...document.querySelectorAll('mark.luonnos')].map(m => m.textContent).join('').replace(/\u00ad/g, ''));
    for (let i = 7; i >= 0; i--) { await kosk('touchMove', a.x + (z.x - a.x) * i / 8, a.y + (z.y - a.y) * i / 8); await kp2.waitForTimeout(30); }
    await kosk('touchEnd'); await kp2.waitForTimeout(400);
    const t = await kTila(), x = await kn();
    if (t.n > ennen.n) await kp2.evaluate(() => { const n = window.__luin.nyt(); n.merk.al.pop(); });
    return { kesken, uusi: t.n - ennen.n, x: t.n > ennen.n ? x.x : '', pop: t.pop, napit: t.napit };
  };
  const et1 = await edesTakaisin(1), et0 = await edesTakaisin(0);
  await kp2.keyboard.press('Escape');
  tulos('pitkä painallus, veto eteen ja takaisin: sukkelana alleviivaus, muuten valikko', / /.test(et1.kesken) && et1.uusi === 1 && !/ /.test(et1.x.trim()) && !et1.pop &&
    / /.test(et0.kesken) && et0.uusi === 0 && /rivi/.test(et0.pop), JSON.stringify({ et1, et0 }));
  await kk.close();
  }

  // Törmäys, värit ja kirjauksen kynä (käyttäjän päätökset 5.11.2026): uusi alleviivaus pysähtyy vanhan rajaan eikä lomitu;
  // vierekkäiset vuorottelevat ruostetta ja okraa (ketjun vanhin ruoste); kirjauksen ontto kynä alleviivauksen oikeassa päässä
  // näyttää kirjauksen ja toisella napautuksella avaa muokkaimen.
  {
  const tk = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const tp2 = await tk.newPage(); tp2.on('pageerror', e => sivuvirheet.push(e.message));
  await tp2.goto(BASE + 'luin.html');
  // Sukkela alleviivaus päälle ja sivu ladataan uudelleen (about:blank välissä), jotta veto tekee alleviivauksen.
  await tp2.evaluate(md => { localStorage.clear(); localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ av: 7, auto: 1 })); }, MD);
  await tp2.goto('about:blank'); await tp2.goto(BASE + 'luin.html#tuo'); await tp2.waitForTimeout(600); await valmis(tp2);
  const ts = await tp2.evaluate(() => { const el = [...document.querySelectorAll('#teksti p[data-b]')].find(x => x.textContent.length > 600 && !x.querySelector('.sidenote')) || [...document.querySelectorAll('#teksti p[data-b]')].find(x => x.textContent.length > 600);
    el.scrollIntoView({ block: 'center' });
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), o = []; let t; while ((t = tw.nextNode())) { if (t.parentElement.closest('.sidenote, .fnref')) continue; const re = /[\p{L}]{5,}/gu; let m;
      while ((m = re.exec(t.data))) { const q = document.createRange(); q.setStart(t, m.index + 2); q.setEnd(t, m.index + 3); const r = q.getClientRects()[0]; if (r && r.top > 60 && r.bottom < innerHeight - 60) o.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); } } return o; });
  const tveda = async (a, z) => { await tp2.mouse.move(a.x, a.y); await tp2.mouse.down(); await tp2.mouse.move(z.x, z.y, { steps: 8 }); await tp2.mouse.up(); await tp2.waitForTimeout(250); await tp2.keyboard.press('Escape'); await tp2.waitForTimeout(100); };
  const ttila = () => tp2.evaluate(() => { const n = window.__luin.nyt(); return { al: n.merk.al.map(h => ({ g0: n.cum[h.segs[0].b] + h.segs[0].s, g1: n.cum[h.segs[h.segs.length - 1].b] + h.segs[h.segs.length - 1].e, t: h.t,
    okra: [...document.querySelectorAll('mark.ali[data-h="' + h.id + '"]')].map(m => m.classList.contains('okra')) })), sis: document.querySelectorAll('mark.ali mark.ali').length }; });
  await tveda(ts[4], ts[6]);
  await tveda(ts[9], ts[5]);
  await tveda(ts[1], ts[5]);
  const tt = await ttila(), A = tt.al.slice().sort((x, y) => x.t - y.t)[0], muut = tt.al.filter(h => h !== A);
  const eiLomitu = tt.al.every(h => tt.al.every(q => q === h || q.g1 <= h.g0 || q.g0 >= h.g1));
  tulos('törmäys: uusi pysähtyy vanhan rajaan, okra vuorottelee', tt.al.length === 3 && tt.sis === 0 && eiLomitu && A.okra.every(v => !v) && muut.every(h => h.okra.length && h.okra.every(v => v)),
    JSON.stringify(tt.al.map(h => [h.g0, h.g1, h.okra[0]])));
  await tp2.mouse.click(ts[5].x, ts[5].y); await tp2.waitForTimeout(200);
  await tp2.click('#pop button[data-k="poista"]'); await tp2.waitForTimeout(200);
  const tt2 = await ttila();
  tulos('vanhimman poisto: okra ruosteeksi', tt2.al.length === 2 && tt2.al.every(h => h.okra.every(v => !v)), JSON.stringify(tt2.al.map(h => h.okra[0])));
  await tp2.mouse.click(ts[2].x, ts[2].y); await tp2.waitForTimeout(200);
  await tp2.click('#pop button[data-k="kir"]'); await tp2.waitForTimeout(150);
  await tp2.keyboard.type('Kirjaus kynää varten.'); await tp2.click('#pop button[data-k="tallenna"]'); await tp2.waitForTimeout(200);
  // Kynä on ontto ja juuri alleviivauksen oikealla puolella: kärki (laatikon kulmasta 4,4 px) 0,5 px viimeisen merkin oikean reunan
  // vasemmalla; musteen alareuna (18,5 px) 9 px merkin yläreunasta.
  const ky = await tp2.evaluate(() => { const k = document.querySelector('.kirm'); if (!k) return null; const n = window.__luin.nyt(), h = n.merk.al.find(x => x.n), r = k.getBoundingClientRect();
    const ms = [...document.querySelectorAll('mark.ali[data-h="' + h.id + '"]')].flatMap(m => [...m.getClientRects()]).filter(q => q.width), m = ms[ms.length - 1];
    return { n: document.querySelectorAll('.kirm').length, dx: +(r.left + 4.4 - m.right).toFixed(1), dy: +(r.top + 18.5 - m.top).toFixed(1), ontto: k.querySelector('path').getAttribute('fill') === 'none', x: r.left + 11, y: r.top + 11 }; });
  await tp2.mouse.click(ky.x, ky.y); await tp2.waitForTimeout(200);
  const ky1 = await tp2.evaluate(() => ({ luokka: document.querySelector('#pop').className, teksti: document.querySelector('#pop').innerText, kahvat: !document.querySelector('#kahvat').hidden }));
  await tp2.mouse.click(ky.x, ky.y); await tp2.waitForTimeout(200);
  const ky2 = await tp2.evaluate(() => ({ luokka: document.querySelector('#pop').className, ta: (document.querySelector('#pop textarea') || {}).value }));
  await tp2.keyboard.press('Escape');
  tulos('kirjauksen kynä: ontto, juuri alleviivauksen oikealla puolella, näyttää, toinen napautus muokkaa', ky && ky.n === 1 && Math.abs(ky.dx + .5) < .3 && Math.abs(ky.dy - 9) < .3 && ky.ontto && /kirnaky/.test(ky1.luokka) && ky1.teksti === 'Kirjaus kynää varten.' && !ky1.kahvat &&
    /kirjaus/.test(ky2.luokka) && ky2.ta === 'Kirjaus kynää varten.', JSON.stringify({ ky, ky1, ky2 }));
  await tk.close();
  }
  // Sukkela pois (käyttäjän päätös 5.11.2026): kahvan vedon jälkeen kahvat ja valikko palaavat, eikä myöhässä tuleva
  // haamuklikkaus (hidas laite) sulje valikkoa; uusi oikea napautus sulkee.
  {
  const hk = await b.newContext({ viewport: { width: 412, height: 824 }, hasTouch: true, isMobile: true });
  const hp = await hk.newPage(); hp.on('pageerror', e => sivuvirheet.push(e.message));
  const hcdp = await hk.newCDPSession(hp); const hko = (type, x, y) => hcdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await hp.goto(BASE + 'luin.html');
  await hp.evaluate(md => { localStorage.clear(); localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi: 'testi' })); localStorage.setItem('luin-asetukset', JSON.stringify({ av: 5, auto: 0 })); }, MD);
  await hp.goto('about:blank'); await hp.goto(BASE + 'luin.html#tuo'); await hp.waitForTimeout(600); await valmis(hp);
  const hs = await hp.evaluate(() => { const el = [...document.querySelectorAll('#teksti p[data-b]')].find(x => x.textContent.length > 300); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 200);
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), o = []; let t; while ((t = tw.nextNode())) { if (t.parentElement.closest('.sidenote, .fnref')) continue; const re = /[\p{L}]{6,}/gu; let m;
      while ((m = re.exec(t.data))) { const q = document.createRange(); q.setStart(t, m.index + 2); q.setEnd(t, m.index + 3); const r = q.getClientRects()[0]; if (r) o.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); } } return o; });
  const haamu = (x, y) => hp.evaluate(([x, y]) => { x = Math.min(x, innerWidth - 20); (document.elementFromPoint(x, y) || document.body).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y })); }, [x, y]);
  const htila = () => hp.evaluate(() => ({ pop: !document.querySelector('#pop').hidden, kahvat: !document.querySelector('#kahvat').hidden && [...document.querySelectorAll('.kahva')].every(k => getComputedStyle(k).visibility === 'visible'), luonnos: document.querySelectorAll('mark.luonnos').length }));
  const [ha, hz] = [hs[1], hs[3]];
  // Haamuklikkaus alleviivaamattomaan tekstiin kahden rivin päähän (luonnoksen päällä se ei sulkisi valikkoa muutenkaan).
  // Kohta valitaan eleen jälkeen sellaisesta sanasta, jonka päällä ei ole valikkoa eikä kahvaa: SEP:n Deweyssä valikko
  // peitti kiinteän kohdan, ja haamu osui Kirjaa-nappiin (oikea haamuklikkaus tulee kosketuskohtaan, ei valikon päälle).
  const haamunKohta = () => hp.evaluate(([hs, y0]) => hs.find(q => { if (q.y <= y0 + 60 || q.y >= 700) return false;
    const e = document.elementFromPoint(Math.min(q.x, innerWidth - 20), q.y); return e && e.closest('#teksti') && !e.closest('.luin-ui, #pop, #kahvat, mark'); }) || hs[hs.length - 1], [hs, hz.y]);
  await hko('touchStart', ha.x, ha.y); await hp.waitForTimeout(600); for (let i = 1; i <= 6; i++) { await hko('touchMove', ha.x + (hz.x - ha.x) * i / 6, ha.y + (hz.y - ha.y) * i / 6); await hp.waitForTimeout(30); } await hko('touchEnd');
  await hp.waitForTimeout(400); let hg = await haamunKohta(); await haamu(hg.x, hg.y); await hp.waitForTimeout(100);
  const h0 = await htila();
  await hko('touchStart', hs[2].x, hs[2].y); await hp.waitForTimeout(60); await hko('touchEnd'); await hp.waitForTimeout(400);
  const hot = await hp.evaluate(() => { const r = document.querySelector('.kahva[data-paa="loppu"] .k-ote').getBoundingClientRect(); return { x: r.left + 20, y: r.top + 20 }; });
  await hko('touchStart', hot.x, hot.y); await hp.waitForTimeout(60); for (let i = 1; i <= 4; i++) { await hko('touchMove', hot.x + i * 20, hot.y); await hp.waitForTimeout(40); } await hko('touchEnd');
  await hp.waitForTimeout(400); hg = await haamunKohta(); await haamu(hg.x, hg.y); await hp.waitForTimeout(100);
  const h1 = await htila();
  await hko('touchStart', 200, 760); await hp.waitForTimeout(50); await hko('touchEnd'); await hp.waitForTimeout(300);
  const h2 = await htila();
  tulos('sukkela pois: kahvat ja valikko palaavat, haamuklikkaus ei sulje', h0.pop && h0.luonnos > 0 && h1.pop && h1.kahvat && h1.luonnos > 0 && !h2.pop && !h2.kahvat, JSON.stringify({ h0, h1, h2 }));
  await hk.close();
  }

  tulos('ei sivuvirheitä', sivuvirheet.length === 0, sivuvirheet.join(' | '));
  await b.close(); palvelin.close();
  process.exitCode = virheita ? 1 : 0;
});
