// Tusinasoftin merkki (käyttäjän päätös): savitaulu eli babylonialainen luku 12 (kulmakiila 10 ja kaksi pystykiilaa 1 + 1)
// painettuna limpun muotoiseen palaan. Kiilat ovat reikiä (evenodd), joten merkki on yhtä mustetta ja tausta näkyy läpi.
// Limppu on superellipsi (puoliakselit 13,3 ja 10,2, eksponentti 2,7). Kiilat: kulmakiilan lovi syvä (kärki on kulma eikä
// kolmio), pystykiilan pää kolmio ja häntä kapenee, jotta luku ei lue mediasoittimen napeiksi.
// tusinasoft.html:n otsikossa on savitaulun sijaan pelkät kiilat nimen perässä ilman kaksoispistettä, ja savitaulu on pienenä
// harmaana leimana alatunnisteen yllä, TUSINASOFT-sanan vasemmassa reunassa (käyttäjän päätökset).
//
// Tuottaa:
//   icons/tusinasoft.svg              välilehden kuvake: musta, tummassa teemassa valkoinen (prefers-color-scheme)
//   icons/tusinasoft-16.png, -32.png  PNG-kuvakkeet selaimille, jotka eivät näytä SVG-kuvaketta (Big Surin Safari). PNG ei
//                                     vaihda väriä, joten kiilat ovat valkoisia ja palan ympärillä on valkoinen reuna: näkyy
//                                     vaalealla ja tummalla välilehdellä. 16 px on piirretty käsin (PIKSELIT).
//   icons/tusinasoft-180.png          apple-touch-icon: musta neliö, valkoinen savitaulu (iOS pyöristää kulmat)
//   icons/tusinasoft-jako-N.png       linkin esikatselu 1200 × 630, tumma. Kun kuva muuttuu, nosta JAKO-numeroa (viestimet
//                                     pitävät vanhan osoitteen kuvan välimuistissa); skripti päivittää og:image-osoitteen.
//   tusinasoft.html                   ?v=<SHA-1:n alku> kuvakeosoitteisiin sekä upotetut <svg class="kiilat"> ja <svg class="leima">
//
// Ajo repon juuressa: NODE_PATH=$(npm root -g) node android/scripts/tusinasoft-kuvake.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const IKONIT = path.join(JUURI, 'icons');
const SIVU = path.join(JUURI, 'tusinasoft.html');
const JAKO = 1;

const n = x => +x.toFixed(3);

// Kiilat suunnitteluyksiköissä keskipisteen ympärillä.
const KIILA = {
  karki: -6.4, selka: -1.2, k: 5, lovi: 2.9,              // kulmakiila: kärki, selän x, selän kulmien ±y, lovi selästä sisään
  pyst: [1.5, 4.95], h: 10, paa: 3.1, paaK: 2.7, varsi: 1.45, hanta: .7,  // pystykiilat: keskikohdat, korkeus, pää, varsi, häntä
};
const KX0 = KIILA.karki, KX1 = Math.max(...KIILA.pyst) + KIILA.paa / 2;   // kiilojen vaakarajat
const LIMPPU = { a: 13.3, b: 10.2, e: 2.7, mitta: 1.16, oikealle: .25 };  // mitta: kiilojen koko taulussa

