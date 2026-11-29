// Imurointiasetukset (ULOSTUS › Imuroi › Imurointiasetukset; luin.html imuAsetHtml(), lataaMdTeksti(), imuTeksti(), tekstiksi(),
// merkinnatLahteeseen(); luin/pdf/pdf.js sivuMitat()). Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/imurointi-testi.js [kuvakansio]
// Tarkistaa: valikon rakenne (Imuroi: .md, PDF, Imurointiasetukset; TEKSTITIEDOSTO ja PDF jakoviivan erottamina, supistettuina ja auki yksi kerrallaan, oletukset, ketju
// avoimena ja aukko ULOSTUKSEN kohdalla); oletuksena .md tavulleen pinon teksti; merkinnät tiedostoon CriticMarkupina oikeissa
// kohdissa (korostus, linkki, solu, tekijän oma korostus, otsikon ja kappaleen kirjanmerkki, kirjauksen kappaleraja), md.js:n
// jäsentämänä lohkojen teksti ennallaan merkit poistettuina, ja orpo merkintä tiedoston lopussa; pelkkä teksti (.txt) ja sen
// merkinnät, .md-kohdan nimi .txt:ksi ja valintojen säilyminen; tekstikoon askeleet ja rajat; PDF: A4 9 pt oletuksena (tallennettu A5 → A4) ja
// sähköpapyros (10,3″) sivukoot, rivin enimmäispituus marginaaleina, Muste ja valkoinen (vain musta) ja alleviivaukset PDF:ään (oletus pois).
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { chromium } = require('playwright');
const { avaaOsa } = require('./porras-apu');
const PDFLib = require('../pdf/pdf-lib-1.17.1.min.js');

