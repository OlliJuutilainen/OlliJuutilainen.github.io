// VideoKodin Android TV -sovelluksen kuvakkeet: kameran rungon REC-nappi (punainen START/STOP-lieriö mustassa
// lukitusrenkaassa, vipu oikealle alas) ja VideoKoti-logo tumman harmaalla rungon värillä, samoilla mitoilla kuin
// viideo/index.html:n alapalkissa (.rec, .logo; yksikkö u). Pehmeät varjot ovat puoliksi läpinäkyviä kopioita, koska
// VectorDrawablessa ei ole sumennusta.
//
// Tuottaa:
//   android/viideo/src/main/res/drawable/banneri.xml        Android TV:n aloitusnäytön banneri 320 × 180 (160 × 90 dp):
//                                                           REC ja logo kuten alapalkissa
//   android/viideo/src/main/res/drawable/kuvake_etu.xml     käynnistyskuvakkeen etukerros (108 dp): REC
//   android/viideo/src/main/res/mipmap-anydpi-v26/…         adaptiivinen kuvake (Android 8+)
//   android/viideo/src/main/res/mipmap/ic_launcher.xml      Android 7:lle layer-list
//   [kansio]/banneri.svg, kuvake.svg                        sama SVG:nä tarkistusta varten, jos kansio annetaan
//
// Logo luetaan viideo/index.html:stä, joten se pysyy sivun mukaisena.
// Ajo repon juuressa: node android/scripts/videokoti-kuvake.js [esikatselukansio]
const fs = require('fs');
const path = require('path');

const JUURI = path.resolve(__dirname, '../..');
const RES = path.join(JUURI, 'android/viideo/src/main/res');
const ESIKATSELU = process.argv[2] ? path.resolve(process.argv[2]) : null;

const RUNKO = '#2b2b2d', LOGO_VARI = '#9d9d9d';

// Logo: <svg class="logo" viewBox="0 0 122 22"> ja polut translate(x 0) -muunnoksin.
const SIVU = fs.readFileSync(path.join(JUURI, 'viideo/index.html'), 'utf8');
const LOGO = SIVU.match(/<svg class="logo" viewBox="0 0 (\d+) (\d+)"[^>]*>([\s\S]*?)<\/svg>/);
if (!LOGO) throw new Error('viideo/index.html: logoa ei löytynyt');
const LOGO_W = +LOGO[1], LOGO_H = +LOGO[2];
const KIRJAIMET = [...LOGO[3].matchAll(/<path transform="translate\(([\d.]+) 0\)" d="([^"]+)"\/>/g)].map(m => ({ x: +m[1], d: m[2] }));
if (KIRJAIMET.length !== 9) throw new Error('viideo/index.html: logossa pitäisi olla 9 kirjainta, löytyi ' + KIRJAIMET.length);

// Muoto: { tyyppi: 'ympyra'|'polku', … , vari, alfa, ryhma: { x, y, kierto, kx, ky } }. Koordinaatit u:ina REC-laatikossa
// (rengas 0–48), kuten sivun .rec.
function rec() {
  const m = [];
  // Vipu: 35 × 20 kohdassa (24, 14), kierto 38° vasemman reunan keskeltä (24, 24); kulmat 5 10 10 5.
  const vipu = { x: 24, y: 14, kierto: 38, kx: 24, ky: 24 };
  const vipuPolku = 'M5 0H25A10 10 0 0 1 35 10A10 10 0 0 1 25 20H5A5 5 0 0 1 0 15V5A5 5 0 0 1 5 0Z';
  m.push({ tyyppi: 'polku', d: vipuPolku, vari: '#000000', alfa: 0.35, ryhma: Object.assign({}, vipu, { dx: 3, dy: 5 }) });
  m.push({ tyyppi: 'polku', d: vipuPolku, vari: '#050505', ryhma: Object.assign({}, vipu, { dx: 1.8, dy: 2.4 }) });
  m.push({ tyyppi: 'polku', d: vipuPolku, vari: '#161617', ryhma: vipu });
  // Tarttumaurat (vivun ::before): 6,5 × 1,5 kohdassa (25, 4) ja kovat varjot 1,5 u:n välein.
  [[0, '#030303'], [1.5, '#2e2e30'], [4, '#030303'], [5.5, '#2e2e30'], [8, '#030303'], [9.5, '#2e2e30'], [12, '#030303'], [13.5, '#2e2e30']]
    .forEach(([y, c]) => m.push({ tyyppi: 'polku', d: `M25 ${4 + y}h6.5v1.5h-6.5Z`, vari: c, ryhma: vipu }));
  // Rengas: r 24, kova varjo 3 u alas, pehmeä 6 u.
  m.push({ tyyppi: 'ympyra', cx: 24, cy: 30, r: 24, vari: '#000000', alfa: 0.3 });
  m.push({ tyyppi: 'ympyra', cx: 24, cy: 27, r: 24, vari: '#050505' });
  m.push({ tyyppi: 'ympyra', cx: 24, cy: 24, r: 24, vari: '#161617' });
  // Nappi: kansi r 12 kohdassa (24, 22), kylki 3 u alempana, musta reuna 2 u, pehmeä varjo.
  m.push({ tyyppi: 'ympyra', cx: 24, cy: 27, r: 15, vari: '#000000', alfa: 0.4 });
  m.push({ tyyppi: 'ympyra', cx: 24, cy: 25, r: 14, vari: '#000000' });
  m.push({ tyyppi: 'ympyra', cx: 24, cy: 25, r: 12, vari: '#8a1009' });
  m.push({ tyyppi: 'ympyra', cx: 24, cy: 22, r: 12, vari: '#d8261c' });
  return m;
}

