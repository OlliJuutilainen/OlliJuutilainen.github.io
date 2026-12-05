// Noudon valintalaatikko: kun leike tarjoaa valintoja (tässä Raamattu.uskonkirjat.netin kirjat ja ryhmät), lukemiston
// osuma (luin.html#nouda=) avaa saman laatikon kuin Lukimeen-lisäosan ikkuna, ja samoin Latomon Verkkosivulta-kenttä. Ajo repon
// juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/nouto-valinnat-testi.js [välimuisti] [kuvakansio]
// Välimuisti on hakuteospesukoneen (oletus tmp/hakuteos-pesukone): workerin /api/nouto tarjoaa sivut sieltä, puuttuvat
// uskonkirjat.netin sivut haetaan curlilla sekunnin välein (robots.txt sallii). Evankeliumit ovat välimuistissa, kun on ajettu
//   node luin/kehitys/hakuteos-pesukone.js --sarja uskonkirjat
// Tarkistukset:
// 1. luin.html#nouda=<Luukas, #lk>: laatikko kehyksenä sivun päällä, tämä kirja valittuna; ryhmä evankeliumit leikkaa uudelleen
//    (Lukimeen odottaa), Lukimeen tuo neljä evankeliumia lukimeen ja sulkee laatikon. Sivu haetaan kerran.
// 2. Napautus laatikon ulkopuolelle sulkee ja niellään (alla oleva linkki ei aukea); Esc sulkee.
// 3. Latomon Verkkosivulta: laatikko kentän alle, valinnan muutos korvaa tekstikentän.
// 4. Jakeen sivu: tekstivalinta (Teksti, Rinnalla) laatikossa. Valinnaton sivu menee suoraan lukimeen (nouto-testi.js).
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const { chromium } = require('playwright');
const JUURI = path.resolve(__dirname, '../..');
const VALI = process.argv[2] || path.join(os.tmpdir(), 'hakuteos-pesukone');
const KUVAT = process.argv[3];
const TYYPIT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.md': 'text/markdown', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const API = 'https://tusinasaa-worker.ollijuutilainen.workers.dev/api/nouto';
const UK = 'https://raamattu.uskonkirjat.net/servlet/biblesite.Bible?ref=Luuk.+1&ctx=-1&mod1=FinPR';
let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }
// Sama nimeäminen kuin hakuteos-pesukone.js:ssä.
const vmTiedosto = u => path.join(VALI, u.replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_').slice(0, 180) + '.html');
function sivu(u) {
  const f = vmTiedosto(u);
  if (!fs.existsSync(f)) {
    if (!/^https:\/\/raamattu\.uskonkirjat\.net\//.test(u)) return null;
    cp.execFileSync('sleep', ['1']);
    const k = cp.execFileSync('curl', ['-sSLg', '-o', f, '-w', '%{http_code}', u]).toString();
    if (k !== '200') { fs.rmSync(f, { force: true }); return null; }
  }
  return fs.readFileSync(f);
}

(async () => {
  const palvelin = http.createServer((q, r) => {
    const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
    if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYYPIT[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(r);
  });
  await new Promise(v => palvelin.listen(0, v));
  const OSOITE = 'http://localhost:' + palvelin.address().port + '/';
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  const haut = [], suorat = [];
  const CORS = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'X-Luin-Osoite' };
  await ctx.route(API, async route => {
    const q = route.request();
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: Object.assign({ 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' }, CORS) });
    const u = q.postData();
    haut.push(u);
    const h = sivu(u);
    if (!h) return route.fulfill({ status: 502, headers: CORS, contentType: 'application/json', body: JSON.stringify({ error: 'upstream', status: 404 }) });
    return route.fulfill({ status: 200, headers: Object.assign({ 'X-Luin-Osoite': u }, CORS), contentType: 'text/html', body: h });
  });
  await ctx.route(/^https?:\/\/(?!localhost)(?!tusinasaa-worker)/, r => { suorat.push(r.request().url()); return r.abort(); });
  const s = await ctx.newPage();
  const virheet = [];
  s.on('pageerror', e => virheet.push(e.message));
  const kehys = () => s.frames().find(f => /latomo\.html/.test(f.url()));
  const laatikko = async () => {
    const k = kehys();
    return k ? k.evaluate(() => ({
      ryhmat: [...document.querySelectorAll('#nouto-valinnat .lv-ryhmat label')].map(l => l.textContent.trim() + (l.querySelector('input').checked ? '*' : '')).join(' | '),
      kirjat: [...document.querySelectorAll('#nouto-valinnat .lv-kirjat button[aria-pressed="true"]')].map(b => b.textContent).join(' | '),
      vie: !document.querySelector('#nouto-vie').disabled, tila: document.querySelector('#nouto-tila').textContent
    })) : null;
  };
  const odotaLaatikko = () => s.waitForFunction(() => document.querySelector('iframe.nouto-kehys:not([hidden])'), null, { timeout: 120000 });
  const odotaValmis = () => kehys().waitForFunction(() => !document.querySelector('#nouto-vie').disabled, null, { timeout: 180000 });

  // 1. Lukemiston osuma.
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent(UK + '#lk'));
  await odotaLaatikko();
  await odotaValmis();
  let t = await laatikko();
  if (KUVAT) await s.screenshot({ path: path.join(KUVAT, 'nouto-laatikko.png') });
  const mitat = await s.evaluate(() => {
    const k = document.querySelector('iframe.nouto-kehys').getBoundingClientRect();
    return { l: Math.round(k.width), k: Math.round(k.height), tausta: !!document.querySelector('.nouto-tausta'), viesti: document.querySelector('#viesti').textContent };
  });
  tulos('nouto: laatikko kehyksenä sivun päällä, tämä kirja valittuna', /tämä kirja \(Evankeliumi Luukkaan mukaan\)\*/.test(t.ryhmat) && t.kirjat === 'Luuk.' && mitat.tausta && t.vie,
    t.ryhmat + ' / ' + t.kirjat + ' / ' + mitat.l + '×' + mitat.k);
  const sisalto = await kehys().evaluate(() => Math.ceil(document.querySelector('main').getBoundingClientRect().height));
  tulos('nouto: kehyksen korkeus sisällön mukaan', Math.abs(sisalto - mitat.k) <= 2 || mitat.k >= 860 * .8, sisalto + ' / ' + mitat.k);
  const hakuja = haut.filter(u => u.startsWith(UK)).length;
  await kehys().click('#nouto-valinnat .lv-ryhmat input[value="evankeliumit"]');
  const kesken = await laatikko();
  tulos('nouto: valinnan aikana Lukimeen odottaa', !kesken.vie && /Leikataan/.test(kesken.tila), kesken.tila);
  await odotaValmis();
  t = await laatikko();
  tulos('nouto: evankeliumit-ryhmä valitsee neljä kirjaa', /evankeliumit\*/.test(t.ryhmat) && t.kirjat === 'Matt. | Mark. | Luuk. | Joh.', t.ryhmat + ' / ' + t.kirjat);
  tulos('nouto: aloitussivu haetaan kerran', haut.filter(u => u.startsWith(UK)).length === hakuja, String(hakuja));
  await kehys().click('#nouto-vie');
  await s.waitForFunction(() => !document.querySelector('iframe.nouto-kehys') && document.querySelector('#lukija h1'), null, { timeout: 60000 }).catch(() => {});
  const luettu = await s.evaluate(() => ({ h1: (document.querySelector('#lukija h1') || {}).textContent || '',
    h2: [...document.querySelectorAll('#lukija h2')].map(h => h.textContent.trim()).slice(0, 4).join(' | '),
    jae: !!document.querySelector('#lukija sup'), tausta: !!document.querySelector('.nouto-tausta') }));
  tulos('nouto: Lukimeen tuo evankeliumit lukimeen ja sulkee laatikon', /Evankeliumit/.test(luettu.h1) && !luettu.tausta && luettu.jae, luettu.h1 + ' / ' + luettu.h2);

  // 2. Sulkeminen: napautus ulkopuolelle niellään, Esc sulkee.
  await s.goto(OSOITE + 'luin.html');
  await s.evaluate(() => { const a = document.createElement('a'); a.id = 'ansa'; a.href = '#ansa-auki'; a.textContent = 'ansa';
    a.style.cssText = 'position:fixed;left:0;bottom:0;width:100%;height:60px;display:block;z-index:5;background:#fff'; document.body.appendChild(a); });
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent(UK));
  await s.evaluate(() => { const a = document.createElement('a'); a.id = 'ansa'; a.href = '#ansa-auki'; a.textContent = 'ansa';
    a.style.cssText = 'position:fixed;left:0;bottom:0;width:100%;height:60px;display:block;z-index:5;background:#fff'; document.body.appendChild(a); });
  await odotaLaatikko();
  await s.mouse.click(200, 845);
  await s.waitForTimeout(300);
  const ulko = await s.evaluate(() => ({ kehys: !!document.querySelector('iframe.nouto-kehys'), hash: location.hash }));
  tulos('ulkopuolinen napautus sulkee ja niellään', !ulko.kehys && ulko.hash !== '#ansa-auki', JSON.stringify(ulko));
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent(UK));
  await odotaLaatikko();
  await s.keyboard.press('Escape');
  await s.waitForTimeout(200);
  let auki = await s.evaluate(() => !!document.querySelector('iframe.nouto-kehys'));
  tulos('Esc sulkee (lukimessa)', !auki);
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent(UK));
  await odotaLaatikko();
  await kehys().focus('#nouto-vie');
  await s.keyboard.press('Escape');
  await s.waitForTimeout(300);
  auki = await s.evaluate(() => !!document.querySelector('iframe.nouto-kehys'));
  tulos('Esc sulkee (laatikossa)', !auki);
  const nakyy = await s.evaluate(() => document.querySelector('#viesti').hidden);
  tulos('peruttu jättää pinon ilman ilmoitusta', nakyy);

  // 3. Latomon Verkkosivulta.
  await s.goto(OSOITE + 'luin/latomo.html');
  await s.fill('#hae-osoite', UK);
  await s.click('#hae');
  await s.waitForFunction(() => /Leikattu/.test(document.querySelector('#hae-tila').textContent) && !document.querySelector('#hae-valinnat').hidden, null, { timeout: 120000 });
  const ennen = await s.evaluate(() => ({ md: document.querySelector('#md').value, ryhmat: [...document.querySelectorAll('#hae-valinnat .lv-ryhmat label')].map(l => l.textContent.trim() + (l.querySelector('input').checked ? '*' : '')).join(' | ') }));
  tulos('Latomo: laatikko kentän alla, tämä luku valittuna', /tämä luku \(Luuk\. 1\)\*/.test(ennen.ryhmat) && /^# /m.test(ennen.md), ennen.ryhmat);
  await s.click('#hae-valinnat .lv-ryhmat input[value="kirja"]');
  await s.waitForFunction(m => document.querySelector('#md').value !== m && /Leikattu/.test(document.querySelector('#hae-tila').textContent), ennen.md, { timeout: 180000 });
  const jalkeen = await s.evaluate(() => ({ luvut: (document.querySelector('#md').value.match(/^## /gm) || []).length,
    otsikko: (document.querySelector('#md').value.match(/^# .*/m) || [''])[0] }));
  tulos('Latomo: tämä kirja korvaa kentän koko Luukkaalla', jalkeen.luvut === 24, jalkeen.otsikko + ', ' + jalkeen.luvut + ' lukua');
  const leveys = await s.evaluate(() => { const r = document.querySelector('#hae-valinnat').getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0; });
  tulos('Latomo: laatikko mahtuu ruutuun (412 px)', leveys);
  if (KUVAT) { await s.locator('#hae-rivi').scrollIntoViewIfNeeded(); await s.screenshot({ path: path.join(KUVAT, 'latomo-laatikko.png') }); }

  // 4. Tekstivalinta (tv) yksin: jakeen sivulla Teksti- ja Rinnalla-valinnat; Lukimeen vie.
  const jae = 'https://raamattu.uskonkirjat.net/servlet/biblesite.Bible?ref=Joh.+3%3A16&mod1=FinPR&mod2=TR';
  if (fs.existsSync(vmTiedosto(jae))) {
    await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent(jae));
    await odotaLaatikko();
    await odotaValmis();
    const tv = await kehys().evaluate(() => ({ tv: !document.querySelector('#nouto-valinnat .lv-tvosa').hidden,
      tekstit: [...document.querySelectorAll('#nouto-valinnat .lv-tekstit label')].map(l => l.textContent.trim() + (l.querySelector('input').checked ? '*' : '')).join(' | ') }));
    tulos('jae: tekstivalinta laatikossa', tv.tv && /Raamattu 1933\/38\*/.test(tv.tekstit), tv.tekstit);
    await kehys().click('#nouto-vie');
    await s.waitForFunction(() => !document.querySelector('iframe.nouto-kehys') && document.querySelector('#lukija h1'), null, { timeout: 60000 }).catch(() => {});
    const h1 = await s.evaluate(() => (document.querySelector('#lukija h1') || {}).textContent || '');
    tulos('jae: Lukimeen tuo jakeen', !!h1, h1);
  }

  tulos('ei pyyntöjä sivustoille suoraan', !suorat.length, suorat.slice(0, 3).join(' '));
  tulos('ei sivuvirheitä', !virheet.length, virheet.slice(0, 3).join(' | '));
  await b.close();
  palvelin.close();
  console.log(virheita ? virheita + ' vikaa' : 'kaikki kunnossa');
  process.exit(virheita ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