const JUURI = path.resolve(__dirname, '../..');
const KUVAT = process.argv[2];
const TYYPIT = { '.html': 'text/html', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.png': 'image/png' };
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

# Koeteksti

*Alaotsikko kursiivina*

## 1. Ensimmäinen luku

Kappale, jossa on *kursiivi*, **lihava** ja [linkki](https://example.org/x "otsikko") sekä alaviite.[^1] Toinen virke ==korostettuna== ja x^2^ ja H~2~O.

[^1]: Alaviitteen teksti.

> Lainaus, jossa on kaksi virkettä. Toinen virke.
>
> – Lainaaja

- kohta yksi
- kohta kaksi
  - sisäkkäinen

1. numero yksi
2. numero kaksi

| A | B |
| --- | --- |
| a1 | b1 |

Rivi yksi\\
rivi kaksi

---

### 1.1 Alaluku

Inline-alaviite.^[Inline-viitteen teksti.] Ja \`koodia\`.

    sisennetty koodi
`;

const TXT = `Koeteksti

Alaotsikko kursiivina

Testi Kirjoittaja
Esimerkki

1. Ensimmäinen luku

Kappale, jossa on kursiivi, lihava ja linkki sekä alaviite.[1] Toinen virke korostettuna ja x² ja H₂O.

    Lainaus, jossa on kaksi virkettä. Toinen virke.
    – Lainaaja

– kohta yksi
– kohta kaksi
   – sisäkkäinen

1. numero yksi
2. numero kaksi

A | B
a1 | b1

Rivi yksi
rivi kaksi

* * *

1.1 Alaluku

Inline-alaviite.[2] Ja koodia.

    sisennetty koodi


Alaviitteet

[1] Alaviitteen teksti.

[2] Inline-viitteen teksti.


Lähde

Teksti on haettu lukimeen 1.11.2026 sivustolta Esimerkki.
Osoite:
https://example.org/artikkeli
`;

(async () => {
  await new Promise(r => palvelin.listen(0, r));
  const U = 'http://localhost:' + palvelin.address().port + '/';
  const selain = await chromium.launch();
  const ctx = await selain.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const virheet = [];
  page.on('pageerror', e => virheet.push(e.message));

  await page.goto(U + 'luin.html#');
  await page.evaluate((md) => {
    localStorage.setItem('luin-lista', JSON.stringify([{ id: 'p-koe', added: 2, title: 'Koeteksti', src: 'paikallinen' }]));
    localStorage.setItem('luin-teksti:p-koe', JSON.stringify(md));
  }, MD);
  await page.reload(); await page.waitForSelector('#nimikkeet li');
  // Merkinnät haetaan lukimen lohkoteksteistä (kuten luin ne tallentaa): alleviivaus kursiivin, lihavan ja linkin yli kirjauksin,
  // tekijän korostuksen yli, lainauksessa, luettelossa, taulukon solujen yli, alaviitteen edellä ja koodin; kirjanmerkit
  // otsikossa ja kappaleessa; orpo alleviivaus, jonka tekstiä ei ole.
  const lohkot = await page.evaluate(async () => {
    const md = await LuinTekstit.lue('p-koe'), d = LuinMD.parse(md), el = document.createElement('div');
    el.innerHTML = d.html;
    const txt = [...el.querySelectorAll('[data-b]')].map(x => {
      const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); let s = '', n;
      while ((n = w.nextNode())) if (!n.parentElement.closest('.sidenote,.fnref,.luin-ui,input')) s += n.nodeValue;
      return s;
    });
    const al = [], hae = (b, x, n) => { const s = txt[b].indexOf(x); al.push({ segs: [{ b, s, e: s + x.length, x }], n: n || '' }); };
    hae(4, 'kursiivi, lihava ja linkki', 'Kirjaus\n\nkahdella kappaleella');
    hae(4, 'Toinen virke korostettuna');
    hae(5, 'Lainaus, jossa');
    hae(8, 'kohta kaksi', 'luettelon kirjaus');
    hae(13, 'a1b1');
    hae(16, 'Inline-alaviite.');
    hae(16, 'koodia');
    al.push({ segs: [{ b: 4, s: 0, e: 19, x: 'tekstiä, jota ei ole' }], n: 'orvon kirjaus' });
    localStorage.setItem('luin-merkit:p-koe', JSON.stringify({ km: [{ b: 4, o: 0 }, { b: 3, o: 0 }], al }));
    return txt;
  });
  await page.reload(); await page.waitForSelector('#nimikkeet li');
  const pop = (s, f) => page.$$eval('#pop .p-ali.auki ' + s, f);
  const lataa = async (k) => {
    await avaaOsa(page, k);
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('#pop button[data-k="' + k + '"]')]);
    return { nimi: d.suggestedFilename(), tavut: fs.readFileSync(await d.path()), viesti: await page.$eval('#viesti', v => v.textContent) };
  };
  const valikko = () => page.click('#nimikkeet button.jako[data-id="p-koe"]');
  // Imurointiasetusten valinta on supistetussa osiossa: ensin osion otsikko, kuten käyttäjä.
  const aseta = async (k) => {
    await avaaOsa(page, k);
    const osa = await page.$eval('#pop button[data-k="' + k + '"]', b => { const o = b.closest('.imu-osa'); return o && !o.classList.contains('auki') ? o.dataset.osa : ''; });
    if (osa) await page.click('#pop button[data-k="imu:osa=' + osa + '"]');
    await page.click('#pop button[data-k="' + k + '"]');
  };

  // 1. Valikko.
  await valikko();
  await avaaOsa(page, 'pdf');
  const imuroi = await pop('button[data-k]', bs => bs.map(b => b.dataset.k + '=' + b.textContent.trim()).join(' | '));
  tulos('Imuroi: paluu, .md, .pdf ja Imurointiasetukset', imuroi === 'takaisin=Imuroi | lataa=.md | pdf=.pdf | ali:imuraset=Imurointiasetukset', imuroi);
  await avaaOsa(page, 'imu:osa=teksti');
  // Osiot avautuvat ja supistuvat samassa laatikossa, auki enintään yksi (käyttäjän linjaus), eikä laatikko levene.
  const osiot = () => page.$$eval('#pop .imu-osa', os => os.map(o => o.dataset.osa + ':' + o.querySelector('.imu-ots').getAttribute('aria-expanded') + ':' +
    getComputedStyle(o.querySelector('.imu-sis')).visibility).join(' '));
  const leveys = () => page.$eval('#pop', p => Math.round(p.getBoundingClientRect().width));
  const k0 = await osiot(), l0 = await leveys();
  await page.click('#pop button[data-k="imu:osa=teksti"]'); const k1 = await osiot();
  await page.click('#pop button[data-k="imu:osa=pdf"]'); const k2 = await osiot(), l2 = await leveys();
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'imurointi-pdf-osio.png') });
  await page.click('#pop button[data-k="imu:osa=pdf"]'); const k3 = await osiot();
  tulos('osiot supistettuina, auki yksi kerrallaan, laatikon leveys ennallaan', k0 === 'teksti:false:hidden pdf:false:hidden' && k1 === 'teksti:true:visible pdf:false:hidden' &&
    k2 === 'teksti:false:hidden pdf:true:visible' && k3 === k0 && l0 === l2, [k0, k1, k2, k3, l0, l2].join(' / '));
  const as = await page.evaluate(() => {
    const a = document.querySelector('#pop .p-ali.auki'), osat = [...a.querySelectorAll('.imu-osa')];
    return {
      ots: osat.map(o => o.querySelector('.imu-ots').textContent + ':' + getComputedStyle(o.querySelector('.imu-ots')).textTransform).join(),
      jako: osat.map(o => getComputedStyle(o).borderTopWidth + ' ' + getComputedStyle(o).borderTopStyle).join(),
      valinnat: [...a.querySelectorAll('button.vk')].map(b => b.textContent + '=' + b.getAttribute('aria-pressed')).join(),
      koko: a.querySelector('.imu-koko').textContent, paluu: a.querySelector('.p-takaisin').textContent,
      auki: [...document.querySelectorAll('#pop .p-ots[aria-expanded="true"]')].map(b => b.dataset.k).join(),
      aukko: getComputedStyle(document.querySelector('#pop .p-paa button[data-k="ali:vienti"]'), '::before').backgroundColor === getComputedStyle(document.getElementById('pop')).backgroundColor
    };
  });
  tulos('Imurointiasetukset: TEKSTITIEDOSTO ja PDF jakoviivan erottamina', as.ots === 'Tekstitiedosto:uppercase,PDF:uppercase' && as.jako === '0px none,1px solid' && as.paluu === 'Imurointiasetukset', JSON.stringify(as));
  tulos('oletukset: Markdown, ei merkintöjä, A4 (ei A5:tä), 9 pt, ei Muste ja valkoinen, ei alleviivauksia', as.valinnat ===
    'Markdown(.md)=true,Pelkkä teksti(.txt)=false,Sisällytä merkinnät tiedostoon=false,A4=true,Sähköpapyros=false,Muste ja valkoinen=false,Alleviivaukset=false' &&
    as.koko === 'Tekstikoko−9 pt+', as.valinnat + ' / ' + as.koko);
  tulos('ketju avoimena: ULOSTUS › Imuroi › Imurointiasetukset, aukko ULOSTUKSEN kohdalla', as.auki === 'ali:vienti,ali:imuroi,ali:imuraset' && as.aukko, as.auki);
  // Kaksirivinen valinta (käyttäjän pyyntö): nimi ja pääte omilla riveillään vasemmalta tasattuina, salmiakki ensimmäisen rivin keskellä.
  await page.click('#pop button[data-k="imu:osa=teksti"]');
  const kaksi = await page.$$eval('#pop .imu button.vk.kaksi', bs => bs.map(b => {
    const rivit = [];
    b.querySelectorAll('span').forEach(s => s.childNodes.forEach(n => { if (n.nodeType !== 3) return; const r = document.createRange(); r.selectNodeContents(n); rivit.push(...r.getClientRects()); }));
    const s = b.querySelector('svg').getBoundingClientRect(), t = rivit.map(r => r.left), y = (rivit[0].top + rivit[0].bottom) / 2;
    return { teksti: b.querySelector('span').innerText.replace(/\n/g, ' / '), rivejä: rivit.length, vasen: Math.round((t[1] - t[0]) * 100) / 100,
      merkki: Math.round(((s.top + s.bottom) / 2 - y) * 100) / 100, eri: rivit.length > 1 && rivit[1].top > rivit[0].top,
      // Pääte selitteenä (käyttäjän pyyntö): haalea ja pienempi kuin nimi.
      paate: (() => { const p = b.querySelector('span'), q = b.querySelector('.lk-selite'), a = getComputedStyle(p), c = q && getComputedStyle(q); return !!c && c.color !== a.color && parseFloat(c.fontSize) < parseFloat(a.fontSize); })() };
  }));
  const pdfNimi = await page.$eval('#pop .imu-osa[data-osa="pdf"] .imu-sis > .imu-nimi', n => n.textContent);
  tulos('Markdown / (.md) ja Pelkkä teksti / (.txt) kahtena rivinä tasattuina, pääte haaleana ja pienempänä, salmiakki ensimmäisellä; PDF:n Sivukoko',
    kaksi.length === 2 && kaksi.every(k => k.rivejä === 2 && k.eri && k.paate && Math.abs(k.vasen) < .5 && Math.abs(k.merkki) < 1) &&
    kaksi.map(k => k.teksti).join(' | ') === 'Markdown / (.md) | Pelkkä teksti / (.txt)' && pdfNimi === 'Sivukoko', JSON.stringify({ kaksi, pdfNimi }));
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'imurointi-asetukset.png') });
  await page.keyboard.press('Escape'); await page.mouse.click(5, 880);

  // 2. Oletuksena .md tavulleen pinon teksti (merkinnät tallessa, mutta valinta pois).
  await valikko();
  let r = await lataa('lataa');
  tulos('oletus: .md tavulleen pinon teksti', r.nimi === 'koeteksti.md' && r.tavut.toString('utf8') === MD && r.viesti === 'Ladattu: koeteksti.md', r.nimi + ' / ' + r.viesti);

  // 3. Merkinnät tiedostoon (Markdown).
  await valikko();
  await aseta('imu:imuMerk');
  const merkPainettu = await page.$eval('#pop button[data-k="imu:imuMerk"]', b => b.getAttribute('aria-pressed'));
  const asTallessa = await page.evaluate(() => JSON.parse(localStorage.getItem('luin-asetukset')).imuMerk);
  await page.click('#pop .p-ali.auki button[data-k="takaisin"]');
  const mdNimi = await page.$eval('#pop .p-ali.auki button[data-k="lataa"]', b => b.textContent);
  tulos('Sisällytä merkinnät: valinta päälle ja talteen, kohta yhä .md', merkPainettu === 'true' && asTallessa === 1 && mdNimi === '.md', merkPainettu + ' ' + asTallessa + ' ' + mdNimi);
  r = await lataa('lataa');
  const mdM = r.tavut.toString('utf8');
  if (KUVAT) fs.writeFileSync(path.join(KUVAT, 'imurointi-merkinnat.md.txt'), mdM);
  const odotetut = ['## 1. Ensimmäinen luku {>>kirjanmerkki<<}\n',
    '{>>kirjanmerkki<<} Kappale, jossa on {==*kursiivi*, **lihava** ja [linkki](https://example.org/x "otsikko")==}{>>Kirjaus ¶ kahdella kappaleella<<} sekä alaviite.[^1]',
    '{==Toinen virke==} {==korostettuna==} ja', '> {==Lainaus, jossa==} on', '- {==kohta kaksi==}{>>luettelon kirjaus<<}\n', '| {==a1==} | {==b1==} |',
    '{==Inline-alaviite.==}^[Inline-viitteen teksti.] Ja {==`koodia`==}.',
    '\n\n---\n\n{>>Merkinnät, joita ei voitu sijoittaa tekstiin<<}\n\n{==tekstiä, jota ei ole==}{>>orvon kirjaus<<}\n'];
  const puuttuu = odotetut.filter(x => mdM.indexOf(x) < 0);
  tulos('Markdown: CriticMarkup oikeissa kohdissa, orpo lopussa', !puuttuu.length && mdM.startsWith(MD.slice(0, 120)), puuttuu.map(x => JSON.stringify(x)).join(' ; '));
  tulos('Markdown: kuittaus kertoo merkinnät', r.viesti === 'Ladattu: koeteksti.md (merkinnät: 8 alleviivausta, 3 kirjausta, 2 kirjanmerkkiä; 1 tiedoston lopussa)', r.viesti);
  // Erillinen tarkistus: md.js:n lohkot ovat lukimen lohkot, kun CriticMarkupin näkyvät merkit poistetaan.
  const eroja = await page.evaluate(([md, txt]) => {
    const runko = md.split('\n\n---\n\n{>>Merkinnät, joita ei voitu')[0], d = LuinMD.parse(runko), el = document.createElement('div');
    el.innerHTML = d.html;
    const ero = [];
    [...el.querySelectorAll('[data-b]')].forEach((x, i) => {
      const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); let s = '', n;
      while ((n = w.nextNode())) if (!n.parentElement.closest('.sidenote,.fnref,.luin-ui,input')) s += n.nodeValue;
      s = s.replace(/^\{>>kirjanmerkki<<\} /, '').replace(/ \{>>kirjanmerkki<<\}$/, '').replace(/\{>>(?:(?!<<\}).)*<<\}/g, '');
      [...x.querySelectorAll('span.korostus')].forEach(k => { const t = k.textContent, j = s.indexOf('{' + t + '}'); if (j >= 0) s = s.slice(0, j) + t + s.slice(j + t.length + 2); });
      if (s !== txt[i]) ero.push(i + ': ' + s);
    });
    return { ero, n: el.querySelectorAll('[data-b]').length, korostuksia: el.querySelectorAll('span.korostus').length };
  }, [mdM, lohkot]);
  // Korostuksia 9: alleviivausten palat, joista taulukon rivi on soluittain kaksi ja ”Toinen virke korostettuna” kaksi (tekijän
  // oma ==korostettuna== saa vain sulkeet ympärilleen, joten se on sama korostus).
  tulos('Markdown: md.js:n lohkot ennallaan merkit poistettuina, korostukset paikallaan', !eroja.ero.length && eroja.n === lohkot.length && eroja.korostuksia === 9, JSON.stringify(eroja));

  // 4. Pelkkä teksti merkinnöin, sitten ilman.
  await valikko();
  await aseta('imu:imuMuoto=txt');
  const txtNapit = await pop('button.vk', bs => bs.slice(0, 2).map(b => b.getAttribute('aria-pressed')).join());
  await page.click('#pop .p-ali.auki button[data-k="takaisin"]');
  const txtNimi = await page.$eval('#pop .p-ali.auki button[data-k="lataa"]', b => b.textContent);
  tulos('Pelkkä teksti: valinta ja Imuroin kohta .txt', txtNapit === 'false,true' && txtNimi === '.txt', txtNapit + ' ' + txtNimi);
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'imurointi-txt.png') });
  r = await lataa('lataa');
  const txtM = r.tavut.toString('utf8');
  if (KUVAT) fs.writeFileSync(path.join(KUVAT, 'imurointi-merkinnat.txt'), txtM);
  const txtOdot = ['{>>kirjanmerkki<<} 1. Ensimmäinen luku', '{>>kirjanmerkki<<} Kappale, jossa on {==kursiivi, lihava ja linkki==}{>>Kirjaus ¶ kahdella kappaleella<<} sekä alaviite.[1] {==Toinen virke korostettuna==} ja',
    '    {==Lainaus, jossa==} on', '– {==kohta kaksi==}{>>luettelon kirjaus<<}', '{==a1 | b1==}', '{==Inline-alaviite.==}[2] Ja {==koodia==}.',
    '\n\n\n{>>Merkinnät, joita ei voitu sijoittaa tekstiin<<}\n\n{==tekstiä, jota ei ole==}{>>orvon kirjaus<<}\n'];
  const txtPuuttuu = txtOdot.filter(x => txtM.indexOf(x) < 0);
  tulos('Pelkkä teksti merkinnöin: koeteksti.txt ja CriticMarkup', r.nimi === 'koeteksti.txt' && !txtPuuttuu.length, r.nimi + ' ' + txtPuuttuu.map(x => JSON.stringify(x)).join(' ; '));
  await valikko();
  await aseta('imu:imuMerk');
  await page.keyboard.press('Escape'); await page.mouse.click(5, 880);
  await valikko();
  r = await lataa('lataa');
  const txt0 = r.tavut.toString('utf8');
  tulos('Pelkkä teksti: otsikot, lainaus, luettelot, taulukko, indeksit, alaviitteet ennen Lähdettä, koko osoite', txt0 === TXT && r.viesti === 'Ladattu: koeteksti.txt',
    txt0 === TXT ? r.viesti : JSON.stringify(txt0));

  // 5. Valinnat säilyvät uudelleenlatauksessa; poistetun A5:n tallennettu valinta on A4.
  await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('luin-asetukset')); a.pdfMuoto = 'a5'; localStorage.setItem('luin-asetukset', JSON.stringify(a)); });
  await page.reload(); await page.waitForSelector('#nimikkeet li');
  await valikko();
  await avaaOsa(page, 'lataa');
  const sailyi = await page.$eval('#pop .p-ali.auki button[data-k="lataa"]', b => b.textContent);
  tulos('valinnat säilyvät: .txt uudelleenlatauksen jälkeen', sailyi === '.txt', sailyi);
  const a5 = await page.evaluate(() => window.__luin.aset.pdfMuoto);
  tulos('tallennettu A5 on latauksen jälkeen A4', a5 === 'a4', a5);

  // 6. Tekstikoon askeleet ja rajat (PDF-osio auki).
  await avaaOsa(page, 'imu:koko-1');
  await page.click('#pop button[data-k="imu:osa=pdf"]');
  const koot = [];
  const koko = () => page.$eval('#pop .imu-koko', k => k.querySelector('.arvo').textContent + (k.querySelector('[data-k="imu:koko-1"]').disabled ? ' min' : '') + (k.querySelector('[data-k="imu:koko+1"]').disabled ? ' max' : ''));
  for (let i = 0; i < 3; i++) { await page.click('#pop button[data-k="imu:koko-1"]', { force: true }); koot.push(await koko()); }
  for (let i = 0; i < 7; i++) { await page.click('#pop button[data-k="imu:koko+1"]', { force: true }).catch(() => {}); koot.push(await koko()); }
  tulos('tekstikoko: 8–12 pt puolen pisteen ja pisteen askelin, rajoilla nappi pois', koot.join(' | ') === '8,5 pt | 8 pt min | 8 pt min | 8,5 pt | 9 pt | 9,5 pt | 10 pt | 10,5 pt | 11 pt | 12 pt max', koot.join(' | '));
  for (let i = 0; i < 5; i++) await page.click('#pop button[data-k="imu:koko-1"]');
  tulos('tekstikoko talteen', await page.evaluate(() => JSON.parse(localStorage.getItem('luin-asetukset')).pdfKoko) === 9);

  // 7. PDF: oletus A4 9 pt, rivin enimmäispituus; sähköpapyros; mustavalko.
  const mitat = await page.evaluate(async () => {
    const e = JSON.parse(localStorage.getItem('luin-lista'))[0];
    await new Promise((ok, ei) => { if (window.LuinPdf) return ok(); const s = document.createElement('script'); s.src = 'luin/pdf/pdf.js'; s.onload = ok; s.onerror = ei; document.head.appendChild(s); });
    const o = window.__luin.pdfAineisto(e, await LuinTekstit.lue(e.id));
    let leipa = '', palsta = 0;
    const r = await LuinPdf.tee(o, (x) => {
      if (x.vaihe !== 'kirjoitus' || x.sivu !== 1) return;
      const f = document.querySelector('iframe'), p = f.contentDocument.querySelector('.pagedjs_page p[data-b="4"]');
      leipa = f.contentWindow.getComputedStyle(p).fontSize;
      palsta = f.contentDocument.querySelector('.pagedjs_page .pagedjs_area').getBoundingClientRect().width;
    });
    return { muoto: o.muoto, koko: o.koko, mv: o.mustavalko, sivu: r.sivu, leipa, palsta: Math.round(palsta / 96 * 25.4 * 10) / 10,
      a4: LuinPdf.sivuMitat({ muoto: 'a4', koko: 9 }), sp10: LuinPdf.sivuMitat({ muoto: 'sp', koko: 10.5 }) };
  });
  tulos('PDF: oletuksena A4 ja leipäteksti 9 pt, alaviite ja otsakkeet suhteessa', mitat.muoto === 'a4' && mitat.koko === 9 && !mitat.mv && mitat.leipa === '12px' && mitat.sivu.viite === 7.2,
    JSON.stringify({ leipa: mitat.leipa, sivu: mitat.sivu }));
  // 36 em 9 pt:llä on 114,3 mm; vaakamarginaali pyöristyy ylös (210 − 114,3) / 2 = 47,85 → 47,9 mm. Sähköpapyroksella 10,5 pt (133,35 mm)
  // marginaali 11,9 mm on yli vähimmäisen 8 mm:n.
  tulos('PDF: rivi enintään 36 em (A4 9 pt palsta 114,2 mm, sähköpapyros 10,5 pt)',
    Math.abs(mitat.palsta - 114.2) < .15 && mitat.sivu.marg[1] === 47.9 && mitat.sivu.marg[0] === 22 && mitat.sp10.marg[1] === 11.9 && mitat.sp10.marg[0] === 10,
    JSON.stringify([mitat.palsta, mitat.sivu.marg, mitat.sp10.marg]));

  const pdfTiedosto = async () => {
    await valikko();
    r = await lataa('pdf');
    const pdf = await PDFLib.PDFDocument.load(r.tavut), s = pdf.getPage(0).getSize();
    // Täyttövärit sisältövirroista (pdf-lib pakkaa ne Flatella).
    const varit = new Set();
    let suorakaiteita = 0, ruoste = 0;
    pdf.context.enumerateIndirectObjects().forEach(([, o]) => {
      if (!(o instanceof PDFLib.PDFRawStream)) return;
      let t; try { t = zlib.inflateSync(Buffer.from(o.contents)).toString('latin1'); } catch (e) { return; }
      (t.match(/(?:^|\s)([\d.]+) ([\d.]+) ([\d.]+) rg/g) || []).forEach(x => varit.add(x.trim().replace(/ rg$/, '')));
      // pdf-libin drawRectangle on täytetty polku (q, rg, 0 w, … m l l l h f, Q), ei re-operaattori.
      suorakaiteita += (t.match(/\nh\nf\nQ/g) || []).length;
      // Ruosteella (#8c5426) täytetyt suorakaiteet ovat alleviivauksia (teksti saa värinsä BT:n sisällä ilman 0 w:tä).
      ruoste += (t.match(/0\.5490196\d* 0\.3294117\d* 0\.1490196\d* rg\n0 w\n/g) || []).length;
    });
    return { nimi: r.nimi, sivuja: pdf.getPageCount(), w: Math.round(s.width * 100) / 100, h: Math.round(s.height * 100) / 100, varit: [...varit], suorakaiteita, ruoste };
  };
  const harmaa = v => { const [a, b, c] = v.split(' ').map(Number); return a === b && b === c; };
  let p = await pdfTiedosto();
  tulos('PDF A4 (oletus): 595,28 × 841,89 pt, värillisiä sävyjä', p.w === 595.28 && p.h === 841.89 && p.varit.some(v => !harmaa(v)), JSON.stringify(p));
  // 8. Alleviivaukset PDF:ään (oletus pois): lukimen seitsemän paikannettavaa alleviivausta, palat span.pdf-al:ina, viivat ruosteella.
  const ilman = p;
  const spanit = await page.evaluate(async () => { const e = JSON.parse(localStorage.getItem('luin-lista'))[0]; return (window.__luin.pdfAineisto(e, await LuinTekstit.lue(e.id)).html.match(/data-al="/g) || []).length; });
  await valikko(); await aseta('imu:pdfAl');
  const alTallessa = await page.evaluate(() => JSON.parse(localStorage.getItem('luin-asetukset')).pdfAl);
  const alHtml = await page.evaluate(async () => {
    const e = JSON.parse(localStorage.getItem('luin-lista'))[0], h = window.__luin.pdfAineisto(e, await LuinTekstit.lue(e.id)).html;
    return { n: new Set((h.match(/data-al="\d+"/g) || [])).size, palat: (h.match(/class="pdf-al/g) || []).length, okra: (h.match(/pdf-al-okra/g) || []).length };
  });
  p = await pdfTiedosto();
  if (KUVAT) fs.writeFileSync(path.join(KUVAT, 'imurointi-alleviivaukset.pdf'), r.tavut);
  tulos('PDF alleviivaukset: oletuksena ei, valinta tuo 7 alleviivausta paloina ja viivoina', spanit === 0 && alTallessa === 1 && alHtml.n === 7 && alHtml.palat >= 7 &&
    p.suorakaiteita >= ilman.suorakaiteita + 7 && p.ruoste >= 5, JSON.stringify({ spanit, alTallessa, alHtml, ilman: [ilman.suorakaiteita, ilman.ruoste], kanssa: [p.suorakaiteita, p.ruoste] }));
  await valikko(); await aseta('imu:pdfMuoto=sp'); await aseta('imu:pdfMv');
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'imurointi-sp-mv.png') });
  p = await pdfTiedosto();
  if (KUVAT) fs.writeFileSync(path.join(KUVAT, 'imurointi-sp-mv.pdf'), r.tavut);
  tulos('PDF sähköpapyros (10,3″, Note Air3, 157,1 × 209,5 mm): 445,32 × 593,86 pt', p.w === 445.32 && p.h === 593.86, JSON.stringify(p));
  // Todella mustavalko (käyttäjän päätös): täytöt vain mustaa (tai valkoista), ei harmaasävyjä.
  tulos('PDF Muste ja valkoinen alleviivauksin: vain musta, ei harmaita eikä värejä', p.varit.length > 0 && p.varit.every(v => v === '0 0 0' || v === '1 1 1') &&
    p.varit.includes('0 0 0') && p.suorakaiteita >= ilman.suorakaiteita, p.varit.join(' | ') + ' / ' + p.suorakaiteita);

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await selain.close(); palvelin.close();
  console.log(virheita ? virheita + ' virhettä' : 'Kaikki kunnossa');
  process.exit(virheita ? 1 : 0);
})();
