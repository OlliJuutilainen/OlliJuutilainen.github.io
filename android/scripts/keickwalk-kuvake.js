// KEICK•WALKin kuvake: logon kuulokkeet (sanka ja turkoosit tyynyt logon mittasuhteilla) tumman teeman pohjalla
// (--bg, --fg ja --accent tummasta teemasta, kuten Android-sovellus). Sama merkki kaikkialla; vain rajaus vaihtelee.
//
// Tuottaa:
//   soitin/kuvakkeet/kuvake.svg, 32.png   välilehden kuvake, pyöristetty neliö (32 px PNG Big Surin Safarille)
//   soitin/kuvakkeet/180.png              apple-touch-icon, täysi neliö (iOS pyöristää kulmat; Androidin Chrome käyttää
//                                         samaa kuvaa kotinäytön pikakuvakkeessa, koska manifestia ei ole)
//   soitin/kuvakkeet/jako-N.png           linkin esikatselu (og:image), 1200 × 630: koko logo niin kapeana, että se näkyy
//                                         kokonaan myös keskineliöksi rajattuna. Kun kuva muuttuu, nosta JAKO-numeroa:
//                                         viestimet pitävät vanhan osoitteen kuvan välimuistissa.
//   ?v=<SHA-1:n alku>                     SIVUT-taulukon sivujen kuvakeosoitteisiin (paitsi jako, jolla oma numero):
//                                         selaimet pitävät välilehden kuvaketta muistissa osoitteen mukaan
//   android/soitin/src/main/res/…         käynnistyskuvake: adaptiivinen (Android 8+), monokromi (13+ teemakuvake) ja
//                                         Android 7:lle pyöreä layer-list
//
// Kuulokkeet ja koko logo luetaan soitin/lista/keikat.html:n logosta, joten ne pysyvät logon mukaisina.
// Ajo repon juuressa: NODE_PATH=$(npm root -g) node android/scripts/keickwalk-kuvake.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require('playwright');

const JUURI = path.resolve(__dirname, '../..');
const KANSIO = path.join(JUURI, 'soitin/kuvakkeet');
const RES = path.join(JUURI, 'android/soitin/src/main/res');
const JAKO = 1;
const SIVUT = ['index.html', 'uusi.html', 'ohje.html', 'kayttoonotto.html', 'pikakayttoonotto.html'].map(f => 'soitin/' + f);

// Tumma teema (soitin/index.html): --bg, --fg, --accent, --line.
const POHJA = '#151514', MUSTE = '#ebe9e4', TURKOOSI = '#1fb5a8', VIIVA = '#393834';

