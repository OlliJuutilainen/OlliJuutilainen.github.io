// Lukimeen-lisäosan lajitunnistuksen testi: blogi vain blogin merkeistä (käyttäjän päätös; leike.js lajiOf()). Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/blogi-testi.js
// Ajaa leikkurin (kirjastot + leike.js) keksityillä sivuilla kuten hakuteos-pesukone ja lukee leikkeen etukentän tyyppi-rivin.
// Sivut ovat keksittyjä; osoitteet ovat oikean näköisiä, koska tunnistus lukee osoitetta.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const LISAOSA = path.resolve(__dirname, '../lisaosa');
let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }

const kpl = n => `<p>${'Tämä on sivun leipätekstiä, jota on tarpeeksi, jotta Readability tunnistaa sen sisällöksi ja leikkaa sen. '.repeat(n)}</p>`;
const sivu = ({ head = '', body = '', luokka = '' }) => `<!doctype html><html lang="fi"><head><meta charset="utf-8"><title>Otsikko</title>${head}</head>
<body class="${luokka}"><main><article><h1>Otsikko</h1>${kpl(5)}${kpl(4)}${body}</article></main></body></html>`;
const FEED = '<link rel="alternate" type="application/rss+xml" href="/feed/">';
const TEKIJA = '<meta name="author" content="Maija Meikäläinen"><meta property="article:published_time" content="2026-10-08T07:30:00+03:00">';
const KOMMENTIT = '<div id="comments" class="comments-area"><h2>Kommentit</h2><ol class="comment-list"><li>Hyvä kirjoitus.</li></ol></div>';
const TAGI = '<p><a rel="tag" href="/tag/filosofia/">filosofia</a> <a rel="category tag" href="/category/esseet/">esseet</a></p>';
const ld = o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;

// [nimi, osoite, sivu, odotettu tyyppi]
const TAPAUKSET = [
  // Dokumentaation valikkosivu: sivustovalikko, syöte ja og:type website eivät tee blogia.
  ['dokumentaation valikko', 'https://developers.cloudflare.com/workers/configuration/routing/',
    sivu({ head: '<meta property="og:type" content="website"><meta property="og:site_name" content="Cloudflare Docs">' + FEED,
      body: '<nav><ul><li><a href="/workers/">Workers</a></li><li><a href="/pages/">Pages</a></li></ul></nav>' }), ''],
  ['tavallinen sivu tekijällä ja päiväyksellä', 'https://example.com/tietoa/meista', sivu({ head: TEKIJA + FEED }), ''],
  ['WordPress-blogi ilman blogisanaa (heikot merkit)', 'https://maijameikalainen.fi/2026/10/kirjoitus/',
    sivu({ head: '<meta name="generator" content="WordPress 6.6">' + FEED + TEKIJA, body: TAGI + KOMMENTIT, luokka: 'post-template-default single single-post postid-12' }), 'blogi'],
  ['kolme heikkoa merkkiä ei riitä', 'https://example.com/2026/10/kirjoitus/', sivu({ head: FEED + TEKIJA }), ''],
  ['schema.org BlogPosting', 'https://example.com/kirjoitus', sivu({ head: ld({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite' }, { '@type': 'BlogPosting', headline: 'Otsikko' }] }) }), 'blogi'],
  ['Ghostin generator', 'https://example.com/kirjoitus/', sivu({ head: '<meta name="generator" content="Ghost 5.0">' }), 'blogi'],
  ['blogisana osoitteessa', 'https://example.com/blog/kirjoitus', sivu({}), 'blogi'],
  ['blogisana sivuston nimessä', 'https://example.com/kirjoitus', sivu({ head: '<meta property="og:site_name" content="Tusinablogi">' }), 'blogi'],
  ['uutinen ei ole blogi, vaikka merkkejä on', 'https://www.nytimes.com/2026/05/12/world/x.html',
    sivu({ head: ld({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: 'Otsikko' }) + FEED + TEKIJA, body: TAGI + KOMMENTIT, luokka: 'single-post' }), '']
];

(async () => {
  const koodi = ['kirjastot/Readability.js', 'kirjastot/turndown.js', 'kirjastot/turndown-plugin-gfm.js', 'leike.js']
    .map(f => fs.readFileSync(path.join(LISAOSA, f), 'utf8')).join('\n;\n');
  const selain = await chromium.launch();
  const ctx = await selain.newContext();
  const SIVUT = Object.fromEntries(TAPAUKSET.map(t => [t[1], t[2]]));
  await ctx.route(/^https?:/, r => {
    const u = r.request().url().split('#')[0];
    return SIVUT[u] ? r.fulfill({ body: SIVUT[u], contentType: 'text/html; charset=utf-8' }) : r.abort();
  });
  const virheet = [];
  for (const [nimi, url, , odotus] of TAPAUKSET) {
    const s = await ctx.newPage();
    s.on('pageerror', e => virheet.push(nimi + ': ' + e.message));
    await s.goto(url);
    const leike = await s.evaluate(k => (0, eval)(k), koodi);
    const etu = (/^---\n([\s\S]*?)\n---/.exec(leike.koko || '') || [])[1] || '';
    const ty = (/^tyyppi: (.*)$/m.exec(etu) || [])[1] || '';
    tulos('laji: ' + nimi, !!leike.koko && ty === odotus, JSON.stringify(ty) + (leike.koko ? '' : ' (ei leikettä)'));
    await s.close();
  }
  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await selain.close();
  console.log(virheita ? virheita + ' vikaa' : 'Kaikki kunnossa.');
  process.exit(virheita ? 1 : 0);
})();
