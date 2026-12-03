---
paths:
  - "viideo/**"
---
## Viideo (`viideo/`)

*Viideo* on kotivideopätkien katselusivu `viideo/index.html`: koodi avaa yhden Dropbox- tai Drive-kansion mp4-videot.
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
  `SOITIN_KANSIO`. **KEICK•WALK-reittien toiminta ei saa muuttua**; Viideon säännöt kuuluvat lajiin `VIIDEO_KANSIO`.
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
  `ended`-tapahtumassa (KEICK•WALKin ennakkovaihto on Android-kääreen takia, eikä Viideolla ole käärettä).
- Kestot luetaan irrallisilla videoelementeillä enintään neljästä tiedostosta kerrallaan; ilman kestoa rivi jää ilman sitä.
- Toistovirheen jälkeen lista haetaan uudelleen enintään kerran minuutissa ja toisto jatkuu samasta kohdasta. Muuten kuvaruutu
  näyttää *Verkkovirhe* ja *Uudelleen*. Latauslinkit uusitaan ennen latausta, jos lista on yli 3,5 tuntia vanha, koska
  selaimen lataus ei kerro sivulle virheestä.
- Lataus: rivin ↓ on Dropboxin tilapäislinkki sellaisenaan (Dropbox lähettää sen liitteenä) tai Drive-reitti `&dl=1`.
  *Lataa kaikki* avaa uuteen välilehteen Dropbox-kansion `dl=1`:llä (zip) tai Drive-kansion (lataus Driven omalla
  *Lataa kaikki* -toiminnolla), ettei toisto katkea. Kansion zip sisältää kaiken kansiossa olevan, myös muut kuin mp4:t.
- Aikajana: päiväys pätkän nimestä, puuttuvat osat alikansion nimestä (`parseDate`, `when`). *Kesä* ei ole kuukausi;
  *joulu*, *juhannus* ja *vappu* ovat. Vuosinäkymässä tyhjät vähintään kolmen vuoden jaksot ovat `…`-sarake ja päiväämättömät
  `?`-sarake janan perässä; vuoden kuukausinäkymä avautuu vuosiluvusta vain, jos jollakin pätkällä on kuukausi. Aikajana on
  piilossa, jos millään pätkällä ei ole vuotta.

### Ilme

- Harmaa kodinelektroniikan muovi (vaalea ja tumma teema), kuvaputkitelevisio (4:3-ruutu, merkkivalo, pätkän numero
  punaisena, P− ja P+) ja videonauhurin kuvaruutunäyttö (sininen tausta, valkoinen tasalevyinen versaali) koodikentälle,
  haulle ja virheille. Soiva pätkä on listassa ja kasetissa samalla sinisellä. Pätkät ovat aikajanalla pieninä kasetteina.
- **Vain CSS ja järjestelmäfontit; ei kuvia, webfontteja, animaatioita, kohinaa eikä juovia** (käyttäjän päätös: kokemusta
  kohotetaan, ei monimutkaisteta). Ei valmistajien nimiä eikä logoja.
- Alatunniste juuren CLAUDE.md:n *Alatunniste*-osion mukaan.
