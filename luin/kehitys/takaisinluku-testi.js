// Merkinnöin viedyn tiedoston takaisinluku (luin.html merkitystaTekstiksi(), tuoMerkitty(); luin/latomo.html tuontiMuoto).
// Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/takaisinluku-testi.js [kuvakansio]
// Tarkistaa: pinon teksti merkintöineen .md:ksi ja .txt:ksi (Imuroi), tiedosto Latomoon, ehdotus ja Tuo merkintöineen (kenttä
// lukittu, näkyvissä vain Avaa lukimessa), Avaa lukimessa: pinoon ilmoituksin uutena tekstinä uudella tunnuksella, .md:stä
// teksti tavulleen sama ja merkinnät tasan samoissa kohdissa (kursiivi, tekijän korostus, koodi, paljas osoite, kappaleraja,
// vierekkäiset, limittäinen, kirjaus erikoismerkein, otsikon ja kappaleen kirjanmerkki, lukimen lisäämä otsikkolohkon rivi,
// orpo), .txt:stä merkinnät samoille sanoille; alkuperäinen koskematon; Peru palauttaa tavallisen Latomon; muokattu tiedosto
// tuodaan varoituksin; tekstin omat CriticMarkupin merkit erottuvat luettelon avulla (.md ja .txt), ja erottumattomista Latomo
// tarjoaa kirurgisen valinnan; Tuo ilman merkintöjä antaa tekstin tavulleen; verkko-osoite alleviivataan kokonaan tai ei ollenkaan.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const KUVAT = process.argv[2];
const TYYPIT = { '.html': 'text/html', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const palvelin = http.createServer((q, r) => {
  const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
  if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYYPIT[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(r);
});

let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }

const MD = `---
tekijä: Testi Kirjoittaja
lähde: https://example.org/artikkeli
sivusto: Esimerkki
haettu: 2026-11-01
---

# Takaisinluvun koe

## 1. Alku

Ensimmäinen kappale, jossa on *kursiivi*, **lihava** ja ==tekijän korostus== sekä \`koodi(x)\` keskellä.

Toinen kappale päättyy osoitteeseen https://example.org/polku

Kolmas kappale jatkaa ajatusta, ja alleviivaus alkaa tämän kappaleen lopusta.

Neljäs kappale ottaa sen vastaan ja jatkaa eteenpäin.

- Luettelon ensimmäinen kohta
- Luettelon toinen kohta

## 2. Loppu

Viimeinen kappale, jossa on vierekkäiset alleviivaukset ja limittäinen alleviivaus samassa virkkeessä.
`;
// Tekstin omat CriticMarkupin merkit tekstissä ja koodissa: vienti luettelee ne, ja takaisinluku erottaa ne merkinnöistä.
const OMAT = `# Omat merkit

Merkintätapa {==näin==} kuvataan tekstissä itsessään.

Koodissa \`x = "{>>huom<<}"\` on oma merkki, ja kenoviiva \`a\\b\` koodissa.

Toinen kappale alleviivataan.
`;
// Verkko-osoite alleviivataan kokonaan tai ei ollenkaan.
const OSOITE = `# Osoitekoe

Ensin sana ja osoite https://example.org/pitka/polku ja loppu tähän.
`;

(async () => {
  await new Promise(r => palvelin.listen(0, r));
  const U = 'http://localhost:' + palvelin.address().port + '/';
  const selain = await chromium.launch();
  const page = await (await selain.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
  const virheet = [];
  page.on('pageerror', e => virheet.push(e.message));
  const ls = (k) => page.evaluate(k => k.startsWith('luin-teksti:') ? LuinTekstit.lue(k.slice(12)) : JSON.parse(localStorage.getItem(k)), k);
  const lista = () => ls('luin-lista');
  async function tuoPinoon(md, nimi) {
    await page.goto(U + 'luin.html#');
    await page.evaluate(([md, nimi]) => localStorage.setItem('luin-tuonti', JSON.stringify({ md, nimi })), [md, nimi]);
    await page.goto(U + 'luin.html#tuo');
    await page.waitForFunction(() => window.__luin.nyt() && window.__luin.nyt().txt.length);
    return page.evaluate(() => ({ id: location.hash.replace(/^#id=/, ''), txt: window.__luin.nyt().txt,
      hdr: window.__luin.nyt().blocks.map(el => !!(el && el.closest('header'))) }));
  }
  // Tekstin merkinnät lukimesta: jokaisen kohta tekstissä ja vertailuavain (lohko:alku-loppu ja kirjaus).
  async function merkinnat(id) {
    await page.goto(U + 'luin.html#');
    await page.goto(U + 'luin.html#id=' + encodeURIComponent(id));
    await page.waitForFunction(() => window.__luin.nyt() && window.__luin.nyt().txt.length);
    return page.evaluate(() => {
      const n = window.__luin.nyt();
      const osuu = n.merk.al.every(h => h.segs.every(q => q.orpo || n.txt[q.b].slice(q.s, q.e) === q.x)) &&
        n.merk.km.every(k => k.orpo || n.txt[k.b].slice(k.o, k.o + (k.s || '').length) === k.s);
      return {
        osuu,
        al: n.merk.al.filter(h => !h.segs.some(q => q.orpo)).map(h => h.segs.map(q => q.b + ':' + q.s + '-' + q.e).join('|') + '#' + (h.n || '')).sort(),
        alTeksti: n.merk.al.filter(h => !h.segs.some(q => q.orpo)).map(h => h.segs.map(q => n.txt[q.b].slice(q.s, q.e)).join(' ¶ ').replace(/\s+/g, ' ') + '#' + (h.n || '')).sort(),
        km: n.merk.km.filter(k => !k.orpo).map(k => k.b + ':' + k.o).sort(),
        kmTeksti: n.merk.km.filter(k => !k.orpo).map(k => n.txt[k.b].slice(k.o, k.o + 20)).sort(),
        orvot: n.merk.al.filter(h => h.segs.some(q => q.orpo)).map(h => h.segs.map(q => q.x).join('') + '#' + (h.n || '')).concat(
          n.merk.km.filter(k => k.orpo).map(k => 'km:' + k.s))
      };
    });
  }
  async function latomoon(nimi, sisalto) {
    await page.goto(U + 'luin/latomo.html');
    await page.waitForFunction(() => window.__latomo);
    await page.setInputFiles('#tiedosto', { name: nimi, mimeType: 'text/plain', buffer: Buffer.from(sisalto, 'utf8') });
    await page.waitForFunction(() => document.querySelector('#md').value.length > 0 && document.querySelector('#ehdotukset').textContent.length > 0);
    return page.evaluate(() => ({ ehdotus: document.querySelector('#ehdotukset').textContent,
      napit: [...document.querySelectorAll('#ehdotukset button')].map(b => b.textContent) }));
  }
  const tila = () => page.evaluate(() => ({ ro: document.querySelector('#md').readOnly, lataa: document.querySelector('#lataa').disabled,
    kentat: ['#tyyppi', '#kentat', '#osoite', '#lataa', '#laheta'].map(x => document.querySelector(x).getClientRects().length > 0).join(),
    avaa: document.querySelector('#avaa').getClientRects().length > 0,
    ehdotus: document.querySelector('#ehdotukset').textContent, napit: [...document.querySelectorAll('#ehdotukset button')].map(b => b.textContent) }));
  // Avaa lukimessa: tuonti päättyy pinoon ilmoituksin (kuten uusi laitos); uusi teksti on pinon päällimmäisenä.
  async function avaa() {
    await page.click('#avaa');
    await page.waitForURL(/luin\.html/);
    await page.waitForSelector('#viesti:not([hidden])');
    return { viesti: (await page.textContent('#viesti')).trim(), id: (await lista())[0].id, hash: await page.evaluate(() => location.hash),
      paalla: await page.$eval('#nimikkeet li', li => li.textContent) };
  }

  // Lähtöteksti pinoon Latomon tavalla ja merkinnät sen lohkoihin.
  const { id: ID, txt, hdr } = await tuoPinoon(MD, 'koe');
  tulos('lähtöteksti pinossa otsikon tunnuksella', ID === 'p-takaisinluvun-koe', ID);
  const bP = (alku) => txt.findIndex(t => t && t.startsWith(alku));
  const seg = (b, sana, k) => { let s = -1; for (let i = 0; i <= (k || 0); i++) s = txt[b].indexOf(sana, s + 1); return { b, s, e: s + sana.length, x: sana }; };
  const b1 = bP('Ensimmäinen'), b2 = bP('Toinen kappale'), b3 = bP('Kolmas'), b4 = bP('Neljäs'), bL = bP('Luettelon toinen'),
    bV = bP('Viimeinen'), bH = bP('1. Alku'), bT = hdr.findIndex((h, i) => h && txt[i] === 'Testi Kirjoittaja');
  const s3 = seg(b3, 'kappaleen lopusta.'), s4 = seg(b4, 'Neljäs kappale');
  const MERK = {
    km: [{ id: 'k-ots', b: bH, o: 0, s: txt[bH].slice(0, 40), t: 1 }, { id: 'k-kpl', b: b2, o: 0, s: txt[b2].slice(0, 40), t: 1 },
      { id: 'k-keski', b: b4, o: txt[b4].indexOf('jatkaa'), s: 'jatkaa eteenpäin.', t: 1 }],
    al: [
      { id: 'a-kursiivi', t: 1, n: 'Kirjaus\n\nkahdella kappaleella', segs: [seg(b1, 'kursiivi, lihava')] },
      { id: 'a-korostus', t: 1, segs: [seg(b1, 'tekijän korostus')] },
      { id: 'a-koodi', t: 1, segs: [seg(b1, 'koodi')] },
      { id: 'a-osoite', t: 1, segs: [seg(b2, 'osoitteeseen https://example.org/polku')] },
      { id: 'a-raja', t: 1, n: 'kahden kappaleen', segs: [s3, { b: b4, s: 0, e: s4.e, x: s4.x }] },
      { id: 'a-luettelo', t: 1, n: 'tähti * ja {==merkit==} <<} {>> `koodi`', segs: [seg(bL, 'toinen kohta')] },
      { id: 'a-vier1', t: 1, segs: [seg(bV, 'vierekkäiset')] },
      { id: 'a-vier2', t: 1, segs: [seg(bV, 'alleviivaukset')] },
      { id: 'a-limit', t: 1, n: 'limittäisen kirjaus', segs: [{ b: bV, s: seg(bV, 'alleviivaukset').s + 5, e: seg(bV, 'limittäinen').e, x: txt[bV].slice(seg(bV, 'alleviivaukset').s + 5, seg(bV, 'limittäinen').e) }] },
      { id: 'a-tekija', t: 1, segs: [seg(bT, 'Kirjoittaja')] },
      { id: 'a-orpo', t: 1, n: 'orvon kirjaus', segs: [{ b: b1, s: 0, e: 20, x: 'tekstiä, jota ei ole' }] }
    ]
  };
  await page.evaluate(([id, m]) => localStorage.setItem('luin-merkit:' + id, JSON.stringify(m)), [ID, MERK]);
  const ennen = await merkinnat(ID);
  tulos('lähtötilanne: merkinnät kohdallaan, yksi orpo', ennen.osuu && ennen.al.length === 10 && ennen.km.length === 3 && ennen.orvot.length === 1, JSON.stringify(ennen.orvot));
  const alkuperainen = { md: await ls('luin-teksti:' + ID), m: JSON.stringify(await ls('luin-merkit:' + ID)) };

  // 1. .md merkintöineen.
  const vMd = await page.evaluate(id => window.__luin.imuTeksti(id, false, true), ID);
  tulos('.md: kuittaus', /^merkinnät: 11 alleviivausta, 5 kirjausta, 3 kirjanmerkkiä; tiedoston lopussa 1 lukimen lisäämissä kohdissa, 1 ilman kohtaa$/.test(vMd.kuittaus), vMd.kuittaus);
  const e1 = await latomoon('takaisinluvun-koe.md', vMd.t);
  tulos('.md Latomossa: ehdotus ja Tuo merkintöineen', /lukimen merkintöjä/.test(e1.ehdotus) && /merkintöineen tai ilman niitä; olemassa olevaan tekstiin sitä ei yhdistetä/.test(e1.ehdotus) &&
    /varmasti vain, jos tiedostoa ei ole muokattu/.test(e1.ehdotus) && e1.napit.includes('Tuo merkintöineen') && e1.napit.includes('Tuo ilman merkintöjä'), e1.ehdotus.slice(0, 120));
  await page.click('#ehdotukset button:has-text("Tuo merkintöineen")');
  let t = await tila();
  tulos('.md: kenttä lukittu, vain Avaa lukimessa (kentät, lataus ja postihuilu piilossa), vain tuontiehdotus', t.ro && t.lataa && t.avaa && t.kentat === 'false,false,false,false,false' && /uutena tekstinä merkintöineen \(Markdownina\)/.test(t.ehdotus) &&
    /Muuta metatietoja/.test(t.ehdotus) &&
    t.napit.join() === 'Peru', JSON.stringify(t));
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'takaisinluku-latomo.png') });
  // Peru palauttaa tavallisen Latomon; sitten uudelleen merkintöineen.
  await page.click('#ehdotukset button:has-text("Peru")');
  t = await tila();
  tulos('Peru: kenttä auki, kentät, lataus ja postihuilu näkyvissä, tuontiehdotus tarjolla', !t.ro && !t.lataa && t.avaa && t.kentat === 'true,true,true,true,true' && t.napit.includes('Tuo merkintöineen'), JSON.stringify(t.napit));
  await page.click('#ehdotukset button:has-text("Tuo merkintöineen")');
  let a = await avaa();
  tulos('.md: ilmoitus', /^Tuotu uutena tekstinä merkintöineen \(11 alleviivausta, 5 kirjausta, 3 kirjanmerkkiä\); 1 merkintä on ilman kohtaa/.test(a.viesti) &&
    !/muokattu/.test(a.viesti), a.viesti);
  tulos('.md: uusi tunnus pinon päällimmäisenä, osoitteesta #tuo pois', a.id === 'p-takaisinluvun-koe-2' && /Takaisinluvun koe/.test(a.paalla) && a.hash !== '#tuo', a.id + ' ' + a.hash);
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'takaisinluku-pino.png') });
  const mdTuotu = await ls('luin-teksti:' + a.id);
  tulos('.md: teksti tavulleen sama', mdTuotu === MD, mdTuotu === MD ? '' : JSON.stringify(mdTuotu.slice(0, 200)));
  const m1 = await merkinnat(a.id);
  const puuttuu = ennen.al.filter(x => !m1.al.includes(x)), ylim = m1.al.filter(x => !ennen.al.includes(x));
  tulos('.md: alleviivaukset ja kirjaukset tasan samoissa kohdissa', m1.osuu && !puuttuu.length && !ylim.length, JSON.stringify({ puuttuu, ylim }));
  tulos('.md: kirjanmerkit samoissa kohdissa', m1.km.join() === ennen.km.join(), m1.km.join() + ' / ' + ennen.km.join());
  tulos('.md: orpo orpona kirjauksineen', m1.orvot.length === 1 && /orvon kirjaus$/.test(m1.orvot[0]) && /^tekstiä, jota ei ole/.test(m1.orvot[0]), JSON.stringify(m1.orvot));
  tulos('alkuperäinen tavulleen ennallaan', (await ls('luin-teksti:' + ID)) === alkuperainen.md && JSON.stringify(await ls('luin-merkit:' + ID)) === alkuperainen.m);
  const L = await lista();
  tulos('pinossa kaksi tekstiä', L.length === 2 && L.some(e => e.id === ID) && L.some(e => e.id === a.id), L.map(e => e.id).join());

  // 2. .txt merkintöineen: pelkkä teksti, merkinnät samoille sanoille.
  const vTxt = await page.evaluate(id => window.__luin.imuTeksti(id, true, true), ID);
  const e2 = await latomoon('takaisinluvun-koe.txt', vTxt.t);
  tulos('.txt Latomossa: Tuo merkintöineen', e2.napit.includes('Tuo merkintöineen'), e2.ehdotus.slice(0, 80));
  await page.click('#ehdotukset button:has-text("Tuo merkintöineen")');
  t = await tila();
  tulos('.txt: pelkkänä tekstinä, ilman muotoilua', t.ro && /\(pelkkänä tekstinä, ilman muotoilua\)/.test(t.ehdotus), t.ehdotus.slice(0, 120));
  a = await avaa();
  tulos('.txt: ilmoitus ja uusi tunnus', /^Tuotu uutena tekstinä merkintöineen \(11 alleviivausta, 5 kirjausta, 3 kirjanmerkkiä\)/.test(a.viesti) && a.id === 'p-takaisinluvun-koe-3', a.id + ' – ' + a.viesti);
  const mdTxt = await ls('luin-teksti:' + a.id);
  tulos('.txt: ei Markdownin muotoilua', !/\*kursiivi\*|==tekijän|`koodi/.test(mdTxt) && /^# Takaisinluvun koe$/m.test(mdTxt), JSON.stringify(mdTxt.slice(0, 160)));
  const m2 = await merkinnat(a.id);
  const pT = ennen.alTeksti.filter(x => !m2.alTeksti.includes(x)), yT = m2.alTeksti.filter(x => !ennen.alTeksti.includes(x));
  tulos('.txt: alleviivaukset samoilla sanoilla kirjauksineen', m2.osuu && !pT.length && !yT.length, JSON.stringify({ pT, yT }));
  tulos('.txt: kirjanmerkit samoissa kohdissa', m2.kmTeksti.join('|') === ennen.kmTeksti.join('|'), m2.kmTeksti.join('|') + ' / ' + ennen.kmTeksti.join('|'));
  tulos('.txt: orpo orpona', m2.orvot.length === 1, JSON.stringify(m2.orvot));

  // 3. Muokattu tiedosto: puuttuva sulkija ja muutettu sana. Tuodaan, mutta varoituksin.
  const muokattu = vMd.t.replace('==}{>>kahden kappaleen<<}', '{>>kahden kappaleen<<}').replace('ajatusta', 'aatetta');
  tulos('(muokkaus osui viennin tekstiin)', muokattu !== vMd.t && muokattu.indexOf('aatetta') > 0 && muokattu.indexOf('==}{>>kahden kappaleen') < 0);
  await latomoon('takaisinluvun-koe.md', muokattu);
  await page.click('#ehdotukset button:has-text("Tuo merkintöineen")');
  a = await avaa();
  tulos('muokattu: tuodaan, ilmoitus varoittaa', /^Tuotu uutena tekstinä merkintöineen/.test(a.viesti) && /tiedostoa on ehkä muokattu viennin jälkeen/.test(a.viesti) && a.id === 'p-takaisinluvun-koe-4', a.viesti);
  const m3 = await merkinnat(a.id);
  tulos('muokattu: tuodut merkinnät osuvat tekstiinsä', m3.osuu, '');

  // 4. Tekstin omat CriticMarkupin merkit: vienti luettelee ne, ja tuonti erottaa ne merkinnöistä (.md ja .txt).
  const { id: ID2, txt: txt2 } = await tuoPinoon(OMAT, 'omat');
  const bO = txt2.findIndex(x => x && x.startsWith('Toinen')), bM = txt2.findIndex(x => x && x.startsWith('Merkintätapa')), bK = txt2.findIndex(x => x && x.startsWith('Koodissa'));
  const MO = { km: [{ id: 'k1', b: bK, o: 0, s: txt2[bK].slice(0, 40), t: 1 }], al: [
    { id: 'a1', t: 1, n: 'oma {==kirjaus==}', segs: [{ b: bO, s: 0, e: 6, x: 'Toinen' }] },
    { id: 'a2', t: 1, segs: [{ b: bM, s: txt2[bM].indexOf('kuvataan'), e: txt2[bM].indexOf('kuvataan') + 8, x: 'kuvataan' }] },
    { id: 'a3', t: 1, segs: [{ b: bK, s: txt2[bK].lastIndexOf('b'), e: txt2[bK].lastIndexOf('b') + 1, x: 'b' }] }] };
  // Alleviivaus tekstin oman kommentin sisällä koodissa: merkit sekoittuvat ({>>{==huom==}<<}), joten vienti ei voi erottaa niitä (4b).
  const A4 = { id: 'a4', t: 1, segs: [{ b: bK, s: txt2[bK].indexOf('huom'), e: txt2[bK].indexOf('huom') + 4, x: 'huom' }] };
  await page.evaluate(([id, m]) => localStorage.setItem('luin-merkit:' + id, JSON.stringify(m)), [ID2, MO]);
  const ennenO = await merkinnat(ID2);
  tulos('omat merkit: lähtötilanne kohdallaan', ennenO.osuu && ennenO.al.length === 3 && ennenO.km.length === 1, JSON.stringify(ennenO.al));
  const vOmat = await page.evaluate(id => window.__luin.imuTeksti(id, false, true), ID2);
  tulos('omat merkit: kuittaus ja luettelo tiedoston lopussa', /tekstin omat CriticMarkupin merkit lueteltu tiedoston lopussa/.test(vOmat.kuittaus) &&
    /\{>>Tekstin omat CriticMarkupin merkit, eivät merkintöjä: [\d, ]+<<\}/.test(vOmat.t), vOmat.kuittaus);
  const e4 = await latomoon('omat-merkit.md', vOmat.t);
  tulos('omat merkit: Latomo tarjoaa tuonnin', e4.napit.includes('Tuo merkintöineen'), e4.ehdotus.slice(0, 100));
  await page.click('#ehdotukset button:has-text("Tuo merkintöineen")');
  a = await avaa();
  tulos('omat merkit .md: teksti tavulleen sama', (await ls('luin-teksti:' + a.id)) === OMAT && !/muokattu/.test(a.viesti), a.viesti);
  const mO = await merkinnat(a.id);
  tulos('omat merkit .md: merkinnät tasan samoissa kohdissa', mO.osuu && mO.al.join('|') === ennenO.al.join('|') && mO.km.join() === ennenO.km.join(), JSON.stringify([mO.al, ennenO.al]));
  const vOmatT = await page.evaluate(id => window.__luin.imuTeksti(id, true, true), ID2);
  await latomoon('omat-merkit.txt', vOmatT.t);
  await page.click('#ehdotukset button:has-text("Tuo merkintöineen")');
  a = await avaa();
  const mOT = await merkinnat(a.id);
  tulos('omat merkit .txt: merkinnät samoilla sanoilla, omat merkit tekstinä', mOT.osuu && mOT.alTeksti.join('|') === ennenO.alTeksti.join('|') &&
    (await ls('luin-teksti:' + a.id)).replace(/\\(.)/g, '$1').indexOf('{>>huom<<}') >= 0, JSON.stringify([mOT.alTeksti, ennenO.alTeksti]));

  // 4b. Tiedosto, jossa merkkejä ei voi erottaa (huomautus): kirurginen valinta, joka muuttaa tekstiä.
  await page.evaluate(([id, m, a4]) => { m.al.push(a4); localStorage.setItem('luin-merkit:' + id, JSON.stringify(m)); }, [ID2, MO, A4]);
  const vEi = await page.evaluate(id => window.__luin.imuTeksti(id, false, true), ID2), eiErotu = vEi.t;
  tulos('erottumattomat: vienti huomauttaa', /joita ei voi erottaa merkinnöistä/.test(vEi.kuittaus) && /\{>>Tekstissä on jo omia CriticMarkupin merkkejä/.test(eiErotu), vEi.kuittaus);
  const e5 = await latomoon('omat-merkit.md', eiErotu);
  tulos('erottumattomat: Latomo vaatii valinnan', /ei voi erottaa toisistaan/.test(e5.ehdotus) && e5.napit.join() === 'Kaikki merkit merkintöinä,Poista kaikki merkit', e5.napit.join());
  await page.click('#ehdotukset button:has-text("Poista kaikki merkit")');
  t = await tila();
  tulos('erottumattomat: tuontitila kertoo tekstin muuttuvan', t.ro && /Kaikki CriticMarkupin merkit poistetaan, myös tekstin omat/.test(t.ehdotus), t.ehdotus.slice(0, 160));
  a = await avaa();
  const mdPois = await ls('luin-teksti:' + a.id);
  tulos('erottumattomat, kaikki pois: ilman merkintöjä, tekstin omat merkit poissa', a.viesti === 'Tuotu uutena tekstinä ilman merkintöjä.' && !/\{==|\{>>/.test(mdPois) && /Merkintätapa näin kuvataan/.test(mdPois), a.viesti + ' ' + JSON.stringify(mdPois.slice(0, 120)));
  await latomoon('omat-merkit.md', eiErotu);
  await page.click('#ehdotukset button:has-text("Kaikki merkit merkintöinä")');
  a = await avaa();
  const mKaikki = await merkinnat(a.id);
  // Tekstin oma {==näin==} on nyt alleviivaus ja yhdistyy viereiseen ({==kuvataan==} ilman kirjausta), kuten vierekkäiset palat.
  tulos('erottumattomat, kaikki merkintöinä: tekstin oma korostus on nyt alleviivaus', /^Tuotu uutena tekstinä merkintöineen/.test(a.viesti) && mKaikki.osuu &&
    mKaikki.alTeksti.some(x => /^näin kuvataan#/.test(x)) && !/\{==/.test(await ls('luin-teksti:' + a.id)), a.viesti + ' ' + JSON.stringify(mKaikki.alTeksti));

  // 4c. Verkko-osoite kokonaan tai ei ollenkaan: sana, maalaus ja törmäys.
  const { id: ID3, txt: txt3 } = await tuoPinoon(OSOITE, 'osoite');
  const bU = txt3.findIndex(x => x && x.startsWith('Ensin')), tU = txt3[bU], uA = tU.indexOf('https'), uZ = tU.indexOf(' ja loppu');
  const pal = await page.evaluate(([b, t]) => {
    const P = window.__luin.palat, x = (q) => q.map(g => g.x).join('|');
    return { sana: x(P.sana({ b, o: t.indexOf('pitka') + 2 })), maalaus: x(P.valilta({ b, o: t.indexOf('sana') }, { b, o: t.indexOf('example') + 3 })),
      takaperin: x(P.valilta({ b, o: t.indexOf('tähän') }, { b, o: t.indexOf('polku') })) };
  }, [bU, tU]);
  const url = tU.slice(uA, uZ);
  tulos('osoite: sana osoitteessa on koko osoite', pal.sana === url, pal.sana);
  tulos('osoite: osoitteeseen päättyvä maalaus ulottuu sen loppuun', pal.maalaus === tU.slice(tU.indexOf('sana'), uZ), pal.maalaus);
  tulos('osoite: osoitteesta alkava maalaus alkaa sen alusta', pal.takaperin === tU.slice(uA, tU.indexOf(' tähän')), pal.takaperin);
  // Vanha alleviivaus osittain osoitteessa: törmäyksen rajaama uusi alleviivaus jättää osoitteen pois.
  await page.evaluate(([id, b, s, e, x]) => localStorage.setItem('luin-merkit:' + id, JSON.stringify({ km: [], al: [{ id: 'vanha', t: 1, segs: [{ b, s, e, x }] }] })),
    [ID3, bU, tU.indexOf('polku'), tU.indexOf(' loppu'), tU.slice(tU.indexOf('polku'), tU.indexOf(' loppu'))]);
  await merkinnat(ID3);
  const rajattu = await page.evaluate(([b, t]) => window.__luin.palat.rajattu({ b, o: t.indexOf('sana') }, { b, o: t.indexOf('tähän') }).map(g => g.x).join('|'), [bU, tU]);
  tulos('osoite: törmäyksen rajaama alleviivaus jättää osoitteen pois', rajattu === 'sana ja osoite', rajattu);

  // 5. Tuo ilman merkintöjä: sama teksti tavulleen, ei merkintöjä.
  await latomoon('takaisinluvun-koe.md', vMd.t);
  await page.click('#ehdotukset button:has-text("Tuo ilman merkintöjä")');
  t = await tila();
  tulos('ilman merkintöjä: kenttä lukittu, ehdotus kertoo', t.ro && /uutena tekstinä ilman merkintöjä \(Markdownina\)/.test(t.ehdotus) && t.napit.join() === 'Peru', t.ehdotus.slice(0, 120));
  a = await avaa();
  tulos('ilman merkintöjä: ilmoitus ja uusi tunnus', a.viesti === 'Tuotu uutena tekstinä ilman merkintöjä.' && a.id === 'p-takaisinluvun-koe-5', a.id + ' – ' + a.viesti);
  tulos('ilman merkintöjä: teksti tavulleen sama, ei merkintöjä', (await ls('luin-teksti:' + a.id)) === MD && !(await ls('luin-merkit:' + a.id)));

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await selain.close(); palvelin.close();
  console.log(virheita ? virheita + ' vikaa' : 'Kaikki kunnossa');
  process.exit(virheita ? 1 : 0);
})();