// Logo listasta. Kuulokkeet ovat sen kolme ensimmäistä elementtiä (sanka ja kaksi tyynyä) translate-ryhmän ulkopuolella.
const LISTA = fs.readFileSync(path.join(JUURI, 'soitin/lista/keikat.html'), 'utf8');
const LOGO = LISTA.match(/<svg class="logo" viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/);
if (!LOGO) throw new Error('keikat.html: logoa ei löytynyt');
const [, LOGO_VB, LOGO_SISUS] = LOGO;
const SANKA = LOGO_SISUS.match(/^<path d="([^"]+)" fill="none" stroke="currentColor" stroke-width="([\d.]+)"\/>/);
const TYYNYT = [...LOGO_SISUS.matchAll(/<circle class="t" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"\/>/g)].slice(0, 2)
  .map(m => m.slice(1).map(Number));
if (!SANKA || TYYNYT.length !== 2) throw new Error('keikat.html: kuulokkeita ei löytynyt logon alusta');
const [, SANKA_D, SANKA_W] = SANKA;
// Kuulokkeiden rajaus: tyynyjen ulkoreunat ja sangan lakipisteen yläreuna (kaaren säde = tyynyjen välin puolikas).
const [[X1, Y1, R1], [X2]] = TYYNYT;
const KAARI = (X2 - X1) / 2, LAKI = +SANKA_D.match(/V([\d.]+)A/)[1] - KAARI - SANKA_W / 2;
const KESKI_X = (X1 + X2) / 2, KESKI_Y = (LAKI + Y1 + R1) / 2;
const LEVEYS = X2 - X1 + 2 * R1;

const n = x => +x.toFixed(4);

// Kuulokkeet SVG-elementteinä: leveys `l` yksikköä, keskipiste (cx, cy).
function kuulokkeet(l, cx, cy) {
  const k = l / LEVEYS;
  return `<g transform="translate(${n(cx - KESKI_X * k)} ${n(cy - KESKI_Y * k)}) scale(${n(k)})">` +
    `<path d="${SANKA_D}" fill="none" stroke="${MUSTE}" stroke-width="${SANKA_W}"/>` +
    TYYNYT.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${TURKOOSI}"/>`).join('') + '</g>';
}

// Välilehti: 32 × 32, pyöristetty neliö. Koti: täysi neliö (iOS pyöristää itse).
const VALILEHTI = { kulma: 7, leveys: 25 };
const KOTI = .6;                 // kuulokkeiden leveys / sivu

function valilehti() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="${VALILEHTI.kulma}" fill="${POHJA}"/>
${kuulokkeet(VALILEHTI.leveys, 16, 16)}
</svg>
`;
}

function koti(s) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}">
<rect width="${s}" height="${s}" fill="${POHJA}"/>
${kuulokkeet(KOTI * s, s / 2, s / 2)}
</svg>
`;
}

// Linkin esikatselu: koko logo tumman teeman väreillä (kuten keikat.html:n .logo-luokat), musteen rajaus keskelle.
const JAKO_L = 1200, JAKO_K = 630, JAKO_LOGO = 560;
function jako() {
  return `<html><body style="margin:0;background:${POHJA}"><svg id="l" viewBox="${LOGO_VB}" style="position:absolute;color:${MUSTE};fill:currentColor;overflow:visible">
<style>.t{fill:${TURKOOSI}}.r{fill:none;stroke:currentColor}.g{stroke:${VIIVA}}</style>${LOGO_SISUS}</svg></body></html>`;
}

async function png(sivu, sisalto, koko, tiedosto) {
  await sivu.setViewportSize({ width: koko, height: koko });
  await sivu.setContent(`<html><body style="margin:0">${sisalto.replace('<svg ', `<svg width="${koko}" height="${koko}" style="display:block" `)}</body></html>`);
  await sivu.screenshot({ path: tiedosto, omitBackground: true, clip: { x: 0, y: 0, width: koko, height: koko } });
}

async function jakoPng(sivu, tiedosto) {
  await sivu.setViewportSize({ width: JAKO_L, height: JAKO_K });
  await sivu.setContent(jako());
  await sivu.evaluate(({ W }) => {
    const s = document.getElementById('l'), vb = s.viewBox.baseVal;
    s.style.width = W + 'px'; s.style.height = W / vb.width * vb.height + 'px';
    s.style.left = '0px'; s.style.top = '0px';
  }, { W: JAKO_LOGO });
  // Musteen rajaus mitataan piirretystä (getBBox ei sisällä viivojen paksuutta), ja logo keskitetään sen mukaan.
  const kuva = await sivu.screenshot({ clip: { x: 0, y: 0, width: JAKO_L, height: JAKO_K } });
  const muste = await sivu.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, p = [d[0], d[1], d[2]];
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) {
      const o = (y * c.width + i) * 4;
      if (Math.abs(d[o] - p[0]) + Math.abs(d[o + 1] - p[1]) + Math.abs(d[o + 2] - p[2]) > 6) {
        if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return { x0, y0, x1: x1 + 1, y1: y1 + 1 };
  }, kuva.toString('base64'));
  await sivu.evaluate(({ m, L, K }) => {
    const s = document.getElementById('l');
    s.style.left = (L - (m.x1 - m.x0)) / 2 - m.x0 + 'px';
    s.style.top = (K - (m.y1 - m.y0)) / 2 - m.y0 + 'px';
  }, { m: muste, L: JAKO_L, K: JAKO_K });
  await sivu.screenshot({ path: tiedosto, clip: { x: 0, y: 0, width: JAKO_L, height: JAKO_K } });
  return muste;
}

