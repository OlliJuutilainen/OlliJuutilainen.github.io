// Noudon vertailu: sama sivu lisäosan tapaan (leike.js sivulla, kuten hakuteos-pesukone: ilman sivun skriptejä ja tyylejä) ja
// noudon tapaan (luin/nouto.js: DOMParser ja välityspalvelin), sama välimuisti kummallekin. Leikkeiden pitää olla merkilleen samat:
// ero kertoo, että leike.js käyttää jotain sivuun sidottua, jota nouto.js ei varjosta. Ajo repon juuressa:
//   NODE_PATH=$(npm root -g) node luin/kehitys/nouto-vertailu.js [--otos n] [--siemen s] [--vali kansio] [osoitteet]
// Ilman osoitteita otos on n merkintää jokaiselta luettelon (luin/hakemisto/otsikot*.txt) sivustolta (oletus 1, siemen 7).
// Sivut haetaan kerran välimuistiin (oletus: tmp/nouto-vertailu; tekstejä ei viedä repoon). Erot: <vali>/ulos/<tunnus>.a.md ja .b.md.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process'), crypto = require('crypto');
const { chromium } = require('playwright');
const JUURI = path.resolve(__dirname, '../..');
const arg = process.argv.slice(2);
const otaArvo = n => { const i = arg.indexOf(n); if (i < 0) return null; const v = arg[i + 1]; arg.splice(i, 2); return v; };
const OTOS = +(otaArvo('--otos') || 1), SIEMEN = +(otaArvo('--siemen') || 7);
const VALI = otaArvo('--vali') || path.join(os.tmpdir(), 'nouto-vertailu'), ULOS = path.join(VALI, 'ulos');
fs.mkdirSync(ULOS, { recursive: true });
const VALITYS = 'https://tusinasaa-worker.ollijuutilainen.workers.dev/api/nouto';

