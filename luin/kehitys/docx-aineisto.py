#!/usr/bin/env python3
"""Latomon Word-muuntimen testiaineisto (docx-testi.js). Kirjoittaa kansioon luin/kehitys/docx/ kaksi pientä Word-tiedostoa
suoraan XML:nä (vain Pythonin vakiokirjasto), jotta testi ei nojaa kenenkään oikeaan asiakirjaan:

- tyylit.docx: tyyleillä tehty tutkielma kuten yliopiston mallipohja. Suomenkielisen Wordin tyylitunnisteet (Otsikko1, nimi
  "heading 1"), Title-tyyli, keskitetty alaotsikko, oikealle tasatut kansilehden tiedot ryhmittäin, sisällysluettelo
  (sisältöohjain ja TOC-tyylit), otsikkotyylin numerointi (1., 1.1) ja numeroimaton otsikko (numId 0), luettelot sisäkkäin,
  alaviite, linkki, lainaustyyli, kuvateksti, taulukko otsikkorivillä, yhden sarakkeen taulukko ja kuva vaihtoehtoisine teksteineen.
- kasin.docx: käsin muotoiltu ohje kuten kurssin tehtävänanto. Otsikot ovat lihavoituja Normal-kappaleita (nimiö isommalla),
  numeroidut ja numeroimattomat otsikot, yläotsikko, jota seuraa heti alaotsikko, käsin kirjoitetut luettelot, yksittäinen
  vuosiluvulla alkava kappale ja pisteeseen päättyvä lihavoitu huomautus (eivät otsikoita) sekä otsikkorivitön taulukko, jonka
  solussa on otsikkotyyli.

Ajo repon juuressa: python3 luin/kehitys/docx-aineisto.py
"""
import os
import zipfile

KANSIO = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'docx')
W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' \
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' \
    'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' \
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' \
    'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"'
# 1 × 1 px PNG
PNG = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000'
                    '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082')


def esc(t):
    return t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


def ajo(t, b=False, i=False, koko=None, vert=None):
    rpr = ('<w:b/>' if b else '') + ('<w:i/>' if i else '') + (f'<w:sz w:val="{koko * 2}"/>' if koko else '') + \
          (f'<w:vertAlign w:val="{vert}"/>' if vert else '')
    return f'<w:r>{"<w:rPr>" + rpr + "</w:rPr>" if rpr else ""}<w:t xml:space="preserve">{esc(t)}</w:t></w:r>'


def kpl(*ajot, tyyli=None, tasaus=None, num=None):
    ppr = (f'<w:pStyle w:val="{tyyli}"/>' if tyyli else '') + \
          (f'<w:numPr><w:ilvl w:val="{num[1]}"/><w:numId w:val="{num[0]}"/></w:numPr>' if num else '') + \
          (f'<w:jc w:val="{tasaus}"/>' if tasaus else '')
    sis = ''.join(a if a.startswith('<') else ajo(a) for a in ajot)
    return f'<w:p>{"<w:pPr>" + ppr + "</w:pPr>" if ppr else ""}{sis}</w:p>'


def taulukko(rivit):
    return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr>' + ''.join(
        '<w:tr>' + ''.join(f'<w:tc>{"".join(s if isinstance(s, list) else [s])}</w:tc>' for s in r) + '</w:tr>'
        for r in rivit) + '</w:tbl>'


def kuva(alt):
    return ('<w:r><w:drawing><wp:inline><wp:extent cx="9525" cy="9525"/>'
            f'<wp:docPr id="1" name="Kuva 1" descr="{esc(alt)}"/>'
            '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>'
            '<pic:nvPicPr><pic:cNvPr id="1" name="kuva.png"/><pic:cNvPicPr/></pic:nvPicPr>'
            '<pic:blipFill><a:blip r:embed="rIdKuva"/></pic:blipFill>'
            '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9525" cy="9525"/></a:xfrm></pic:spPr>'
            '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>')


def tyyli(sid, nimi, ppr='', rpr='', laji='paragraph'):
    return (f'<w:style w:type="{laji}" w:styleId="{sid}"><w:name w:val="{nimi}"/>'
            f'{"<w:pPr>" + ppr + "</w:pPr>" if ppr else ""}{"<w:rPr>" + rpr + "</w:rPr>" if rpr else ""}</w:style>')


