// Avoimen Kalevalan laajuusvalinnat Lukimeen-lisäosan ponnahdusikkunassa: tämä runo, koko Kalevala ja juonikaaret
// (Lemminkäinen, Kullervo). Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/kalevala-laajuus-testi.js [välimuisti] [kuvakansio]
// Välimuisti ja vertailuleikkeet kuten lajit-testi.js:ssä (aja ensin hakuteos-pesukone.js --sarja kal).
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const VALI = process.argv[2] || path.join(os.tmpdir(), 'hakuteos-pesukone');
const KUVAT = process.argv[3];
const AK = 'https://editiot.finlit.fi/exist/apps/kalevala/';
const RUNO32 = AK + 'runot/runo_32.xml', KOKO = AK + 'runot.html';
const TYYPIT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }
// Sama nimeäminen kuin hakuteos-pesukone.js:ssä.
function valimuisti(url) {
  const f = path.join(VALI, url.replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_').slice(0, 180) + '.html');
  if (!fs.existsSync(f)) {
    fs.mkdirSync(VALI, { recursive: true });
    const k = cp.execFileSync('curl', ['-sSL', '-A', 'Mozilla/5.0', '-o', f, '-w', '%{http_code}', url]).toString();
    if (k !== '200') { fs.rmSync(f, { force: true }); return null; }
  }
  return fs.readFileSync(f, 'utf8');
}
const vertailu = u => { const f = path.join(VALI, ['kal', ...u.split('/').slice(5)].join('-').replace(/\.html?$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '_') + '.leike.md'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
// Lähde ja leikkuuaika ovat rajauksen tietoja; muu leike on sama.
const runko = s => String(s || '').replace(/^(leikattu|lähde): .*$/gm, '');
const kentta = (md, k) => (new RegExp('^' + k + ': (.*)$', 'm').exec(md || '') || [])[1] || '';

(async () => {
  const lisaosa = fs.mkdtempSync(path.join(os.tmpdir(), 'lisaosa-'));
  fs.cpSync(path.join(JUURI, 'luin/lisaosa'), lisaosa, { recursive: true });
  const man = JSON.parse(fs.readFileSync(path.join(lisaosa, 'manifest.json'), 'utf8'));
  const palvelin = http.createServer((q, r) => {
    const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
    if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYYPIT[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(r);
  }).listen(0);
  await new Promise(r => palvelin.once('listening', r));
  const PAIKALLINEN = 'http://127.0.0.1:' + palvelin.address().port + '/';
  man.host_permissions.push('<all_urls>');
  man.content_scripts[0].matches = [PAIKALLINEN + 'luin/latomo.html*'];
  fs.writeFileSync(path.join(lisaosa, 'manifest.json'), JSON.stringify(man, null, 2));
  const pj = path.join(lisaosa, 'ponnahdus.js');
  fs.writeFileSync(pj, fs.readFileSync(pj, 'utf8').replace('https://ollijuutilainen.github.io/', PAIKALLINEN));
  const profiili = fs.mkdtempSync(path.join(os.tmpdir(), 'lisaosa-profiili-'));
  const ctx = await chromium.launchPersistentContext(profiili, { channel: 'chromium', headless: true,
    args: ['--disable-extensions-except=' + lisaosa, '--load-extension=' + lisaosa] });
  const virheet = [];
  await ctx.route(/^https?:/, r => {
    const u = r.request().url().split('#')[0];
    if (u.startsWith(PAIKALLINEN)) return r.continue();
    if (u.startsWith('https://editiot.finlit.fi/') && /^(document|fetch|xhr)$/.test(r.request().resourceType())) {
      const h = valimuisti(u);
      return h ? r.fulfill({ body: h, contentType: 'text/html; charset=utf-8' }) : r.fulfill({ status: 404, body: '' });
    }
    return r.abort();
  });
  let id = null;
  for (let i = 0; i < 40 && !id; i++) {
    await new Promise(r => setTimeout(r, 250));
    for (const f of ['Secure Preferences', 'Preferences']) {
      try { const s = JSON.parse(fs.readFileSync(path.join(profiili, 'Default', f), 'utf8')).extensions.settings; id = Object.keys(s).find(k => s[k].path === lisaosa) || id; } catch (e) {}
    }
  }
  tulos('lisäosa latautuu', !!id);
  if (!id) process.exit(1);
  const IKKUNA = `chrome-extension://${id}/ponnahdus.html`;

  const sivu = ctx.pages()[0] || await ctx.newPage();
  let ikkuna = null;
  const valmis = () => ikkuna.waitForFunction(() => typeof leike !== 'undefined' && leike && !psKesken && !psAjastin && !psAjo, null, { timeout: 300000 });
  const avaa = async u => {
    await sivu.goto(u);
    if (!ikkuna || ikkuna.isClosed()) { ikkuna = await ctx.newPage(); ikkuna.on('pageerror', e => virheet.push('ikkuna: ' + e.message)); await ikkuna.setViewportSize({ width: 380, height: 900 }); }
    await ikkuna.goto(IKKUNA);
    const tab = await ikkuna.evaluate(async u => (await chrome.tabs.query({ url: u }))[0].id, u.split('#')[0] + '*');
    await ikkuna.goto(IKKUNA + '?valilehti=' + tab);
    await valmis();
  };
  const tila = () => ikkuna.evaluate(() => ({
    otsikko: leike.otsikko, meta: document.querySelector('#meta').textContent, sanoja: leike.kokoSanoja, md: leike.koko,
    nakyy: !document.querySelector('#ps').hidden, kirjatNakyy: !document.querySelector('#ps-kirjat-osa').hidden,
    lajitNakyy: !document.querySelector('#lj').hidden,
    ryhmat: [...document.querySelectorAll('#ps-ryhmat label')].map(l => l.textContent.trim() + (l.querySelector('input').checked ? '*' : '')).join(' | '),
    huomio: document.querySelector('#ps-huomio').textContent, poimi: !document.querySelector('#lukimeen').disabled }));
  const ryhma = async a => { await ikkuna.click(`input[name="ryhma"][value="${a}"]`); await valmis(); };
  const RYHMAT = 'koko Kalevala | Lemminkäinen (runot 11–15 ja 26–30) | Kullervo (runot 31–36)';

  // 1. Runon sivu: tämä runo valittuna, leike sama kuin ilman ikkunan valintoja.
  await avaa(RUNO32);
  let t = await tila();
  const v32 = vertailu(RUNO32);
  tulos('runo 32: ryhmät, tämä runo valittuna, ei kirjanappeja', t.nakyy && !t.kirjatNakyy && t.ryhmat === 'tämä runo (32)* | ' + RYHMAT, t.ryhmat);
  tulos('runo 32: sama leike kuin pesukoneen', v32 && runko(t.md) === runko(v32) && kentta(t.md, 'lähde') === kentta(v32, 'lähde'), t.otsikko + ', ' + t.sanoja + ' sanaa');
  tulos('runo 32: lajivalitsimet yhä näkyvissä', t.lajitNakyy);
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'kal-runo.png'), fullPage: true });

  // 2. Kullervo runon 32 sivulta.
  await ryhma('kullervo');
  t = await tila();
  tulos('Kullervo: kuusi runoa, otsikko ja lähde', t.otsikko === 'Kalevala: Kullervo' && kentta(t.md, 'lähde') === KOKO + '#kullervo' && kentta(t.md, 'teos') === 'Kalevala' &&
    /^tämä runo \(32\) \| koko Kalevala \| Lemminkäinen \(runot 11–15 ja 26–30\) \| Kullervo \(runot 31–36\)\*$/.test(t.ryhmat), t.otsikko + ' / ' + kentta(t.md, 'lähde') + ' / ' + t.ryhmat);
  const kul = t;

  // 3. Lemminkäinen.
  await ryhma('lemminkainen');
  t = await tila();
  tulos('Lemminkäinen: otsikko ja lähde', t.otsikko === 'Kalevala: Lemminkäinen' && kentta(t.md, 'lähde') === KOKO + '#lemminkainen', t.otsikko + ' / ' + t.sanoja + ' sanaa');
  const lem = t;

  // 4. Koko Kalevala runon sivulta: sama kuin runoluettelon leike lähdettä myöten.
  await ryhma('koko');
  t = await tila();
  const vk = vertailu(KOKO);
  tulos('koko Kalevala runon sivulta: sama kuin pesukoneen runoluettelon leike', vk && runko(t.md) === runko(vk) && kentta(t.md, 'lähde') === KOKO && t.otsikko === 'Kalevala', t.otsikko + ', ' + t.sanoja + ' sanaa');
  const koko = t;
  await ryhma('luku');
  t = await tila();
  tulos('takaisin tähän runoon: sama kuin alussa', v32 && runko(t.md) === runko(v32) && /^tämä runo \(32\)\*/.test(t.ryhmat), t.ryhmat);

  // 5. Runoluettelo: koko Kalevala valittuna; Kullervo sieltä on sama kuin runon sivulta.
  await avaa(KOKO);
  t = await tila();
  tulos('runoluettelo: koko Kalevala valittuna, ei tämä runo', t.ryhmat === RYHMAT.replace('koko Kalevala', 'koko Kalevala*'), t.ryhmat);
  tulos('runoluettelo: sama leike kuin pesukoneen', vk && runko(t.md) === runko(vk) && kentta(t.md, 'lähde') === KOKO, t.sanoja + ' sanaa');
  await ryhma('kullervo');
  t = await tila();
  tulos('runoluettelo › Kullervo: sama kuin runon sivulta', runko(t.md) === runko(kul.md) && kentta(t.md, 'lähde') === KOKO + '#kullervo', t.sanoja + ' sanaa');

  // 6. Kaaren osoite (#kullervo) ilman ikkunan valintoja: sama kaari, ryhmä valittuna.
  await avaa(KOKO + '#kullervo');
  t = await tila();
  tulos('osoite runot.html#kullervo: Kullervo valittuna', runko(t.md) === runko(kul.md) && /Kullervo \(runot 31–36\)\*/.test(t.ryhmat), t.ryhmat);

  // Runojen määrät lukuotsikoista: runot ja Kommentaarit-luku.
  const h2 = md => (md.match(/^## .*/gm) || []);
  tulos('runomäärät: Kullervo 6, Lemminkäinen 10, koko 50 (ja Kommentaarit)',
    [kul, lem, koko].map(x => h2(x.md).length).join() === '7,11,51' && [kul, lem, koko].every(x => h2(x.md).pop() === '## Kommentaarit'),
    [kul, lem, koko].map(x => h2(x.md).length + ' ##, ' + x.sanoja + ' sanaa').join(' / '));
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'kal-kullervo.png'), fullPage: true });

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await ctx.close(); palvelin.close();
  console.log(virheita ? virheita + ' vikaa' : 'kaikki kunnossa');
  process.exit(virheita ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
