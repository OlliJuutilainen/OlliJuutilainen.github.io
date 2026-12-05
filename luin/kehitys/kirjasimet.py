#!/usr/bin/env python3
"""Luinin lisäosajoukot: Literatan latinan laajennus ja kyrillinen sekä IPA-kirjasin (Luin IPA).

Luinin oma Literata (luin/fontit/literata*.woff2) on Google Fontsin latin-osajoukko (230 merkkiä) ja kreikka sen
rinnalla. Tämä skripti tekee puuttuville merkeille osajoukot, jotka selain lataa vasta, kun teksti tarvitsee niitä:

- literata-latina(-kursiivi).woff2: täyden Literata 3.103:n latinalaiset kirjaimet ja diakriitit, joita päätiedostossa
  ei ole (liettua, tšekki, puola, unkari, makronit, IAST ja paali, vietnam), samat akselit kuin päätiedostossa.
  Literata-perheen sääntö unicode-rangella kuten kreikka.
- literata-kyrilli(-kursiivi).woff2: täyden Literatan kyrillinen, samoin.
- luin-ipa(-kursiivi, -lihava, -lihava-kursiivi).woff2: IPA:n ja foneettisten laajennusten merkit, joita Literatassa ei
  ole, kaikki yhdistyvät diakriitit sekä perusmerkit, joiden päällä IPA:n diakriitit ovat (a–z, Latin-1:n kirjaimet,
  ŋ ħ ı ł œ đ, β θ χ), Charis SIL 6.200:sta (SIL, OFL). Varattu nimi Charis/SIL ei saa jäädä muokattuun versioon, joten
  kirjasimen nimi on Luin IPA. Koko sovitetaan Literatan x-korkeuteen (size-adjust, tulostetaan).

Luin IPA on oma perheensä (LuinIPA) heti Literatan jälkeen kirjasinpinossa (--antiikva), ei Literata-perheen sääntö:
selain piirtää rypään (n̩ = n + U+0329) yhdellä kirjasimella, ja Literata-perheen säännöllä rypään perusmerkin olisi
pitänyt kuulua sen unicode-rangeen, jolloin tiedosto latautuisi jokaiselle sivulle. Omana perheenään se tulee käyttöön
vasta, kun Literata ei osaa merkkiä tai ryvästä, ja vasta silloin latautuu (mitattu Chromiumissa).

Lähteet (eivät ole repossa):
  Literata[opsz,wght].ttf ja Literata-Italic[opsz,wght].ttf: github.com/google/fonts, ofl/literata (3.103)
  CharisSIL-{Regular,Italic,Bold,BoldItalic}.ttf: software.sil.org/charis (6.200)

  python3 luin/kehitys/kirjasimet.py <Literata-kansio> <Charis-kansio>

Tulostaa @font-face-säännöt, jotka kopioidaan Luinin sivuille (luin.html: polku luin/fontit/, luin/*.html: fontit/).
"""
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

JUURI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fontit')
AKSELIT = {'opsz': (10, 36), 'wght': (380, 700)}  # samat kuin literata.woff2:ssa ja kreikan osajoukoissa

LATINA = [(0x0100, 0x024F), (0x0250, 0x02FF), (0x0300, 0x036F), (0x1AB0, 0x1AFF), (0x1D00, 0x1DFF), (0x1E00, 0x1EFF),
          (0x2C60, 0x2C7F), (0xA720, 0xA7FF), (0xAB30, 0xAB6F)]
KYRILLI = [(0x0400, 0x052F), (0x1C80, 0x1C8F), (0x2DE0, 0x2DFF), (0xA640, 0xA69F)]
# IPA: IPA Extensions, välikemerkit (02B0–02FF), foneettiset laajennukset (1D00–1DBF), sävykirjaimet (A700–A71F), IPA:n
# laajennetut yläindeksikirjaimet (10780–107BF), naksahdukset ǀ ǁ ǂ ǃ, ⱱ, kaksoispystyviiva ‖ ja sidekaari ‿.
IPA = [(0x0250, 0x02FF), (0x1D00, 0x1DBF), (0xA700, 0xA71F), (0x10780, 0x107BF), (0x01C0, 0x01C3), (0x2C71, 0x2C71),
       (0x2016, 0x2016), (0x203F, 0x203F)]
DIAKRIITIT = [(0x0300, 0x036F), (0x1AB0, 0x1AFF), (0x1DC0, 0x1DFF)]
# Perusmerkit IPA:n diakriittien alle: a–z, A–Z, Latin-1:n kirjaimet, ŋ ħ ı ł œ đ ja IPA:n kreikkalaiset β θ χ.
PERUS = [(0x41, 0x5A), (0x61, 0x7A), (0xC0, 0xD6), (0xD8, 0xF6), (0xF8, 0xFF), (0x111, 0x111), (0x127, 0x127),
         (0x131, 0x131), (0x142, 0x142), (0x14B, 0x14B), (0x153, 0x153), (0x3B2, 0x3B2), (0x3B8, 0x3B8), (0x3C7, 0x3C7)]
CHARIS = (('Regular', ''), ('Italic', '-kursiivi'), ('Bold', '-lihava'), ('BoldItalic', '-lihava-kursiivi'))


def alueilla(cps, alueet):
    return {c for c in cps if any(a <= c <= b for a, b in alueet)}


def merkit(polku):
    return set(TTFont(polku).getBestCmap())


def unicode_range(cps):
    cps = sorted(cps)
    osat, i = [], 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1:
            j += 1
        osat.append('U+%04X' % cps[i] if i == j else 'U+%04X-%04X' % (cps[i], cps[j]))
        i = j + 1
    return ', '.join(osat)


