// Latomon selaintesti. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/latomo-testi.js [kuvakansio]
// Tarkistaa: tutkielma läpäisee Latomon muuttumattomana, tyypin ja kenttien vaikutuksen etukenttään ja
// viitteeseen, lisäkentät (osana teosta avaa toimittajat, vuosikerran ja sivut), leikkeen siivouksen
// (korvamerkki leikattu:), pelkän tekstin ehdotukset, julkaisuajan
// tarkkuuden, blogin nimen ja kaunokirjallisen kokoelman alaotsikon paikalla, siirron Luiniin (lukulista ja
// jakovalikon lukutiedot ehdotuksena) ja puhelimen leveyden.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { avaaOsa } = require('./porras-apu');

const JUURI = path.resolve(__dirname, '../..');
const KUVAT = process.argv[2];
const TYYPIT = { '.html': 'text/html', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2' };
const palvelin = http.createServer((q, r) => {
  const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
  if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYYPIT[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(r);
});

let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }
const KANT = fs.readFileSync(path.join(JUURI, 'luin/tekstit/kant-ja-elainetiikka.md'), 'utf8');

// Korvamerkitön leike englanninkielisin avaimin: Excerpt-lainaus, **-rivi ja upotus jäävät tekstiin.
const OLETUSLEIKE = `---
created: 2026-10-08T10:15:42 (UTC +03:00)
tags: [markdown, writing]
source: https://example.com/blogi/kirjoitus
author: By Maija Meikäläinen
---

# Kirjoitus Markdownista - Esimerkkiblogi

> ## Excerpt
> Lyhyt ote.

---
   **

Ensimmäinen kappale on leipätekstiä, ja se on pitkä, jotta se ei näytä otsikkolohkon tietoriviltä missään tapauksessa.

<iframe src="https://www.youtube.com/embed/x"></iframe>

## Väliotsikko

Toinen kappale.[^Alaviite iA Writerin tapaan.]
`;
// Korvamerkitty leike (leikattu:): sivuston nimi puuttuu sivulta, joten pohjan muuttuja jää täyttämättä.
// Rungossa leikkeen jäänteet: linkitetystä kuvasta jää tyhjä viitelinkki, ja <sup> säilyy HTML:nä.
const SUOSITUSLEIKE = `---
tekijä: Risto Uro
sivusto: {siteName}
julkaistu: 2017-04-03T08:00:00+03:00
lähde: http://blogs.helsinki.fi/uro/2017/04/
leikattu: 2017-10-23
---

# Auttaako evoluutio ymmärtämään uskontoa?

Kappale.<sup><a href="http://blogs.helsinki.fi/uro/2017/04/#fn1">1</a></sup> Toinen<sup><a href="https://example.org/x">2</a></sup> ja H<sub>2</sub>O.

[][4]

[4]: https://example.org/kuva
`;

palvelin.listen(0, async () => {
  const BASE = 'http://localhost:' + palvelin.address().port + '/';
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 760, height: 1100 } });
  const p = await ctx.newPage();
  const virheet = [];
  p.on('pageerror', e => virheet.push(e.message));
  const kuva = async n => { if (KUVAT) await p.screenshot({ path: path.join(KUVAT, n + '.png'), fullPage: true }); };
  const T = () => p.evaluate(() => window.__latomo.tulos());
  const etu = t => (/^---\n([\s\S]*?)\n---\n/.exec(t.md) || [, ''])[1];
  const kentat = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.kentta')].filter(r => !r.hidden).map(r => [r.dataset.k, r.querySelector('input').value])));
  const ehdotukset = () => p.$$eval('.ehdotus p', a => a.map(x => x.textContent));
  const syota = async teksti => { await p.fill('#md', ''); await p.waitForTimeout(50); await p.fill('#md', teksti); await p.waitForTimeout(450); };
  const tiedostona = async (nimi, teksti) => { await p.setInputFiles('#tiedosto', { name: nimi, mimeType: 'text/markdown', buffer: Buffer.from(teksti) }); await p.waitForTimeout(450); };

  await p.goto(BASE + 'luin/latomo.html');
  await p.evaluate(() => localStorage.clear());
  await p.reload();

  // 1. Tutkielma sellaisenaan: tulos on tavulleen sama tiedosto, oma viite säilyy.
  await tiedostona('kant-ja-elainetiikka.md', KANT);
  let t = await T(), k = await kentat();
  tulos('tutkielma läpäisee muuttumattomana', t.md === KANT, t.md.length + ' / ' + KANT.length);
  const leikeTila = () => p.evaluate(() => !document.querySelector('#leike-tila').hidden);
  tulos('leikkeen siivous piilossa tavallisella tekstillä', !(await leikeTila()));
  tulos('kentät tekstistä', k['tekijä'] === 'Olli Juutilainen' && k.julkaistu === '7/2026' && k.otsikko === 'KANT JA ELÄINETIIKKA', JSON.stringify(k));
  tulos('^[…]-alaviitteiden muunnosehdotus', (await ehdotukset()).some(x => /\^\[…\]/.test(x)));
  await kuva('1-tutkielma');

  // 2. Tieteellinen tyyppi ja laji: koottu viite = tiedoston oma, joten viite-avain jää pois.
  await p.selectOption('#tyyppi', 'tieteellinen');
  await p.fill('#k-laji', 'Uskonnonfilosofian kandidaatintutkielma');
  await p.fill('#k-yhteisö', 'Helsingin yliopisto');
  await p.waitForTimeout(300);
  t = await T();
  tulos('koottu viite = oma viite', !t.oma && etu(t) === 'tyyppi: tieteellinen\nlaji: Uskonnonfilosofian kandidaatintutkielma\nyhteisö: Helsingin yliopisto', JSON.stringify(etu(t)));

  // 3. Lisäkentät: osana teosta tuo toimittajat, vuosikerran ja sivut.
  await p.click('#lisaa');
  const ennen = await p.$$eval('#lisaa-valikko button', a => a.map(x => x.dataset.k));
  await p.click('#lisaa-valikko button[data-k="teos"]');
  await p.click('#lisaa');
  const jalkeen = await p.$$eval('#lisaa-valikko button', a => a.map(x => x.dataset.k));
  tulos('lisäkentät aukeavat teoksen jälkeen', !ennen.includes('toimittaja') && ['toimittaja', 'numero', 'sivut'].every(x => jalkeen.includes(x)), ennen.join(',') + ' → ' + jalkeen.join(','));
  await p.click('#lisaa');
  await p.fill('#k-teos', 'Kokoomateos');
  await p.click('#lisaa'); await p.click('#lisaa-valikko button[data-k="sivut"]');
  await p.fill('#k-sivut', '1–20');
  await p.waitForTimeout(300);
  t = await T();
  tulos('osana teosta viitteessä', /etsimässä\. \*Kokoomateos\*\. Uskonnonfilosofian kandidaatintutkielma\. Helsingin yliopisto, 1–20\.$/.test(t.koottu), t.koottu);

  // 3b. Tekijänoikeudet (käyttäjän pyyntö 10.11.2026): valinnainen kenttä, oletuksena piilossa; lisättynä etukenttään ja
  // esikatseluun tekstin loppuun.
  const oikPiilossa = !(await p.$('#k-oikeudet')) || !(await p.isVisible('#k-oikeudet'));
  await p.click('#lisaa'); await p.click('#lisaa-valikko button[data-k="oikeudet"]');
  await p.fill('#k-oikeudet', 'CC BY-NC 4.0');
  await p.waitForTimeout(300);
  t = await T();
  const oikHtml = await p.evaluate(() => { const r = window.__latomo.tulos(); return window.LuinMD.parse(r.md).html.replace(/[\s\S]*id="tekijanoikeudet"/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 160); });
  tulos('tekijänoikeudet: piilossa oletuksena, lisättynä etukenttään ja loppuun', oikPiilossa && /^oikeudet: CC BY-NC 4\.0$/m.test(t.md) && /Merkintä lähteessä: CC BY-NC 4\.0 Tätä saa jakaa ja muokata, kunhan mainitsee tekijän eikä tee sillä rahaa\./.test(oikHtml), oikHtml);
  await p.fill('#k-oikeudet', '');
  await p.waitForTimeout(200);

  // 4. Korvamerkitön leike: ei leikkeen ehdotusta eikä siivousta (leike tunnistetaan vain korvamerkistä); sivuston erotus toimii.
  await tiedostona('leike.md', OLETUSLEIKE);
  tulos('korvamerkitön leike: ei leike-ehdotusta eikä siivousta', !(await ehdotukset()).some(x => /leike/i.test(x)) && !(await leikeTila()), (await ehdotukset()).join(' / '));
  await p.click('.ehdotus button:has-text("Erota sivuston nimeksi")');
  await p.waitForTimeout(300);
  t = await T();
  tulos('sivuston nimi erotettu', /^# Kirjoitus Markdownista$/m.test(await p.inputValue('#md')) && (await p.inputValue('#k-sivusto')) === 'Esimerkkiblogi', await p.inputValue('#k-sivusto'));
  await kuva('2-leike');

  // 5. Suositeltu pohja: koneen aikaleima kuukauden tarkkuudella, täyttämätön muuttuja ohitetaan.
  await tiedostona('suositus.md', SUOSITUSLEIKE);
  k = await kentat();
  t = await T();
  tulos('suositeltu pohja', !k.sivusto && await p.$eval('.kentta[data-k="julkaistu"] select', s => s.value) === '2' &&
    t.koottu === 'Uro, Risto (2017). Auttaako evoluutio ymmärtämään uskontoa? (huhtikuu/2017). http://blogs.helsinki.fi/uro/2017/04/ (luettu 23.10.2017).', t.koottu);
  await p.fill('#k-sivusto', 'Risto Uron blogi');
  await p.waitForTimeout(300);
  t = await T();
  tulos('blogin nimi alaotsikon paikalla', await p.textContent('#tiedot .ala') === 'Risto Uron blogi' && !/Risto Uron blogi/.test(await p.textContent('#tiedot .meta')), await p.textContent('#tiedot'));
  tulos('blogin viite Teologian tyylin mukaan', t.koottu === 'Uro, Risto (2017). Auttaako evoluutio ymmärtämään uskontoa? *Risto Uron blogi* huhtikuu/2017. http://blogs.helsinki.fi/uro/2017/04/ (luettu 23.10.2017).', t.koottu);
  tulos('yläindeksit ja tyhjä linkki', /^Kappale\.\^1\^ Toinen\^\[2\]\(https:\/\/example\.org\/x\)\^ ja H~2~O\.\n\n\n\n\[4\]:/m.test(t.md) &&
    /1 tyhjä linkki\. 3 HTML-indeksiä Markdowniksi\./.test(await p.textContent('#leike-tila')), await p.textContent('#leike-tila'));
  // Leikkeen tekijä ja julkaisuaika tekstiin otsikkolohkon riveiksi (käyttäjän linjaus): kuukauden tarkkuus näkyy rivillä, ja
  // etukenttään ei jää samaa tietoa.
  tulos('leikkeen tekijä ja kuukausi tekstiin', /\n# Auttaako evoluutio ymmärtämään uskontoa\?\n\nRisto Uro\\\nhuhtikuu 2017\n\n/.test(t.md) &&
    !/^julkaistu:/m.test(t.md) && !/^tekijä:/m.test(t.md), t.md.slice(0, 400).replace(/\n/g, ' | '));

  // 5b. Korvamerkki uudella sivulla: leikattu: kytkee siivouksen; tulokseen avain haettu, joten valmis teksti ei ole
  // enää merkitty.
  const p2 = await ctx.newPage();
  p2.on('pageerror', e => virheet.push(e.message));
  await p2.goto(BASE + 'luin/latomo.html');
  await p2.setInputFiles('#tiedosto', { name: 'suositus.md', mimeType: 'text/markdown', buffer: Buffer.from(SUOSITUSLEIKE) });
  await p2.waitForTimeout(450);
  const tila2 = () => p2.evaluate(() => [!document.querySelector('#leike-tila').hidden]);
  let t2 = await p2.evaluate(() => window.__latomo.tulos()), s2 = await tila2();
  tulos('korvamerkki kytkee tilan', s2.join() === 'true' && /^haettu: 2017-10-23$/m.test(t2.md) && !/leikattu/.test(t2.md), s2.join() + ' | ' + etu(t2).replace(/\n/g, ' | '));
  await kuva('2b-korvamerkki');
  t2 = await p2.evaluate(() => window.__latomo.tulos());
  await p2.setInputFiles('#tiedosto', { name: 'valmis.md', mimeType: 'text/markdown', buffer: Buffer.from(t2.md) });
  await p2.waitForTimeout(450);
  tulos('valmis teksti ei ole merkitty', (await tila2()).join() === 'false', (await tila2()).join());
  await p2.close();

  // 6. Pelkkä teksti: ehdotukset, otsikko kentästä tekstin alkuun, itse kirjoitettu aika omalla tarkkuudellaan.
  await syota('Ensimmäinen rivi on tässä.\nToinen rivi jatkuu.\nKolmas rivi loppuu.\n\nUusi kappale.');
  const e = await ehdotukset();
  tulos('pelkän tekstin ehdotukset', e.some(x => /tyhjiä rivejä/.test(x)) && e.some(x => /#-otsikkoa/.test(x)), e.join(' / '));
  await p.selectOption('#tyyppi', 'blogi');
  await p.fill('#k-otsikko', 'Kokeilu');
  await p.fill('#k-julkaistu', '8.10.2026 14:05');
  await p.fill('#k-sivusto', 'Tusinablogi');
  await p.waitForTimeout(300);
  t = await T();
  tulos('kirjoitettu aika minuutilleen', t.koottu === 'Kokeilu (2026). *Tusinablogi* 8.10.2026 klo 14:05.' && /^julkaistu: 2026-10-08 14:05$/m.test(t.md), t.koottu);
  tulos('otsikko tekstin alkuun', /---\n\n# Kokeilu\n\nEnsimmäinen rivi/.test(t.md));
  await p.click('.ehdotus button:has-text("Tee jokaisesta rivistä kappale")');
  await p.waitForTimeout(300);
  tulos('rivit kappaleiksi', (await p.inputValue('#md')).startsWith('Ensimmäinen rivi on tässä.\n\nToinen rivi jatkuu.\n\nKolmas'));

  // 6b. Luurangotus (käyttäjän pyyntö 6.11.2026): PART-rivit otsikoiksi, luvut niiden alle, paikantimet rakenteessa.
  {
    const pr = 'Leipätekstiä on tässä tarpeeksi pitkästi, jotta se on proosaa eikä otsikko. '.repeat(4);
    let k = '# Fellow\n\n';
    [['I', [1, 2]], ['II', [3, 4]]].forEach(([q, cs]) => { k += 'PART ' + q + '\n\n'; cs.forEach(c => { k += '## ' + c + ' Luku\n\n' + pr.repeat(25) + '\n\n'; }); });
    const p3 = await ctx.newPage();
    await p3.goto(BASE + 'luin/latomo.html');
    await p3.fill('#md', k); await p3.waitForTimeout(450);
    const nappi = await p3.$('.ehdotus button:has-text("Merkitse rakenne otsikoiksi")');
    const rivit = await p3.$$eval('.ehdotus ol.luuranko li', a => a.length);
    if (nappi) { await nappi.click(); await p3.waitForTimeout(400); }
    const jalk = await p3.inputValue('#md');
    const otsikot = jalk.split('\n').filter(l => /^#/.test(l)).join(' / ');
    const tun = await p3.textContent('#tunnisteet');
    tulos('luurangotus: ehdotus ja nappi', !!nappi && rivit === 6, rivit);
    tulos('luurangotus: osat ##, luvut ###', otsikot === '# Fellow / ## PART I / ### 1 Luku / ### 2 Luku / ## PART II / ### 3 Luku / ### 4 Luku', otsikot);
    tulos('luurangotus: osa ei kuulu paikantimeen (numerointi jatkuu)', /numerointi jatkuu yli rajojen/.test(tun) && !(await p3.$('.ehdotus ol.luuranko')), tun);
    await p3.close();
  }

  // 7. Luiniin: lukulista näyttää sivuston alaotsikon paikalla (ei toistoa tietorivillä), jakovalikon viitteessä
  // ei ole lukutietoja ennen kuin ne valitaan.
  await p.click('#avaa');
  await p.waitForTimeout(800);
  const ylla = await p.evaluate(() => [document.querySelector('#teksti header.tt .sub'), document.querySelector('#teksti header.tt .meta')].map(x => x && x.textContent));
  tulos('ladotussa blogin nimi alaotsikkona', ylla[0] === 'Tusinablogi' && !/Tusinablogi/.test(ylla[1] || ''), JSON.stringify(ylla));
  await p.goto(BASE + 'luin.html');
  await p.waitForTimeout(400);
  const lista = await p.$eval('.nimike', x => [x.querySelector('.n-ala') && x.querySelector('.n-ala').textContent, x.querySelector('.n-tieto').textContent]);
  tulos('lukulistassa sivusto alaotsikkona', lista[0] === 'Tusinablogi' && !/Tusinablogi/.test(lista[1]), JSON.stringify(lista));
  await p.click('.nimike button.jako');
  const v0 = await p.textContent('#pop .v-teksti');
  await avaaOsa(p, 'lisa');
  await p.click('#pop button[data-k="lisa"]');
  const v1 = await p.textContent('#pop .v-teksti');
  tulos('lukutiedot vain valittaessa', v0 === 'Kokeilu (2026). Tusinablogi 8.10.2026 klo 14:05.' && /Luettu HTML-versiona \d+\.\d+\.\d{4}\.$/.test(v1), v0 + ' → ' + v1);
  await kuva('3-jako');

  // 7b. Kaunokirjallinen: kenttä Kokoelma näkyy oletuksena, ja kokoelma on alaotsikon paikalla.
  await p.goto(BASE + 'luin/latomo.html');
  await syota('# Sammakko ja kaivo\n\nSammakko asui kaivossa, ja kaivon suulta näkyi pyöreä pala taivasta, jota se piti koko maailmana pitkään.');
  await p.selectOption('#tyyppi', 'kaunokirjallinen');
  await p.fill('#k-tekijä', 'Olli Juutilainen');
  await p.fill('#k-teos', 'Sammakon seikkailut');
  await p.waitForTimeout(300);
  t = await T();
  const nimio = await p.textContent('.kentta[data-k="teos"] label');
  tulos('kaunokirjallisen kokoelma', nimio === 'Kokoelma' && await p.textContent('#tiedot .ala') === 'Sammakon seikkailut' &&
    t.koottu === 'Juutilainen, Olli (s.a.). Sammakko ja kaivo. *Sammakon seikkailut*.', nimio + ' | ' + t.koottu);
  await p.selectOption('#tyyppi', 'tieteellinen');
  await p.waitForTimeout(300);
  tulos('tieteellisessä teos tietorivillä', await p.textContent('.kentta[data-k="teos"] label') === 'Osana teosta tai lehteä' && !(await p.$('#tiedot .ala')) &&
    /Sammakon seikkailut/.test(await p.textContent('#tiedot .meta')), await p.textContent('#tiedot'));

  // Blogin etusivu: monta linkitettyä väliotsikkoa ja juuriosoite lähteenä → varoitus, Ohita piilottaa sen; yksittäisen kirjoituksen osoite ei laukaise.
  const ETUSIVU = (lahde) => `---\nlähde: ${lahde}\nhaettu: 2026-10-22\n---\n\n# Blogi\n\n### [Yksi][1]\n\nTeksti yksi.\n\n### [Kaksi][2]\n\nTeksti kaksi.\n\n### [Kolme][3]\n\nTeksti kolme.\n\n[1]: https://blogi.example/2026/10/yksi.html\n[2]: https://blogi.example/2026/09/kaksi.html\n[3]: https://blogi.example/2026/07/kolme.html\n`;
  const varoitus = () => p.locator('.ehdotus', { hasText: 'blogin etusivulta' }).count();
  await p.goto(BASE + 'luin/latomo.html');
  await syota(ETUSIVU('https://blogi.example/'));
  tulos('etusivuvaroitus', (await varoitus()) === 1);
  await p.click('.ehdotus:has-text("blogin etusivulta") button:has-text("Ohita")');
  await p.waitForTimeout(300);
  tulos('etusivuvaroitus ohitettu', (await varoitus()) === 0);
  await syota(ETUSIVU('https://blogi.example/2026/10/yksi.html'));
  tulos('yksittäisessä kirjoituksessa ei varoitusta', (await varoitus()) === 0);

  // 8. Puhelimen leveys: ei vaakavieritystä.
  await p.setViewportSize({ width: 360, height: 760 });
  await p.goto(BASE + 'luin/latomo.html');
  await tiedostona('kant-ja-elainetiikka.md', KANT);
  await p.selectOption('#tyyppi', 'tieteellinen');
  await p.waitForTimeout(300);
  const leveys = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  tulos('360 px ilman vaakavieritystä', leveys[0] <= leveys[1], leveys.join(' / '));
  await kuva('4-kapea');

  // 9. Tyhjennys: nappi vain tekstin kanssa, vahvistus (älä! peruu), sitten kaikki tyhjäksi.
  await p.fill('#osoite', 'https://example.com/teksti.md');
  await p.fill('#k-laji', 'Muutettu laji');
  await p.waitForTimeout(300);
  const nakyvat = () => p.evaluate(() => ['#tyhjenna', '#varmistus', '#tiedot-osio'].map(s => !document.querySelector(s).hidden));
  const n0 = await nakyvat();
  await p.click('#tyhjenna');
  const n1 = await nakyvat(), kysymys = await p.textContent('#varmistus-kysymys');
  await kuva('5-varmistus');
  await p.click('#tyhjenna-ei');
  const n2 = await nakyvat(), md2 = await p.inputValue('#md');
  tulos('älä! peruu', n0.join() === 'true,false,true' && n1.join() === 'false,true,true' && n2.join() === 'true,false,true' && md2 === KANT, [n0, n1, n2].join(' | ') + ' – ' + kysymys);
  const leveys2 = await p.evaluate(() => { document.querySelector('#varmistus').hidden = false; const l = [document.documentElement.scrollWidth, document.documentElement.clientWidth]; document.querySelector('#varmistus').hidden = true; return l; });
  tulos('vahvistus 360 px:n leveydellä', leveys2[0] <= leveys2[1], leveys2.join(' / '));
  await p.click('#tyhjenna');
  await p.click('#tyhjenna-kylla');
  await p.waitForTimeout(300);
  const jalki = await p.evaluate(() => ({ md: document.querySelector('#md').value, osoite: document.querySelector('#osoite').value,
    nimi: document.querySelector('#tiedostonimi').textContent, tila: window.__latomo.tila(), tulos: window.__latomo.tulos() }));
  const n3 = await nakyvat();
  tulos('kaikki tyhjäksi', !jalki.md && !jalki.osoite && /pudota/.test(jalki.nimi) && !Object.keys(jalki.tila.arvot).length && jalki.tulos === null &&
    n3.join() === 'false,false,false' && !(await leikeTila()), JSON.stringify(n3) + ' ' + JSON.stringify(jalki.tila.arvot));
  // Uusi teksti tyhjennyksen jälkeen: kentät tulevat uudesta tekstistä, eivät vanhoista.
  await tiedostona('kant-ja-elainetiikka.md', KANT);
  t = await T();
  // Vanhaa lajia ja osoitetta ei saa olla.
  tulos('uusi teksti tyhjennyksen jälkeen', !/Muutettu laji|example\.com\/teksti/.test(t.md) && (await kentat()).laji !== 'Muutettu laji', JSON.stringify(etu(t)));

  // 10. Otsikkolohkon tietorivit ja peräkkäiset alaviitteiden määrittelyt ovat jo erillään (pdf:stä muunnettu kirja).
  await p.goto(BASE + 'luin/latomo.html');
  await syota('# Kirja\n\nEtu Suku, *Kirja: alaotsikko*.\nCham: Palgrave Macmillan 2022.\nDOI 10.1007/x.\n\n' +
    'Leipätekstiä, joka on niin pitkä, ettei sitä lueta otsikkolohkon tietoriviksi missään tapauksessa, vaikka se onkin ensimmäinen kappale.[^1][^2][^3]\n\n' +
    '[^1]: Eka.\n[^2]: Toka.\n[^3]: Kolmas.\n');
  const e2 = await ehdotukset();
  tulos('tietorivit ja alaviitteet eivät ole rivitettyä tekstiä', !e2.some(x => /tyhjiä rivejä/.test(x)), e2.join(' / '));

  // 11. Otsikkolohko kentistä: lyhyt #-otsikko ja tietorivit, joissa ISBN ja lisenssi (pdf:stä muunnettu kirja).
  const KIRJA = '# Müller, *Kantianism for Animals*\n\nNico Dario Müller, *Kantianism for Animals: A Radical Kantian Animal Ethic*.\n' +
    'Cham: Palgrave Macmillan 2022. ISBN 978-3-031-01929-6.\nDOI 10.1007/978-3-031-01930-2. Lisenssi CC BY 4.0.\n\n' +
    'Leipätekstiä, joka on niin pitkä, ettei sitä lueta otsikkolohkon tietoriviksi missään tapauksessa, vaikka se onkin ensimmäinen kappale.\n';
  await syota(KIRJA);
  tulos('otsikkolohkon ehdotus', (await ehdotukset()).some(x => /Tekstin alku ei vastaa kenttiä/.test(x)));
  await p.click('.ehdotus button:has-text("…ja säilytä tekstin lisätiedot")');
  await p.waitForTimeout(400);
  tulos('alku kentistä lisätiedoin', (await p.inputValue('#md')).startsWith('# Kantianism for Animals\n\n*A Radical Kantian Animal Ethic*\n\nNico Dario Müller\\\n' +
    'Cham: Palgrave Macmillan 2022\\\nDOI 10.1007/978-3-031-01930-2\\\nISBN 978-3-031-01929-6. Lisenssi CC BY 4.0.\n\nLeipätekstiä'), (await p.inputValue('#md')).slice(0, 200));
  tulos('ehdotus poistuu, etukenttä tyhjä', !(await ehdotukset()).some(x => /Tekstin alku/.test(x)) && !/^---/.test((await T()).md), (await T()).md.slice(0, 120));
  await syota(KIRJA);
  await p.click('.ehdotus button:has-text("Kirjoita alku kentistä")');
  await p.waitForTimeout(400);
  tulos('alku pelkistä kentistä', /^# Kantianism for Animals\n\n\*A Radical Kantian Animal Ethic\*\n\nNico Dario Müller\\\nCham: Palgrave Macmillan 2022\\\nDOI 10\.1007\/978-3-031-01930-2\n\nLeipä/.test(await p.inputValue('#md')));
  await syota(KANT);
  tulos('tutkielmalle ei otsikkolohkon ehdotusta', !(await ehdotukset()).some(x => /Tekstin alku/.test(x)));

  // 12. iA Writerin annotaatiot: kytkin ilmestyy vain annotaatiorivin kanssa, piilottaa rivin tuloksesta mutta ei
  // tekstikentästä, eikä muuta muuta; uusi teksti alkaa ilman piilotusta.
  const ANN = 'Annotations: 0,16552 SHA-256 822928331463b395b118&Claude: 6886,34 9650,106 10028,332 11312,41@Olaus: 44,99 13884,1554';
  const POHJA = '# Kirjoitus\n\nLeipätekstiä, joka on niin pitkä, ettei sitä lueta otsikkolohkon tietoriviksi missään tapauksessa, vaikka se onkin ensimmäinen kappale.\n';
  await syota(POHJA);
  tulos('annotaatiokytkin piilossa ilman annotaatioita', await p.isHidden('#ann'));
  await syota(POHJA + '\n' + ANN + '\n');
  tulos('annotaatiokytkin ilmestyy', await p.isVisible('#ann') && (await p.getAttribute('#ann', 'aria-pressed')) === 'false');
  const annEnnen = (await T()).md, rivitEnnen = annEnnen.split('\n').length;
  tulos('annotaatiot mukana oletuksena', /Annotations:/.test(annEnnen));
  await p.click('#ann');
  await p.waitForTimeout(400);
  const annJalkeen = (await T()).md;
  tulos('annotaatiot piilossa tuloksesta', !/Annotations|SHA-256/.test(annJalkeen) && annJalkeen.replace(/\s+$/, '') === annEnnen.replace(ANN, '').replace(/\s+$/, '') && (await p.getAttribute('#ann', 'aria-pressed')) === 'true', JSON.stringify(annJalkeen.slice(-80)));
  tulos('tekstikenttä ennallaan', (await p.inputValue('#md')).includes(ANN));
  await p.click('#ann');
  await p.waitForTimeout(300);
  tulos('kytkin palauttaa annotaatiot', (await T()).md === annEnnen, String(rivitEnnen));
  await p.click('#ann');
  await tiedostona('ann.md', POHJA + '\n' + ANN + '\n');
  tulos('tiedostosta ladattu teksti alkaa ilman piilotusta', (await p.getAttribute('#ann', 'aria-pressed')) === 'false' && /Annotations:/.test((await T()).md));

  // 13. Leike SEP:stä (29.10.2026): [n]-alaviitemerkit (välilyönti ennen </sup>) yläindeksiksi ilman ^[-alaviitettä,
  // otsikkorivitön HTML-taulukko Markdown-taulukoksi ja taulukon jälkeisten huomautusten rivinumerot tekstikentän riveinä.
  await tiedostona('sep.md', '---\nlähde: https://plato.stanford.edu/entries/dewey/\nleikattu: 2026-10-29\n---\n\n# John Dewey\n\n' +
    '## 1. Bio\n\n## 2. Psychology\n\nHabit.<sup>[<a href="https://plato.stanford.edu/entries/dewey/notes.html#note-7" id="ref-7">7</a>] </sup> Habits.<sup>[<a href="https://plato.stanford.edu/entries/dewey/notes.html#note-8">8</a>] </sup>Kiinni.\n\n' +
    '<table><tbody><tr><td><strong>Mind is</strong></td><td><strong>Consciousness is</strong></td></tr><tr><td>Meanings <em>in</em> life</td><td>A | B</td></tr><tr><td>Yksi</td></tr></tbody></table>\n\n' +
    '### 3.1 Experience\n\nLeipä.\n');
  const sep = await T(), sepV = await p.$$eval('#varoitukset p', x => x.map(e => e.textContent));
  tulos('SEP: alaviitemerkit yläindeksiksi', sep.md.includes('Habit.^\\[[7](https://plato.stanford.edu/entries/dewey/notes.html#note-7)\\]^ Habits.^\\[[8](https://plato.stanford.edu/entries/dewey/notes.html#note-8)\\]^ Kiinni.'), sep.md);
  tulos('SEP: taulukko Markdowniksi', sep.md.includes('\n\n| Mind is | Consciousness is |\n| --- | --- |\n| Meanings *in* life | A \\| B |\n| Yksi |  |\n\n'), sep.md);
  // Viitenumerot ovat 30.10.2026 alkaen Luinin alaviitteitä (md.js, sivunViitteet()).
  tulos('SEP: viitenumerot alaviitteiksi, ei HTML-huomautuksia, rivinumero tekstikentän', /2 alaviitettä · 1 taulukko/.test(await p.textContent('#luvut')) &&
    JSON.stringify(sepV) === JSON.stringify(['rivi 16Pääluvun 3 otsikko puuttuu: 3.1 alkaa ilman sitä. Lisää se ##-rivinä ennen riviä 16. Verkkoleikkeestä jää joskus luvun otsikko pois.']), (await p.textContent('#luvut')) + ' | ' + sepV.join(' | '));
  tulos('SEP: tila kertoo taulukosta', /2 HTML-indeksiä ja 1 HTML-taulukko Markdowniksi\./.test(await p.textContent('#leike-tila')), await p.textContent('#leike-tila'));
  // Tunnettu sivusto (29.10.2026): plato.stanford.edu antaa sivuston nimen, etukentän oma nimi voittaa, muut sivustot eivät saa nimeä.
  tulos('SEP: sivuston nimi kenttään ja etukenttään', (await p.inputValue('#k-sivusto')) === 'Stanford Encyclopedia of Philosophy' && /\nsivusto: Stanford Encyclopedia of Philosophy\n/.test(sep.md), await p.inputValue('#k-sivusto'));
  await tiedostona('sep-oma.md', '---\nlähde: https://plato.stanford.edu/entries/dewey/\nleikattu: 2026-10-29\nsivusto: Oma nimi\n---\n\n# John Dewey\n\nTeksti.\n');
  tulos('SEP: etukentän oma sivuston nimi voittaa', (await p.inputValue('#k-sivusto')) === 'Oma nimi', await p.inputValue('#k-sivusto'));
  await tiedostona('muu.md', '---\nlähde: https://example.com/blogi/kirjoitus\nleikattu: 2026-10-29\n---\n\n# Kirjoitus\n\nTeksti.\n');
  tulos('muu sivusto: nimeä ei keksitä', (await p.inputValue('#k-sivusto')) === '', await p.inputValue('#k-sivusto'));

  // Leikkeen laji (käyttäjän päätös): blogi vain blogin merkeistä, muuten määrittelemätön; lisäosan oma tyyppi voittaa.
  const lajiLeikkeesta = async (lahde, lisa) => {
    await tiedostona('laji.md', '---\n' + (lisa || '') + 'lähde: ' + lahde + '\nleikattu: 2026-12-06\n---\n\n# Sivu\n\nTeksti.\n');
    return p.inputValue('#tyyppi');
  };
  const lajit = [
    ['https://developers.cloudflare.com/workers/configuration/routing/', '', ''],
    ['https://example.com/docs/menu', '', ''],
    ['https://www.nytimes.com/2026/05/12/world/europe/x.html', '', ''],
    ['https://koeblogi.blogspot.com/2026/09/toinen.html', '', 'blogi'],
    ['https://blog.cloudflare.com/some-post/', '', 'blogi'],
    ['https://example.com/blog/kirjoitus', '', 'blogi'],
    ['https://example.com/blogi/kirjoitus', '', 'blogi'],
    ['https://example.com/kirjoitus', 'sivusto: Tusinablogi\n', 'blogi'],
    ['https://example.com/kirjoitus', 'tyyppi: blogi\n', 'blogi'],
    ['https://example.com/kirjoitus', 'tyyppi: tieteellinen\n', 'tieteellinen'],
    ['https://example.com/kirjoitus', 'type: article\n', '']
  ];
  const lajiVaarin = [];
  for (const [u, lisa, odotus] of lajit) { const v = await lajiLeikkeesta(u, lisa); if (v !== odotus) lajiVaarin.push(u + ' ' + lisa.trim() + ' → ' + JSON.stringify(v)); }
  tulos('leikkeen laji: blogi vain blogin merkeistä', !lajiVaarin.length, lajiVaarin.join(' | '));
  const osoitteet = await p.evaluate(() => ['https://catalog.example.org/blogging-tips', 'https://example.com/weblog/2026/x', 'https://x.wordpress.com/', 'https://example.blog/x', 'ftp://blog.example/', 'ei osoite']
    .map(u => window.__latomo.blogiOsoite(u) ? 1 : 0).join(''));
  tulos('leikkeen laji: osoitteen blogimerkit', osoitteet === '011100', osoitteet);

  // 14. Valinnan leike: leikkeen # otsikko ja valinnan oma pääotsikko peräkkäin, ja
  // lainauksen sisällä kuvakkeiden ja linkkien taulukko (SEP:n Academic Tools).
  await tiedostona('valinta.md', '---\nlähde: https://plato.stanford.edu/entries/dewey/\nleikattu: 2026-10-29\n---\n\n# John Dewey\n\n# John Dewey\n\n' +
    '## 1. Bio\n\nLeipä.\n\n## Academic Tools\n\n> <table class="vert-top"><tbody><tr><td><img src="../../symbols/a.jpg" alt="a"></td><td><a href="https://e.org/c?x=1&amp;y=2" target="other">How to cite</a>.</td></tr>' +
    '<tr><td><img src="../../symbols/b.png" alt="b"></td><td><a href="https://e.org/p">PDF</a> at <a href="https://e.org/">X</a>.</td></tr></tbody></table>\n\n## Other\n\nLoppu.\n');
  const val = await T(), valV = await p.$$eval('#varoitukset p', x => x.map(e => e.textContent));
  tulos('valinta: toistunut pääotsikko pois', (val.md.match(/^# John Dewey$/gm) || []).length === 1 && /toistunut pääotsikko/.test(await p.textContent('#leike-tila')), await p.textContent('#leike-tila'));
  tulos('valinta: kuvakkeiden taulukko kappaleiksi', val.md.includes('## Academic Tools\n\n> [How to cite](https://e.org/c?x=1&y=2).\n>\n> [PDF](https://e.org/p) at [X](https://e.org/).\n\n## Other'), val.md);
  tulos('valinta: ei huomautuksia', JSON.stringify(valV) === JSON.stringify(['Ei huomautettavaa.']), valV.join(' | '));

  // 15b. Peräkkäiset alaviitteet yhdeksi (12.11.2026, Wikipedia): sama ryhmä toisaalla saa saman merkin, yksin esiintyvä
  // jäsen pitää oman määritelmänsä, vain ryhmissä esiintyvän määritelmä poistuu, monirivinen määritelmä säilyy kokonaan.
  await tiedostona('wiki.md', '---\nlähde: https://en.wikipedia.org/wiki/X\nleikattu: 2026-11-12\n---\n\n# X\n\n' +
    'Yksi.[^viite-w1][^viite-w2][^viite-w3] Kaksi.[^viite-w3] Kolme.[^viite-w1][^viite-w2][^viite-w3] Neljä.[^viite-w4] [^viite-w5]\n\n' +
    'Määrittelemätön.[^viite-w1][^puuttuu]\n\n```\nkoodi[^viite-w1][^viite-w2]\n```\n\n' +
    '[^viite-w1]: Eka.\n\n[^viite-w2]: Toka rivi 1.\n\n    Toka rivi 2.\n\n[^viite-w3]: Kolmas.\n\n[^viite-w4]: Neljäs.\n\n[^viite-w5]: Viides.\n');
  const wk = await T(), wkHtml = await p.evaluate(m => LuinMD.parse(m), wk.md);
  tulos('ryhmä: sama ryhmä samalla merkillä, välilyönnin erottamat ryhmäksi', (wk.md.match(/\[\^ryhma-1\]/g) || []).length === 3 && /Neljä\.\[\^ryhma-2\]\n/.test(wk.md), wk.md);
  tulos('ryhmä: määrittelemätön ja koodiaita ennallaan', wk.md.includes('Määrittelemätön.[^viite-w1][^puuttuu]') && wk.md.includes('koodi[^viite-w1][^viite-w2]'), wk.md);
  tulos('ryhmä: yksin esiintyvä jää, pelkkä ryhmän jäsen poistuu', /^\[\^viite-w3\]: Kolmas\./m.test(wk.md) && /^\[\^viite-w1\]: Eka\./m.test(wk.md) &&
    !/^\[\^viite-w2\]:/m.test(wk.md) && !/^ {4}Toka rivi 2\.\n\n\[\^viite-w3/m.test(wk.md), wk.md);
  tulos('ryhmä: määritelmä kokoaa jäsenet järjestyksessä', wk.md.includes('[^ryhma-1]: Eka.\n\n    Toka rivi 1.\n\n    Toka rivi 2.\n\n    Kolmas.') &&
    wk.md.includes('[^ryhma-2]: Neljäs.\n\n    Viides.'), wk.md.slice(-200));
  tulos('ryhmä: md.js näyttää yhden numeron kaikkine teksteineen', wkHtml.notes === 6 && !/<\/span><label class="fnref"/.test(wkHtml.html.replace(/Määrittelemätön[\s\S]*?<\/p>/, '')) &&
    wkHtml.html.includes('<span class="fnnum">1</span>Eka.<br>Toka rivi 1.<br>Toka rivi 2.<br>Kolmas.</span>') && !wkHtml.warnings.length,
    wkHtml.notes + ' ' + JSON.stringify(wkHtml.warnings) + ' ' + (wkHtml.html.match(/<span class="fnnum">1<\/span>.*?<\/span>/) || [])[0]);
  tulos('ryhmä: tila kertoo', /3 peräkkäisten alaviitteiden ryhmää yhdistetty\./.test(await p.textContent('#leike-tila')), await p.textContent('#leike-tila'));

  // 16. SEP:n Notes-sivu (30.10.2026): kun tekstikentässä on artikkelin leike, saman kansion notes.html-leike liitetään perään
  // (etukenttä ja paluulinkkien määrittelyt pois), ja viitenumeroista tulee Luinin alaviitteitä Notes-sivun tekstein.
  await tiedostona('art.md', '---\nlähde: https://plato.stanford.edu/entries/x/\nleikattu: 2026-10-30\n---\n\n# X\n\n' +
    'Yksi.<sup>[<a href="https://plato.stanford.edu/entries/x/notes.html#note-1">1</a>] </sup> Loppu.\n');
  await tiedostona('notes.md', '---\nlähde: https://plato.stanford.edu/entries/x/notes.html\nleikattu: 2026-10-30\n---\n\n# X > Notes (Stanford Encyclopedia of Philosophy)\n\n' +
    '[1.][1] Viitteen teksti.\n\n[1]: https://plato.stanford.edu/entries/x/notes.htmlindex.html#ref-1\n');
  const nt = await T(), ntKentta = await p.inputValue('#md'), ntHtml = await p.evaluate(m => LuinMD.parse(m).html, nt.md);
  tulos('Notes-sivu liitetään perään ja alaviitteet saavat tekstinsä', /^---\nlähde: https:\/\/plato\.stanford\.edu\/entries\/x\/\n/.test(ntKentta) && ntKentta.includes('[1.][1] Viitteen teksti.') &&
    !/ref-1|entries\/x\/notes\.html\n/.test(ntKentta) && (await p.textContent('#tiedostonimi')) === 'Alaviitteet liitetty: notes.md' && /1 alaviitettä/.test(await p.textContent('#luvut')) &&
    ntHtml.includes('<span class="fnnum">1</span>Viitteen teksti.</span>') && !/Notes/.test(ntHtml), ntKentta + ' | ' + ntHtml);
  await tiedostona('muu2.md', '---\nlähde: https://e.org/toinen/notes.html\n---\n\n# Muu\n\nTeksti.\n');
  tulos('eri sivuston notes.html korvaa tekstin', (await p.inputValue('#md')).startsWith('---\nlähde: https://e.org/toinen/notes.html'));

  // 17. Asiakirjan julkaisuaika (21.11.2026, Snellmanin koko korpus): ladonta: asiakirja ottaa otsikkolohkon vain etukentästä,
  // joten kirjeen alun päiväysrivi ei saa pudottaa julkaistu-avainta (ennen pois 1 210 asiakirjalta 2 949:stä).
  await syota('---\ntekijä: J. V. Snellman\nlaji: Virkakirje\njulkaistu: 1868-10-23\nladonta: asiakirja\nlähde: https://snellman.kootutteokset.fi/fi/dokumentit/x\nleikattu: 2026-11-21\n---\n# Adolf Edvard Arppelle\n\n' +
    'Helsingissä 23.10.1868\n\nJalosukuinen Herra Valtioneuvos\n\nKunnianarvoisassa virkakirjeessään tämän kuun 21. päivältä Teidän Korkea-arvoisuutenne on ilmoittanut minulle asian.\n');
  const ak = await T(), akDoc = await p.evaluate(m => LuinMD.parse(m), ak.md);
  tulos('asiakirja: julkaistu säilyy etukentässä ja tietorivillä', /\njulkaistu: 1868-10-23\n/.test(ak.md) && akDoc.year === '1868' && /23\.10\.1868/.test(akDoc.lines.join(' ')), ak.md.slice(0, 260) + ' | ' + JSON.stringify(akDoc.lines));
  await syota('---\ntekijä: J. V. Snellman\njulkaistu: 1868-10-23\nlähde: https://e.org/x\n---\n# Kirje\n\nHelsingissä 23.10.1868\n\nJalosukuinen Herra.\n\nAsia on tämä ja se on pitkä virke, jossa on paljon sanoja kerrottavana lukijalle.\n');
  const ak2 = await T();
  tulos('ilman ladontaa ennallaan (tekstistä päätelty voi korvata kentän)', !/ladonta/.test(ak2.md), ak2.md.slice(0, 200));

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await b.close(); palvelin.close();
  console.log(virheita ? virheita + ' virhettä' : 'Kaikki kunnossa.');
  process.exit(virheita ? 1 : 0);
});