function ympyraPolku(cx, cy, r) {
  return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
}
const n = (v) => +v.toFixed(3);

// Kerros: muodot siirrettynä (tx, ty) ja skaalattuna (s).
function vektori(muodot, tx, ty, s) {
  const out = [];
  out.push(`  <group android:translateX="${n(tx)}" android:translateY="${n(ty)}" android:scaleX="${n(s)}" android:scaleY="${n(s)}">`);
  muodot.forEach((m) => {
    const alfa = m.alfa != null ? ` android:fillAlpha="${m.alfa}"` : '';
    const d = m.tyyppi === 'ympyra' ? ympyraPolku(m.cx, m.cy, m.r) : m.d;
    const polku = `<path android:fillColor="${m.vari}"${alfa}${m.fillType ? ` android:fillType="${m.fillType}"` : ''} android:pathData="${d}" />`;
    if (m.ryhma) {
      const g = m.ryhma;
      // Varjo siirtyy vivun omissa koordinaateissa (box-shadow ennen kiertoa).
      out.push(`    <group android:translateX="${n(g.x)}" android:translateY="${n(g.y)}" android:rotation="${g.kierto}" android:pivotX="${n(g.kx - g.x)}" android:pivotY="${n(g.ky - g.y)}">`);
      out.push(g.dx || g.dy ? `      <group android:translateX="${g.dx}" android:translateY="${g.dy}">\n        ${polku}\n      </group>` : `      ${polku}`);
      out.push('    </group>');
    } else {
      out.push(`    ${polku}`);
    }
  });
  out.push('  </group>');
  return out.join('\n');
}
function svg(muodot, tx, ty, s) {
  const out = [`<g transform="translate(${n(tx)} ${n(ty)}) scale(${n(s)})">`];
  muodot.forEach((m) => {
    const alfa = m.alfa != null ? ` fill-opacity="${m.alfa}"` : '';
    const d = m.tyyppi === 'ympyra' ? ympyraPolku(m.cx, m.cy, m.r) : m.d;
    const polku = `<path fill="${m.vari}"${alfa}${m.fillType ? ' fill-rule="evenodd"' : ''} d="${d}"/>`;
    if (m.ryhma) {
      const g = m.ryhma;
      out.push(`<g transform="translate(${n(g.x)} ${n(g.y)}) rotate(${g.kierto} ${n(g.kx - g.x)} ${n(g.ky - g.y)})">` +
        (g.dx || g.dy ? `<g transform="translate(${g.dx} ${g.dy})">${polku}</g>` : polku) + '</g>');
    } else out.push(polku);
  });
  out.push('</g>');
  return out.join('\n');
}

