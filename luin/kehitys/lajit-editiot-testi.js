// Alaviitteiden lajit Lukimeen-lisäosan ponnahdusikkunassa: Ludvig Holbergs Skrifter, Bokselskap.no ja Henrik Ibsens skrifter
// (koneisto lajeittain; Avoin Kalevala on lajit-testi.js:ssä). Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/lajit-editiot-testi.js [--vali kansio] [--vertaa kansio] [--sarja hb,bs,ib] [--kuvat kansio]
// Välimuisti on hakuteospesukoneen (oletus tmp/hakuteos-pesukone): sivut ja palat tarjotaan sieltä (puuttuvat haetaan curlilla).
// Vertailuleikkeet (kaikki lajit mukana) ovat pesukoneen tuloksia (oletus välimuistin kansio), joten aja ensin
//   node luin/kehitys/hakuteos-pesukone.js --sarja hb (bs, ib)
// Lisäosa kopioidaan väliaikaiskansioon ja sen manifestiin lisätään <all_urls> kuten lajit-testi.js:ssä.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const arg = (n, o) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : o; };
const VALI = arg('vali', path.join(os.tmpdir(), 'hakuteos-pesukone'));
const VERT = arg('vertaa', VALI);
const SARJAT = arg('sarja', 'hb,bs,ib').split(',');
const KUVAT = arg('kuvat');
const HB = 'https://holbergsskrifter.no/holberg-public/view?docId=', BS = 'https://www.bokselskap.no/boker/', IB = 'https://www.ibsen.uio.no/';
const TYYPIT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
// Sivut: vertailuleikkeen nimi pesukoneen tuloksissa ja odotetut rivit (nimet ilman määriä).
const SIVUT = [
  { sarja: 'hb', nimi: 'Jeppe', u: HB + 'skuespill%2FJeppe%2FJeppe.page;toc.depth=1;brand=;chunk.id=act1', vert: 'hb-Jeppe' },
  { sarja: 'hb', nimi: 'Epistler I', u: HB + 'epistler%2FEpTom1.page;toc.depth=1;brand=;chunk.id=start', vert: 'hb-EpTom1' },
  { sarja: 'bs', nimi: 'Haugtussa', u: BS + 'haugtussa/heime', vert: 'bs-haugtussa-heime' },
  { sarja: 'bs', nimi: 'Peder Paars (Bokselskap)', u: BS + 'pederpaars/tittelside', vert: 'bs-pederpaars-tittelside' },
  { sarja: 'bs', nimi: 'Collettin kirje', u: BS + 'collettbrev1864_68/1desember1864la', vert: 'bs-collettbrev1864_68-1desember1864la' },
  { sarja: 'ib', nimi: 'Et dukkehjem', u: IB + 'DRVIT_Du%7CDuht.html', vert: 'ib-DRVIT_Du_Duht' }
].filter(s => SARJAT.includes(s.sarja));

