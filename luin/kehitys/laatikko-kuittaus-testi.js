// Postihuilun kuittaukset vastaanottajalla. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/laatikko-kuittaus-testi.js
// Workerin oikea koodi muistissa olevalla KV:llä. Tarkistaa: käsikirjastoon kantautunut mainitaan (teksti jo käsikirjana,
// luokittelu merkintäpaketissa, sekoitus pinoon tulleiden kanssa); laatikossa ollut mutta kantautumaton teksti mainitaan
// syineen painalluksesta (HTTP-virhe, jäsennys, tallennustila; yksi ja monta), ei automaattisesta hausta; kaatunutta ei kirjata
// nähdyksi, joten se tulee, kun syy poistuu; asetusten tallennus kertoo saman.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const TYYPIT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const API = 'https://tusinasaa-worker.ollijuutilainen.workers.dev/api/luin';
const KOODI = 'torikaffeillaonhemmetinmukavaa';
const UUSINTA = ' yritetään uudelleen seuraavalla haulla.';

let virheita = 0;
function tulos(nimi, ok, tieto) { if (!ok) virheita++; console.log((ok ? 'OK   ' : 'VIKA ') + nimi + (tieto ? ' – ' + tieto : '')); }

async function lataaWorker() {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'luin-worker-')), 'index.mjs');
  fs.writeFileSync(f, fs.readFileSync(path.join(JUURI, 'worker/src/index.js')));
  // index.js tuo vahdin (./vahti.js); package.json tekee siitäkin ES-moduulin.
  fs.copyFileSync(path.join(JUURI, 'worker/src/vahti.js'), path.join(path.dirname(f), 'vahti.js'));
  fs.writeFileSync(path.join(path.dirname(f), 'package.json'), '{"type":"module"}');
  return (await import(f)).default;
}
const m = new Map();
const KV = {
  async put(k, v, o) { m.set(k, { v: String(v), meta: o && o.metadata }); },
  async get(k) { return m.has(k) ? m.get(k).v : null; },
  async list({ prefix, limit }) {
    return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).slice(0, limit || 1000).map(k => ({ name: k, metadata: m.get(k).meta })) };
  }
};
const laheta = (id, md) => m.set('luin:' + KOODI + ':' + id, { v: md || '# ' + id + '\n\nSisältö.\n', meta: { t: Date.now() } });
const lahetaKk = id => m.set('luinm:' + KOODI + ':' + id, { v: JSON.stringify({ v: 1, id: 'p-' + id, t: Date.now(), laji: { al: 1, ki: 1, km: 1, ed: 1 }, del: {}, km: [], al: [], lk: { as: [], aj: '', kk: 1, t: Date.now() } }), meta: { t: Date.now() } });

