// Kellarin veivihyllystön järjestykset signumin, kielen ja pituuden mukaan, käänteinen järjestys, ajoituksen aikajana ja
// lähteen avainsanat ehdotuksina. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/kellari-jarjestys-testi.js [kuvakansio]
// Tarkistaa: signum luonnollisessa järjestyksessä (RAA 2 ennen RAA 10), kortti signumin ensimmäisestä sanasta kirjainkoosta
// riippumatta, Ilman signumia viimeisenä; signum tietorivillä, Luokittele-ponnahduksessa ja etukentässä (signum:), merkintäpostin
// paketissa (sg; vanha paketti ilman sg:tä ei pyyhi); käänteinen järjestys (kortit ja tekstit toisin päin, kokoava kortti viimeisenä,
// kiinteät ryhmät paikallaan, nuoli käännetty, aria-label); kieli kirjaimistosta ja sanoista (kortit aakkosin, tunnistamaton
// viimeisenä); pituus sanoina (kortit, tietorivi) ja tekstin kirjoituksen jälkeen uudelleen laskettuna; aikajana vain ajoituksen
// mukaan (vuosisadat aikajärjestyksessä myös käänteisenä, napautus suodattaa kortin, toinen palauttaa); lähteen avainsana
// ehdotuksena (sanastossa oleva ennen vierasta), ei asiasanana.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { avaaOsa } = require('./porras-apu');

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

const T = (fm, ots, teksti) => (fm ? '---\n' + fm + '\n---\n\n' : '') + '# ' + ots + '\n\n' + teksti + '\n';
const PAIVA = 86400000, NYT = Date.parse('2026-12-01T10:00:00Z');
const EN = 'The work of the spirit is the history of the world, and it is in this work that the mind finds its own freedom. ' +
  'This is not the end of the story, which is told by Hegel with the patience of the concept.';
const RU = 'Это было в начале века. Мы были молоды, и мир казался открытым. Здесь и сейчас мы видим, что эта история ещё не закончена.';
const GRC = 'Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν, καὶ θεὸς ἦν ὁ λόγος. οὗτος ἦν ἐν ἀρχῇ πρὸς τὸν θεόν.';
const FI = Array(300).fill('Tämä on suomenkielinen teksti, joka on pitkä ja jossa on paljon sanoja mutta ei juuri muuta.').join(' ');
// [id, md, nimikkeen lisätiedot]
const TEKSTIT = [
  ['p-en', T('signum: raa 10\najoitus: 1807\nlähteen-avainsanat: phenomenology, Hegel, metaphysics', 'Spirit', EN), { luettu: NYT - 1 * PAIVA }],
  ['p-ru', T('signum: RAA 2\najoitus: 1905', 'Начало века', RU), { luettu: NYT - 2 * PAIVA }],
  ['p-grc', T('signum: HEG 1\najoitus: 90 jaa.', 'Ἐν ἀρχῇ', GRC), { luettu: NYT - 3 * PAIVA }],
  ['p-fi', T('signum: HEG 3\najoitus: 250 eaa.\nasiasanat: Hegel', 'Pitkä teksti', FI), { luettu: NYT - 4 * PAIVA }],
  ['p-lorem', T('', 'Lorem', 'Lorem ipsum dolor.'), { luettu: NYT - 5 * PAIVA }]
];