TYYLIT = ''.join([
    tyyli('Normal', 'Normal'),
    tyyli('Otsikko', 'Title', rpr='<w:sz w:val="40"/>'),
    tyyli('Otsikko1', 'heading 1', ppr='<w:numPr><w:numId w:val="1"/></w:numPr><w:outlineLvl w:val="0"/>', rpr='<w:b/>'),
    tyyli('Otsikko2', 'heading 2', ppr='<w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr><w:outlineLvl w:val="1"/>', rpr='<w:b/>'),
    tyyli('Sisllysluettelonotsikko', 'TOC Heading'),
    tyyli('Sisluet1', 'toc 1'),
    tyyli('Sisluet2', 'toc 2'),
    tyyli('Lainaus', 'Citation / Lainaus'),
    tyyli('Kuvaotsikko', 'Table caption text'),
    tyyli('Oikea', 'Tyyli Oikea', ppr='<w:jc w:val="right"/>'),
])


def numerointi():
    tasot = lambda fmt, teksti: ''.join(
        f'<w:lvl w:ilvl="{i}"><w:start w:val="1"/><w:numFmt w:val="{fmt}"/>'
        f'<w:lvlText w:val="{teksti(i)}"/></w:lvl>' for i in range(3))
    a0 = '<w:abstractNum w:abstractNumId="0">' + tasot('decimal', lambda i: '.'.join(f'%{j + 1}' for j in range(i + 1))) + \
         '</w:abstractNum>'
    for i in range(2):  # otsikkonumerointi kytketään tyyleihin tasoittain kuten Wordissa
        a0 = a0.replace(f'<w:lvl w:ilvl="{i}">', f'<w:lvl w:ilvl="{i}"><w:pStyle w:val="Otsikko{i + 1}"/>', 1)
    a1 = '<w:abstractNum w:abstractNumId="1">' + tasot('bullet', lambda i: '•') + '</w:abstractNum>'
    a2 = '<w:abstractNum w:abstractNumId="2">' + tasot('decimal', lambda i: f'%{i + 1}.') + '</w:abstractNum>'
    return (f'<w:numbering {W}>{a0}{a1}{a2}'
            '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>'
            '<w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>'
            '<w:num w:numId="3"><w:abstractNumId w:val="2"/></w:num></w:numbering>')


def kirjoita(nimi, runko, alaviitteet=None, kuvat=False):
    tyypit = ('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
              '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
              '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'
              '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
              '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
              '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>'
              '<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>'
              '</Types>')
    R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
    suhteet = (f'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
               f'<Relationship Id="rId1" Type="{R}/styles" Target="styles.xml"/>'
               f'<Relationship Id="rId2" Type="{R}/numbering" Target="numbering.xml"/>'
               f'<Relationship Id="rId3" Type="{R}/footnotes" Target="footnotes.xml"/>'
               f'<Relationship Id="rIdLinkki" Type="{R}/hyperlink" Target="https://example.org/ohje" TargetMode="External"/>'
               + (f'<Relationship Id="rIdKuva" Type="{R}/image" Target="media/kuva.png"/>' if kuvat else '') +
               '</Relationships>')
    viitteet = ''.join(f'<w:footnote w:id="{i + 1}">{kpl(*v)}</w:footnote>' for i, v in enumerate(alaviitteet or []))
    os.makedirs(KANSIO, exist_ok=True)
    with zipfile.ZipFile(os.path.join(KANSIO, nimi), 'w', zipfile.ZIP_DEFLATED) as z:
        aika = (2026, 1, 1, 0, 0, 0)
        def kirj(polku, data):
            z.writestr(zipfile.ZipInfo(polku, aika), data)
        kirj('[Content_Types].xml', tyypit)
        kirj('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
             f'<Relationship Id="rId1" Type="{R}/officeDocument" Target="word/document.xml"/></Relationships>')
        kirj('word/_rels/document.xml.rels', suhteet)
        kirj('word/document.xml', f'<?xml version="1.0" encoding="UTF-8"?><w:document {W}><w:body>{runko}</w:body></w:document>')
        kirj('word/styles.xml', f'<?xml version="1.0" encoding="UTF-8"?><w:styles {W}>{TYYLIT}</w:styles>')
        kirj('word/numbering.xml', '<?xml version="1.0" encoding="UTF-8"?>' + numerointi())
        kirj('word/footnotes.xml', f'<?xml version="1.0" encoding="UTF-8"?><w:footnotes {W}>{viitteet}</w:footnotes>')
        if kuvat:
            kirj('word/media/kuva.png', PNG)


