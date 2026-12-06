// Pinon laatikkohaun uusinta ja Soita postihuilua. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/laatikko-uusinta-testi.js
// Workerin oikea koodi muistissa olevalla KV:llä, jonka listaus voidaan jäädyttää (KV:n listaus näyttää edellisen minuutin
// sisällä luetun tilan). Sivun kelloa kelataan (Playwrightin clock), joten minuutteja ei odoteta. Tarkistaa:
// 1. pino auki, ei painalluksia: uusinta minuutin päästä tuo tekstin;
// 2. Soita postihuilua listauksen viiveen aikana kolmesti: teksti tulee silti itsestään minuutin päästä viimeisestä painalluksesta
//    (ennen painallus nieli pinon uusinnan);
// 2–3. tulleen tekstin jälkeen pino tarkistaa laatikon enintään kerran (myöhästyneet), ei jatkuvasti.
// 3. Soita tuo tekstin heti.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const TYYPIT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.md': 'text/markdown', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const API = 'https://tusinasaa-worker.ollijuutilainen.workers.dev/api/luin';
const KOODI = 'torikaffeillaonhemmetinmukavaa';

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
// Listaus jäädytettynä palauttaa jäädytyshetken tilan kuten KV:n välimuisti; tekstilistaukset lasketaan.
const m = new Map();
let jaassa = null, listauksia = 0;
function kuva(prefix) {
  return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(k => ({ name: k, metadata: m.get(k).meta })) };
}
const KV = {
  async put(k, v, o) { m.set(k, { v: String(v), meta: o && o.metadata }); },
  async get(k) { return m.has(k) ? m.get(k).v : null; },
  async list({ prefix }) {
    if (prefix.startsWith('luin:')) listauksia++;
    return jaassa ? (jaassa[prefix] || (jaassa[prefix] = kuva(prefix))) : kuva(prefix);
  }
};
const jaadyta = () => { jaassa = {}; KV.list({ prefix: 'luin:' + KOODI + ':' }); KV.list({ prefix: 'luinm:' + KOODI + ':' }); listauksia--; };
const sulata = () => { jaassa = null; };
const laheta = (id, otsikko) => m.set('luin:' + KOODI + ':' + id, { v: '# ' + otsikko + '\n\nSisältö.\n', meta: { t: Date.now() } });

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

  const selain = await chromium.launch();
  const ctx = await selain.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.route(API + '*', async route => {
    const q = route.request(), h = await q.allHeaders();
    const req = new Request(q.url(), { method: q.method(), headers: h, body: ['GET', 'HEAD', 'OPTIONS'].includes(q.method()) ? undefined : q.postData() });
    const res = await worker.fetch(req, env, {});
    const o = {}; res.headers.forEach((v, k) => { o[k] = v; });
    await route.fulfill({ status: res.status, headers: o, body: Buffer.from(await res.arrayBuffer()) });
  });
  await ctx.route(/fonts\.googleapis|wikipedia|wiktionary/, r => r.abort());
  const s = await ctx.newPage();
  s.on('pageerror', e => tulos('ei sivuvirheitä', false, e.message));
  await s.clock.install();
  const odota = ms => new Promise(v => setTimeout(v, ms));
  // Odottaa, että laatikkohaut ovat päättyneet (pyynnöt ovat oikeita, vain sivun kello kelautuu).
  const tasaa = async () => { let n = -1; for (let i = 0; i < 50 && n !== listauksia; i++) { n = listauksia; await odota(150); } };
  const kelaa = async ms => { await s.clock.fastForward(ms); await tasaa(); };
  const pinossa = id => s.evaluate(id => (JSON.parse(localStorage.getItem('luin-lista')) || []).some(e => e.id === id && !e.luettu && !e.kasikirja && !e.omappi), id);
  const viesti = () => s.$eval('#viesti', v => v.hidden ? '' : v.textContent);
  async function soita() {
    await s.evaluate(() => { document.querySelector('#viesti').textContent = ''; });
    await s.click('#soita-postihuilua');
    await s.waitForFunction(() => { const t = document.querySelector('#viesti').textContent; return t && t !== 'Huilu soi…'; }, null, { polling: 50, timeout: 5000 }).catch(() => {});
    await tasaa();
    return viesti();
  }
  async function pinoAuki() {
    await s.goto(OSOITE + 'luin.html');
    await s.waitForFunction(() => !document.querySelector('#lista').hidden, null, { polling: 50 });
    await tasaa();
  }

  await s.goto(OSOITE + 'luin.html');
  await s.evaluate(k => localStorage.setItem('luin-laatikko', JSON.stringify(k)), KOODI);

  // --- 1. Pino auki, ei painalluksia ---
  await pinoAuki();
  jaadyta(); laheta('yksi', 'Yksi');
  await kelaa(30000);
  tulos('1: listauksen viiveen aikana ei vielä pinossa', !(await pinossa('p-yksi')));
  sulata();
  await kelaa(31500);
  tulos('1: uusinta tuo tekstin minuutin päästä', await pinossa('p-yksi'), await viesti());

  // --- 2. Soita postihuilua kolmesti viiveen aikana ---
  await pinoAuki();
  jaadyta(); laheta('kaksi', 'Kaksi');
  const vv = [];
  await kelaa(10000); vv.push(await soita());
  await kelaa(20000); vv.push(await soita());
  await kelaa(21000); vv.push(await soita());
  tulos('2: painallukset viiveen aikana: Huilua soitettiin.', vv.every(v => v === 'Huilua soitettiin.') && !(await pinossa('p-kaksi')), JSON.stringify(vv));
  sulata();
  await kelaa(10500);
  const ennen = await pinossa('p-kaksi');
  await kelaa(51000);
  const v2 = await viesti();
  tulos('2: teksti tulee itsestään minuutin päästä viimeisestä painalluksesta', !ennen && await pinossa('p-kaksi') && v2 === 'Postihuilun kautta kantautui teksti.', JSON.stringify(v2));
  const n2 = listauksia;
  await kelaa(5 * 60000);
  tulos('2: ei jatkuvaa kyselyä (5 min pino auki: enintään yksi tarkistus)', listauksia - n2 <= 1, (listauksia - n2) + ' listausta');

  // --- 3. Soita tuo tekstin ---
  await pinoAuki();
  laheta('kolme', 'Kolme');
  await kelaa(1000);
  const v3 = await soita();
  const n3 = listauksia;
  await kelaa(5 * 60000);
  tulos('3: Soita toi tekstin', v3 === 'Postihuilun kautta kantautui teksti.' && await pinossa('p-kolme'), JSON.stringify(v3));
  tulos('3: ei jatkuvaa kyselyä (5 min pino auki: enintään yksi tarkistus)', listauksia - n3 <= 1, (listauksia - n3) + ' listausta');

  await selain.close(); palvelin.close();
  loki(virheita ? virheita + ' virhettä' : 'Kaikki kunnossa.');
  process.exit(virheita ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
