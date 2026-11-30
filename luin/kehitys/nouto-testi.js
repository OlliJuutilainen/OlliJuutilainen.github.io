// Noudon testi: lukemiston osuma lukimeen ilman lisäosaa. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/nouto-testi.js
// 1. Workerin reitti /api/nouto (oikea koodi, Noden fetch korvattu keksityillä sivustoilla): vain POST, vain luettelon
//    palvelimet, uudelleenohjauksen kohdekin tarkistetaan, vain teksti, kokoraja, virheet JSONina, lopullinen osoite otsakkeessa.
// 2. Palvelinlista luin/hakemisto/palvelimet.txt = luettelon osoitteiden palvelimet (julkaise.js:n tuote).
// 3. Selain: sivustot.html:n osumassa on lukimeen-linkki; latomo.html#nouda= hakee keksityn sivun workerin kautta
//    (sovitteeton, windows-1252, alaviite toisella sivulla), leikkaa sen lisäosan leikkurilla ja vie lukimeen; yksikään pyyntö ei mene
//    sivustolle suoraan. Luettelon ulkopuolinen osoite jättää Latomoon syyn ja linkin sivulle.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const JUURI = path.resolve(__dirname, '../..');
const TYYPIT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.md': 'text/markdown', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const API = 'https://tusinasaa-worker.ollijuutilainen.workers.dev/api/';
let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }

// Keksityt sivustot: sovitteeton sivu windows-1252:na ilman charsetia otsakkeessa (merkistö metasta), alaviite toisella sivulla.
const latin1 = s => Buffer.from(s, 'latin1');
const KAPPALE = 'Filosofit ovat vain selittäneet maailmaa eri tavoin, mutta tärkeintä on sen muuttaminen. Tämä kappale on täytettä, ' +
  'jotta lukukelpoinen teksti on tarpeeksi pitkä leikkurille ja Readabilitylle, joka karsii lyhyet sivut pois. ';
const SIVUT = {
  'https://ollijuutilainen.github.io/luin/hakemisto/palvelimet.txt': { tyyppi: 'text/plain', body: '# testi\nkirjasto.example.org\nwww.marxists.org\nmarxists.org\n' },
  'https://kirjasto.example.org/testi/teesit.htm': { tyyppi: 'text/html', body: latin1('<!DOCTYPE html><html><head>' +
    '<meta http-equiv="Content-Type" content="text/html; charset=windows-1252"><title>Teesit Feuerbachista</title></head><body>' +
    '<p><a href="../index.htm">Arkisto</a></p><h1>Teesit Feuerbachista</h1>' +
    '<p>' + KAPPALE + 'Ensimmäinen teesi.<sup><a href="viitteet.htm#n1">1</a></sup></p>' +
    [2, 3, 4, 5, 6].map(n => '<p>' + KAPPALE + 'Teesi ' + n + '.</p>').join('') + '</body></html>') },
  'https://kirjasto.example.org/testi/viitteet.htm': { tyyppi: 'text/html; charset=utf-8', body: '<html><body><p id="n1">1. Viitteen teksti ' +
    'kertoo, mistä teesit löytyivät.</p></body></html>' },
  'http://marxists.org/vanha': { tila: 301, location: 'https://kirjasto.example.org/testi/teesit.htm' },
  'https://www.marxists.org/ulos': { tila: 302, location: 'https://example.com/' },
  'https://www.marxists.org/kuva.png': { tyyppi: 'image/png', body: Buffer.from([137, 80, 78, 71]) },
  'https://www.marxists.org/iso.htm': { tyyppi: 'text/html', pituus: 40 * 1024 * 1024, body: '<p>x</p>' },
};
const pyynnot = [];
globalThis.fetch = async (u, o) => {
  u = typeof u === 'string' ? u : u.url;
  pyynnot.push({ u, ua: o && o.headers && o.headers['User-Agent'] });
  const s = SIVUT[u];
  if (!s) return new Response('ei ole', { status: 404, headers: { 'Content-Type': 'text/html' } });
  if (s.tila) return new Response(null, { status: s.tila, headers: { Location: s.location } });
  const h = { 'Content-Type': s.tyyppi };
  if (s.pituus) h['Content-Length'] = String(s.pituus);
  return new Response(s.body, { status: 200, headers: h });
};