def viite(n):
    return f'<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="{n}"/></w:r>'


TYHJA = kpl()
tyylit = ''.join([
    TYHJA,
    kpl('Kantilainen eläinetiikka', tyyli='Otsikko'),
    kpl('Arvokkuuden rajat', tasaus='center'),
    TYHJA,
    kpl('Uskonnonfilosofian koulutusohjelma', tyyli='Oikea'),
    kpl('Kandidaatintutkielma', tyyli='Oikea'),
    TYHJA,
    kpl('Laatija:', tyyli='Oikea'),
    kpl('Maija Meikäläinen', tyyli='Oikea'),
    TYHJA,
    kpl('Ohjaaja:', tyyli='Oikea'),
    kpl('Professori Matti Mallikas', tyyli='Oikea'),
    TYHJA,
    kpl('1.6.2026', tyyli='Oikea'),
    '<w:sdt><w:sdtContent>' + kpl('Sisällysluettelo', tyyli='Sisllysluettelonotsikko') +
    kpl('1 Johdanto\t1', tyyli='Sisluet1') + kpl('1.1 Taustaa\t1', tyyli='Sisluet2') + '</w:sdtContent></w:sdt>',
    kpl('Johdanto', tyyli='Otsikko1'),
    kpl('Tutkielma käsittelee ', ajo('arvokkuutta', i=True), ' Kantin etiikassa.', viite(1),
        ' Ks. ', '<w:hyperlink r:id="rIdLinkki">' + ajo('ohje') + '</w:hyperlink>', '.'),
    kpl('Taustaa', tyyli='Otsikko2'),
    kpl('Keskeiset käsitteet:'),
    kpl('ihmisyys', num=(2, 0)),
    kpl('päämäärä', num=(2, 0)),
    kpl('päämäärä itsessään', num=(2, 1)),
    kpl('Lainaus kirjallisuudesta, joka on sisennetty omaksi kappaleekseen.', tyyli='Lainaus'),
    kpl('Työvaiheet', tyyli='Otsikko2'),
    kpl('Lue lähteet.', num=(3, 0)),
    kpl('Kirjoita.', num=(3, 0)),
    kpl(kuva('Kaavio tutkielman rakenteesta.')),
    kpl('Taulukko 1. ', ajo('Lähteet', b=True), tyyli='Kuvaotsikko'),
    taulukko([[kpl('Lähde', ajo('', b=True)), kpl('Vuosi')], [kpl('Kant'), kpl('1785')], [kpl('Korsgaard'), kpl('2018')]]),
    taulukko([[[kpl('Tekstilaatikon ensimmäinen kappale.'), kpl('Toinen kappale.')]]]),
    kpl('Lähteet', tyyli='Otsikko1', num=(0, 0)),
    kpl('Kant, Immanuel (1785). Grundlegung zur Metaphysik der Sitten.'),
])
kirjoita('tyylit.docx', tyylit, alaviitteet=[('Vrt. ', ajo('Korsgaard', i=True), ' 2018.')], kuvat=True)

kasin = ''.join([
    kpl(ajo('Etiikan kurssi', b=True, koko=16), tasaus='center'),
    kpl(ajo('Esseen ohjeet ja arviointi', b=True), tasaus='center'),
    TYHJA,
    kpl(ajo('Palautus', b=True)),
    kpl('Viimeistään 15.1. Moodleen.'),
    kpl(ajo('Muotoseikat', b=True)),
    kpl(ajo('Pituus', b=True)),
    kpl('1. Vähintään 2 500 sanaa.'),
    kpl('2. Enintään 3 000 sanaa.'),
    kpl(ajo('Lähteet', b=True)),
    kpl('- Alkuteokset'),
    kpl('- Tutkimuskirjallisuus'),
    kpl('2009. vuonna julkaistu opas on yhä voimassa.'),
    kpl(ajo('Huomaa myöhästymissäännöt.', b=True)),
    kpl(ajo('1. Arviointi', b=True)),
    kpl(ajo('Kysymys', b=True)),
    kpl('Onko kysymys rajattu?'),
    kpl(ajo('2. Arvosanat', b=True)),
    taulukko([[kpl(''), kpl('Arvosana 3', tyyli='Otsikko2')], [kpl('Kysymys'), kpl('Laaja')]]),
])
kirjoita('kasin.docx', kasin)
print('Kirjoitettu:', ', '.join(sorted(f for f in os.listdir(KANSIO) if f.endswith('.docx'))))
