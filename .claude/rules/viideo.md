---
paths:
  - "viideo/**"
---
## VITEO·KOTI (`viideo/`)

*VITEO·KOTI* (nimi toistaiseksi; tunnisteet kuten kansio `viideo/`, KV-etuliite `viideo:`, reitti `/api/viideo` ja
localStorage-avain `viideo-koodi` pysyvät) on kotivideopätkien katselusivu `viideo/index.html`: koodi avaa yhden Dropbox- tai Drive-kansion mp4-videot.
Se on erillinen ohjelma eikä KEICK•WALK-soittimen tila. Workerista se lainaa vain kansiokeikan kansiokoodin (laji
`VIIDEO_KANSIO`, ks. alla).

**Repoon ei koskaan tallenneta koodeja, kansiolinkkejä, otsikoita eikä tiedostonimiä**, ei edes esimerkkeinä. Testit
tehdään keksityillä arvoilla, ja ne kirjataan tusina-rataan.

### Tiedot ja tallennus

- KV `LOCATIONS`, avain `viideo:<koodi>`, arvo `{ "title": "…", "sub": "…", "folder": "<kansion jakolinkki>" }`
  (`sub` valinnainen, näkyy otsikon alla).
- Koodi on muotoa `^[a-z0-9]{12,32}$`. Se on pidempi kuin keikan tunnus, koska koodi on ainoa lukko; tee se satunnaisena
  (`LC_ALL=C tr -dc a-z0-9 </dev/urandom | head -c 20`).
- Kansiolinkki samassa muodossa kuin kansiokeikassa: Drive `https://drive.google.com/drive/folders/<ID>` (valinnainen
  `?resourcekey=…`, muut parametrit kuten `?usp=sharing` pois), Dropbox `https://www.dropbox.com/scl/fo/…` ilman
  `dl`-parametria. Dropbox-kansion pitää olla sen tilin oma, jolle workerin Dropbox-avain on tehty; Drive-kansio jaetaan
  kaikille linkin saaneille.
- Tallennus tehdään vain wranglerilla: julkista luontireittiä tai luontisivua ei ole. Komento on samaa muotoa kuin
  Keikkaloihtimen tulostama (wrangler 3.114.17); heittomerkki arvossa kirjoitetaan `'\''`:

  ```
  NS='033276b4df18419a8eb60a7d42a4efef'
  KEY='viideo:<koodi>'
  VAL='{"title":"<otsikko>","sub":"<lisätieto>","folder":"<kansion jakolinkki>"}'

  npx -y wrangler@3.114.17 kv:key put --namespace-id "$NS" "$KEY" "$VAL" \
  && npx -y wrangler@3.114.17 kv:key get --namespace-id "$NS" "$KEY" --text
  ```

  Katsojan linkki on `https://ollijuutilainen.github.io/viideo/#<koodi>`.
- Pääsyn peruminen: vastaus sisältää kansiolinkin (koko kansion lataus), joten koodin poisto (`kv:key delete`) ei riitä,
  jos linkki on jo nähty. Uusi myös kansion jakolinkki.

### Worker

- `GET /api/viideo?k=<koodi>` palauttaa kansiokeikan muodon `{ v, title, sub?, folder, files: [{ url, title, set?, name? }] }`.
  Virheet: `bad_key` 400, `not_found` 404, `invalid_fields` 500 ja kansiovirheet kuten kansiokeikassa (`folder_empty`,
  `too_many_files` ym. 502, puuttuvat avaimet 500).
- Kansiofunktiot (`folderFiles`, `dropboxFolderFiles`, `driveFolderFiles`, `folderTracks`) ottavat lajin, jonka oletus on
  `SOITIN_KANSIO`. **KEICK•WALK-reittien toiminta ei saa muuttua**; VITEO·KOTIn säännöt kuuluvat lajiin `VIIDEO_KANSIO`.
- `VIIDEO_KANSIO`: vain `.mp4`-pääte (Drivessakaan MIME-tyyppi ei riitä). Tiedoston ja alikansion nimen alusta poistetaan
  1–3-numeroinen järjestysnumero erottimineen (`2 Kesä` → `Kesä`), mutta vuosiluku ja päiväys jäävät (`1992`,
  `1992 Joulu`, `14.7.1992 Häät`), koska sivun aikajana lukee ne nimestä. Siksi kansiokeikan `fileTitle`a ei käytetä: se
  poistaisi alusta minkä tahansa luvun. Alikansion nimeä ei laiteta sulkuihin. Raja 44 tiedostoa ja yksi alikansiotaso pysyvät.
- `/api/drive-file?…&dl=1` palauttaa tiedoston liitteenä (Driven oma `Content-Disposition`, muuten `video.mp4`). Ilman
  `dl`:ää vastaus on ennallaan.
- Julkaisu: `npx -y wrangler@3.114.17 deploy` repon juuressa.

### Sivu

- Yksi tiedosto, ei kirjastoja, `noindex`. Ei Android-käärettä eikä omaa koodilistaa.
- `#koodi` avaa kansion, `#koodi/3` pätkän 3 (numerointi 1:stä koko listan yli; sama numero listassa, kasetin tarrassa ja
  television näytössä). Osoite seuraa valittua pätkää (`replaceState`). Viimeisin toimiva koodi on localStoragessa
  (`viideo-koodi`), joten pelkkä `viideo/` avaa sen; tuntematon koodi poistaa sen, verkkovirhe ei. *⏏ Vaihda* unohtaa koodin.
- Video soi `<video controls playsinline preload="metadata">`-elementissä selaimen omin säätimin. Seuraava pätkä alkaa
  `ended`-tapahtumassa (KEICK•WALKin ennakkovaihto on Android-kääreen takia, eikä VITEO·KOTIlla ole käärettä).
