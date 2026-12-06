// Noudon testi: lukemiston osuma lukimeen ilman lisäosaa. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/nouto-testi.js
// 1. Workerin reitti /api/nouto (oikea koodi, Noden fetch korvattu keksityillä sivustoilla): vain POST, vain luettelon
//    palvelimet (www. ja ilman samat), uudelleenohjauksen kohdekin tarkistetaan, ohjausketjun evästeet, vain teksti, kokoraja,
//    virheet JSONina, lopullinen osoite otsakkeessa.
// 2. Palvelinlista luin/hakemisto/palvelimet.txt = luettelon osoitteiden palvelimet (julkaise.js:n tuote).
// 3. Selain: sivustot.html:n osumassa on lukimeen-linkki (ei Finlexille eikä torjuville); luin.html#nouda= hakee keksityn sivun
//    workerin kautta (sovitteeton, windows-1252, alaviite toisella sivulla) Latomolla näkymättömässä kehyksessä ja avaa sen
//    lukimessa: pääikkuna ei käy Latomossa, eikä yksikään pyyntö mene sivustolle suoraan. Luettelon ulkopuolinen osoite jättää
//    pinoon syyn ja linkin sivulle; samoin suoraan avattu latomo.html#nouda= Latomoon.
// 4. Latomon Hae: osoitteesta leike tekstikenttään samalla noudolla; epäonnistuessa syy, linkki ja kehotus lisäosaan.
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
  'https://ollijuutilainen.github.io/luin/hakemisto/palvelimet.txt': { tyyppi: 'text/plain', body: '# testi\nkirjasto.example.org\nwww.marxists.org\nmarxists.org\n# Peilit\ngutenberg.pglaf.org\n' },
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
  // www. ohjaa paljaaseen, jota listassa ei ole (Access to Insight).
  'https://www.kirjasto.example.org/x': { tila: 301, location: 'https://kirjasto.example.org/testi/viitteet.htm' },
  // OJS: kielieväste ja ohjaus samaan osoitteeseen; evästeen kanssa sivu.
  'https://kirjasto.example.org/ojs': { eväste: 'currentLocale=fi; path=/', body: '<p>Artikkeli.</p>', tyyppi: 'text/html' },
  // Robottitarkistukset: Cloudflare ja AWS WAF otsakkeista, Anubis sivusta (200).
  'https://kirjasto.example.org/cf': { tila: 403, otsakkeet: { 'cf-mitigated': 'challenge' }, tyyppi: 'text/html', body: '<title>Just a moment...</title>' },
  'https://kirjasto.example.org/waf': { tila: 202, otsakkeet: { 'x-amzn-waf-action': 'challenge' }, tyyppi: 'text/html', body: '<script src="https://x.token.awswaf.com/x/challenge.js"></script>' },
  'https://kirjasto.example.org/anubis': { tyyppi: 'text/html', body: '<!doctype html><html><head><title>Making sure you&#39;re not a bot!</title></head><body>' +
    '<script id="anubis_challenge" type="application/json">{"rules":{"difficulty":4}}</script><p>Loading...</p></body></html>' },
  // Project Gutenbergin kirja peilissä (Ebookmakerin kehys); gutenberg.org:ta ei pyydetä.
  'https://gutenberg.pglaf.org/cache/epub/12345/pg12345-images.html': { tyyppi: 'text/html', body: '<!DOCTYPE html><html lang="fi"><head>' +
    '<meta charset="utf-8"><title>Teesit Feuerbachista | Project Gutenberg</title><meta name="dc.title" content="Teesit Feuerbachista">' +
    '<meta name="dc.creator" content="Marx, Karl, 1818-1883"><meta name="dc.language" content="fi"></head><body>' +
    '<section class="pg-boilerplate"><h2>The Project Gutenberg eBook</h2></section><div id="pg-start-separator"></div>' +
    '<h1>Teesit Feuerbachista</h1>' + [1, 2, 3, 4, 5].map(n => '<p>' + KAPPALE + 'Peilin teesi ' + n + '.</p>').join('') +
    '<div id="pg-end-separator"></div><section class="pg-boilerplate"><p>End of the Project Gutenberg eBook</p></section></body></html>' },
};
const pyynnot = [];
globalThis.fetch = async (u, o) => {
  u = typeof u === 'string' ? u : u.url;
  const otsakkeet = (o && o.headers) || {};
  pyynnot.push({ u, ua: otsakkeet['User-Agent'], keksi: otsakkeet.Cookie || '' });
  const s = SIVUT[u];
  if (!s) return new Response('ei ole', { status: 404, headers: { 'Content-Type': 'text/html' } });
  if (s.eväste && !/currentLocale=fi/.test(otsakkeet.Cookie || '')) {
    const h = new Headers({ Location: u });
    h.append('Set-Cookie', s.eväste); h.append('Set-Cookie', 'session=abc; path=/; secure; httponly');
    return new Response(null, { status: 302, headers: h });
  }
  if (s.tila && s.location) return new Response(null, { status: s.tila, headers: { Location: s.location } });
  const h = Object.assign({ 'Content-Type': s.tyyppi }, s.otsakkeet || {});
  if (s.tila) return new Response(s.body, { status: s.tila, headers: h });
  if (s.pituus) h['Content-Length'] = String(s.pituus);
  return new Response(s.body, { status: 200, headers: h });
};

