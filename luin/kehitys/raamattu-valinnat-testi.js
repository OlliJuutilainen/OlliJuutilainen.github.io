// Runebergin Raamatun (Uusi testamentti 1938) valinnat Lukimeen-lisäosan ponnahdusikkunassa: ryhmät, kirjat, tämä luku ja
// tämä kirja sekä kukin omaksi tekstikseen. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/raamattu-valinnat-testi.js [välimuisti] [kuvakansio]
// Välimuisti on hakuteospesukoneen (oletus tmp/hakuteos-pesukone): runeberg.orgin sivut tarjotaan sieltä (puuttuvat haetaan
// curlilla 2 s välein, robots.txt:n Crawl-delay). Vertailuleikkeet ovat pesukoneen tuloksia samassa kansiossa, joten aja ensin
//   node luin/kehitys/hakuteos-pesukone.js --sarja raamattu
// Lisäosa kopioidaan väliaikaiskansioon ja sen manifestiin lisätään <all_urls> (ikkuna on testissä välilehti), Latomo ja Luin
// tulevat paikalliselta palvelimelta.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const VALI = process.argv[2] || path.join(os.tmpdir(), 'hakuteos-pesukone');
const KUVAT = process.argv[3];
const RB = 'https://runeberg.org/raamattu/';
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
// Pesukoneen leike samasta osoitteesta (nimi kuten pesukoneessa: pr-raamattu-<polun loppu>).
const vertailu = u => {
  const nimi = ['pr', ...decodeURIComponent(u.replace(/\/$/, '')).split('/').slice(3)].join('-').replace(/\.html?$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '_');
  const f = path.join(VALI, nimi + '.leike.md');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
};
const ilmanPaivaa = s => String(s || '').replace(/^leikattu: .*$/m, '');
const lahde = md => (/^lähde: (.*)$/m.exec(md || '') || [])[1] || '';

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
    if (/^https:\/\/runeberg\.org\/raamattu\/(\d\d(_\d+)?\.html)?$/.test(u)) {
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
  const valmis = () => ikkuna.waitForFunction(() => typeof leike !== 'undefined' && leike && !psKesken && !psAjastin && !psAjo, null, { timeout: 180000 });
  const avaa = async u => {
    await sivu.goto(u);
    if (!ikkuna || ikkuna.isClosed()) { ikkuna = await ctx.newPage(); ikkuna.on('pageerror', e => virheet.push('ikkuna: ' + e.message)); await ikkuna.setViewportSize({ width: 380, height: 640 }); }
    await ikkuna.goto(IKKUNA);
    const tab = await ikkuna.evaluate(async u => (await chrome.tabs.query({ url: u }))[0].id, u.split('#')[0] + '*');
    await ikkuna.goto(IKKUNA + '?valilehti=' + tab);
    await valmis();
  };
  const tila = () => ikkuna.evaluate(() => ({
    otsikko: leike.otsikko === document.querySelector('#otsikko').textContent ? leike.otsikko : 'ikkunassa ' + document.querySelector('#otsikko').textContent,
    meta: document.querySelector('#meta').textContent, sanoja: leike.kokoSanoja, md: leike.koko,
    nakyy: !document.querySelector('#ps').hidden, kieletNakyy: !document.querySelector('#ps-kielet').hidden,
    laajuusNakyy: !document.querySelector('#ps-laajuus').hidden,
    ryhmat: [...document.querySelectorAll('#ps-ryhmat label')].map(l => l.textContent.trim() + (l.querySelector('input').checked ? '*' : '')).join(' | '),
    kirjat: [...document.querySelectorAll('#ps-kirjat button')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' | '),
    nimi: (document.querySelector('#ps-kirjat button[data-n="42"]') || {}).ariaLabel || '',
    huomio: document.querySelector('#ps-huomio').textContent, poimi: !document.querySelector('#lukimeen').disabled, tila: document.querySelector('#tila').textContent }));
  const ryhma = async a => { await ikkuna.click(`input[name="ryhma"][value="${a}"]`); await valmis(); };
  const kirja = async n => { await ikkuna.click(`#ps-kirjat button:text-is("${n}")`); };
  const h2 = md => (md.match(/^## .*/gm) || []).map(x => x.slice(3));
  const h3 = md => (md.match(/^### .*/gm) || []).map(x => x.slice(4));
  // Kirjanapit kirkkoraamatun lyhentein (leike.js RB_UT).
  const KAIKKI = 'Matt.|Mark.|Luuk.|Joh.|Ap. t.|Room.|1. Kor.|2. Kor.|Gal.|Ef.|Fil.|Kol.|1. Tess.|2. Tess.|1. Tim.|2. Tim.|Tit.|Filem.|Hepr.|1. Piet.|2. Piet.|1. Joh.|2. Joh.|3. Joh.|Jaak.|Juud.|Ilm.';
  const painettu = lista => KAIKKI.split('|').map(k => k + (lista.includes(k) ? '*' : '')).join(' | ');

  // 1. Etusivu: koko Uusi testamentti, kaikki kirjat ja ryhmä koko Uusi testamentti valittuina.
  await avaa(RB);
  let t = await tila();
  tulos('etusivu: ryhmät näkyvät, koko UT valittuna', t.ryhmat === 'evankeliumit | Apostolien teot | kaikki kirjeet | Paavalin kirjeet | Paavalin aidot kirjeet | muut kirjeet | Ilmestyskirja | koko Uusi testamentti*', t.ryhmat);
  tulos('etusivu: kirjat lyhenteinä, kaikki valittuina, ei kielivalintaa', t.kirjat === painettu(KAIKKI.split('|')) + ' | kaikki*' && t.nakyy && !t.kieletNakyy && t.nimi === 'Evankeliumi Luukkaan mukaan', t.kirjat + ' / ' + t.nimi);
  const v0 = vertailu(RB);
  tulos('etusivu: sama leike kuin pesukoneen', v0 && ilmanPaivaa(t.md) === ilmanPaivaa(v0), t.otsikko + ', ' + t.sanoja + ' sanaa');
  tulos('etusivu: 27 kirjaa, 256 lukuotsikkoa (yksilukuisissa ei), otsikko Uusi testamentti', t.otsikko === 'Uusi testamentti' && h2(t.md).length === 27 && h3(t.md).length === 256 &&
    h2(t.md)[18] === 'Kirje hebrealaisille' && h2(t.md)[24] === 'Jaakobin kirje', t.otsikko + ': ' + h2(t.md).length + ' / ' + h3(t.md).length);
  tulos('etusivu: iso paketti, huomio', /^Iso paketti\. .*kirja kerrallaan tai kukin omaksi tekstikseen\.$/.test(t.huomio), t.huomio);
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'rt-etusivu.png'), fullPage: true });

  // 2. Ryhmät.
  await ryhma('evankeliumit');
  t = await tila();
  const ve = vertailu(RB + '#evankeliumit');
  tulos('evankeliumit: neljä kirjaa, sama kuin osoitteen #evankeliumit', t.otsikko === 'Evankeliumit' && h2(t.md).join(' | ') === 'Evankeliumi Matteuksen mukaan | Evankeliumi Markuksen mukaan | Evankeliumi Luukkaan mukaan | Evankeliumi Johanneksen mukaan' &&
    lahde(t.md) === RB + '#evankeliumit' && ve && ilmanPaivaa(t.md) === ilmanPaivaa(ve), t.otsikko + ' / ' + lahde(t.md));
  tulos('evankeliumit: ryhmä ja kirjanapit', /^evankeliumit\* \| Apostolien teot \|/.test(t.ryhmat) && t.kirjat === painettu(['Matt.', 'Mark.', 'Luuk.', 'Joh.']) + ' | kaikki' && t.laajuusNakyy, t.ryhmat + ' / ' + t.kirjat);
  await ryhma('paavalin-kirjeet');
  t = await tila();
  tulos('Paavalin kirjeet: 13 kirjettä, Heprealaiskirje ei', t.otsikko === 'Paavalin kirjeet' && h2(t.md).length === 13 && h2(t.md)[12] === 'Paavalin kirje Filemonille' && !h2(t.md).includes('Kirje hebrealaisille') &&
    lahde(t.md) === RB + '#paavalin-kirjeet', t.otsikko + ': ' + h2(t.md).length);
  await ryhma('aidot-kirjeet');
  t = await tila();
  tulos('Paavalin aidot kirjeet: seitsemän kirjettä', t.otsikko === 'Paavalin aidot kirjeet' && h2(t.md).join(' | ') === 'Paavalin kirje roomalaisille | Paavalin ensimmäinen kirje korinttolaisille | Paavalin toinen kirje korinttolaisille | Paavalin kirje galatalaisille | Paavalin kirje filippiläisille | Paavalin ensimmäinen kirje tessalonikalaisille | Paavalin kirje Filemonille' &&
    lahde(t.md) === RB + '#aidot-kirjeet' && /Paavalin aidot kirjeet\*/.test(t.ryhmat) && t.kirjat === painettu(['Room.', '1. Kor.', '2. Kor.', 'Gal.', 'Fil.', '1. Tess.', 'Filem.']) + ' | kaikki',
    t.otsikko + ': ' + h2(t.md).join(' | ') + ' / ' + lahde(t.md));
  await ryhma('muut-kirjeet');
  t = await tila();
  tulos('muut kirjeet: Heprealaiskirjeestä Juudaan kirjeeseen', t.otsikko === 'Muut kirjeet' && h2(t.md).join(' | ') === 'Kirje hebrealaisille | Pietarin ensimmäinen kirje | Pietarin toinen kirje | Johanneksen ensimmäinen kirje | Johanneksen toinen kirje | Johanneksen kolmas kirje | Jaakobin kirje | Juudaan kirje',
    h2(t.md).join(' | '));
  await ryhma('kirjeet');
  t = await tila();
  tulos('kaikki kirjeet: 21 kirjettä', t.otsikko === 'Kirjeet' && h2(t.md).length === 21 && lahde(t.md) === RB + '#kirjeet', t.otsikko + ': ' + h2(t.md).length);
  await ryhma('ilm');
  t = await tila();
  tulos('Ilmestyskirja: yksi kirja, luvut ylimpänä tasona', t.otsikko === 'Johanneksen ilmestys' && h2(t.md).length === 22 && h2(t.md)[0] === 'Luku 1' && !h3(t.md).length && lahde(t.md) === RB + '#ilm' &&
    !t.laajuusNakyy, t.otsikko + ': ' + h2(t.md).length + ' / ' + lahde(t.md));
  // Kirjanapeista oma valinta: ryhmä ei ole valittuna, otsikko lyhentein.
  await ryhma('paavalin-kirjeet');
  await kirja('Room.'); await kirja('Gal.'); await valmis();
  t = await tila();
  tulos('oma valinta kirjanapeista: ei ryhmää, otsikko lyhentein', !/\*/.test(t.ryhmat) && t.otsikko === 'Uusi testamentti: 1. Kor., 2. Kor., Ef., Fil., Kol., 1. Tess., 2. Tess., 1. Tim., 2. Tim., Tit., Filem.' &&
    lahde(t.md) === RB + '#1kr,2kr,ef,fl,kl,1ts,2ts,1tm,2tm,tt,flm', t.otsikko + ' / ' + lahde(t.md));
  await ryhma('ut');
  t = await tila();
  tulos('koko Uusi testamentti takaisin: sama kuin etusivu', v0 && ilmanPaivaa(t.md) === ilmanPaivaa(v0) && t.kirjat === painettu(KAIKKI.split('|')) + ' | kaikki*');
  const eri = new Set(haut);
  tulos('etusivulla jokainen luku haetaan kerran', haut.length === 260 && eri.size === 260, haut.length + ' hakua, ' + eri.size + ' eri');

  // 3. Kukin omaksi tekstikseen: evankeliumit neljänä tekstinä, joista jokainen on sama kuin kirjan oma leike.
  await ryhma('evankeliumit');
  await ikkuna.click('input[name="laajuus"][value="erikseen"]'); await valmis();
  const s = await ikkuna.evaluate(() => ({ n: leike.sarja ? leike.sarja.length : 0, ots: leike.sarja ? leike.sarja.map(x => x.otsikko).join(' | ') : '', meta: document.querySelector('#meta').textContent,
    md: leike.sarja ? leike.sarja.map(x => x.md) : [], koko: leike.koko }));
  tulos('erikseen: neljä tekstiä', s.n === 4 && s.ots === 'Evankeliumi Matteuksen mukaan | Evankeliumi Markuksen mukaan | Evankeliumi Luukkaan mukaan | Evankeliumi Johanneksen mukaan' && /^Projekt Runeberg \(4 kirjaa, 89 lukua\) · 4 tekstiä/.test(s.meta), s.ots + ' / ' + s.meta);
  tulos('erikseen: etukentässä ei sarja-kenttää', !s.md.some(m => /^sarja:/m.test(m)) && !/^sarja:/m.test(s.koko), (s.md.join('').match(/^sarja:.*$/m) || [''])[0]);
  const vl = vertailu(RB + '#lk');
  tulos('erikseen: Luukas sama kuin osoitteen #lk leike', vl && ilmanPaivaa(s.md[2]) === ilmanPaivaa(vl) && lahde(s.md[2]) === RB + '#lk', lahde(s.md[2]));
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'rt-erikseen.png'), fullPage: true });
  const uusi = ctx.waitForEvent('page');
  await ikkuna.click('#lukimeen');
  const luin = await uusi;
  await luin.waitForURL(/luin\.html#id=/, { timeout: 60000 });
  await luin.waitForSelector('#lukija:not([hidden]) h1', { timeout: 60000 });
  const L = await luin.evaluate(() => ({ auki: document.querySelector('#lukija h1').textContent, lista: JSON.parse(localStorage.getItem('luin-lista') || '[]').map(e => e.title),
    luvut: [...document.querySelectorAll('#lukija h2, #lukija h3, #lukija h4')].filter(h => /^Luku \d+$/.test(h.textContent.trim())).length,
    // Jaenumerot harmaina kohtamerkkeinä (kohdat: yläindeksit), kuten uskonkirjat.netin Raamattu 1933/38.
    jakeita: document.querySelectorAll('#lukija sup.kohta').length,
    harmaa: (s => s && getComputedStyle(s).color !== getComputedStyle(s.parentElement).color)(document.querySelector('#lukija sup.kohta')) }));
  tulos('erikseen: pinoon neljä evankeliumia, Matteus auki', L.lista.length === 4 && L.lista[0] === 'Evankeliumi Matteuksen mukaan' && /Evankeliumi Matteuksen mukaan/.test(L.auki) && L.luvut === 28 && L.jakeita > 1000 && L.harmaa,
    L.auki + ' / ' + L.lista.join(' | ') + ' / ' + L.luvut + ' lukua, ' + L.jakeita + ' jaetta' + (L.harmaa ? '' : ', numerot eivät harmaita'));
  await ikkuna.click('input[name="laajuus"][value="yhteen"]').catch(() => {});

  // 4. Luvun sivu: oletus tämä luku, sitten tämä kirja ja takaisin; kirjanappi tämä luku -valinnasta. Uusi sivu, uusi muisti.
  haut.length = 0;
  await avaa(RB + '42_1.html');
  t = await tila();
  tulos('luvun sivu: tämä luku ja tämä kirja ryhminä, tämä luku valittuna', /^tämä luku \(Luuk\. 1\)\* \| tämä kirja \(Evankeliumi Luukkaan mukaan\) \| evankeliumit \|/.test(t.ryhmat) &&
    t.kirjat === painettu([]) + ' | kaikki' && !t.laajuusNakyy, t.ryhmat.split(' | ').slice(0, 3).join(' | ') + ' / ' + t.kirjat.slice(0, 20));
  const vluku = vertailu(RB + '42_1.html');
  tulos('luvun sivu: luku, sama kuin pesukoneen', t.otsikko === 'Evankeliumi Luukkaan mukaan, luku 1' && vluku && ilmanPaivaa(t.md) === ilmanPaivaa(vluku) && lahde(t.md) === RB + '42_1.html' &&
    /^<sup>1<\/sup> Koska monet/m.test(t.md) && /^<sup>80<\/sup> /m.test(t.md) && /^kohdat: yläindeksit$/m.test(t.md), t.otsikko + ', ' + t.sanoja + ' sanaa');
  if (KUVAT) await ikkuna.screenshot({ path: path.join(KUVAT, 'rt-luku.png'), fullPage: true });
  await ryhma('kirja');
  t = await tila();
  tulos('tämä kirja: Luukas kokonaan, sama kuin osoitteen #lk', t.otsikko === 'Evankeliumi Luukkaan mukaan' && h2(t.md).length === 24 && vl && ilmanPaivaa(t.md) === ilmanPaivaa(vl) &&
    /^tämä luku \(Luuk\. 1\) \| tämä kirja \(Evankeliumi Luukkaan mukaan\)\* \|/.test(t.ryhmat) && t.kirjat === painettu(['Luuk.']) + ' | kaikki', t.otsikko + ': ' + h2(t.md).length);
  await ryhma('luku');
  t = await tila();
  tulos('takaisin tämä luku', t.otsikko === 'Evankeliumi Luukkaan mukaan, luku 1' && ilmanPaivaa(t.md) === ilmanPaivaa(vluku) && t.kirjat === painettu([]) + ' | kaikki');
  await kirja('Mark.'); await valmis();
  t = await tila();
  tulos('kirjanappi tämä luku -valinnasta: vain napautettu kirja', t.otsikko === 'Evankeliumi Markuksen mukaan' && t.kirjat === painettu(['Mark.']) + ' | kaikki' && !/\*/.test(t.ryhmat.split(' | ').slice(0, 2).join()), t.otsikko + ' / ' + t.kirjat.slice(0, 20));
  const lk = haut.filter(u => /\/42_\d+\.html$/.test(u));
  tulos('luvun sivulla Luukkaan luvut haetaan kerran', lk.length === new Set(lk).size && new Set(lk).size === 24, lk.length + ' hakua');

  // 5. Yksilukuinen kirja: ei tämä luku -valintaa, kirja kokonaan ilman lukuotsikkoa.
  await avaa(RB + '57.html');
  t = await tila();
  tulos('yksilukuinen kirja: tämä kirja valittuna, ei lukuotsikoita', /^tämä kirja \(Paavalin kirje Filemonille\)\* \| evankeliumit/.test(t.ryhmat) && t.otsikko === 'Paavalin kirje Filemonille' &&
    !h2(t.md).length && lahde(t.md) === RB + '#flm' && /^<sup>25<\/sup> /m.test(t.md), t.otsikko + ' / ' + t.ryhmat.split(' | ')[0]);
  // Matteuksen luvun osoite on sisällyksessä nollalla täytetty (40_01.html).
  await avaa(RB + '40_01.html');
  t = await tila();
  tulos('Matteuksen 1. luku (40_01.html)', t.otsikko === 'Evankeliumi Matteuksen mukaan, luku 1' && /^tämä luku \(Matt\. 1\)\*/.test(t.ryhmat), t.otsikko);

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await ctx.close(); palvelin.close();
  console.log(virheita ? virheita + ' vikaa' : 'kaikki kunnossa');
  process.exit(virheita ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