- Kestot luetaan irrallisilla videoelementeillä enintään neljästä tiedostosta kerrallaan; ilman kestoa rivi jää ilman sitä.
- Toistovirheen jälkeen lista haetaan uudelleen enintään kerran minuutissa ja toisto jatkuu samasta kohdasta. Muuten kuvaruutu
  näyttää *Verkkovirhe* ja *Uudelleen*. Latauslinkit uusitaan ennen latausta, jos lista on yli 3,5 tuntia vanha, koska
  selaimen lataus ei kerro sivulle virheestä.
- Lataus: rivin ↓ on Dropboxin tilapäislinkki sellaisenaan (Dropbox lähettää sen liitteenä) tai Drive-reitti `&dl=1`.
  *Lataa kaikki* avaa uuteen välilehteen Dropbox-kansion `dl=1`:llä (zip) tai Drive-kansion (lataus Driven omalla
  *Lataa kaikki* -toiminnolla), ettei toisto katkea. Kansion zip sisältää kaiken kansiossa olevan, myös muut kuin mp4:t.
- Kaukosäädin (näppäimistö, ei kirjoituskentässä eikä Ctrl/Cmd/Alt-yhdistelmillä): ▲▼ edellinen ja seuraava pätkä
  (soi, jos edellinen soi), ◀▶ kelaus 10 s, P (sekä välilyönti ja Enter, kun mikään nappi ei ole valittuna)
  toisto ja tauko, K tai F koko ruutu. Ohje näkyy television alla vain laitteilla, joissa on hiiri
  (`hover: hover` ja `pointer: fine`).
- Aikajanan kasetti on pikkuruinen symboli ilman numeroa. Hiiren alla tai näppäimistöllä valittuna se avaa
  ponnahdusikkunan (numero, otsikko, alikansio, kesto), ja napsautus tai Enter soittaa. Kosketuksella ensimmäinen
  napautus avaa ikkunan *▶ Katso* -napilla, ja toinen napautus samaan kasettiin tai *Katso* soittaa; muualle
  napautus tai Esc sulkee. Ikkuna on `body`n lapsi, koska paneelin `clip-path` leikkaisi sen.
- Aikajana: päiväys pätkän nimestä, puuttuvat osat alikansion nimestä (`parseDate`, `when`). *Kesä* ei ole kuukausi;
  *joulu*, *juhannus* ja *vappu* ovat. Vuosinäkymässä tyhjät vähintään kolmen vuoden jaksot ovat `…`-sarake ja päiväämättömät
  `?`-sarake janan perässä; vuoden kuukausinäkymä avautuu vuosiluvusta vain, jos jollakin pätkällä on kuukausi. Aikajana on
  piilossa, jos millään pätkällä ei ole vuotta.

### Ilme

Kaksi pintaa harmaalla alustalla (käyttäjän linjaus: "videokamera ja telkkarin sisältö"):

- **Alusta**: vaaleahko harmaa `#a6a6a6` ("vähemmän vaalea vaaleanharmaa"), tumma teksti järjestelmän groteskilla
  (otsikko, lisätieto, soiva pätkä, alatunniste). Käyttäjän varavaihtoehto on täysin musta alusta.
- **Videokamera** (fyysinen): runko ruudun ympärillä ja napit lähes mustia (`#151515`, napit `#262626`), oikeat
  pyöristykset, pyöreä punainen merkkivalo (palaa, kun video soi), laskurin ikkunassa pätkän numero oranssina,
  ◀◀ ▶▶ edellinen ja seuraava pätkä, ⏏ Vaihda. Mahdollisimman vähän valikkomaisuutta ja tekstiä; koriste vain
  harkiten (merkkivalo, silkkipainatuksen kaltainen `VITEO·KOTI`).
- **Television sisältö** (ruutu, aikajana, pätkälista, kaukosäätimen ohje): musta, tasalevyinen fontti, testikuvan
  värit (väripalkit `#c6c6c8 #bec137 #28b7b7 #1fb122 #a917aa #a71110 #08069b #000`, harmaaporras, oranssi `#c38900`
  korostuksena, syaani alikansioille, pinkki `#bb3860` ja violetti `#6047ff`). Paneeleissa pikseliportaiset kulmat
  (`clip-path`). Ei pyöreitä muotoja eikä häivytyksiä; "pallot" ovat neliöitä tai hyvin karkeita pikselipalloja
  (kaukosäätimen napit P ja K). Kun video ei näy, ruudulla on CSS-testikuva (ruudukko, väripalkit, harmaaporras,
  `VITEO | KOTI`), ja koodikenttä, haku ja virheet ovat sen mustassa keskikentässä.
- Kaukosäätimen ohje on kaukosäätimen tai kameran, ei tietokoneen näppäimistön, tyyliin, pikselimäisenä: nelisuuntainen
  ohjainristi ja pikselipallonapit.
- **Vain CSS ja järjestelmäfontit; ei kuvia (ei SVG:täkään), webfontteja, animaatioita, liukuvärejä, sumeita varjoja,
  kohinaa eikä juovia** (käyttäjän päätös: kokemusta kohotetaan, ei monimutkaisteta). `linear-gradient` vain testikuvan
  kovareunaisiin ruudukkoviivoihin; kova varjo ilman sumennusta käy. Ei valmistajien eikä televisiokanavien nimiä eikä logoja.
- Testikuvan sisällön pitää mahtua ruutuun ja television alalaidan 280 px:n leveydestä alkaen.
- Testivideot ovat neutraaleja (harmaa ruutu ja teksti): kirjava testisignaali sekoittuu kuvissa sivun ilmeeseen.
- Alatunniste juuren CLAUDE.md:n *Alatunniste*-osion mukaan.