function kiilaPolut(s = 1, dx = 0, dy = 0) {
  const g = KIILA, p = (x, y) => `${n(dx + x * s)},${n(dy + y * s)}`;
  let d = `M${p(g.karki, 0)}L${p(g.selka, -g.k)}L${p(g.selka - g.lovi, 0)}L${p(g.selka, g.k)}Z`;
  const v = g.varsi / 2, v2 = g.hanta / 2, rv = n(v2 * s);
  for (const x of g.pyst) {
    const w = g.paa / 2, yla = -g.h / 2, kaula = yla + g.paaK, ala = yla + g.h - v2;
    d += `M${p(x - w, yla)}L${p(x + w, yla)}L${p(x + v, kaula)}L${p(x + v2, ala)}` +
      `A${rv},${rv} 0 0 1 ${p(x - v2, ala)}L${p(x - v, kaula)}Z`;
  }
  return d;
}
function superellipsi(a, b, e, N = 240) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = i / N * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    pts.push(`${n(a * Math.sign(c) * Math.abs(c) ** (2 / e))},${n(b * Math.sign(s) * Math.abs(s) ** (2 / e))}`);
  }
  return 'M' + pts.join('L') + 'Z';
}
const { a, b, e, mitta, oikealle } = LIMPPU;
const TAULU = superellipsi(a, b, e);
const KIILAT_TAULUSSA = kiilaPolut(mitta, -(KX0 + KX1) / 2 * mitta + oikealle, 0);
const SAVITAULU = TAULU + KIILAT_TAULUSSA;                      // evenodd: kiilat reikinä
const VB_TAULU = `${n(-a - .5)} ${n(-b - .5)} ${n(2 * a + 1)} ${n(2 * b + 1)}`;
const VB_NELIO = `${n(-a - .5)} ${n(-a - .5)} ${n(2 * a + 1)} ${n(2 * a + 1)}`;
const KIILAT = kiilaPolut(1, -(KX0 + KX1) / 2, 0);
const VB_KIILAT = `${n(-(KX1 - KX0) / 2 - .6)} ${n(-KIILA.h / 2 - .6)} ${n(KX1 - KX0 + 1.2)} ${n(KIILA.h + 1.2)}`;

// 16 px käsin: # = muste, . = tyhjä. Limppu 14 × 11, kulmakiila 1 px:n kulma, pystykiilat 3 px:n pää ja 1 px:n häntä.
const PIKSELIT = [
  '................', '................', '................',
  '....########....', '..############..',
  '.####.#...#...#.', '.###.###.###.##.', '.##.####.###.##.', '.#.#####.###.##.',
  '.##.####.###.##.', '.###.###.###.##.', '.####.##.###.##.',
  '..############..', '....########....', '................', '................',
];

// Välilehden SVG: neliön muotoinen viewBox, jotta selain ei venytä.
const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB_NELIO}">
<style>path{fill:#000}@media (prefers-color-scheme:dark){path{fill:#fff}}</style>
<path fill-rule="evenodd" d="${SAVITAULU}"/>
</svg>
`;
// PNG-kuvake: valkoinen pohja ja reuna, musta pala (kiilat valkoisia, koska pohja näkyy reikien läpi).
const pngSvg = reuna => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB_NELIO}">
<path d="${TAULU}" fill="#fff" stroke="#fff" stroke-width="${reuna}" stroke-linejoin="round"/>
<path fill-rule="evenodd" fill="#000" d="${SAVITAULU}"/></svg>`;

async function kuva(sivu, html, w, h, tiedosto) {
  await sivu.setViewportSize({ width: w, height: h });
  await sivu.setContent(`<html><head><style>
    @font-face{font-family:Literata;src:url(file://${JUURI}/luin/fontit/literata.woff2) format("woff2");font-weight:380 700}
    body{margin:0}svg{display:block}</style></head><body>${html}</body></html>`);
  await sivu.evaluate(() => document.fonts.ready);
  await sivu.screenshot({ path: tiedosto, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
}

// Käsin piirretty 16 px PNG:ksi: muste musta, reiät (tyhjä, johon ei pääse reunalta) valkoisia, palan ulkopuolinen
// 8-naapurusto valkoinen reuna, muu läpinäkyvää.
async function pikselit16(sivu, tiedosto) {
  const W = 16, ulko = new Set(), jono = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++)
    if ((x === 0 || y === 0 || x === W - 1 || y === W - 1) && PIKSELIT[y][x] !== '#') { ulko.add(y * W + x); jono.push([x, y]); }
  while (jono.length) { const [x, y] = jono.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= W || PIKSELIT[Y][X] === '#' || ulko.has(Y * W + X)) continue;
      ulko.add(Y * W + X); jono.push([X, Y]); } }
  const rgba = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const muste = PIKSELIT[y][x] === '#';
    let reuna = false;
    if (!muste && ulko.has(y * W + x)) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < W && PIKSELIT[Y][X] === '#') reuna = true; }
    rgba.push(...(muste ? [0, 0, 0, 255] : !ulko.has(y * W + x) || reuna ? [255, 255, 255, 255] : [0, 0, 0, 0]));
  }
  const uri = await sivu.evaluate(rgba => {
    const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d');
    x.putImageData(new ImageData(new Uint8ClampedArray(rgba), 16, 16), 0, 0); return c.toDataURL('image/png');
  }, rgba);
  fs.writeFileSync(tiedosto, Buffer.from(uri.split(',')[1], 'base64'));
}

