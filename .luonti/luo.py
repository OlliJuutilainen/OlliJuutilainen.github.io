#!/usr/bin/env python3
"""Luo ohjaussivut päärepon sivuista. Ajo tämän repon juuressa:  python3 .luonti/luo.py <päärepon polku>

ollijuutilainen.github.io palvelee vain tätä repoa. Jokainen sivu on päärepon saman sivun github.io-puoli: pään
ohjausskriptit sellaisinaan (ne vievät laitteen muistin tusinasoft.fi:hin) ja runko, jossa on linkki uuteen osoitteeseen
siltä varalta, että skripti ei ohjaa (esim. Android-sovellus). Siltasivut (luin/muutto.html) ja muutto.js kopioidaan
sellaisinaan. Muut osoitteet ohjaa 404.html.
"""
import html, os, re, shutil, sys

PAA = sys.argv[1]
UUSI = 'https://tusinasoft.fi'

# Sivu → osoite tusinasoft.fi:ssä (vain linkiksi runkoon; ohjauksen tekevät skriptit).
SIVUT = {
    'index.html': '/saa', 'tusinapaja.html': '/saa', 'minun-tusinasaa.html': '/maa', 'saa.html': '/saa', 'maa.html': '/maa',
    'oma-tusinasaa.html': '/oma-tusinasaa', 'tusinasaa-koodi.html': '/tusinasaa-koodi', 'generaattori.html': '/generaattori',
    'tusinasoft.html': '/',
    'luin.html': '/luin.html', 'luin/latomo.html': '/luin/latomo', 'luin/latomo-ohje.html': '/luin/latomo-ohje',
    'luin/opisto.html': '/luin/opisto', 'luin/palaute.html': '/luin/palaute', 'luin/sanaselitys.html': '/luin/sanaselitys',
    'luin/sivustot.html': '/luin/sivustot', 'luin/tietosuoja.html': '/luin/tietosuoja',
    'soitin/index.html': '/soitin/', 'soitin/uusi.html': '/soitin/uusi', 'soitin/ohje.html': '/soitin/ohje',
    'soitin/kayttoonotto.html': '/soitin/kayttoonotto', 'soitin/pikakayttoonotto.html': '/soitin/pikakayttoonotto',
    'soitin/lista/keikat.html': '/soitin/lista/keikat',
    'viideo/index.html': '/viideo/', 'viideo/uusi.html': '/viideo/uusi',
    'jouluelokuvabingo.html': '/jouluelokuvabingo', 'lyriikkamuunnin.html': '/lyriikkamuunnin', 'vauva.html': '/vauva',
    'MaailmankuvienKaantaja-v2.html': '/MaailmankuvienKaantaja-v2',
}
SELLAISENAAN = ['muutto.js', 'luin/muutto.html', 'sw.js']
OHJAUS = re.compile(r"ollijuutilainen\.github\.io|muutto\.js|\bmuuta(Muisti)?\(")
SKRIPTI = re.compile(r'<script\b[^>]*>.*?</script>', re.S)
TYYLI = ('<style>html{background:#fff;color:#222;color-scheme:light;font:16px/1.5 system-ui,sans-serif}'
         '@media (prefers-color-scheme:dark){html{background:#0c0d0e;color:#ddd;color-scheme:dark}}'
         'body{max-width:32em;margin:20vh auto;padding:0 1.2em}a{color:inherit}</style>')


def sivu(polku, kohde):
    t = open(os.path.join(PAA, polku), encoding='utf-8').read()
    paa = t[:t.index('</head>')]
    otsikko = re.search(r'<title>(.*?)</title>', paa, re.S)
    otsikko = otsikko.group(1).strip() if otsikko else 'Tusinasoft'
    skriptit = [s for s in SKRIPTI.findall(paa) if OHJAUS.search(s)]
    if not skriptit:
        # Ei omaa ohjausta: sama polku, ?- ja #-osa tusinasoft.fi:hin.
        skriptit = ["<script>location.replace(%r + location.search + location.hash);</script>" % (UUSI + kohde)]
    osoite = UUSI + kohde
    nakyva = osoite.replace('https://', '')
    return ('<!doctype html>\n<html lang="fi">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n'
            '<title>%s</title>\n%s\n%s\n</head>\n<body>\n<p>Sivu on muuttanut osoitteeseen <a href="%s">%s</a>.</p>\n</body>\n</html>\n'
            % (otsikko, TYYLI, '\n'.join(skriptit), html.escape(osoite), html.escape(nakyva)))


for polku, kohde in SIVUT.items():
    os.makedirs(os.path.dirname(polku) or '.', exist_ok=True)
    open(polku, 'w', encoding='utf-8').write(sivu(polku, kohde))
for polku in SELLAISENAAN:
    os.makedirs(os.path.dirname(polku) or '.', exist_ok=True)
    shutil.copyfile(os.path.join(PAA, polku), polku)
print(len(SIVUT), 'sivua,', len(SELLAISENAAN), 'kopiota')