let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }
// Sama nimeäminen ja haku kuin hakuteos-pesukone.js:ssä.
function valimuisti(url) {
  const f = path.join(VALI, url.replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_').slice(0, 180) + '.html');
  if (!fs.existsSync(f)) {
    fs.mkdirSync(VALI, { recursive: true });
    const k = cp.execFileSync('curl', ['-sSLg', '-A', 'Mozilla/5.0', '-o', f, '-w', '%{http_code}', url]).toString();
    if (k !== '200') { fs.rmSync(f, { force: true }); return null; }
  }
  return fs.readFileSync(f, 'utf8');
}
const vertailu = n => { const f = path.join(VERT, n + '.leike.md'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
const ilmanPaivaa = s => String(s || '').replace(/^leikattu: .*$/m, '');
const maaritelmat = md => (md.match(/^\[\^[^\]]+\]: .*/gm) || []);
// Määritelmien sisältö ilman tunnusta (numerointi muuttuu, kun lajeja jää pois).
// Holbergin alaviitteen sisäinen koneisto on sen lopussa hakasulkeissa ja lähtee oman lajinsa mukana, joten se ei kuulu vertailuun.
const sisallot = md => maaritelmat(md).map(m => m.replace(/^\[\^[^\]]+\]: /, '').replace(/ \[\*[^\]]*\* – [^\]]*\]/g, ''));
const osajoukko = (a, b) => { const m = new Map(); b.forEach(x => m.set(x, (m.get(x) || 0) + 1)); return a.every(x => { const n = m.get(x) || 0; m.set(x, n - 1); return n > 0; }); };
// Teksti ilman alaviitteitä: merkit ja määritelmät pois (säkeen alun merkin perässä on välilyönti, ja merkin poisto jättää
// sanojen väliin kaksi välilyöntiä tai rivin loppuun sitovan välilyönnin).
const runko = md => ilmanPaivaa(md).replace(/^\[\^[^\]]+\]: .*(\n {4}.*)*\n?/gm, '').replace(/^\[\^[^\]]+\] /gm, '').replace(/\[\^[^\]]+\]/g, '')
  .replace(/(\S) {2,}/g, '$1 ').replace(/[ \u00a0]+$/gm, '').replace(/\n{3,}/g, '\n\n');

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
  const virheet = [], haut = [];
  await ctx.route(/^https?:/, r => {
    const u = r.request().url().split('#')[0];
    if (u.startsWith(PAIKALLINEN)) return r.continue();
    // Sivun omat skriptit estetään kuten pesukoneessa (Bokselskapin skripti poistaisi koneiston).
    if (/^https:\/\/(holbergsskrifter\.no|www\.bokselskap\.no|www\.ibsen\.uio\.no)\//.test(u) && /^(document|fetch|xhr)$/.test(r.request().resourceType())) {
      if (r.request().resourceType() !== 'document') haut.push(u);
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
  const valmis = () => ikkuna.waitForFunction(() => typeof leike !== 'undefined' && leike && !psKesken && !psAjastin && !psAjo, null, { timeout: 600000 });
  const avaa = async u => {
    await sivu.goto(u);
    if (!ikkuna || ikkuna.isClosed()) {
      ikkuna = await ctx.newPage(); ikkuna.on('pageerror', e => virheet.push('ikkuna: ' + e.message));
      await ikkuna.setViewportSize({ width: 380, height: 900 });
    }
    await ikkuna.goto(IKKUNA);
    const tab = await ikkuna.evaluate(async u => (await chrome.tabs.query({ url: u }))[0].id, u);
    await ikkuna.goto(IKKUNA + '?valilehti=' + tab);
    await valmis();
  };
  const tila = () => ikkuna.evaluate(() => ({
    meta: document.querySelector('#meta').textContent, sanoja: leike.kokoSanoja, md: leike.koko,
    nakyy: !document.querySelector('#lj').hidden,
    // Rivit: nimi, määrä ja valinta (*).
    rivit: [...document.querySelectorAll('#lj-lista label')].map(l => l.textContent.replace(/\s+/g, ' ').trim() + (l.querySelector('input').checked ? '*' : '')),
    lista: leike.lajit ? leike.lajit.lista : [], tunnus: leike.lajit ? leike.lajit.tunnus : '',
    pois: leike.lajit ? leike.lajit.pois.join() : '', poimi: !document.querySelector('#lukimeen').disabled, tila: document.querySelector('#tila').textContent }));
  const klikkaa = async nimi => {
    const i = await ikkuna.evaluate(n => [...document.querySelectorAll('#lj-lista label')].findIndex(l => l.lastElementChild.firstChild.textContent.trim() === n), nimi);
    if (i < 0) throw new Error('ei riviä ' + nimi);
    await ikkuna.locator('#lj-lista label').nth(i).click();
  };
  const nimet = rivit => rivit.map(r => r.replace(/ [\d  ]+(\*?)$/, '$1')).join(' | ');
  const mittaukset = [];

  for (const s of SIVUT) {
    // 1. Kaikki lajit mukana: valitsimet ja sama leike kuin pesukoneen.
    let alku = Date.now();
    await avaa(s.u);
    let t = await tila();
    const aika = Date.now() - alku, v = vertailu(s.vert), md0 = t.md, m0 = sisallot(md0), oletus = t;
    tulos(`${s.nimi}: valitsimet`, t.nakyy && t.lista.length > 0 && t.rivit.every(r => r.endsWith('*')) && (t.lista.length > 1) === /^kaikki\*/.test(t.rivit[0] || ''),
      t.rivit.join(' | '));
    tulos(`${s.nimi}: oletus sama kuin pesukoneen`, !!v && ilmanPaivaa(md0) === ilmanPaivaa(v), v ? t.sanoja + ' sanaa, ' + m0.length + ' alaviitettä, ' + aika + ' ms' : 'ei vertailuleikettä ' + s.vert);
    const mitta = { sivu: s.nimi, sanoja: t.sanoja, alaviitteita: m0.length, lajit: [] };
    mittaukset.push(mitta);
    if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'lj-' + s.vert + '.png'), fullPage: true });
    const haut0 = haut.length;

    // 2. Kukin laji pois ja takaisin: vain sen alaviitteet lähtevät, ja takaisin otettuna leike on sama.
    for (const x of oletus.lista) {
      alku = Date.now();
      await klikkaa(x.nimi); await valmis();
      t = await tila();
      const ms = Date.now() - alku, m = sisallot(t.md), vah = m0.length - m.length;
      mitta.lajit.push({ laji: x.nimi, maara: x.maara, alaviitteita: m.length, sanoja: t.sanoja, ms });
      tulos(`${s.nimi}: ${x.nimi} pois`, t.pois === x.avain && vah > 0 && osajoukko(m, m0),
        `${m.length} alaviitettä (${vah} vähemmän, lajissa ${x.maara}), ${t.sanoja} sanaa, ${ms} ms`);
      if (s.vert === 'hb-EpTom1' && x.avain === 'tekstikritiikki') tulos(`${s.nimi}: Holbergin alaviitteen sisäinen tekstikritiikki lähtee lajinsa mukana`,
        /\]: Nogen Tid, efter at .* u-bekiendte\.$/m.test(t.md) && /u-bekiendte\. \[\*u-bekiendte\* – u-bekieudte A\]$/m.test(md0));
      tulos(`${s.nimi}: ${x.nimi} pois: muut valittuina`, t.rivit.filter(r => !/^kaikki/.test(r)).every(r => r.endsWith('*') === !r.startsWith(x.nimi + ' ')), nimet(t.rivit));
      await klikkaa(x.nimi); await valmis();
      t = await tila();
      tulos(`${s.nimi}: ${x.nimi} takaisin: sama kuin oletus`, ilmanPaivaa(t.md) === ilmanPaivaa(md0) && t.pois === '');
    }

    // 3. Kaikki pois: teksti ilman alaviitteitä; teksti muuten sama kuin oletuksessa (merkit ja määritelmät pois).
    await klikkaa(oletus.lista.length > 1 ? 'kaikki' : oletus.lista[0].nimi); await valmis();
    t = await tila();
    const eroRiveja = (() => { const a = runko(md0).split('\n'), b = runko(t.md).split('\n'), sa = new Set(a), sb = new Set(b); return a.filter(r => !sb.has(r)).length + b.filter(r => !sa.has(r)).length; })();
    tulos(`${s.nimi}: kaikki pois: ei alaviitteitä`, !maaritelmat(t.md).length && !/\[\^/.test(t.md) && t.poimi && t.tila === '' && t.rivit.every(r => !r.endsWith('*')),
      t.sanoja + ' sanaa (' + Math.round(100 * t.sanoja / oletus.sanoja) + ' %)');
    tulos(`${s.nimi}: kaikki pois: leipäteksti ennallaan`, eroRiveja === 0, eroRiveja + ' riviä eroaa');
    mitta.ilman = { sanoja: t.sanoja, eroRiveja };
    if (KUVAT) fs.writeFileSync(path.join(KUVAT, 'lj-' + s.vert + '-ilman.leike.md'), t.md);
    tulos(`${s.nimi}: valinnan muutos ei hae uudelleen`, haut.length === haut0, (haut.length - haut0) + ' hakua');

    // 4. Valinta muistetaan: uusi avaus alkaa siitä (sivun muisti tyhjenee latauksessa).
    await avaa(s.u);
    t = await tila();
    tulos(`${s.nimi}: valinta muistetaan`, t.pois === oletus.lista.map(x => x.avain).join() && !maaritelmat(t.md).length, t.pois);
    await klikkaa(oletus.lista.length > 1 ? 'kaikki' : oletus.lista[0].nimi); await valmis();
    t = await tila();
    tulos(`${s.nimi}: kaikki takaisin: sama kuin oletus`, ilmanPaivaa(t.md) === ilmanPaivaa(md0) && t.pois === '');
  }

  // 5. Ibsen: pois jätettyä lajia ei haeta.
  const du = SIVUT.find(s => s.vert === 'ib-DRVIT_Du_Duht');
  if (du) {
    await avaa(du.u);
    await klikkaa('kommentit'); await valmis();
    const h0 = haut.length;
    await avaa(du.u);
    const t = await tila(), uudet = haut.slice(h0);
    tulos('Ibsen: kommentit pois: vain tekstikritiikki haetaan', t.pois === 'kommentti' && !uudet.some(u => /KOMM/.test(u)) && uudet.filter(u => /NOTE/.test(u)).length === t.lista.find(x => x.avain === 'tekstikritiikki').maara,
      uudet.length + ' hakua, ' + maaritelmat(t.md).length + ' alaviitettä');
    await klikkaa('kommentit'); await valmis();
  }

  // 6. Valinta on sovitekohtainen: Holbergin valinta ei koske Bokselskapia.
  const jeppe = SIVUT.find(s => s.vert === 'hb-Jeppe'), heime = SIVUT.find(s => s.vert === 'bs-haugtussa-heime');
  if (jeppe && heime) {
    await avaa(jeppe.u);
    await klikkaa('kommentit'); await valmis();
    await avaa(heime.u);
    const t = await tila();
    tulos('valinta sovitteen tunnuksen alla', t.tunnus === 'bokselskap' && t.pois === '' && t.rivit.every(r => r.endsWith('*')), nimet(t.rivit));
    const kv = await ikkuna.evaluate(() => chrome.storage.local.get('lajit'));
    tulos('muisti: holberg pois kommentit', JSON.stringify(kv.lajit.holberg) === '["kommentti"]', JSON.stringify(kv.lajit));
    await avaa(jeppe.u);
    await klikkaa('kommentit'); await valmis();
  }

  console.log('MITTAUKSET ' + JSON.stringify(mittaukset));
  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await ctx.close(); palvelin.close();
  console.log(virheita ? virheita + ' vikaa' : 'kaikki kunnossa');
  process.exit(virheita ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