(async () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'luin-worker-')), 'index.mjs');
  fs.writeFileSync(f, fs.readFileSync(path.join(JUURI, 'worker/src/index.js')));
  const worker = (await import(f)).default;
  const ALKU = 'https://ollijuutilainen.github.io';
  const kutsu = (u, o = {}) => worker.fetch(new Request(API + 'nouto', { method: o.method || 'POST', body: o.method === 'GET' ? undefined : u,
    headers: { Origin: ALKU, 'Content-Type': 'text/plain;charset=UTF-8' } }), {}, {});
  const json = async r => { try { return await r.clone().json(); } catch (e) { return {}; } };

  // 1. Reitti.
  {
    let r = await kutsu('', { method: 'GET' });
    tulos('worker: GET torjutaan', r.status === 405, r.status);
    r = await kutsu('javascript:alert(1)');
    tulos('worker: kelvoton osoite', r.status === 400 && (await json(r)).error === 'bad_url', r.status);
    r = await kutsu('https://example.com/');
    tulos('worker: luettelon ulkopuolinen palvelin', r.status === 403 && (await json(r)).error === 'not_listed', r.status);
    r = await kutsu('https://www.marxists.org:8443/x');
    tulos('worker: muu portti torjutaan', r.status === 400, r.status);
    const ennen = pyynnot.length;
    r = await kutsu('https://www.marxists.org/ulos');
    tulos('worker: uudelleenohjaus luettelon ulkopuolelle torjutaan', r.status === 403 && !pyynnot.slice(ennen).some(p => /example\.com/.test(p.u)),
      r.status + ' ' + pyynnot.slice(ennen).map(p => p.u).join(' '));
    r = await kutsu('http://marxists.org/vanha#n1');
    const teksti = Buffer.from(await r.arrayBuffer()).toString('latin1');
    tulos('worker: uudelleenohjaus, lopullinen osoite otsakkeessa, tavut ja tyyppi sellaisinaan, #-osa ei lähde',
      r.status === 200 && r.headers.get('X-Luin-Osoite') === 'https://kirjasto.example.org/testi/teesit.htm' &&
      /X-Luin-Osoite/i.test(r.headers.get('Access-Control-Expose-Headers') || '') && r.headers.get('Content-Type') === 'text/html' &&
      teksti.includes('Ensimmäinen teesi') && r.headers.get('Access-Control-Allow-Origin') === ALKU && !pyynnot.some(p => p.u.includes('#')),
      r.status + ' ' + r.headers.get('X-Luin-Osoite'));
    tulos('worker: rehellinen User-Agent', pyynnot.filter(p => /marxists|kirjasto/.test(p.u)).every(p => /LuinNouto/.test(p.ua || '')));
    r = await kutsu('https://www.marxists.org/puuttuu.htm');
    let j = await json(r);
    tulos('worker: sivuston 404 → 502 ja tila', r.status === 502 && j.error === 'upstream' && j.status === 404, r.status + ' ' + JSON.stringify(j));
    r = await kutsu('https://www.marxists.org/kuva.png');
    tulos('worker: vain teksti', r.status === 415 && (await json(r)).error === 'not_text', r.status);
    r = await kutsu('https://www.marxists.org/iso.htm');
    tulos('worker: kokoraja', r.status === 413, r.status);
  }

  // 2. Palvelinlista.
  {
    const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, ' ').toLowerCase();
    const slug = s => norm(s.replace(/…$/, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const kansio = path.join(JUURI, 'luin/hakemisto'), hostit = new Set();
    for (const t of fs.readdirSync(kansio).filter(x => /^otsikot.*\.txt$/.test(x))) {
      let sivu = null, ed = '';
      for (const rivi of fs.readFileSync(path.join(kansio, t), 'utf8').split('\n')) {
        const p = rivi.split('\t');
        if (p.length === 3 && p[0][0] === '#') { sivu = { alku: p[1], loppu: p[2] }; ed = ''; continue; }
        if (p.length >= 5 && sivu) {
          ed = ed.slice(0, p[2].charCodeAt(0) - 48) + p[2].slice(1);
          hostit.add(new URL(sivu.alku + ed.replace('\u0001', slug(p[0])) + sivu.loppu).hostname.toLowerCase());
        }
      }
    }
    const lista = new Set(fs.readFileSync(path.join(kansio, 'palvelimet.txt'), 'utf8').split('\n').map(s => s.trim()).filter(s => s && s[0] !== '#'));
    const puuttuu = [...hostit].filter(h => !lista.has(h)), ylim = [...lista].filter(h => !hostit.has(h));
    tulos('palvelimet.txt = luettelon palvelimet', hostit.size > 100 && !puuttuu.length && !ylim.length,
      hostit.size + ' palvelinta; puuttuu ' + puuttuu.join(' ') + '; ylimääräisiä ' + ylim.join(' '));
  }

  // 3. Selain.
  const palvelin = http.createServer((q, r) => {
    const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
    if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYYPIT[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(r);
  });
  await new Promise(v => palvelin.listen(0, v));
  const OSOITE = 'http://localhost:' + palvelin.address().port + '/';
  const env = { ALLOWED_ORIGINS: OSOITE.replace(/\/$/, '') };
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const suorat = [];
  await ctx.route(API + '**', async route => {
    const q = route.request();
    const res = await worker.fetch(new Request(q.url(), { method: q.method(), headers: await q.allHeaders(),
      body: ['GET', 'HEAD', 'OPTIONS'].includes(q.method()) ? undefined : q.postData() }), env, {});
    const h = {}; res.headers.forEach((v, k) => { h[k] = v; });
    await route.fulfill({ status: res.status, headers: h, body: Buffer.from(await res.arrayBuffer()) });
  });
  await ctx.route(/^https?:\/\/(?!localhost)(?!tusinasaa-worker)/, r => { suorat.push(r.request().url()); return r.abort(); });
  const s = await ctx.newPage();
  const virheet = [];
  s.on('pageerror', e => virheet.push(e.message));

  // Lukemiston osuma.
  await s.goto(OSOITE + 'luin/sivustot.html');
  await s.fill('#s-haku', 'paradoxes and their logic');
  await s.waitForFunction(() => document.querySelector('#osumat a.lukimeen'), null, { timeout: 30000 }).catch(() => {});
  const osuma = await s.evaluate(() => {
    const n = document.querySelector('#osumat a.lukimeen'), a = n && n.parentElement.querySelector('a');
    return n && { teksti: n.textContent, href: n.getAttribute('href'), alkup: a.getAttribute('href'), kohde: n.target };
  });
  tulos('lukemisto: osumassa lukimeen-linkki Latomon noutoon', !!osuma && osuma.teksti === 'lukimeen' && osuma.kohde === '_blank' &&
    osuma.href === 'latomo.html#nouda=' + encodeURIComponent(osuma.alkup), JSON.stringify(osuma));

  // Finlex (teksti syntyy sivun skriptistä): osuma ilman lukimeen-linkkiä.
  await s.fill('#s-haku', 'KKO:2002:55');
  await s.waitForFunction(() => [...document.querySelectorAll('#osumat > li')].some(li => /Finlex/.test(li.getAttribute('data-sivu')) &&
    li.querySelector('ol.osumat li')), null, { timeout: 60000 }).catch(() => {});
  const fx = await s.evaluate(() => {
    const li = [...document.querySelectorAll('#osumat > li')].find(x => /Finlex/.test(x.getAttribute('data-sivu')));
    return li ? { osumia: li.querySelectorAll('ol.osumat li').length, linkkeja: li.querySelectorAll('a.lukimeen').length } : null;
  });
  tulos('lukemisto: Finlexin osumassa ei lukimeen-linkkiä', !!fx && fx.osumia > 0 && fx.linkkeja === 0, JSON.stringify(fx));

  // Nouto lukimeen.
  await s.goto(OSOITE + 'luin/latomo.html#nouda=' + encodeURIComponent('https://kirjasto.example.org/testi/teesit.htm'));
  await s.waitForURL(/luin\.html/, { timeout: 30000 }).catch(() => {});
  await s.waitForTimeout(800);
  const pino = await s.evaluate(async () => {
    const l = JSON.parse(localStorage.getItem('luin-lista') || '[]'), e = l[0];
    return e && { title: e.title, md: await LuinTekstit.lue(e.id) };
  });
  tulos('nouto: teksti pinoon otsikolla', !!pino && pino.title === 'Teesit Feuerbachista', JSON.stringify(pino && pino.title) + ' ' + s.url());
  tulos('nouto: merkistö metasta (windows-1252)', !!pino && /Ensimmäinen teesi/.test(pino.md) && !/�/.test(pino.md));
  tulos('nouto: toisen sivun alaviite haettu välityksellä', !!pino && /\[\^viite-1\]:\s*Viitteen teksti kertoo, mistä teesit löytyivät/.test(pino.md),
    pino && (pino.md.match(/\^1\^|\[\^viite[^\n]*/g) || []).join(' | '));
  tulos('nouto: lähde-kenttä on sivun osoite', !!pino && /lähde: https:\/\/kirjasto\.example\.org\/testi\/teesit\.htm/.test(pino.md));
  tulos('nouto: ei suoria pyyntöjä sivustolle', !suorat.some(u => /kirjasto\.example/.test(u)), suorat.join(' '));

  // Luettelon ulkopuolinen.
  await s.goto(OSOITE + 'luin/latomo.html#nouda=' + encodeURIComponent('https://example.com/artikkeli'));
  await s.waitForFunction(() => /Ei onnistunut/.test(document.querySelector('#nouto-tila').textContent), null, { timeout: 15000 }).catch(() => {});
  const virhe = await s.evaluate(() => ({ t: document.querySelector('#nouto-tila').textContent, a: (document.querySelector('#nouto-tila a') || {}).href,
    nakyy: !document.querySelector('#nouto').hidden, hash: location.hash, url: location.pathname }));
  tulos('nouto: luettelon ulkopuolinen jää Latomoon syyn ja linkin kanssa', virhe.nakyy && /lukemiston luettelossa/.test(virhe.t) &&
    virhe.a === 'https://example.com/artikkeli' && !virhe.hash && /latomo\.html$/.test(virhe.url), JSON.stringify(virhe));

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await b.close(); palvelin.close();
  console.log(virheita ? virheita + ' vikaa.' : 'Kaikki kunnossa.');
  process.exit(virheita ? 1 : 0);
})();
