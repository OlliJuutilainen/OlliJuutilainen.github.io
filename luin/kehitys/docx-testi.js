// Latomon Word-muuntimen (luin/docx/docx.js) selaintesti. Ajo repon juuressa:
//   python3 luin/kehitys/docx-aineisto.py          (kirjoittaa testitiedostot luin/kehitys/docx/*.docx)
//   NODE_PATH=$(npm root -g) node luin/kehitys/docx-testi.js [--kirjoita] [muu.docx …]
// Synteettiset tiedostot valitaan Latomon tiedostokenttään, ja Markdownia verrataan odotettuun (docx/*.md; --kirjoita
// päivittää ne). Lisäksi: muunnin ladataan vasta Word-tiedostosta, jäsennin ei huomauta mistään, kansilehden tiedot ovat
// otsikkolohkossa, alaviite liittyy viittaukseensa, tiedosto korvaa kentän tekstin kuten .md-tiedosto, ja .doc ja
// rikkinäinen tiedosto saavat ilmoituksen kenttään koskematta. Muut tiedostopolut (oikeat asiakirjat, joita ei pidetä repossa) ajetaan
// vertailutta: tulostetaan otsikot, huomautukset ja ehdotukset.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const AINEISTO = path.join(__dirname, 'docx');
const KIRJOITA = process.argv.includes('--kirjoita');
const MUUT = process.argv.slice(2).filter(a => a !== '--kirjoita');
const TYYPIT = { '.html': 'text/html', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2' };
const haetut = [];
const palvelin = http.createServer((q, r) => {
  haetut.push(q.url);
  const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
  if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYYPIT[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(r);
});

let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }

async function valitse(sivu, tiedosto) {
  await sivu.setInputFiles('#tiedosto', tiedosto);
  await sivu.waitForFunction(() => !/^Muunnetaan /.test(document.querySelector('#tiedostonimi').textContent) &&
    document.querySelector('#tiedostonimi').textContent, null, { timeout: 30000 });
  return sivu.evaluate(() => {
    const md = document.querySelector('#md').value, P = LuinMD.parse(md);
    const d = new DOMParser().parseFromString(P.html, 'text/html');
    return {
      md, ilmoitus: document.querySelector('#tiedostonimi').textContent,
      otsikot: P.toc.map(t => '#'.repeat(t.lvl + 1) + ' ' + t.text),
      varoitukset: P.warnings.map(w => w.ln + ': ' + w.msg),
      tiedot: Array.from(d.querySelectorAll('header .meta')).map(p => { p.querySelectorAll('br').forEach(b => b.replaceWith(' / ')); return p.textContent; }),
      viitteet: Array.from(d.querySelectorAll('.fnref')).map(l => l.textContent + ':' + (l.parentNode.querySelector('.sidenote') || {}).textContent),
    };
  });
}

(async () => {
  await new Promise(ok => palvelin.listen(0, ok));
  const selain = await chromium.launch();
  const sivu = await selain.newPage();
  const sivuvirheet = [];
  sivu.on('pageerror', e => sivuvirheet.push(e.message));
  await sivu.goto('http://localhost:' + palvelin.address().port + '/luin/latomo.html');
  await sivu.waitForTimeout(300);
  tulos('muunnin ei lataudu ilman Word-tiedostoa', !haetut.some(u => /\/docx\//.test(u)) &&
    await sivu.evaluate(() => !window.LuinDocx && !window.mammoth), haetut.filter(u => /docx/.test(u)).join(', '));

  // Kentässä oleva teksti korvautuu (vertailu alla).
  await sivu.fill('#md', '# Vanha teksti\n\nKappale.\n');
  for (const nimi of ['tyylit', 'kasin']) {
    const r = await valitse(sivu, path.join(AINEISTO, nimi + '.docx'));
    const odotettuPolku = path.join(AINEISTO, nimi + '.md');
    if (KIRJOITA) fs.writeFileSync(odotettuPolku, r.md);
    const odotettu = fs.readFileSync(odotettuPolku, 'utf8');
    const a = odotettu.split('\n'), b = r.md.split('\n');
    const eri = a.map((l, i) => l === b[i] ? null : (i + 1) + ': ' + JSON.stringify(l) + ' ≠ ' + JSON.stringify(b[i])).filter(Boolean);
    if (b.length !== a.length) eri.push('rivejä ' + b.length + ', odotettiin ' + a.length);
    tulos(nimi + ': Markdown kuten odotettu', !eri.length, eri.length + ' eroa' + (eri.length ? ': ' + eri.slice(0, 4).join(' | ') : ''));
    tulos(nimi + ': jäsennin ei huomauta', !r.varoitukset.length, r.varoitukset.join(' | '));
    tulos(nimi + ': tiedostonimi näkyy', r.ilmoitus === nimi + '.docx', r.ilmoitus);
    if (nimi === 'tyylit') {
      tulos('tyylit: kansilehden tiedot otsikkolohkossa', JSON.stringify(r.tiedot) === JSON.stringify([
        'Uskonnonfilosofian koulutusohjelma / Kandidaatintutkielma', 'Laatija: Maija Meikäläinen',
        'Ohjaaja: Professori Matti Mallikas', '1.6.2026']), JSON.stringify(r.tiedot));
      tulos('tyylit: alaviite viittauksessaan', JSON.stringify(r.viitteet) === JSON.stringify(['1:1Vrt. Korsgaard 2018.']), JSON.stringify(r.viitteet));
      tulos('tyylit: otsikot ja numerot', r.otsikot.join(' | ') === '## 1. Johdanto | ### 1.1 Taustaa | ### 1.2 Työvaiheet | ## Lähteet', r.otsikot.join(' | '));
    } else {
      tulos('kasin: otsikkotasot', r.otsikot.join(' | ') ===
        '## Palautus | ## Muotoseikat | ### Pituus | ### Lähteet | ## 1. Arviointi | ### Kysymys | ## 2. Arvosanat', r.otsikot.join(' | '));
    }
  }
  tulos('muunnin latautui kerran', haetut.filter(u => /docx\/docx\.js/.test(u)).length === 1 &&
    haetut.filter(u => /mammoth/.test(u)).length === 1, haetut.filter(u => /docx|mammoth|turndown/.test(u)).join(', '));

  // .doc ja rikkinäinen .docx: ilmoitus, teksti ennallaan.
  const ennen = await sivu.evaluate(() => document.querySelector('#md').value);
  let r = await valitse(sivu, { name: 'vanha.doc', mimeType: 'application/msword', buffer: Buffer.from('\xd0\xcf\x11\xe0', 'binary') });
  tulos('.doc saa ilmoituksen', /vanhaa \.doc-muotoa ei voi lukea/.test(r.ilmoitus) && r.md === ennen, r.ilmoitus);
  r = await valitse(sivu, { name: 'rikki.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('ei zip') });
  tulos('rikkinäinen .docx saa ilmoituksen', /^rikki\.docx: ei onnistunut \(/.test(r.ilmoitus) && r.md === ennen, r.ilmoitus);

  for (const f of MUUT) {
    r = await valitse(sivu, f);
    const ehdotukset = await sivu.evaluate(() => Array.from(document.querySelectorAll('#ehdotukset p, .ehdotus p')).map(p => p.textContent));
    console.log('\n== ' + f + ' (' + r.md.split('\n').length + ' riviä)\n' + r.otsikot.join('\n') +
      '\nTietorivit: ' + JSON.stringify(r.tiedot) + '\nAlaviitteitä: ' + r.viitteet.length +
      '\nHuomautukset: ' + JSON.stringify(r.varoitukset) + '\nEhdotukset: ' + JSON.stringify(ehdotukset));
  }

  tulos('ei sivuvirheitä', !sivuvirheet.length, sivuvirheet.join(' | '));
  await selain.close(); palvelin.close();
  console.log(virheita ? '\n' + virheita + ' vikaa' : '\nKaikki kunnossa');
  process.exit(virheita ? 1 : 0);
})();