(async () => {
  const palvelin = http.createServer((q, r) => {
    const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
    if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYYPIT[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(r);
  });
  await new Promise(v => palvelin.listen(0, v));
  const OSOITE = 'http://localhost:' + palvelin.address().port + '/';
  const worker = await lataaWorker();
  const env = { LOCATIONS: KV, ALLOWED_ORIGINS: OSOITE.replace(/\/$/, '') };
  const loki = console.log;
  console.log = (...a) => { if (!String(a[0]).startsWith('[loc]')) loki(...a); };
  // Tekstin haku, joka antaa 404, vaikka listaus näyttää avaimen (KV:n viive).
  const puuttuu = new Set();
  const selain = await chromium.launch();
  const ctx = await selain.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.route(API + '*', async route => {
    const q = route.request(), h = await q.allHeaders(), u = new URL(q.url());
    if (q.method() === 'GET' && puuttuu.has(u.searchParams.get('id')) && !u.searchParams.get('m'))
      return route.fulfill({ status: 404, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: '{"error":"not_found"}' });
    const req = new Request(q.url(), { method: q.method(), headers: h, body: ['GET', 'HEAD', 'OPTIONS'].includes(q.method()) ? undefined : q.postData() });
    const res = await worker.fetch(req, env, {});
    const o = {}; res.headers.forEach((v, k) => { o[k] = v; });
    await route.fulfill({ status: res.status, headers: o, body: Buffer.from(await res.arrayBuffer()) });
  });
  await ctx.route(/fonts\.googleapis|wikipedia|wiktionary/, r => r.abort());
  const s = await ctx.newPage();
  s.on('pageerror', e => tulos('ei sivuvirheitä', false, e.message));
  const odota = ms => new Promise(v => setTimeout(v, ms));
  const nimike = async id => ((JSON.parse(await s.evaluate(() => localStorage.getItem('luin-lista'))) || []).filter(e => e.id === id)[0]);
  const pinossa = e => !!e && !e.kasikirja && !e.luettu && !e.omappi;
  const viesti = () => s.$eval('#viesti', v => v.hidden ? '' : v.textContent);
  async function soita() {
    await s.evaluate(() => { const v = document.querySelector('#viesti'); v.textContent = ''; v.hidden = true; });
    await s.click('#soita-postihuilua');
    await s.waitForFunction(() => { const t = document.querySelector('#viesti').textContent; return t && t !== 'Huilu soi…'; }, null, { timeout: 8000 }).catch(() => {});
    await odota(600);
    return viesti();
  }
  async function pinoAuki() {
    await s.goto(OSOITE + 'luin.html');
    await s.waitForFunction(() => !document.querySelector('#lista').hidden);
    await odota(800);
  }

  await s.goto(OSOITE + 'luin.html');
  await s.evaluate(k => localStorage.setItem('luin-laatikko', JSON.stringify(k)), KOODI);
  await pinoAuki();

  // --- 1. Tavallinen: kuittaus ennallaan ---
  laheta('yksi');
  let v = await soita();
  tulos('1: pinoon kantautunut', v === 'Postihuilun kautta kantautui teksti.' && pinossa(await nimike('p-yksi')), JSON.stringify(v));

  // --- 2. Teksti on laitteella käsikirjana; uudelleen lähetetty ---
  await s.evaluate(() => { const l = JSON.parse(localStorage.getItem('luin-lista')); l.filter(e => e.id === 'p-yksi')[0].kasikirja = 1; localStorage.setItem('luin-lista', JSON.stringify(l)); });
  await pinoAuki();
  laheta('yksi', '# yksi\n\nUusi versio.\n');
  v = await soita();
  const e2 = await nimike('p-yksi');
  tulos('2: käsikirjastoon kantautunut mainitaan', v === 'Postihuilun kautta kantautui teksti käsikirjastoon.' && e2.kasikirja && !pinossa(e2), JSON.stringify(v));

  // --- 3. Kaksi uutta, toisen merkintäpaketissa luokittelu käsikirjastoon ---
  laheta('kaksi'); laheta('kolme'); lahetaKk('kolme');
  v = await soita();
  tulos('3: luokittelun viemä käsikirjastoon ja pinoon tullut', v === 'Postihuilun kautta kantautui 2 tekstiä, joista 1 käsikirjastoon.' &&
    pinossa(await nimike('p-kaksi')) && (await nimike('p-kolme')).kasikirja, JSON.stringify(v));

  // --- 4. Kaksi tekstiä antaa 404: automaattinen haku vaikenee, painallus kertoo ---
  puuttuu.add('nelja'); puuttuu.add('viisi'); laheta('nelja'); laheta('viisi');
  await pinoAuki();
  tulos('4: automaattinen haku ei kerro kantautumattomista', (await viesti()) === '', JSON.stringify(await viesti()));
  v = await soita();
  tulos('4: painallus kertoo kantautumattomat (monta)', v === 'Huilua soitettiin. 2 tekstiä ei kantautunut (HTTP 404). Niitä' + UUSINTA, JSON.stringify(v));
  puuttuu.clear();
  v = await soita();
  tulos('4: syyn poistuttua tulevat', v === 'Postihuilun kautta kantautui 2 tekstiä.' && pinossa(await nimike('p-nelja')) && pinossa(await nimike('p-viisi')), JSON.stringify(v));

  // --- 5. Jäsennys kaatuu: kerrotaan, ei kirjata nähdyksi, tulee myöhemmin ---
  await s.evaluate(() => { const p = LuinMD.parse; window.__parse = p; LuinMD.parse = md => { if (/KAADU/.test(md)) throw new Error('koe'); return p(md); }; });
  laheta('kuusi', '# kuusi\n\nKAADU\n');
  v = await soita();
  const n5 = JSON.parse(await s.evaluate(() => localStorage.getItem('luin-laatikko-nahdyt')));
  tulos('5: jäsennyksen kaatuminen kerrotaan', v === 'Huilua soitettiin. Teksti ”kuusi” ei kantautunut (tekstiä ei voitu jäsentää). Sitä' + UUSINTA, JSON.stringify(v));
  tulos('5: kaatunutta ei kirjattu nähdyksi', !n5[KOODI + ':kuusi'], JSON.stringify(Object.keys(n5)));
  await s.evaluate(() => { LuinMD.parse = window.__parse; });
  v = await soita();
  tulos('5: korjaantuneena tulee', v === 'Postihuilun kautta kantautui teksti.' && pinossa(await nimike('p-kuusi')), JSON.stringify(v));

  // --- 6. Tallennustila täynnä ---
  await s.evaluate(() => { window.__kirjoita = LuinTekstit.kirjoita; LuinTekstit.kirjoita = () => Promise.resolve(false); });
  laheta('seitseman');
  v = await soita();
  tulos('6: täysi tallennustila kerrotaan', v === 'Huilua soitettiin. Teksti ”seitseman” ei kantautunut (tallennustila on täynnä). Sitä' + UUSINTA && !(await nimike('p-seitseman')), JSON.stringify(v));
  await s.evaluate(() => { LuinTekstit.kirjoita = window.__kirjoita; });
  v = await soita();
  tulos('6: tilaa vapauduttua tulee', v === 'Postihuilun kautta kantautui teksti.' && pinossa(await nimike('p-seitseman')), JSON.stringify(v));

  // --- 7. Asetusten tallennus: kantautunut ja kantautumaton ---
  puuttuu.add('yhdeksan'); laheta('kahdeksan'); laheta('yhdeksan');
  await s.click('#lista .ratas');
  await s.click('#laatikko-osio summary');
  await s.click('#laatikko-tallenna');
  await s.waitForFunction(() => /tallennettu/.test(document.querySelector('#laatikko-tieto').textContent));
  await odota(600);
  const t7 = await s.$eval('#laatikko-tieto', t => t.textContent);
  tulos('7: asetukset kertovat kantautuneen ja kantautumattoman', t7 === 'Laatikkolause tallennettu. Huilua soitettiin. Postihuilun kautta kantautui teksti. Teksti ”yhdeksan” ei kantautunut (HTTP 404). Sitä' + UUSINTA, JSON.stringify(t7));

  await selain.close(); palvelin.close();
  loki(virheita ? virheita + ' virhettä' : 'Kaikki kunnossa.');
  process.exit(virheita ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
