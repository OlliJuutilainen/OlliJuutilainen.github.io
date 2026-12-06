// Alaviitteiden lajit Lukimeen-lisäosan ponnahdusikkunassa (Avoin Kalevala): Lönnrotin alaviitteet, sananselitykset,
// kommentaarit alalajeittain ja käsikirjoituserot. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/lajit-testi.js [välimuisti] [kuvakansio]
// Välimuisti on hakuteospesukoneen (oletus tmp/hakuteos-pesukone): sivut ja asiakirjojen XML:t tarjotaan sieltä (puuttuvat
// haetaan curlilla). Vertailuleikkeet (kaikki lajit mukana) ovat pesukoneen tuloksia samassa kansiossa, joten aja ensin
//   node luin/kehitys/hakuteos-pesukone.js --sarja kal
// Lisäosa kopioidaan väliaikaiskansioon ja sen manifestiin lisätään <all_urls> (ikkuna on testissä välilehti, jolloin
// activeTab ei myönny), Latomo ja Luin tulevat paikalliselta palvelimelta.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const VALI = process.argv[2] || path.join(os.tmpdir(), 'hakuteos-pesukone');
const KUVAT = process.argv[3];
const AK = 'https://editiot.finlit.fi/exist/apps/';
const RUNO1 = AK + 'kalevala/runot/runo_01.xml', RUNO32 = AK + 'kalevala/runot/runo_32.xml', KOKO = AK + 'kalevala/runot.html';
const ESIPUHE = AK + 'kalevala/esipuheet/esipuhe.xml', KANTELETAR = AK + 'kanteletar/Kanteletar_1840_osa1.xml';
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
const ilmanPaivaa = s => String(s || '').replace(/^leikattu: .*$/m, '');
const maaritelmat = md => (md.match(/^\[\^[^\]]+\]: .*/gm) || []);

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
  const virheet = [], xmlHaut = [];
  await ctx.route(/^https?:/, r => {
    const u = r.request().url().split('#')[0];
    if (u.startsWith(PAIKALLINEN)) return r.continue();
    // Sivun omat skriptit estetään kuten pesukoneessa: leikkuri lukee asiakirjan rajapinnasta.
    if (u.startsWith('https://editiot.finlit.fi/') && /^(document|fetch|xhr)$/.test(r.request().resourceType())) {
      if (/\/api\/document\//.test(u)) xmlHaut.push(u);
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
    meta: document.querySelector('#meta').textContent, sanoja: leike.kokoSanoja, viitteita: leike.kokoViitteita, md: leike.koko,
    nakyy: !document.querySelector('#lj').hidden, psNakyy: !document.querySelector('#ps').hidden,
    // Rivit: nimi, määrä ja valinta (*), sisennetty alalaji alkaa >:lla.
    rivit: [...document.querySelectorAll('#lj-lista label')].map(l => (l.classList.contains('lj-sis') ? '>' : '') + l.textContent.replace(/\s+/g, ' ').trim() + (l.querySelector('input').checked ? '*' : '')),
    pois: leike.lajit ? leike.lajit.pois.join() : '', poimi: !document.querySelector('#lukimeen').disabled, tila: document.querySelector('#tila').textContent }));
  const klikkaa = async nimi => {
    const i = await ikkuna.evaluate(n => [...document.querySelectorAll('#lj-lista label')].findIndex(l => l.lastElementChild.firstChild.textContent.trim() === n), nimi);
    if (i < 0) throw new Error('ei riviä ' + nimi);
    await ikkuna.locator('#lj-lista label').nth(i).click();
  };
  const nimet = rivit => rivit.map(r => r.replace(/ [\d  ]+(\*?)$/, '$1')).join(' | ');

  // 1. Runo 1: kaikki lajit mukana, leike sama kuin pesukoneen.
  await avaa(RUNO1);
  let t = await tila();
  const v1 = vertailu(RUNO1), kaikki1 = t;
  tulos('valitsimet näkyvät runon sivulla (laajuusvalinnat myös)', t.nakyy && t.psNakyy && nimet(t.rivit) === 'kaikki* | Lönnrotin alaviitteet* | sananselitykset* | kommentaarit* | >folkloristiikka* | >kulttuurihistoria* | >kirjallisuus* | painetun Kalevalan ja käsikirjoituksen erot*',
    nimet(t.rivit));
  tulos('määrät nimien perässä', t.rivit.filter(r => / \d[\d  ]*\*?$/.test(r)).length === 6, t.rivit.join(' | '));
  tulos('oletus: sama leike kuin pesukoneen', v1 && ilmanPaivaa(t.md) === ilmanPaivaa(v1), t.sanoja + ' sanaa, ' + maaritelmat(t.md).length + ' alaviitettä');
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'lj-oletus.png'), fullPage: true });
  const md1 = t.md;

  // 2. Sananselitykset pois: muut lajit ennallaan.
  await klikkaa('sananselitykset'); await valmis();
  t = await tila();
  const m2 = maaritelmat(t.md);
  tulos('sananselitykset pois: ei selityksiä', !/esittää virttä eli vanhaa runoa/.test(t.md) && /esittää virttä eli vanhaa runoa/.test(md1) && t.pois === 'selitys', t.pois);
  tulos('sananselitykset pois: Lönnrot, kommentaarit ja erot jäävät', /Lönnrot: konstisanoja/.test(t.md) && /^## Kommentaarit$/m.test(t.md) && /\*folkloristiikka\* · /.test(t.md) && /Käsikirjoituksessa: /.test(t.md),
    m2.length + ' alaviitettä (ennen ' + maaritelmat(md1).length + ')');
  tulos('sananselitykset pois: valinnat', nimet(t.rivit).startsWith('kaikki | Lönnrotin alaviitteet* | sananselitykset | kommentaarit*'), nimet(t.rivit));
  tulos('määrät pysyvät valinnasta riippumatta', t.rivit.map(r => r.replace(/\*$/, '')).join() === kaikki1.rivit.map(r => r.replace(/\*$/, '')).join());
  const selityksia = +kaikki1.rivit.find(r => /^sananselitykset /.test(r)).replace(/\D/g, '');
  tulos('alaviitteitä vähemmän selitysten verran', maaritelmat(md1).length - m2.length === selityksia, (maaritelmat(md1).length - m2.length) + ' / ' + selityksia);

  // 3. Kommentaarit (ryhmä) pois: ei lukua eikä lajiviitteitä, alalajit pois.
  await klikkaa('kommentaarit'); await valmis();
  t = await tila();
  tulos('kommentaarit pois: ei Kommentaarit-lukua', !/^## Kommentaarit$/m.test(t.md) && !/\*(folkloristiikka|kulttuurihistoria|kirjallisuus)\* · /.test(t.md) && !/\]\[\]$/m.test(t.md), t.pois);
  tulos('kommentaarit pois: ryhmä ja alalajit valitsematta', /kommentaarit \| >folkloristiikka \| >kulttuurihistoria \| >kirjallisuus \|/.test(nimet(t.rivit)), nimet(t.rivit));
  tulos('kommentaarit pois: otsikossa vain käsikirjoitusero', /^# Kalevalan ensimmäinen runo\[\^viite-ak1\]$/m.test(t.md) && /^\[\^viite-ak1\]: Käsikirjoituksessa otsikon alla/m.test(t.md), (t.md.match(/^# .*/m) || [''])[0]);

  // 4. Erot pois: ei Käsikirjoituksessa-huomautuksia, ei myöskään Lönnrotin alaviitteen hakasulkeissa.
  await klikkaa('painetun Kalevalan ja käsikirjoituksen erot'); await valmis();
  t = await tila();
  tulos('erot pois: ei käsikirjoituseroja', !/Käsikirjoituksessa/.test(t.md) && /^\[\^[^\]]+\]: Lönnrot: käydessäni\.$/m.test(t.md), t.pois);
  tulos('erot pois: vain Lönnrotin alaviitteet', maaritelmat(t.md).every(m => /\]: Lönnrot: /.test(m)) && maaritelmat(t.md).length === +kaikki1.rivit.find(r => /^Lönnrotin /.test(r)).replace(/\D/g, ''),
    maaritelmat(t.md).length + ' alaviitettä');
  tulos('otsikko ilman merkkejä', /^# Kalevalan ensimmäinen runo$/m.test(t.md));

  // 5. Lönnrot pois: teksti ilman alaviitteitä, poiminta käy.
  await klikkaa('Lönnrotin alaviitteet'); await valmis();
  t = await tila();
  tulos('kaikki pois: ei alaviitteitä', !maaritelmat(t.md).length && !/\[\^/.test(t.md) && !/alaviit/.test(t.meta) && t.poimi && t.tila === '', t.meta);
  tulos('kaikki pois: säkeet ja säenumerot ennallaan', /^<sup>10<\/sup> Hampahilleni hajoovat\.$/m.test(t.md) && /^Mieleni minun tekevi,\\$/m.test(t.md));
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'lj-ei-mitaan.png'), fullPage: true });

  // 6. Kaikki: takaisin oletukseen. Uudelleen: kaikki pois.
  await klikkaa('kaikki'); await valmis();
  t = await tila();
  tulos('kaikki tyhjästä: sama kuin oletus', ilmanPaivaa(t.md) === ilmanPaivaa(md1) && t.rivit.every(r => r.endsWith('*')), t.pois);
  await klikkaa('kaikki'); await valmis();
  t = await tila();
  tulos('kaikki kaikkien ollessa valittuina: kaikki pois', !maaritelmat(t.md).length && t.rivit.every(r => !r.endsWith('*')), nimet(t.rivit));

  // 7. Vain kirjallisuus: Kommentaarit-luvussa vain kirjallisuuden kommentaari, ryhmä osittain valittu (ei salmiakkia).
  await klikkaa('kirjallisuus'); await valmis();
  t = await tila();
  const luku = (t.md.split(/^## Kommentaarit$/m)[1] || '');
  tulos('vain kirjallisuus', maaritelmat(t.md).length === 1 && /\*kirjallisuus\* · /.test(t.md) && /^\*Kirjallisuus\.\*/m.test(luku) && !/\*(Folkloristiikka|Kulttuurihistoria)\.\*/.test(luku),
    maaritelmat(t.md).join(' | '));
  tulos('vain kirjallisuus: ryhmä valitsematta, alalaji valittu', /kommentaarit \| >folkloristiikka \| >kulttuurihistoria \| >kirjallisuus\* \|/.test(nimet(t.rivit)), nimet(t.rivit));
  // Ryhmä osittaisesta: kaikki alalajit mukaan.
  await klikkaa('kommentaarit'); await valmis();
  t = await tila();
  tulos('ryhmä osittaisesta: kaikki kommentaarit', /kommentaarit\* \| >folkloristiikka\* \| >kulttuurihistoria\* \| >kirjallisuus\* \|/.test(nimet(t.rivit)) && /\*folkloristiikka\* · /.test(t.md), nimet(t.rivit));
  const haut = new Set(xmlHaut);
  tulos('asiakirja haetaan kerran', xmlHaut.length === haut.size, xmlHaut.length + ' hakua, ' + haut.size + ' eri');

  // 8. Valinta muistetaan (myös toisessa runossa), uusi avaus alkaa siitä.
  await avaa(RUNO1);
  t = await tila();
  tulos('valinta muistetaan', /^kaikki \| Lönnrotin alaviitteet \| sananselitykset \| kommentaarit\* /.test(nimet(t.rivit)) && t.pois === 'lonnrot,selitys,ero', nimet(t.rivit));
  await avaa(RUNO32);
  t = await tila();
  tulos('valinta muistetaan toisessa runossa', t.pois === 'lonnrot,selitys,ero' && maaritelmat(t.md).every(m => /\]: \*(folkloristiikka|kulttuurihistoria|kirjallisuus)\* · /.test(m)) && maaritelmat(t.md).length > 0,
    maaritelmat(t.md).length + ' alaviitettä');

  // 9. Esipuhe: ei Lönnrotin alaviitteitä eikä alalajeja; kommentaarit yhtenä lajina.
  await klikkaa('kaikki'); await valmis();
  await avaa(ESIPUHE);
  t = await tila();
  tulos('esipuhe: lajit', nimet(t.rivit) === 'kaikki* | sananselitykset* | kommentaarit* | painetun Kalevalan ja käsikirjoituksen erot*' && ilmanPaivaa(t.md) === ilmanPaivaa(vertailu(ESIPUHE)), nimet(t.rivit));

  // 10. Kanteletar: ei valitsimia, leike ennallaan.
  await avaa(KANTELETAR);
  t = await tila();
  tulos('Kanteletar: ei valitsimia, sama leike', !t.nakyy && ilmanPaivaa(t.md) === ilmanPaivaa(vertailu(KANTELETAR)), t.sanoja + ' sanaa');

  // 11. Koko Kalevala: vain Lönnrotin alaviitteet ja kommentaarit, Poimi lukimeen ja Luinissa samat alaviitteet.
  let alku = Date.now();
  await avaa(KOKO);
  const kokoKaikki = await tila(), aikaKaikki = Date.now() - alku;
  tulos('koko Kalevala: oletus sama kuin pesukoneen', ilmanPaivaa(kokoKaikki.md) === ilmanPaivaa(vertailu(KOKO)), kokoKaikki.sanoja + ' sanaa, ' + maaritelmat(kokoKaikki.md).length + ' alaviitettä, ' + aikaKaikki + ' ms');
  tulos('koko Kalevala: määrät', true, kokoKaikki.rivit.join(' | '));
  alku = Date.now();
  await klikkaa('sananselitykset'); await klikkaa('painetun Kalevalan ja käsikirjoituksen erot'); await valmis();
  const kevyt = await tila(), aikaKevyt = Date.now() - alku;
  tulos('koko Kalevala ilman selityksiä ja eroja', kevyt.pois === 'selitys,ero' && !/Käsikirjoituksessa/.test(kevyt.md) && /^## Kommentaarit$/m.test(kevyt.md),
    kevyt.sanoja + ' sanaa (' + Math.round(100 * kevyt.sanoja / kokoKaikki.sanoja) + ' %), ' + maaritelmat(kevyt.md).length + ' alaviitettä, uusi ajo ' + aikaKevyt + ' ms');
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'lj-koko.png'), fullPage: true });
  const uusi = ctx.waitForEvent('page');
  await ikkuna.click('#lukimeen');
  const luin = await uusi;
  await luin.waitForURL(/luin\.html#id=/, { timeout: 120000 });
  await luin.waitForSelector('#lukija:not([hidden]) h1', { timeout: 120000 });
  const L = await luin.evaluate(async () => {
    const e = JSON.parse(localStorage.getItem('luin-lista') || '[]')[0];
    const md = e ? await LuinTekstit.lue(e.id) : '';
    return { h1: document.querySelector('#lukija h1').textContent, ero: /Käsikirjoituksessa/.test(md), selitys: /esittää virttä eli vanhaa runoa/.test(md),
      lonnrot: (md.match(/Lönnrot: /g) || []).length, komm: (md.match(/\* · \[[^\]]+\]\[\]/g) || []).length, luku: /^## Kommentaarit$/m.test(md) };
  });
  // Latomo yhdistää peräkkäiset merkit yhdeksi ryhmäviitteeksi, joten määritelmiä on Luinissa vähemmän; huomautukset ovat samat.
  const kv = { lonnrot: (kevyt.md.match(/Lönnrot: /g) || []).length, komm: (kevyt.md.match(/\* · \[[^\]]+\]\[\]/g) || []).length };
  tulos('Luinissa koko Kalevala valituin alaviittein', /Kalevala/.test(L.h1) && !L.ero && !L.selitys && L.luku && L.lonnrot === kv.lonnrot && L.komm === kv.komm,
    JSON.stringify(L) + ' / leikkeessä ' + JSON.stringify(kv));

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await ctx.close(); palvelin.close();
  console.log(virheita ? virheita + ' vikaa' : 'kaikki kunnossa');
  process.exit(virheita ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