// Luettelon purku kuten sivustot.html:n jasenna() ja slug().
function luettelo() {
  const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, ' ').toLowerCase();
  const slug = s => norm(s.replace(/…$/, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const kansio = path.join(JUURI, 'luin/hakemisto'), sivut = {};
  for (const t of fs.readdirSync(kansio).filter(x => /^otsikot.*\.txt$/.test(x))) {
    let sivu = null, ed = '';
    for (const rivi of fs.readFileSync(path.join(kansio, t), 'utf8').split('\n')) {
      const p = rivi.split('\t');
      if (p.length === 3 && p[0][0] === '#') { sivu = { nimi: p[0].slice(1), alku: p[1], loppu: p[2] }; ed = ''; continue; }
      if (p.length >= 5 && sivu) {
        ed = ed.slice(0, p[2].charCodeAt(0) - 48) + p[2].slice(1);
        (sivut[sivu.nimi] = sivut[sivu.nimi] || []).push(sivu.alku + ed.replace('\u0001', slug(p[0])) + sivu.loppu);
      }
    }
  }
  let s = SIEMEN;
  const arvo = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Object.keys(sivut).sort().flatMap(k => Array.from({ length: OTOS }, () => ({ sivu: k, u: sivut[k][Math.floor(arvo() * sivut[k].length)] })));
}

const tunnus = u => crypto.createHash('sha1').update(u).digest('hex').slice(0, 16);
function valimuisti(u) {
  const f = path.join(VALI, tunnus(u));
  if (!fs.existsSync(f + '.json')) {
    let w = '';
    try { w = cp.execFileSync('curl', ['-sSLg', '-m', '25', '-A', 'Mozilla/5.0', '-o', f, '-w', '%{http_code}\t%{content_type}\t%{url_effective}', u]).toString(); }
    catch (e) { w = '000\t\t' + u; }
    const [koodi, tyyppi, lopullinen] = w.split('\t');
    fs.writeFileSync(f + '.json', JSON.stringify({ koodi: +koodi, tyyppi, lopullinen: lopullinen || u }));
  }
  const m = JSON.parse(fs.readFileSync(f + '.json', 'utf8'));
  return Object.assign(m, { body: m.koodi === 200 && fs.existsSync(f) ? fs.readFileSync(f) : null });
}

const palvelin = http.createServer((q, r) => {
  const p = path.join(JUURI, decodeURIComponent(q.url.split(/[?#]/)[0]));
  if (!p.startsWith(JUURI) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' }[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(r);
}).listen(0);

(async () => {
  await new Promise(r => palvelin.once('listening', r));
  const PAIK = 'http://127.0.0.1:' + palvelin.address().port + '/';
  const osoitteet = arg.length ? arg.map(u => ({ sivu: new URL(u).hostname, u })) : luettelo();
  const b = await chromium.launch(), ctx = await b.newContext();
  await ctx.route(/^https?:/, r => {
    const u = r.request().url();
    if (u.startsWith(PAIK)) return r.continue();
    // Välityspalvelin kuten worker: lopullinen osoite otsakkeessa (URL-muodossa), tavut ja Content-Type sellaisinaan.
    if (u.startsWith(VALITYS)) {
      const m = valimuisti((r.request().postData() || '').split('#')[0]), cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'X-Luin-Osoite' };
      if (!m.body) return r.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'upstream', status: m.koodi }), headers: cors });
      return r.fulfill({ status: 200, body: m.body, headers: Object.assign({ 'content-type': m.tyyppi || 'text/html', 'x-luin-osoite': new URL(m.lopullinen).href }, cors) });
    }
    if (/^(document|fetch|xhr)$/.test(r.request().resourceType())) {
      const m = valimuisti(u.split('#')[0]);
      return m.body ? r.fulfill({ status: 200, body: m.body, contentType: m.tyyppi || 'text/html' }) : r.fulfill({ status: m.koodi || 404, body: '' });
    }
    return r.abort();
  });
  const koodi = ['kirjastot/Readability.js', 'kirjastot/turndown.js', 'kirjastot/turndown-plugin-gfm.js', 'leike.js']
    .map(f => fs.readFileSync(path.join(JUURI, 'luin/lisaosa', f), 'utf8')).join('\n;\n');
  const B = await ctx.newPage();
  await B.goto(PAIK + 'luin/palaute.html');
  await B.addScriptTag({ url: PAIK + 'luin/nouto.js' });
  let samat = 0, erot = 0, puuttuu = 0;
  for (const x of osoitteet) {
    const m = valimuisti(x.u.split('#')[0]), nimi = tunnus(x.u), risu = (/#.*$/.exec(x.u) || [''])[0];
    if (!m.body) { puuttuu++; console.log('-', x.sivu, 'ei saatu', m.koodi); continue; }
    let a = null, bb = null, ea = '', eb = '';
    try {
      const s = await ctx.newPage();
      await s.goto(m.lopullinen.split('#')[0] + risu, { timeout: 60000, waitUntil: 'domcontentloaded' });
      a = await s.evaluate(k => (0, eval)(k), koodi);
      await s.close();
    } catch (e) { ea = String(e.message).split('\n')[0]; }
    try { bb = await B.evaluate(u => LuinNouto.leikkaa(u, { aikaraja: 120000 }), x.u); } catch (e) { eb = String(e.message).split('\n')[0]; }
    const ka = a ? a.koko : '', kb = bb ? bb.koko : '', fa = path.join(ULOS, nimi + '.a.md'), fb = path.join(ULOS, nimi + '.b.md');
    fs.writeFileSync(fa, ka); fs.writeFileSync(fb, kb);
    let ero = 0;
    if (ka !== kb) { try { cp.execFileSync('diff', [fa, fb]); } catch (e) { ero = String(e.stdout).split('\n').filter(r => /^[<>] /.test(r)).length; } }
    const sanat = t => (t.match(/\S+/g) || []).length;
    if (ero || ea || eb) erot++; else samat++;
    console.log(ero || ea || eb ? '≠' : '=', x.sivu, '|', sanat(ka), sanat(kb), 'sanaa, eroavia rivejä', ero, ea, eb, ero ? nimi : '');
  }
  console.log(samat + ' samaa, ' + erot + ' eroaa, ' + puuttuu + ' ei saatu.');
  await b.close(); palvelin.close();
  process.exit(erot ? 1 : 0);
})();
