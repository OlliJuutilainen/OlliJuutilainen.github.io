// Tekstin valinta Lukimeen-lisäosan ponnahdusikkunassa: samat neljä tekstiä laparolassa ja Raamattu.uskonkirjat.netissä (SBL ja
// bysanttilainen laparolasta, Textus Receptus ja Raamattu 1933/38 uskonkirjat.netistä), toinen rinnalle jakeittain lomitettuna ja
// SBL:n tekstivariantit. Toisen sivuston sivun hakee ikkuna (tv.haettavat), saman sivuston leikkuri; kumpikaan ei lähetä evästettä.
// Kreikkalaisen tekstin otsikko kreikaksi, ja jae, jota vain rinnakkaistekstissä on (Mt 17:21 Textus Receptuksessa), saa oman
// numeronsa. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/tekstivalinta-testi.js [välimuisti] [kuvakansio]
// Välimuisti on hakuteospesukoneen (oletus tmp/hakuteos-pesukone): sivut tarjotaan sieltä (puuttuvat haetaan curlilla 2 s
// välein; laparolan robots.txt kieltää automaattiset haut, joten sen sivut pitää olla välimuistissa valmiina: Joh 1, Mt 5, Mt 17
// ja Mk 16 kaikkine teksteineen, index.php?rif1=…&rif2=…&varianti=s&biz=s). Vertailuleikkeet ovat pesukoneen tuloksia samassa
// kansiossa, joten aja ensin
//   node luin/kehitys/hakuteos-pesukone.js --sarja laparola
//   node luin/kehitys/hakuteos-pesukone.js --sarja uskonkirjat
// Lisäosa kopioidaan väliaikaiskansioon ja sen manifestiin lisätään <all_urls> (ikkuna on testissä välilehti), Latomo ja Luin
// tulevat paikalliselta palvelimelta. Sivustoille asetetaan eväste, jotta näkyy, ettei leikkurin eikä ikkunan haku lähetä sitä.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const VALI = process.argv[2] || path.join(os.tmpdir(), 'hakuteos-pesukone');
const KUVAT = process.argv[3];
const LP = 'https://www.laparola.net/greco/index.php?';
const UK = 'https://raamattu.uskonkirjat.net/servlet/biblesite.Bible?';
const TYYPIT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }
// Sama nimeäminen kuin hakuteos-pesukone.js:ssä.
function valimuisti(url) {
  const f = path.join(VALI, url.replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_').slice(0, 180) + '.html');
  if (!fs.existsSync(f)) {
    fs.mkdirSync(VALI, { recursive: true });
    cp.execFileSync('sleep', ['2']);
    const k = cp.execFileSync('curl', ['-sSL', '-A', 'Mozilla/5.0', '-o', f, '-w', '%{http_code}', url]).toString();
    if (k !== '200') { fs.rmSync(f, { force: true }); return null; }
  }
  return fs.readFileSync(f, 'utf8');
}
// Pesukoneen leike samasta osoitteesta (nimi kuten pesukoneessa: polun viimeinen osa ja kysely).
const vertailu = u => {
  const osat = decodeURIComponent(u).split('/');
  const f = path.join(VALI, osat[osat.length - 1].replace(/[^\p{L}\p{N}_-]+/gu, '_') + '.leike.md');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
};
const ilmanPaivaa = s => String(s || '').replace(/^leikattu: .*$/m, '');
const kentta = (md, k) => (new RegExp('^' + k + ': (.*)$', 'm').exec(md || '') || [])[1] || '';
// Leipätekstin kappaleet (ei lainauksia eikä alaviitteiden määritelmiä), jaenumerot yläindekseinä.
const runko = md => md.split(/\n\n+/).map(k => k.trim()).filter(k => /<sup>\d+<\/sup>/.test(k) && !/^(> |\[\^)/.test(k));
const jakeet = md => runko(md).join(' ').split(/<sup>\d+<\/sup>/).length - 1;
const kappaleita = md => runko(md).length;
const lainauksia = md => (md.match(/^> /gm) || []).length;
const viitteita = md => (md.match(/^\[\^[^\]]+\]:/gm) || []).length;
const ilmanViitteita = md => runko(md).map(k => k.replace(/\[\^[^\]]+\]/g, '')).join('\n\n');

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
  await ctx.addCookies([{ name: 'wh', value: 'n', domain: 'www.laparola.net', path: '/', secure: true },
    { name: 'BibleSite', value: 'FinPR-TR|0', domain: 'raamattu.uskonkirjat.net', path: '/servlet', secure: true }]);
  // estetyt: osoitteet, jotka vastaavat 404 (epäonnistuneen haun koe).
  const virheet = [], haut = [], estetyt = new Set();
  await ctx.route(/^https?:/, r => {
    const u = r.request().url().split('#')[0];
    if (u.startsWith(PAIKALLINEN)) return r.continue();
    if (u.startsWith(LP) || u.startsWith(UK)) {
      if (r.request().resourceType() !== 'document') haut.push({ u, evaste: !!r.request().headers().cookie });
      const h = estetyt.has(u) ? null : valimuisti(u);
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
  const valmis = () => ikkuna.waitForFunction(() => typeof leike !== 'undefined' && leike && !psKesken && !psAjastin && !psAjo, null, { timeout: 120000 });
  const avaa = async u => {
    await sivu.goto(u);
    if (!ikkuna || ikkuna.isClosed()) { ikkuna = await ctx.newPage(); ikkuna.on('pageerror', e => virheet.push('ikkuna: ' + e.message)); await ikkuna.setViewportSize({ width: 380, height: 640 }); }
    await ikkuna.goto(IKKUNA);
    const tab = await ikkuna.evaluate(async u => (await chrome.tabs.query({ url: u }))[0].id, u.split('#')[0].replace(/\?.*$/, '') + '*');
    await ikkuna.goto(IKKUNA + '?valilehti=' + tab);
    await valmis();
  };
  const tila = () => ikkuna.evaluate(() => {
    const rivit = n => [...document.querySelectorAll('input[name="' + n + '"]')].filter(i => !i.closest('label').hidden)
      .map(i => i.closest('label').textContent.trim() + (i.checked ? '*' : '')).join(' | ');
    return { otsikko: leike.otsikko, meta: document.querySelector('#meta').textContent, md: leike.koko, nakyy: !document.querySelector('#tv').hidden,
      tekstit: rivit('tv-teksti'), rinnalla: rivit('tv-rinnalla'),
      variantit: document.querySelector('#tv-variantit-rivi').hidden ? '' : document.querySelector('#tv-variantit').checked ? 'päällä' : 'pois',
      poimi: !document.querySelector('#lukimeen').disabled };
  });
  const valitse = async (nimi, arvo) => { await ikkuna.click(`input[name="${nimi}"][value="${arvo}"]`); await valmis(); };
  // Kuvakansioon myös leikkeet (tv-<nimi>.md) tarkastelua varten.
  const talleta = (nimi, md) => { if (KUVAT) fs.writeFileSync(path.join(KUVAT, 'tv-' + nimi + '.md'), md); };

  // Luin: lomitettu käännös (blockquote.kaannos, Kielet-asetus), jaenumerot kohtina ja Lähde-osion teksti. muut: yläindeksit, jotka
  // eivät ole jaenumeroita (varianttien alaviitteiden käsikirjoitusmerkinnät eivät kuulu tähän).
  // kuva: kuvakansioon näkymä kohdasta (kohdan numero) luin-<kuva>.png.
  const lukimeen = async (kuva, kohta) => {
    const uusi = ctx.waitForEvent('page');
    await ikkuna.click('#lukimeen');
    const luin = await uusi;
    await luin.waitForURL(/luin\.html#id=/, { timeout: 60000 });
    await luin.waitForSelector('#lukija:not([hidden]) h1', { timeout: 60000 });
    const L = await luin.evaluate(() => ({ auki: document.querySelector('#lukija h1').textContent, kaannos: document.querySelectorAll('#teksti blockquote.kaannos').length,
      kohdat: [...document.querySelectorAll('#teksti sup.kohta')].map(x => x.textContent),
      lahde: [...document.querySelectorAll('#teksti p.oik')].map(p => p.textContent).join(' | '),
      muut: [...document.querySelectorAll('#teksti sup:not(.kohta)')].filter(x => !x.closest('.sidenote')).map(x => x.outerHTML + ' @ ' + x.parentElement.outerHTML.slice(0, 120)).join(' | ') }));
    if (KUVAT && kuva) {
      await luin.evaluate(n => { const x = [...document.querySelectorAll('#teksti sup.kohta')].find(s => s.textContent === n); if (x) x.scrollIntoView({ block: 'center' }); }, kohta);
      await luin.waitForTimeout(500);
      await luin.screenshot({ path: path.join(KUVAT, 'luin-' + kuva + '.png') });
    }
    await luin.close();
    return L;
  };
  // 1. laparola, Johannes 1 variantteineen: oletus on sama kuin pesukoneen leike, eikä mitään haeta.
  const J1 = LP + 'rif1=50&rif2=1&varianti=s';
  await avaa(J1);
  let t = await tila();
  tulos('laparola: neljä tekstiä, SBL ja ei rinnakkaista valittuina, variantit päällä', t.nakyy && t.tekstit === 'SBL* | bysanttilainen | Textus Receptus | Raamattu 1933/38' &&
    t.rinnalla === 'ei rinnakkaista* | bysanttilainen | Textus Receptus | Raamattu 1933/38' && t.variantit === 'päällä', t.tekstit + ' / ' + t.rinnalla + ' / ' + t.variantit);
  const vJ1 = vertailu(J1);
  tulos('laparola: oletus sama kuin pesukoneen leike, otsikko kreikaksi', vJ1 && ilmanPaivaa(t.md) === ilmanPaivaa(vJ1) && haut.length === 0 && t.otsikko === 'ΚΑΤΑ ΙΩΑΝΝΗΝ Αʹ', t.otsikko + ', ' + jakeet(t.md) + ' jaetta, ' + viitteita(t.md) + ' alaviitettä');
  const sblKpl = kappaleita(t.md);
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'tv-laparola.png'), fullPage: true });

  await ikkuna.click('#tv-variantit'); await valmis();
  t = await tila();
  talleta('j1-ilman-variantteja', t.md);
  tulos('variantit pois: ei alaviitteitä, teksti muuten sama', viitteita(t.md) === 0 && jakeet(t.md) === 51 && !/varianti=s/.test(kentta(t.md, 'lähde')) &&
    ilmanViitteita(t.md) === ilmanViitteita(vJ1), jakeet(t.md) + ' jaetta / ' + kentta(t.md, 'lähde').replace(LP, ''));
  await ikkuna.click('#tv-variantit'); await valmis();

  await valitse('tv-teksti', 'byz');
  t = await tila();
  const h1 = haut.slice();
  talleta('j1-byz', t.md);
  tulos('bysanttilainen: luvun sivu haettu kerran ilman evästettä', h1.length === 1 && /rif1=50&rif2=1&varianti=s&biz=s$/.test(h1[0].u) && !h1[0].evaste, h1.map(h => h.u.replace(LP, '') + (h.evaste ? ' (eväste!)' : '')).join(', '));
  tulos('bysanttilainen: SBL:n kappaleet, 51 jaetta, ei variantteja', kappaleita(t.md) === sblKpl && jakeet(t.md) === 51 && viitteita(t.md) === 0 && t.variantit === '' &&
    kentta(t.md, 'teos') === 'Bysanttilainen teksti (Robinson 2005)' && /rif2=1&biz=s$/.test(kentta(t.md, 'lähde')) && t.meta.startsWith('laparola.net (bysanttilainen)'),
    kappaleita(t.md) + '/' + sblKpl + ' kappaletta / ' + kentta(t.md, 'lähde').replace(LP, '') + ' / ' + t.meta);
  tulos('bysanttilainen: SBL rinnalla tarjolla', t.rinnalla === 'ei rinnakkaista* | SBL | Textus Receptus | Raamattu 1933/38', t.rinnalla);

  await valitse('tv-rinnalla', 'sbl');
  t = await tila();
  tulos('bysanttilainen ja SBL rinnalla: lomitettu, jokaisella jakeella lainaus, ei uutta hakua', kentta(t.md, 'ladonta') === 'lomitettu käännös' && lainauksia(t.md) === 51 && jakeet(t.md) === 51 &&
    kentta(t.md, 'teos') === 'Bysanttilainen teksti (Robinson 2005) ja SBL Greek New Testament' && haut.length === 1, lainauksia(t.md) + ' lainausta, ' + haut.length + ' hakua / ' + kentta(t.md, 'teos'));
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'tv-laparola-rinnakkain.png'), fullPage: true });

  // Tekstiksi rinnalla ollut: entinen teksti rinnalle.
  await valitse('tv-teksti', 'sbl');
  t = await tila();
  tulos('SBL tekstiksi: bysanttilainen siirtyy rinnalle, variantit takaisin', t.tekstit.startsWith('SBL*') && /bysanttilainen\*/.test(t.rinnalla) && t.variantit === 'päällä' &&
    viitteita(t.md) === viitteita(vJ1) && lainauksia(t.md) === 51, t.rinnalla + ' / ' + viitteita(t.md) + ' alaviitettä, ' + lainauksia(t.md) + ' lainausta');

  // Toisen sivuston haku epäonnistuu (Johannes 1 Textus Receptuksena vastaa 404): ikkuna yrittää kerran, leike on SBL:stä ja syy näkyy.
  const J1_TR = UK + 'ref=Joh.+1&ctx=-1&mod1=TR';
  estetyt.add(J1_TR); haut.length = 0;
  await valitse('tv-teksti', 'tr');
  t = await tila();
  tulos('epäonnistunut haku: yksi yritys ilman evästettä, leike SBL:stä, syy näkyy', haut.length === 1 && haut[0].u === J1_TR && !haut[0].evaste && /Textus Receptus\*/.test(t.tekstit) &&
    /^SBL Greek New Testament/.test(kentta(t.md, 'teos')) && /valittua tekstiä ei saatu/.test(t.meta) && t.poimi,
    haut.map(h => h.u.replace(UK, '')).join(', ') + ' / ' + kentta(t.md, 'teos') + ' / ' + t.meta);
  estetyt.delete(J1_TR);

  // 2. Muisti: Matteus 5 ilman variantteja avautuu viimeisellä valinnalla ja hakee luvun kerran.
  await valitse('tv-teksti', 'sbl'); await valitse('tv-rinnalla', 'byz');
  haut.length = 0;
  const M5 = LP + 'rif1=47&rif2=5&varianti=n';
  await avaa(M5);
  t = await tila();
  tulos('muisti: SBL ja bysanttilainen rinnalla, variantit päällä (valittu), luku haettu kerran', t.tekstit.startsWith('SBL*') && /bysanttilainen\*/.test(t.rinnalla) && t.variantit === 'päällä' &&
    lainauksia(t.md) === 48 && viitteita(t.md) > 0 && haut.length === 1 && /&varianti=s&biz=s$/.test(haut[0].u) && !haut[0].evaste, t.rinnalla + ' / ' + viitteita(t.md) + ' alaviitettä / ' + haut.length + ' hakua');
  await valitse('tv-rinnalla', ''); await ikkuna.click('#tv-variantit'); await valmis();
  t = await tila();
  const vM5 = vertailu(M5);
  tulos('Matteus 5 ilman rinnakkaista ja variantteja: sama kuin pesukoneen leike', vM5 && ilmanPaivaa(t.md) === ilmanPaivaa(vM5), jakeet(t.md) + ' jaetta');

  // 3. Laparolasta Textus Receptus rinnalle: ikkuna hakee uskonkirjat.netin luvun (Markus 16).
  const M16 = LP + 'rif1=48&rif2=16&varianti=s', M16_TR = UK + 'ref=Mark.+16&ctx=-1&mod1=TR', M16_FI = UK + 'ref=Mark.+16&ctx=-1&mod1=FinPR';
  await avaa(M16);
  await ikkuna.click('#tv-variantit'); await valmis();
  haut.length = 0;
  await valitse('tv-rinnalla', 'tr');
  t = await tila();
  talleta('mk16-sbl-tr', t.md);
  tulos('SBL ja Textus Receptus rinnalla: ikkuna haki uskonkirjat.netin luvun kerran ilman evästettä', haut.length === 1 && haut[0].u === M16_TR && !haut[0].evaste,
    haut.map(h => h.u + (h.evaste ? ' (eväste!)' : '')).join(', '));
  tulos('SBL ja Textus Receptus: lomitettu, variantit, lähde laparola, rinnakkaisteksti ja oikeudet uskonkirjat.netistä', kentta(t.md, 'ladonta') === 'lomitettu käännös' &&
    jakeet(t.md) === 20 && lainauksia(t.md) === 20 && viitteita(t.md) > 0 && kentta(t.md, 'sivusto') === 'laparola.net' && kentta(t.md, 'lähde') === M16 &&
    kentta(t.md, 'rinnakkaisteksti') === M16_TR && kentta(t.md, 'oikeudet') === 'Textus Receptus: vapaassa käytössä' && t.otsikko === 'ΚΑΤΑ ΜΑΡΚΟΝ ΙϚʹ' &&
    t.meta.startsWith('laparola.net (SBL) ja Raamattu.uskonkirjat.net (Textus Receptus) ·'),
    jakeet(t.md) + ' jaetta, ' + lainauksia(t.md) + ' lainausta, ' + viitteita(t.md) + ' alaviitettä / ' + kentta(t.md, 'lähde').replace(LP, '') + ' / ' +
    kentta(t.md, 'rinnakkaisteksti').replace(UK, '') + ' / ' + kentta(t.md, 'oikeudet') + ' / ' + t.otsikko + ' / ' + t.meta);
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'tv-laparola-tr.png'), fullPage: true });
  let L = await lukimeen('mk16-sbl-tr', '9');
  tulos('Luin: Markus 16, 20 käännöstä ja kohtaa, Lähde-osiossa rinnakkaisteksti', L.auki.includes('ΚΑΤΑ ΜΑΡΚΟΝ ΙϚʹ') && L.kaannos === 20 && L.kohdat.length === 20 && !L.muut &&
    L.lahde.includes('Rinnakkaisteksti:') && L.lahde.includes('raamattu.uskonkirjat.net/servlet/biblesite.Bible?ref=Mark.+16&ctx=-1&mod1=TR'),
    JSON.stringify(L.auki) + ' / ' + L.kaannos + ' käännöstä, ' + L.kohdat.length + ' kohtaa / ' + JSON.stringify(L.lahde.slice(0, 300)) + (L.muut ? ' / ' + L.muut : ''));

  // Luin-painike sulkee ikkunan: avataan uudelleen (muisti: Textus Receptus rinnalla, haetaan taas).
  haut.length = 0;
  await avaa(M16);

  await valitse('tv-teksti', 'fi');
  t = await tila();
  tulos('Raamattu 1933/38 tekstiksi: suomennos haettu, molemmat uskonkirjat.netistä, suomenkielinen otsikko, ei variantteja', haut.length === 2 && haut[1].u === M16_FI && !haut[1].evaste &&
    t.otsikko === 'Evankeliumi Markuksen mukaan, luku 16' && kentta(t.md, 'sivusto') === 'Raamattu.uskonkirjat.net' && kentta(t.md, 'lähde') === M16_FI + '&mod2=TR' && !kentta(t.md, 'rinnakkaisteksti') &&
    t.variantit === '' && lainauksia(t.md) === 20 && kentta(t.md, 'oikeudet') === 'Raamattu 1933/38: vapaassa käytössä; Textus Receptus: vapaassa käytössä',
    haut.map(h => h.u.replace(UK, '')).join(', ') + ' / ' + t.otsikko + ' / ' + kentta(t.md, 'lähde').replace(UK, '') + ' / ' + kentta(t.md, 'oikeudet'));

  // 4. Raamattu.uskonkirjat.net: Luukas 11, sivulla Raamattu 1933/38 ja Textus Receptus.
  haut.length = 0;
  const L11 = UK + 'ref=Luuk.+11&ctx=-1&mod1=FinPR&mod2=TR';
  await avaa(L11);
  t = await tila();
  tulos('uskonkirjat: samat neljä tekstiä, sivun valinta', t.tekstit === 'SBL | bysanttilainen | Textus Receptus | Raamattu 1933/38*' &&
    t.rinnalla === 'ei rinnakkaista | SBL | bysanttilainen | Textus Receptus*' && t.variantit === '', t.tekstit + ' / ' + t.rinnalla);
  const vL11 = vertailu(L11);
  tulos('uskonkirjat: oletus sama kuin pesukoneen leike, ei hakuja, suomennoksen otsikko kirkkoraamatun', vL11 && ilmanPaivaa(t.md) === ilmanPaivaa(vL11) && haut.length === 0 && lainauksia(t.md) === 54 &&
    t.otsikko === 'Evankeliumi Luukkaan mukaan, luku 11', t.otsikko + ', ' + jakeet(t.md) + ' jaetta, ' + lainauksia(t.md) + ' lainausta');
  await valitse('tv-teksti', 'tr');
  t = await tila();
  tulos('Textus Receptus tekstiksi: suomi rinnalle, sivulta ilman hakua, otsikko kreikaksi', /Raamattu 1933\/38\*/.test(t.rinnalla) && kentta(t.md, 'teos') === 'Textus Receptus ja Raamattu 1933/38' &&
    t.otsikko === 'ΚΑΤΑ ΛΟΥΚΑΝ ΙΑʹ' && /^# ΚΑΤΑ ΛΟΥΚΑΝ ΙΑʹ$/m.test(t.md) &&
    /^<sup>1<\/sup> και εγενετο/m.test(t.md) && /^> Ja kun hän oli/m.test(t.md) && haut.length === 0 && /mod1=TR&mod2=FinPR$/.test(kentta(t.md, 'lähde')), t.otsikko + ' / ' + t.rinnalla + ' / ' + kentta(t.md, 'lähde').replace(UK, ''));
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'tv-uskonkirjat.png'), fullPage: true });
  await valitse('tv-rinnalla', '');
  t = await tila();
  tulos('ei rinnakkaista: jae kappaleenaan, ei ladontaa', lainauksia(t.md) === 0 && !kentta(t.md, 'ladonta') && kappaleita(t.md) === 54 && kentta(t.md, 'teos') === 'Textus Receptus', kappaleita(t.md) + ' kappaletta');

  // 5. Jakeen sivu: luku haetaan muistetuilla teksteillä (Textus Receptus ja suomi).
  await valitse('tv-rinnalla', 'fi');
  haut.length = 0;
  await avaa(UK + 'ref=Joh.+3%3A16&mod1=FinPR&mod2=TR');
  t = await tila();
  tulos('jakeen sivu: koko luku (ΚΑΤΑ ΙΩΑΝΝΗΝ Γʹ) muistetuilla teksteillä, kaksi hakua', t.otsikko === 'ΚΑΤΑ ΙΩΑΝΝΗΝ Γʹ' && jakeet(t.md) === 36 && lainauksia(t.md) === 36 && haut.length === 2 &&
    haut.every(h => !h.evaste) && /^<sup>16<\/sup> ουτως γαρ ηγαπησεν/m.test(t.md), t.otsikko + ', ' + jakeet(t.md) + ' jaetta / ' + haut.map(h => h.u.replace(UK, '')).join(', '));
  talleta('joh3-tr-fi', t.md);
  L = await lukimeen();
  // Ensimmäinen jae on leipätekstiä eikä otsikkolohkon tietorivi, vaikka Textus Receptuksessa ei ole välimerkkejä.
  tulos('Luin: ΚΑΤΑ ΙΩΑΝΝΗΝ Γʹ, 36 käännöstä (lomitettu käännös) ja 36 kohtaa', L.auki.includes('ΚΑΤΑ ΙΩΑΝΝΗΝ Γʹ') && L.kaannos === 36 && L.kohdat.length === 36 && !L.muut,
    L.auki + ' / ' + L.kaannos + ' käännöstä, ' + L.kohdat.length + ' kohtaa' + (L.muut ? ' / ' + L.muut : ''));

  // 6. Uskonkirjat.netistä SBL laparolasta ja jae vain rinnakkaistekstissä: Matteus 17 SBL:nä (ei jaetta 21) ja Textus Receptus
  // rinnalla. Jae 21 on oma kappaleensa numeroineen ja lainauksineen, ei edellisen jakeen lainauksen jatkona.
  const M17 = UK + 'ref=Matt.+17&ctx=-1&mod1=TR&mod2=MorphGNT';
  await avaa(M17);
  haut.length = 0;
  await valitse('tv-teksti', 'sbl');
  const h6 = haut.slice();
  await valitse('tv-rinnalla', 'tr');
  t = await tila();
  talleta('mt17-sbl-tr', t.md);
  tulos('uskonkirjat.netistä SBL: ikkuna haki laparolan luvun kerran ilman evästettä', h6.length === 1 && h6[0].u === LP + 'rif1=47&rif2=17&varianti=s&biz=s' && !h6[0].evaste && haut.length === 1,
    haut.map(h => h.u + (h.evaste ? ' (eväste!)' : '')).join(', '));
  const j20 = t.md.split('\n\n').findIndex(k => /^<sup>20<\/sup>/.test(k)), kpl = t.md.split('\n\n').slice(j20, j20 + 5);
  tulos('Matteus 17, SBL ja Textus Receptus: jae 21 numeroineen omana lainauksenaan', t.otsikko === 'ΚΑΤΑ ΜΑΘΘΑΙΟΝ ΙΖʹ' && kpl[2] === '<sup>21</sup>' &&
    /^> τουτο δε το γενος/.test(kpl[3]) && !/\n/.test(kpl[1]) && /^<sup>22<\/sup>/.test(kpl[4]) && jakeet(t.md) === 27 && lainauksia(t.md) === 27,
    t.otsikko + ' / ' + jakeet(t.md) + ' jaetta, ' + lainauksia(t.md) + ' lainausta / ' + kpl.map(k => k.slice(0, 24)).join(' ¦ '));
  tulos('Matteus 17: lähde laparola ilman variantteja, rinnakkaisteksti uskonkirjat.netistä', kentta(t.md, 'sivusto') === 'laparola.net' && kentta(t.md, 'lähde') === LP + 'rif1=47&rif2=17' &&
    kentta(t.md, 'rinnakkaisteksti') === UK + 'ref=Matt.+17&ctx=-1&mod1=TR' && viitteita(t.md) === 0 && t.variantit === 'pois',
    kentta(t.md, 'lähde').replace(LP, '') + ' / ' + kentta(t.md, 'rinnakkaisteksti').replace(UK, '') + ' / variantit ' + t.variantit);
  L = await lukimeen('mt17-sbl-tr', '21');
  tulos('Luin: Matteus 17, 27 kohtaa (myös 21) ja 27 käännöstä', L.auki.includes('ΚΑΤΑ ΜΑΘΘΑΙΟΝ ΙΖʹ') && L.kaannos === 27 && L.kohdat.length === 27 && L.kohdat[20] === '21' && !L.muut,
    L.auki + ' / ' + L.kaannos + ' käännöstä, ' + L.kohdat.length + ' kohtaa' + (L.muut ? ' / ' + L.muut : ''));

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await ctx.close();
  palvelin.close();
  console.log(virheita ? virheita + ' VIKAA' : 'Kaikki kunnossa.');
  process.exit(virheita ? 1 : 0);
})();