const sha = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 8);

(async () => {
  fs.writeFileSync(path.join(IKONIT, 'tusinasoft.svg'), FAVICON);
  const selain = await chromium.launch();
  const sivu = await selain.newPage({ deviceScaleFactor: 1 });
  await pikselit16(sivu, path.join(IKONIT, 'tusinasoft-16.png'));
  // 32 px: reuna 1 px (viivan puolikas palan ulkopuolella), viewBoxin yksiköissä.
  const yks = (2 * a + 1) / 32;
  await kuva(sivu, pngSvg(n(2 * yks)).replace('<svg ', '<svg width="32" height="32" '), 32, 32, path.join(IKONIT, 'tusinasoft-32.png'));
  // 180 px: musta neliö, savitaulu 70 % leveydestä.
  await kuva(sivu, `<div style="width:180px;height:180px;background:#000;display:flex;align-items:center;justify-content:center">
    <svg viewBox="${VB_TAULU}" style="width:126px;height:auto"><path fill="#fff" fill-rule="evenodd" d="${SAVITAULU}"/></svg></div>`,
    180, 180, path.join(IKONIT, 'tusinasoft-180.png'));
  // Jakokuva.
  for (const f of fs.readdirSync(IKONIT)) if (/^tusinasoft-jako-\d+\.png$/.test(f) && f !== `tusinasoft-jako-${JAKO}.png`) fs.unlinkSync(path.join(IKONIT, f));
  await kuva(sivu, `<div style="width:1200px;height:630px;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center">
    <svg viewBox="${VB_TAULU}" style="height:210px;width:auto"><path fill="#fff" fill-rule="evenodd" d="${SAVITAULU}"/></svg>
    <p style="margin:54px -.12em 0 0;font:600 64px/1 Literata;letter-spacing:.12em">TUSINASOFT</p></div>`,
    1200, 630, path.join(IKONIT, `tusinasoft-jako-${JAKO}.png`));
  await selain.close();

  // tusinasoft.html: versiotunnisteet, jakokuvan numero ja upotetut merkit.
  let h = fs.readFileSync(SIVU, 'utf8');
  for (const f of ['tusinasoft-16.png', 'tusinasoft-32.png', 'tusinasoft.svg', 'tusinasoft-180.png'])
    h = h.replace(new RegExp(`icons/${f.replace('.', '\\.')}\\?v=[0-9a-f]+`), `icons/${f}?v=${sha(path.join(IKONIT, f))}`);
  h = h.replace(/icons\/tusinasoft-jako-\d+\.png/g, `icons/tusinasoft-jako-${JAKO}.png`);
  h = h.replace(/<svg class="kiilat"[^>]*>[\s\S]*?<\/svg>/,
    `<svg class="kiilat" viewBox="${VB_KIILAT}" aria-hidden="true"><path d="${KIILAT}"/></svg>`);
  h = h.replace(/<svg class="leima"[^>]*>[\s\S]*?<\/svg>/,
    `<svg class="leima" viewBox="${VB_TAULU}" aria-hidden="true"><path fill-rule="evenodd" d="${SAVITAULU}"/></svg>`);
  fs.writeFileSync(SIVU, h);
  console.log('valmis: icons/tusinasoft*, tusinasoft.html');
})();