// Logo muotoina u:ina: korkeus 32 u (sivun --lh), alareuna REC-laatikon alareunassa (48 u), vasen reuna 90 u
// (REC 60 u + väli 30 u).
function logo(x0, y0, korkeus) {
  const s = korkeus / LOGO_H;
  return KIRJAIMET.map((k) => ({ tyyppi: 'polku', vari: LOGO_VARI, fillType: 'evenOdd',
    d: k.d.replace(/([MLHVAZ])([^MLHVAZ]*)/g, (all, c, args) => c + muunna(c, args, x0 + k.x * s, y0, s)) }));
}
// Polun pisteet absoluuttisina: M, L, A, Z (logossa vain nämä).
function muunna(c, args, tx, ty, s) {
  const v = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if (c === 'Z') return '';
  if (c === 'A') {
    const out = [];
    for (let i = 0; i < v.length; i += 7) out.push([v[i] * s, v[i + 1] * s, v[i + 2], v[i + 3], v[i + 4], tx + v[i + 5] * s, ty + v[i + 6] * s].map(n).join(' '));
    return out.join(' ');
  }
  const out = [];
  for (let i = 0; i < v.length; i += 2) out.push(n(tx + v[i] * s) + ' ' + n(ty + v[i + 1] * s));
  return out.join(' ');
}

const XML = '<?xml version="1.0" encoding="utf-8"?>\n<!-- Tuottaa android/scripts/videokoti-kuvake.js; älä muokkaa käsin. -->\n';
function kirjoita(tiedosto, sisalto) {
  fs.mkdirSync(path.dirname(tiedosto), { recursive: true });
  fs.writeFileSync(tiedosto, sisalto);
  console.log('kirjoitettu', path.relative(JUURI, tiedosto));
}

// Banneri 320 × 180: REC ja logo kuten alapalkissa, keskitettynä. Leveys 90 + 32 × 122/22 u.
const BU = 1.05;
const bLeveys = (90 + 32 * LOGO_W / LOGO_H) * BU, bx = (320 - bLeveys) / 2, by = (180 - 48 * BU) / 2;
const banneri = rec().concat(logo(90, 16, 32));
kirjoita(path.join(RES, 'drawable/banneri.xml'), XML +
  `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="160dp" android:height="90dp" android:viewportWidth="320" android:viewportHeight="180">\n` +
  `  <path android:fillColor="${RUNKO}" android:pathData="M0 0H320V180H0Z" />\n` + vektori(banneri, bx, by, BU) + '\n</vector>\n');

// Kuvake 108 × 108: REC keskellä turva-alueen (halkaisija 66) sisällä. Rajaava laatikko vipuineen noin 57,7 × 53,4 u.
const KU = 0.8, kx = 54 - 28.85 * KU, ky = 54 - 26.7 * KU;
kirjoita(path.join(RES, 'drawable/kuvake_etu.xml'), XML +
  `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n` +
  vektori(rec(), kx, ky, KU) + '\n</vector>\n');
kirjoita(path.join(RES, 'values/kuvake.xml'), XML + `<resources>\n    <color name="runko">${RUNKO}</color>\n</resources>\n`);
kirjoita(path.join(RES, 'mipmap-anydpi-v26/ic_launcher.xml'), XML +
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '    <background android:drawable="@color/runko" />\n    <foreground android:drawable="@drawable/kuvake_etu" />\n</adaptive-icon>\n');
kirjoita(path.join(RES, 'mipmap/ic_launcher.xml'), XML +
  '<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '    <item android:bottom="18dp" android:left="18dp" android:right="18dp" android:top="18dp">\n' +
  '        <shape android:shape="rectangle">\n            <solid android:color="@color/runko" />\n            <corners android:radius="12dp" />\n        </shape>\n    </item>\n' +
  '    <item android:drawable="@drawable/kuvake_etu" />\n</layer-list>\n');

if (ESIKATSELU) {
  fs.mkdirSync(ESIKATSELU, { recursive: true });
  fs.writeFileSync(path.join(ESIKATSELU, 'banneri.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 320 180"><rect width="320" height="180" fill="${RUNKO}"/>${svg(banneri, bx, by, BU)}</svg>`);
  fs.writeFileSync(path.join(ESIKATSELU, 'kuvake.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="432" height="432" viewBox="0 0 108 108"><rect width="108" height="108" fill="${RUNKO}"/><circle cx="54" cy="54" r="33" fill="none" stroke="#555" stroke-width=".3"/>${svg(rec(), kx, ky, KU)}</svg>`);
  console.log('esikatselu', ESIKATSELU);
}