(async () => {
  await new Promise(r => palvelin.listen(0, r));
  const U = 'http://localhost:' + palvelin.address().port + '/';
  const selain = await chromium.launch();
  const page = await (await selain.newContext({ viewport: { width: 900, height: 1000 } })).newPage();
  const virheet = [];
  page.on('pageerror', e => virheet.push(e.message));
  const lue = id => page.evaluate(id => LuinTekstit.lue(id), id);
  await page.goto(U + 'luin.html#');
  await page.evaluate(([TEKSTIT]) => {
    localStorage.clear();
    const lista = [];
    TEKSTIT.forEach(([id, md, lisa], i) => {
      localStorage.setItem('luin-teksti:' + id, JSON.stringify(md));
      const d = LuinMD.parse(md);
      lista.push(Object.assign({ id, title: d.title, added: 1000 + i, src: 'paikallinen', author: d.author, sivusto: d.tiedot.sivusto || '' }, lisa));
    });
    localStorage.setItem('luin-lista', JSON.stringify(lista));
  }, [TEKSTIT]);
  let lkm = 0;
  const lataa = (h) => page.goto(U + 'luin.html?n=' + (++lkm) + h);
  const aseta = (o) => page.evaluate(o => { const a = JSON.parse(localStorage.getItem('luin-asetukset') || '{}'); Object.assign(a, o); localStorage.setItem('luin-asetukset', JSON.stringify(a)); }, o);
  const nakyma = () => page.evaluate(() => [...document.querySelectorAll('#nimikkeet li')].map(li => li.classList.contains('valiots')
    ? '[' + li.querySelector('.vo > span').textContent + ' ' + li.querySelector('.vo-lkm').textContent + ']' : li.querySelector('.n-ots').textContent.trim() + ' {' + li.querySelector('.n-tieto').textContent + '}'));
  const nimet = a => a.map(x => x.replace(/ \{.*\}$/, '')).join(' | ');
  async function kellari(j, kaant, odota) {
    await aseta({ kellariJarj: j, kellariPino: 0, kellariKaant: kaant ? 1 : 0 });
    await lataa('#arkisto');
    await page.waitForSelector('#nimikkeet li');
    // Kieli ja pituus lasketaan taustalla, ja pino piirretään uudelleen, kun ne ovat valmiit.
    if (odota) await page.waitForFunction(t => [...document.querySelectorAll('#nimikkeet .vo > span')].some(s => s.textContent === t), odota, { timeout: 10000 });
    return nakyma();
  }

  // Signum.
  let r = await kellari('signum', false, 'HEG');
  tulos('signum: luonnollinen järjestys, kortti ensimmäisestä sanasta, Ilman signumia viimeisenä', nimet(r) ===
    '[HEG 2] | Ἐν ἀρχῇ | Pitkä teksti | [RAA 2] | Начало века | Spirit | [Ilman signumia 1] | Lorem', nimet(r));
  tulos('signum tietorivillä', r.some(x => /^Spirit \{raa 10 · /.test(x)) && r.some(x => /^Начало века \{RAA 2 · /.test(x)), r.join(' / '));
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'signum.png') });

  // Käänteinen järjestys popupista.
  await page.click('#jarj');
  await page.click('#pop button[data-k="kaant"]');
  r = await nakyma();
  tulos('käänteinen: kortit ja tekstit toisin päin, Ilman signumia viimeisenä', nimet(r) ===
    '[RAA 2] | Spirit | Начало века | [HEG 2] | Pitkä teksti | Ἐν ἀρχῇ | [Ilman signumia 1] | Lorem', nimet(r));
  const nuoli = await page.evaluate(() => ({ l: document.getElementById('jarj').getAttribute('aria-label'),
    t: getComputedStyle(document.querySelector('#jarj svg')).transform, k: JSON.parse(localStorage.getItem('luin-asetukset')).kellariKaant }));
  tulos('käänteinen: nuoli käännetty, aria-label ja asetus', nuoli.l === 'Järjestys: signumin mukaan, käänteinen' && nuoli.t === 'matrix(1, 0, 0, -1, 0, 0)' && nuoli.k === 1, JSON.stringify(nuoli));
  await page.mouse.click(5, 5);
  r = await kellari('luettu', true);
  tulos('käänteinen luettu: vanhin ensin', nimet(r) === 'Lorem | Pitkä teksti | Ἐν ἀρχῇ | Начало века | Spirit', nimet(r));

  // Kieli.
  r = await kellari('kieli', false, 'Venäjä');
  tulos('kieli: kirjaimistosta ja sanoista, kortit aakkosin, tunnistamaton viimeisenä', nimet(r) ===
    '[Englanti 1] | Spirit | [Muinaiskreikka 1] | Ἐν ἀρχῇ | [Suomi 1] | Pitkä teksti | [Venäjä 1] | Начало века | [Kieli tunnistamatta 1] | Lorem', nimet(r));
  const tallessa = await page.evaluate(() => JSON.parse(localStorage.getItem('luin-lista')).map(e => e.id + ':' + e.kieli + ':' + e.sanat + ':' + e.kp).join(' '));
  tulos('kieli ja pituus tallessa nimikkeessä', /p-en:en:\d+:1/.test(tallessa) && /p-lorem::4:1/.test(tallessa), tallessa);

  // Pituus.
  r = await kellari('pituus', false, 'Lyhyet (alle 2 000 sanaa)');
  tulos('pituus: kortit sanamäärästä, lyhin ensin', nimet(r) ===
    '[Lyhyet (alle 2 000 sanaa) 4] | Lorem | Начало века | Ἐν ἀρχῇ | Spirit | [Keskipitkät (2 000–10 000 sanaa) 1] | Pitkä teksti', nimet(r));
  tulos('pituus tietorivillä', r.some(x => /^Lorem \{4 sanaa · /.test(x)) && r.some(x => /^Pitkä teksti \{4 \d{3} sanaa · /.test(x)), r.join(' / '));

  // Luokittele: signum kenttään, etukenttä ja järjestys; kirjoitus vanhentaa pituuden, joka lasketaan uudelleen.
  await page.click('#nimikkeet button.jako[data-id="p-lorem"]');
  await avaaOsa(page, 'luokittele');
  await page.click('#pop button[data-k="luokittele"]');
  tulos('Luokittele: signum-kenttä', await page.evaluate(() => { const k = document.querySelector('#pop input.lk-sg'); return !!k && k.value === '' && /RAA 1/.test(k.placeholder); }));
  await page.fill('#pop input.lk-sg', '  RAA   1  ');
  await page.press('#pop input.lk-sg', 'Enter');
  await page.waitForTimeout(400);
  const md = await lue('p-lorem');
  tulos('signum etukentässä siistittynä', /^signum: RAA 1$/m.test(md), md.slice(0, 80));
  const e1 = await page.evaluate(() => JSON.parse(localStorage.getItem('luin-lista')).find(e => e.id === 'p-lorem'));
  tulos('kirjoitus vanhentaa kielen ja pituuden', e1.signum === 'RAA 1' && e1.kp == null && typeof e1.lkT === 'number', JSON.stringify(e1));
  r = await kellari('pituus', false, 'Lyhyet (alle 2 000 sanaa)');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('luin-lista')).find(e => e.id === 'p-lorem').kp === 1, null, { timeout: 10000 });
  const e2 = await page.evaluate(() => JSON.parse(localStorage.getItem('luin-lista')).find(e => e.id === 'p-lorem'));
  tulos('pituus laskettu uudelleen (etukenttä ei ole leipätekstiä)', e2.sanat === 4, JSON.stringify(e2.sanat));
  r = await kellari('signum');
  tulos('Luokittelun signum järjestyksessä', nimet(r) === '[HEG 2] | Ἐν ἀρχῇ | Pitkä teksti | [RAA 3] | Lorem | Начало века | Spirit', nimet(r));

  // Merkintäposti kuljettaa signumin; vanha paketti ilman sg:tä ei pyyhi sitä.
  const posti = await page.evaluate(() => {
    const P = window.LuinPosti, e = { asiasanat: ['x'], signum: 'HEG 1', lkT: 5 }, p = P.luokittelu(e);
    const a = { signum: 'RAA 1', lkT: 1 }, b = { signum: 'RAA 1', lkT: 1 }, c = { signum: 'RAA 1', lkT: 1 };
    P.yhdistaLk(a, { lk: p });
    P.yhdistaLk(b, { lk: { as: [], aj: '', kk: 0, t: 6 } });
    P.yhdistaLk(c, { lk: { as: [], aj: '', sg: '', kk: 0, t: 6 } });
    return { sg: p.sg, a: a.signum, b: b.signum, c: c.signum === undefined };
  });
  tulos('merkintäposti: signum paketissa, vanha paketti ei pyyhi, tyhjä poistaa', posti.sg === 'HEG 1' && posti.a === 'HEG 1' && posti.b === 'RAA 1' && posti.c, JSON.stringify(posti));

  // Aikajana ajoituksen mukaan.
  r = await kellari('ajoitus');
  const jana = () => page.evaluate(() => {
    const el = document.getElementById('kk-jana');
    return { nak: !el.hidden && el.getBoundingClientRect().height > 20, jaksot: [...el.querySelectorAll('g.kj-jakso')].map(g => g.dataset.ots + (g.classList.contains('on') ? '*' : '')),
      sal: el.querySelectorAll('.kj-s').length, ots: [...el.querySelectorAll('text.kj-ots')].map(t => t.textContent) };
  });
  let j = await jana();
  tulos('aikajana: vuosisadat aikajärjestyksessä, salmiakki tekstiä kohden', j.nak && j.jaksot.join('|') === '200-luku eaa.|1–99 jaa.|1800-luku|1900-luku' && j.sal === 4 &&
    j.ots.join('|') === '200 eaa.|1 jaa.|1800|1900', JSON.stringify(j));
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'aikajana.png') });
  await page.click('#kk-jana g.kj-jakso[data-ots="1800-luku"] rect');
  r = await nakyma(); j = await jana();
  tulos('aikajanan napautus suodattaa vuosisadan kortin', nimet(r) === '[1800-luku 1] | Spirit' && j.jaksot.includes('1800-luku*') && j.jaksot.length === 4, nimet(r) + ' ' + j.jaksot);
  await page.click('#kk-jana g.kj-jakso[data-ots="1800-luku"] rect');
  r = await nakyma();
  tulos('toinen napautus palauttaa kaikki', r.length === 10, nimet(r));
  r = await kellari('ajoitus', true); j = await jana();
  tulos('käänteisenä kortit toisin päin, aikajana aikajärjestyksessä', /^\[1900-luku 1\]/.test(nimet(r)) && /\[Ajoittamattomat 1\] \| Lorem$/.test(nimet(r)) &&
    j.jaksot.join('|') === '200-luku eaa.|1–99 jaa.|1800-luku|1900-luku', nimet(r) + ' ' + j.jaksot);
  r = await kellari('signum'); j = await jana();
  tulos('aikajana vain ajoituksen mukaan', !j.nak && j.jaksot.length === 0, JSON.stringify(j));
  // 360 px: ei vaakavieritystä, nimet eivät mene päällekkäin.
  await page.setViewportSize({ width: 360, height: 740 });
  await kellari('ajoitus');
  const kapea = await page.evaluate(() => {
    const ts = [...document.querySelectorAll('#kk-jana text.kj-ots')].filter(t => t.style.display !== 'none').map(t => t.getBoundingClientRect());
    return { vaaka: document.documentElement.scrollWidth > innerWidth, paall: ts.some((b, i) => i && b.left < ts[i - 1].right), oikea: Math.max(...ts.map(b => b.right)) <= innerWidth };
  });
  tulos('360 px: aikajana mahtuu, nimet eivät päällekkäin', !kapea.vaaka && !kapea.paall && kapea.oikea, JSON.stringify(kapea));
  if (KUVAT) await page.screenshot({ path: path.join(KUVAT, 'aikajana-360.png') });
  await page.setViewportSize({ width: 900, height: 1000 });

  // Lähteen avainsanat ehdotuksina: sanastossa oleva (Hegel) ennen vierasta; ei asiasanoina.
  await kellari('luettu');
  await page.click('#nimikkeet button.jako[data-id="p-en"]');
  await avaaOsa(page, 'luokittele');
  await page.click('#pop button[data-k="luokittele"]');
  const ehd = await page.evaluate(() => [...document.querySelectorAll('#pop button.lk-sana.ehd')].map(b => b.dataset.s));
  const en = await page.evaluate(() => JSON.parse(localStorage.getItem('luin-lista')).find(e => e.id === 'p-en'));
  tulos('lähteen avainsanat ehdotuksina, sanastossa oleva ensin', ehd[0] === 'Hegel' && ehd.includes('phenomenology') && ehd.includes('metaphysics') && !en.asiasanat,
    JSON.stringify({ ehd, as: en.asiasanat, ls: en.lahdeSanat }));
  await page.mouse.click(5, 5);

  tulos('ei sivuvirheitä', virheet.length === 0, virheet.join(' | '));
  await selain.close(); palvelin.close();
  console.log(virheita ? virheita + ' vikaa' : 'Kaikki kunnossa.');
  process.exit(virheita ? 1 : 0);
})();