(async () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'luin-worker-')), 'index.mjs');
  fs.writeFileSync(f, fs.readFileSync(path.join(JUURI, 'worker/src/index.js')));
  // index.js tuo vahdin (./vahti.js); package.json tekee siitäkin ES-moduulin.
  fs.copyFileSync(path.join(JUURI, 'worker/src/vahti.js'), path.join(path.dirname(f), 'vahti.js'));
  fs.writeFileSync(path.join(path.dirname(f), 'package.json'), '{"type":"module"}');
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
    r = await kutsu('https://www.kirjasto.example.org/x');
    tulos('worker: www. ja paljas verkkotunnus ovat sama palvelin', r.status === 200 &&
      r.headers.get('X-Luin-Osoite') === 'https://kirjasto.example.org/testi/viitteet.htm', r.status);
    const e0 = pyynnot.length;
    r = await kutsu('https://kirjasto.example.org/ojs');
    const ojs = pyynnot.slice(e0);
    tulos('worker: ohjausketjun evästeet seuraavalle pyynnölle', r.status === 200 && ojs.length === 2 && !ojs[0].keksi &&
      ojs[1].keksi === 'currentLocale=fi; session=abc', r.status + ' ' + JSON.stringify(ojs.map(p => p.keksi)));
    r = await kutsu('https://kirjasto.example.org/cf'); j = await json(r);
    const r2 = await kutsu('https://kirjasto.example.org/waf'), j2 = await json(r2);
    tulos('worker: robottitarkistus otsakkeista (Cloudflare 403, AWS WAF 202) → challenge, ei sivua', r.status === 502 && j.error === 'challenge' &&
      j.tarkistus === 'Cloudflare' && j.status === 403 && r2.status === 502 && j2.error === 'challenge' && j2.tarkistus === 'AWS WAF',
      JSON.stringify([j, j2]));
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
    // Peilit (# Peilit -rivin jälkeen) ovat nouto.js:n peili()-kohteita, eivät luettelon osoitteita.
    const rivit = fs.readFileSync(path.join(kansio, 'palvelimet.txt'), 'utf8').split('\n').map(s => s.trim()), pr = rivit.findIndex(s => /^# Peilit/.test(s));
    const lista = new Set(rivit.slice(0, pr < 0 ? rivit.length : pr).filter(s => s && s[0] !== '#'));
    const peilit = pr < 0 ? [] : rivit.slice(pr + 1).filter(s => s && s[0] !== '#'), nouto = fs.readFileSync(path.join(JUURI, 'luin/nouto.js'), 'utf8');
    const puuttuu = [...hostit].filter(h => !lista.has(h)), ylim = [...lista].filter(h => !hostit.has(h));
    tulos('palvelimet.txt = luettelon palvelimet', hostit.size > 100 && !puuttuu.length && !ylim.length,
      hostit.size + ' palvelinta; puuttuu ' + puuttuu.join(' ') + '; ylimääräisiä ' + ylim.join(' '));
    tulos('palvelimet.txt: peilit ovat nouto.js:n peilejä', peilit.length > 0 && peilit.every(h => nouto.includes("'https://" + h + '/')), peilit.join(' '));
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
  tulos('lukemisto: osumassa lukimeen-linkki lukimen noutoon', !!osuma && osuma.teksti === 'lukimeen' && osuma.kohde === '_blank' &&
    osuma.href === '../luin.html#nouda=' + encodeURIComponent(osuma.alkup), JSON.stringify(osuma));
  const tyyli = await s.evaluate(() => {
    const n = document.querySelector('#osumat a.lukimeen'), c = getComputedStyle(n), v = n.previousSibling;
    const r = document.createRange(); r.selectNodeContents(v);
    return { tt: c.textTransform, ls: c.letterSpacing, deko: c.textDecorationLine, vali: v.className, valiLeveys: Math.round(r.getBoundingClientRect().width) };
  });
  tulos('lukemisto: linkki versaalina ilman alleviivausta, hajurako välilyönnissä', tyyli.tt === 'uppercase' && tyyli.deko === 'none' &&
    tyyli.vali === 'lk-vali' && tyyli.valiLeveys >= 14, JSON.stringify(tyyli));

  // Finlex (teksti syntyy sivun skriptistä): osuma ilman lukimeen-linkkiä.
  await s.fill('#s-haku', 'KKO:2002:55');
  await s.waitForFunction(() => [...document.querySelectorAll('#osumat > li')].some(li => /Finlex/.test(li.getAttribute('data-sivu')) &&
    li.querySelector('ol.osumat li')), null, { timeout: 60000 }).catch(() => {});
  const fx = await s.evaluate(() => {
    const li = [...document.querySelectorAll('#osumat > li')].find(x => /Finlex/.test(x.getAttribute('data-sivu')));
    return li ? { osumia: li.querySelectorAll('ol.osumat li').length, linkkeja: li.querySelectorAll('a.lukimeen').length } : null;
  });
  tulos('lukemisto: Finlexin osumassa ei lukimeen-linkkiä', !!fx && fx.osumia > 0 && fx.linkkeja === 0, JSON.stringify(fx));

  // Torjuvat sivustot (Logos) ilman linkkiä.
  await s.fill('#s-haku', 'Descartes, René');
  await s.waitForFunction(() => [...document.querySelectorAll('#osumat > li')].some(li => /Logos/.test(li.getAttribute('data-sivu'))), null, { timeout: 30000 }).catch(() => {});
  const lg = await s.evaluate(() => {
    const li = [...document.querySelectorAll('#osumat > li')].find(x => /Logos/.test(x.getAttribute('data-sivu')));
    if (!li) return null;
    const b = li.querySelector('button.r-otsake'); if (b.getAttribute('aria-expanded') !== 'true') b.click();
    return { osumia: li.querySelectorAll('ol.osumat li').length, linkkeja: li.querySelectorAll('a.lukimeen').length };
  });
  tulos('lukemisto: torjuvan sivuston (Logos) osumassa ei lukimeen-linkkiä', !!lg && lg.osumia > 0 && lg.linkkeja === 0, JSON.stringify(lg));

  // Nouto suoraan lukimeen: pääikkuna ei käy Latomossa.
  const kaynnit = [];
  s.on('framenavigated', fr => { if (fr === s.mainFrame()) kaynnit.push(fr.url()); });
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent('https://kirjasto.example.org/testi/teesit.htm'));
  const haetaan = await s.evaluate(() => document.querySelector('#viesti').textContent);
  await s.waitForFunction(() => /#id=/.test(location.hash), null, { timeout: 40000 }).catch(() => {});
  await s.waitForTimeout(500);
  const pino = await s.evaluate(async () => {
    const l = JSON.parse(localStorage.getItem('luin-lista') || '[]'), e = l[0];
    return e && { title: e.title, md: await LuinTekstit.lue(e.id), kehyksia: document.querySelectorAll('iframe').length, lukija: !document.querySelector('#lukija').hidden };
  });
  tulos('nouto: pino ilmoittaa haun', /^Haetaan lukimeen: kirjasto\.example\.org\/testi\/teesit\.htm…$/.test(haetaan), haetaan);
  tulos('nouto: teksti pinoon ja auki lukimessa', !!pino && pino.title === 'Teesit Feuerbachista' && pino.lukija && /#id=p-teesit-feuerbachista$/.test(s.url()),
    JSON.stringify(pino && pino.title) + ' ' + s.url());
  tulos('nouto: pääikkuna ei käy Latomossa, kehys poistettu', !kaynnit.some(u => /latomo/.test(u)) && !!pino && pino.kehyksia === 0, kaynnit.join(' '));
  tulos('nouto: merkistö metasta (windows-1252)', !!pino && /Ensimmäinen teesi/.test(pino.md) && !/�/.test(pino.md));
  tulos('nouto: toisen sivun alaviite haettu välityksellä', !!pino && /\[\^viite-1\]:\s*Viitteen teksti kertoo, mistä teesit löytyivät/.test(pino.md),
    pino && (pino.md.match(/\^1\^|\[\^viite[^\n]*/g) || []).join(' | '));
  tulos('nouto: lähde-kenttä on sivun osoite', !!pino && /lähde: https:\/\/kirjasto\.example\.org\/testi\/teesit\.htm/.test(pino.md));
  tulos('nouto: ei suoria pyyntöjä sivustolle', !suorat.some(u => /kirjasto\.example/.test(u)), suorat.join(' '));

  // Project Gutenberg: osumassa on lukimeen-linkki, ja nouto hakee kirjan peilistä; lähde on kirjan sivu gutenberg.org:ssa.
  await s.goto(OSOITE + 'luin/sivustot.html');
  await s.fill('#s-haku', 'Kalevala');
  await s.waitForFunction(() => [...document.querySelectorAll('#osumat > li')].some(li => /Gutenberg/.test(li.getAttribute('data-sivu'))), null, { timeout: 60000 }).catch(() => {});
  const pg = await s.evaluate(() => {
    const li = [...document.querySelectorAll('#osumat > li')].find(x => /^Project Gutenberg$/.test(x.getAttribute('data-sivu')));
    if (!li) return null;
    const b = li.querySelector('button.r-otsake'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click();
    return { osumia: li.querySelectorAll('ol.osumat li').length, linkkeja: li.querySelectorAll('a.lukimeen').length };
  });
  tulos('lukemisto: Gutenbergin osumassa lukimeen-linkki', !!pg && pg.osumia > 0 && pg.linkkeja === pg.osumia, JSON.stringify(pg));
  const ePg = pyynnot.length;
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent('https://www.gutenberg.org/ebooks/12345'));
  await s.waitForFunction(() => /#id=/.test(location.hash), null, { timeout: 40000 }).catch(() => {});
  await s.waitForTimeout(300);
  const pgMd = await s.evaluate(async () => { const l = JSON.parse(localStorage.getItem('luin-lista') || '[]'); return l[0] && { title: l[0].title, md: await LuinTekstit.lue(l[0].id) }; });
  const pgHaut = pyynnot.slice(ePg).map(p => p.u).filter(u => /gutenberg/.test(u));
  tulos('nouto: Gutenbergin kirja peilistä, lähde kirjan sivu, gutenberg.org:ta ei pyydetä', !!pgMd && /Peilin teesi 5/.test(pgMd.md) &&
    /lähde: https:\/\/www\.gutenberg\.org\/ebooks\/12345/.test(pgMd.md) && pgHaut.length === 1 && /^https:\/\/gutenberg\.pglaf\.org\/cache\/epub\/12345\/pg12345-images\.html$/.test(pgHaut[0]),
    JSON.stringify({ haut: pgHaut, title: pgMd && pgMd.title }));
  await s.addScriptTag({ url: OSOITE + 'luin/nouto.js' });
  const peilit = await s.evaluate(() => ['https://gutenberg.org/ebooks/7.html.images', 'https://www.gutenberg.org/cache/epub/7/pg7.txt', 'https://www.gutenberg.org/files/7/7-h/7-h.htm',
    'https://www.gutenberg.org/ebooks/author/7', 'https://www.gutenberg.org/'].map(u => window.LuinNouto ? window.LuinNouto._peili(u) : null));
  tulos('nouto: Gutenbergin kirjan osoitteet peiliin, muut ennallaan', peilit.slice(0, 3).every(u => u === 'https://gutenberg.pglaf.org/cache/epub/7/pg7-images.html') &&
    peilit[3] === 'https://www.gutenberg.org/ebooks/author/7' && peilit[4] === 'https://www.gutenberg.org/', JSON.stringify(peilit));

  // Robottitarkistus (Anubis 200): syy pinoon, tarkistussivu ei tekstiksi.
  const nAnubis = await s.evaluate(() => JSON.parse(localStorage.getItem('luin-lista') || '[]').length);
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent('https://kirjasto.example.org/anubis'));
  await s.waitForFunction(() => /ei saatu lukimeen/.test(document.querySelector('#viesti').textContent), null, { timeout: 20000 }).catch(() => {});
  const an = await s.evaluate(() => ({ t: document.querySelector('#viesti').textContent, n: JSON.parse(localStorage.getItem('luin-lista') || '[]').length }));
  tulos('nouto: Anubis-tarkistussivu → syy, ei pinoon', /robottitarkistuksen \(Anubis\)/.test(an.t) && an.n === nAnubis, JSON.stringify(an));
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent('https://kirjasto.example.org/cf'));
  await s.waitForFunction(() => /ei saatu lukimeen/.test(document.querySelector('#viesti').textContent), null, { timeout: 20000 }).catch(() => {});
  const cf = await s.evaluate(() => document.querySelector('#viesti').textContent);
  tulos('nouto: Cloudflare-tarkistus workerilta → syy', /robottitarkistuksen \(Cloudflare\)/.test(cf), cf);

  // Luettelon ulkopuolinen: syy ja linkki pinoon.
  kaynnit.length = 0;
  await s.goto(OSOITE + 'luin.html#nouda=' + encodeURIComponent('https://example.com/artikkeli'));
  await s.waitForFunction(() => /ei saatu lukimeen/.test(document.querySelector('#viesti').textContent), null, { timeout: 20000 }).catch(() => {});
  const virhe = await s.evaluate(() => ({ t: document.querySelector('#viesti').textContent, a: (document.querySelector('#viesti a') || {}).href,
    kehyksia: document.querySelectorAll('iframe').length, hash: location.hash, url: location.pathname }));
  tulos('nouto: luettelon ulkopuolinen jää pinoon syyn ja linkin kanssa', /Tekstiä ei saatu lukimeen: sivusto ei ole lukemiston luettelossa/.test(virhe.t) &&
    virhe.a === 'https://example.com/artikkeli' && !virhe.kehyksia && /luin\.html$/.test(virhe.url) && !kaynnit.some(u => /latomo/.test(u)), JSON.stringify(virhe));

  // Suoraan avattu latomo.html#nouda= toimii yhä näkyvänä.
  await s.goto(OSOITE + 'luin/latomo.html#nouda=' + encodeURIComponent('https://example.com/artikkeli'));
  await s.waitForFunction(() => /Ei onnistunut/.test(document.querySelector('#nouto-tila').textContent), null, { timeout: 15000 }).catch(() => {});
  const lv = await s.evaluate(() => ({ t: document.querySelector('#nouto-tila').textContent, nakyy: !document.querySelector('#nouto').hidden }));
  tulos('nouto: suoraan avattu Latomo näyttää syyn', lv.nakyy && /lukemiston luettelossa/.test(lv.t), JSON.stringify(lv));

  // Latomon Hae: leike tekstikenttään (Latomosta ei lähdetä), virheestä syy, linkki sivulle ja kehotus lisäosaan.
  kaynnit.length = 0;
  await s.goto(OSOITE + 'luin/latomo.html');
  const vanhaMd = 'Vanha teksti, joka jää, jos haku ei onnistu.';
  await s.fill('#md', vanhaMd);
  await s.fill('#hae-osoite', 'https://example.com/artikkeli');
  await s.click('#hae');
  await s.waitForFunction(() => /Ei onnistunut/.test(document.querySelector('#hae-tila').textContent), null, { timeout: 15000 }).catch(() => {});
  const hv = await s.evaluate(() => ({ t: document.querySelector('#hae-tila').textContent, a: (document.querySelector('#hae-tila a') || {}).href,
    md: document.querySelector('#md').value, nappi: !document.querySelector('#hae').disabled }));
  tulos('latomo: Hae luettelon ulkopuolelta: syy, linkki ja kehotus lisäosaan, teksti ennallaan', /^Ei onnistunut: sivusto ei ole lukemiston luettelossa\. Avaa sivu itse .*lukimeen-lisäosalla/.test(hv.t) &&
    hv.a === 'https://example.com/artikkeli' && hv.md === vanhaMd && hv.nappi, JSON.stringify(hv));
  await s.fill('#hae-osoite', 'ftp://kirjasto.example.org/x');
  await s.press('#hae-osoite', 'Enter');
  const kelvoton = await s.evaluate(() => document.querySelector('#hae-tila').textContent);
  tulos('latomo: Hae torjuu muun kuin verkko-osoitteen', /^Osoite ei kelpaa/.test(kelvoton), kelvoton);
  await s.fill('#hae-osoite', 'kirjasto.example.org/testi/teesit.htm');
  await s.press('#hae-osoite', 'Enter');
  await s.waitForFunction(() => /Leikattu/.test(document.querySelector('#hae-tila').textContent), null, { timeout: 30000 }).catch(() => {});
  const ht = await s.evaluate(() => ({ t: document.querySelector('#hae-tila').textContent, md: document.querySelector('#md').value,
    sarja: document.querySelector('#sarja').value, url: location.pathname, nouto: !document.querySelector('#nouto').hidden }));
  tulos('latomo: Hae leikkaa sivun tekstikenttään (https:// lisätään, Latomosta ei lähdetä)', /^Leikattu tekstikenttään\./.test(ht.t) &&
    /^---\n[\s\S]*leikattu:/.test(ht.md) && /Ensimmäinen teesi/.test(ht.md) && /\[\^viite-1\]:/.test(ht.md) && !ht.sarja &&
    /latomo\.html$/.test(ht.url) && !ht.nouto && !kaynnit.some(u => /luin\.html/.test(u)), JSON.stringify(Object.assign({}, ht, { md: ht.md.slice(0, 160) })));
  await s.click('#avaa');
  await s.waitForFunction(() => /#id=/.test(location.hash), null, { timeout: 20000 }).catch(() => {});
  const avattu = await s.evaluate(async () => {
    const l = JSON.parse(localStorage.getItem('luin-lista') || '[]');
    return { url: location.pathname + location.hash, nimet: l.map(e => e.title) };
  });
  tulos('latomo: haettu teksti aukeaa lukimessa', /luin\.html#id=/.test(avattu.url) && avattu.nimet.filter(n => n === 'Teesit Feuerbachista').length >= 1,
    JSON.stringify(avattu));
  tulos('latomo: Hae ei pyydä sivustoa suoraan', !suorat.some(u => /kirjasto\.example|example\.com/.test(u)), suorat.join(' '));

  tulos('ei sivuvirheitä', !virheet.length, virheet.join(' | '));
  await b.close(); palvelin.close();
  console.log(virheita ? virheita + ' vikaa.' : 'Kaikki kunnossa.');
  process.exit(virheita ? 1 : 0);
})();