def osajoukko(fontti, cps, ulos, nimi=None, akselit=None):
    o = subset.Options()
    o.flavor = 'woff2'
    o.layout_features = ['*']
    o.name_IDs = ['*']
    o.notdef_outline = True
    s = subset.Subsetter(o)
    s.populate(unicodes=sorted(cps))
    s.subset(fontti)
    if akselit:
        # Akselien rajaus vasta osajoukolle: rajatun fontin gvar latautuu laiskasti eikä kestä osajoukotusta.
        fontti = instancer.instantiateVariableFont(fontti, akselit)
    if nimi:
        nimea(fontti, nimi)
    fontti.flavor = 'woff2'
    fontti.save(ulos)
    return os.path.getsize(ulos)


def nimea(f, perhe):
    """OFL:n varattu nimi (Charis, SIL) pois nimitietueista; tekijänoikeus, tekijät ja lisenssi jäävät."""
    tyyli = f['name'].getDebugName(2) or 'Regular'
    uudet = {1: perhe if tyyli in ('Regular', 'Italic', 'Bold', 'Bold Italic') else perhe + ' ' + tyyli, 2: tyyli,
             3: perhe + ' ' + tyyli + ' 6.200', 4: perhe + ' ' + tyyli, 6: (perhe + '-' + tyyli).replace(' ', ''),
             10: 'Charis SIL 6.200:n osajoukko Luinille', 16: perhe, 17: tyyli}
    nimet = f['name']
    nimet.names = [n for n in nimet.names if n.nameID not in (1, 2, 3, 4, 6, 10, 16, 17, 18, 21, 22, 25) and n.nameID < 256]
    for i, t in uudet.items():
        nimet.setName(t, i, 3, 1, 0x409)
    # Nimitietueet; tekijänoikeus, versio, tavaramerkki, tekijät, kuvaus ja lisenssi (0, 5, 7–14) eivät ole kirjasimen nimi.
    for n in nimet.names:
        t = n.toUnicode()
        if n.nameID not in (0, 5, 7, 8, 9, 10, 11, 12, 13, 14) and ('Charis' in t or 'SIL' in t):
            raise SystemExit('varattu nimi jäi: %d %r' % (n.nameID, t))
    if 'STAT' in f:
        del f['STAT']


def saanto(perhe, tiedosto, paino, kursiivi, cps, lisa=''):
    return ('  @font-face { font-family: %s; src: url(luin/fontit/%s) format("woff2");\n'
            '    font-weight: %s; font-style: %s; font-display: swap;%s\n    unicode-range: %s; }') % (
        perhe, tiedosto, paino, 'italic' if kursiivi else 'normal', lisa, unicode_range(cps))


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    lit_kansio, ch_kansio = sys.argv[1:]
    lit, lit_k = os.path.join(lit_kansio, 'Literata[opsz,wght].ttf'), os.path.join(lit_kansio, 'Literata-Italic[opsz,wght].ttf')
    pohja = set()
    for t in ('literata.woff2', 'literata-kursiivi.woff2', 'literata-kreikka.woff2', 'literata-kreikka-kursiivi.woff2',
              'literata-kreikka-laaja.woff2', 'literata-kreikka-laaja-kursiivi.woff2'):
        pohja |= merkit(os.path.join(JUURI, t))
    taysi = merkit(lit) & merkit(lit_k)
    latina = alueilla(taysi, LATINA) - pohja
    kyrilli = alueilla(taysi, KYRILLI) - pohja
    literatassa = pohja | latina | kyrilli
    charis_polut = [(os.path.join(ch_kansio, 'CharisSIL-%s.ttf' % t), p) for t, p in CHARIS]
    charis = set.intersection(*(merkit(p) for p, _ in charis_polut))
    ipa = (alueilla(charis, IPA) - literatassa) | alueilla(charis, DIAKRIITIT) | alueilla(charis, PERUS)
    saannot = []
    for lahde, kursiivi in ((lit, False), (lit_k, True)):
        for nimi, cps in (('literata-latina', latina), ('literata-kyrilli', kyrilli)):
            tiedosto = nimi + ('-kursiivi' if kursiivi else '') + '.woff2'
            koko = osajoukko(TTFont(lahde), cps, os.path.join(JUURI, tiedosto), akselit=AKSELIT)
            print('%-36s %4d merkkiä %7d tavua' % (tiedosto, len(cps), koko), file=sys.stderr)
            saannot.append(saanto('Literata', tiedosto, '380 700', kursiivi, cps))
    lx = TTFont(os.path.join(JUURI, 'literata.woff2'))
    cx = TTFont(charis_polut[0][0])
    lxk, cxk = lx['OS/2'].sxHeight / lx['head'].unitsPerEm, cx['OS/2'].sxHeight / cx['head'].unitsPerEm
    print('x-korkeus: Literata %.4f, Charis %.4f, size-adjust %.1f %%' % (lxk, cxk, lxk / cxk * 100), file=sys.stderr)
    for lahde, paate in charis_polut:
        tiedosto = 'luin-ipa' + paate + '.woff2'
        koko = osajoukko(TTFont(lahde), ipa, os.path.join(JUURI, tiedosto), 'Luin IPA')
        print('%-36s %4d merkkiä %7d tavua' % (tiedosto, len(ipa), koko), file=sys.stderr)
        # Lihava 550–700, jotta Literatan lihavoinnin (600, 700) IPA on lihavaa ja tavallisen (380–500) tavallista.
        saannot.append(saanto('LuinIPA', tiedosto, '550 700' if 'lihava' in paate else '380 549', 'kursiivi' in paate,
                              ipa, ' size-adjust: %.1f%%;' % (lxk / cxk * 100)))
    print('\n'.join(saannot))


if __name__ == '__main__':
    main()