// Android: 108 dp:n kangas, näkyvä alue 72 dp (maski), turva-alue säde 33 dp. Kuulokkeet KOTI-suhteessa näkyvään alueeseen.
function android() {
  const k = KOTI * 72 / LEVEYS, tx = n(54 - KESKI_X * k), ty = n(54 - KESKI_Y * k);
  const huom = '<!-- Tuottaa android/scripts/keickwalk-kuvake.js; älä muokkaa käsin. -->\n';
  const kirjoita = (p, s) => { fs.mkdirSync(path.dirname(path.join(RES, p)), { recursive: true }); fs.writeFileSync(path.join(RES, p), s); };
  // Ympyrä polkuna (vektorissa ei ole circle-elementtiä): kaksi puolikaarta.
  const ympyra = ([x, y, r]) => `M${n(x - r)},${y}A${r},${r} 0 1,1 ${n(x + r)},${y}A${r},${r} 0 1,1 ${n(x - r)},${y}Z`;
  kirjoita('drawable/ic_keickwalk_merkki.xml', `<?xml version="1.0" encoding="utf-8"?>
${huom}<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:scaleX="${n(k)}"
        android:scaleY="${n(k)}"
        android:translateX="${tx}"
        android:translateY="${ty}">
        <path
            android:pathData="${SANKA_D}"
            android:strokeColor="@color/kuvake_muste"
            android:strokeWidth="${SANKA_W}" />
        <path
            android:fillColor="@color/kuvake_turkoosi"
            android:pathData="${TYYNYT.map(ympyra).join('')}" />
    </group>
</vector>
`);
  kirjoita('mipmap-anydpi-v26/ic_launcher.xml', `<?xml version="1.0" encoding="utf-8"?>
${huom}<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/kuvake_pohja" />
    <foreground android:drawable="@drawable/ic_keickwalk_merkki" />
    <monochrome android:drawable="@drawable/ic_keickwalk_merkki" />
</adaptive-icon>
`);
  // Android 7 (minSdk 24): ei adaptiivista kuvaketta, joten pyöreä pohja itse. 18 dp reunus = 72 dp:n näkyvä alue.
  kirjoita('mipmap/ic_launcher.xml', `<?xml version="1.0" encoding="utf-8"?>
${huom}<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item
        android:bottom="18dp"
        android:left="18dp"
        android:right="18dp"
        android:top="18dp">
        <shape android:shape="oval">
            <solid android:color="@color/kuvake_pohja" />
        </shape>
    </item>
    <item android:drawable="@drawable/ic_keickwalk_merkki" />
</layer-list>
`);
  kirjoita('values/kuvake.xml', `<?xml version="1.0" encoding="utf-8"?>
${huom}<resources>
    <!-- soitin/index.html:n tumma teema: taustan, tekstin ja korostuksen värit -->
    <color name="kuvake_pohja">${POHJA}</color>
    <color name="kuvake_muste">${MUSTE}</color>
    <color name="kuvake_turkoosi">${TURKOOSI}</color>
</resources>
`);
}

// Kuvakeosoitteiden versiotunniste tiedoston sisällöstä: muuttuu vain, kun kuva muuttuu. Samalla og:image-numero.
function versioi() {
  for (const f of SIVUT) {
    const p = path.join(JUURI, f);
    const s = fs.readFileSync(p, 'utf8').replace(/kuvakkeet\/((?!jako)[\w-]+\.(?:svg|png))(?:\?v=[0-9a-f]+)?"/g, (m, nimi) => {
      const v = crypto.createHash('sha1').update(fs.readFileSync(path.join(KANSIO, nimi))).digest('hex').slice(0, 8);
      return `kuvakkeet/${nimi}?v=${v}"`;
    }).replace(/kuvakkeet\/jako-\d+\.png/g, `kuvakkeet/jako-${JAKO}.png`);
    fs.writeFileSync(p, s);
  }
}

if (require.main === module) (async () => {
  fs.mkdirSync(KANSIO, { recursive: true });
  fs.writeFileSync(path.join(KANSIO, 'kuvake.svg'), valilehti());
  const b = await chromium.launch();
  const s = await b.newPage();
  await png(s, valilehti(), 32, path.join(KANSIO, '32.png'));
  await png(s, koti(180), 180, path.join(KANSIO, '180.png'));
  const m = await jakoPng(s, path.join(KANSIO, `jako-${JAKO}.png`));
  console.log('jako: logon muste', m.x1 - m.x0, '×', m.y1 - m.y0, 'px');
  await b.close();
  for (const f of fs.readdirSync(KANSIO)) if (/^jako-\d+\.png$/.test(f) && f !== `jako-${JAKO}.png`) fs.unlinkSync(path.join(KANSIO, f));
  android();
  versioi();
})();

module.exports = { valilehti, koti, kuulokkeet, LEVEYS, KESKI_X, KESKI_Y };
