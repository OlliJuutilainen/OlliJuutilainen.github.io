---
paths:
  - "viideo/**"
  - "android/viideo/**"
---
## VideoKoti (`viideo/`)

*VideoKoti* (käyttäjän antama nimi; aiemmat työnimet Viideo ja VITEO·KOTI; tunnisteet kuten kansio `viideo/`,
KV-etuliite `viideo:`, reitti `/api/viideo` ja localStorage-avain `viideo-koodi` pysyvät) on kotivideopätkien katselusivu `viideo/index.html`: koodi avaa yhden Dropbox- tai Drive-kansion mp4-videot.
Koodin luo *Videoloihdin* `viideo/uusi.html` (alla).
Se on erillinen ohjelma eikä KEICK•WALK-soittimen tila. Workerista se lainaa vain kansiokeikan kansiokoodin (laji
`VIIDEO_KANSIO`, ks. alla).

**Repoon ei koskaan tallenneta koodeja, kansiolinkkejä, otsikoita eikä tiedostonimiä**, ei edes esimerkkeinä. Testit
tehdään keksityillä arvoilla, ja ne kirjataan tusina-rataan.

### Tiedot ja tallennus

- KV `LOCATIONS`, avain `viideo:<koodi>`, arvo `{ "title": "…", "sub": "…", "folder": "<kansion jakolinkki>" }`
  (`sub` valinnainen, näkyy otsikon alla).
- Koodi on muotoa `^[a-z0-9]{12,32}$`. Se on pidempi kuin keikan tunnus, koska koodi on ainoa lukko; tee se satunnaisena.
  Videoloihdin arpoo 20 merkkiä `crypto.getRandomValues`illa ilman sekoittuvia merkkejä (ei `0`, `1`, `l`, `o`; 32 merkin
  aakkosto, 100 bittiä), koska koodi näppäillään joskus kaukosäätimellä. Käsin: `LC_ALL=C tr -dc a-z0-9 </dev/urandom | head -c 20`.
- Kansiolinkki samassa muodossa kuin kansiokeikassa: Drive `https://drive.google.com/drive/folders/<ID>` (valinnainen
  `?resourcekey=…`, muut parametrit kuten `?usp=sharing` pois), Dropbox `https://www.dropbox.com/scl/fo/…` ilman
  `dl`-parametria. Dropbox-kansion pitää olla sen tilin oma, jolle workerin Dropbox-avain on tehty; Drive-kansio jaetaan
  kaikille linkin saaneille.
- Tallennus tehdään wranglerilla: julkista luontireittiä ei ole, ja Videoloihdin vain tulostaa komennon. Komento on samaa
  muotoa kuin Keikkaloihtimen tulostama (wrangler 3.114.17); heittomerkki arvossa kirjoitetaan `'\''`:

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

### Videoloihdin (`viideo/uusi.html`)

VideoKodin vastine Keikkaloihtimelle (nimi on työnimi). Kentät koodi (*Arvo uusi*, *Hae*), otsikko, lisätieto ja kansion
linkki; tulostaa yllä olevan `kv:key put` -komennon, katselulinkin ja *Koodin poisto* -kohdassa `kv:key delete` -komennon.
Sivu ei kirjoita verkkoon. Kansiolinkki muutetaan samaan muotoon kuin Keikkaloihtimen kansiokeikassa (`normalizeFolder`,
workerin `FOLDER_RE`). Koodikenttään saa liittää katselulinkin (`…/viideo/#koodi/3`, `?tv#koodi`). *Hae* lukee
`/api/viideo`:sta otsikon, lisätiedon ja kansion sekä näyttää kansion videot katselusivun numeroinnilla, alikansiot
ryhmäotsikkoina; esikatselua ennen tallennusta ei ole, koska kansion luku vaatii KV:ssä olevan koodin.
Katselusivu ei linkitä Videoloihtimeen. Ilme on työkalusivun: VideoKodin värit (harmaa pinta, mustat kentät ja komennot,
tummanharmaat napit mustalla reunalla, virheet sähkönsinisellä), järjestelmäfontit, ei pikselikirjasinta eikä pyöristyksiä,
logo katselusivun alapalkin SVG:nä ja tavallinen keskitetty alatunniste.

### Worker

- `GET /api/viideo?k=<koodi>` palauttaa kansiokeikan muodon `{ v, title, sub?, folder, files: [{ url, title, set?, name?, key?, size? }] }`.
  `key` on sisällön tunniste (`d` + Dropboxin `content_hash` tai `g` + Driven `md5Checksum`) ja `size` tavuina
  (`VIIDEO_KANSIO.fileInfo`); kansiokeikan vastaus ei saa niitä.
  Virheet: `bad_key` 400, `not_found` 404, `invalid_fields` 500 ja kansiovirheet kuten kansiokeikassa (`folder_empty`,
  `too_many_files` ym. 502, puuttuvat avaimet 500).
- Kansiofunktiot (`folderFiles`, `dropboxFolderFiles`, `driveFolderFiles`, `folderTracks`) ottavat lajin, jonka oletus on
  `SOITIN_KANSIO`. **KEICK•WALK-reittien toiminta ei saa muuttua**; VideoKodin säännöt kuuluvat lajiin `VIIDEO_KANSIO`.
- `VIIDEO_KANSIO`: vain `.mp4`-pääte (Drivessakaan MIME-tyyppi ei riitä). Tiedoston ja alikansion nimen alusta poistetaan
  1–3-numeroinen järjestysnumero erottimineen (`2 Kesä` → `Kesä`), mutta vuosiluku ja päiväys jäävät (`1992`,
  `1992 Joulu`, `14.7.1992 Häät`), koska sivun aikajana lukee ne nimestä. Siksi kansiokeikan `fileTitle`a ei käytetä: se
  poistaisi alusta minkä tahansa luvun. Alikansion nimeä ei laiteta sulkuihin. Raja 44 tiedostoa ja yksi alikansiotaso pysyvät.
- `/api/drive-file?…&dl=1` palauttaa tiedoston liitteenä (Driven oma `Content-Disposition`, muuten `video.mp4`). Ilman
  `dl`:ää vastaus on ennallaan.
- Julkaisu: `tusinasaa-worker` julkaistaan itsestään `main`ista (CLAUDE.md).

### Sivu

- Yksi tiedosto, ei kirjastoja, `noindex`. Ei omaa koodilistaa. Pääkäyttö on isoilla näytöillä
  (käyttäjän linjaus); kapea näkymä toimii ylivuodotta 280 px:stä, mutta sitä ei hiota.
- **Kehikko** (käyttäjän linjaus: kehikon rikkominen on iso virhe): sivu on ikkunan korkuinen, alapalkki on aina
  alalaidassa eikä sinne vieritetä. Leveällä (≥ 880 px ja ≥ 520 px korkea) kaikki mahtuu ikkunaan: ylhäällä kuvaruutu ja
  sen vieressä ihmiset ja paikat, alla aikajana koko leveydeltä (käyttäjän päätös). Kuvaruudun leveys lasketaan
  yläriville jäävästä korkeudesta (`.main` on kokosäiliö, `--ah` = aikajanan mitattu korkeus), ja listat täyttävät
  loput, ettei väliin jää tyhjää. Kapealla vain yläosa (`.wrap`) vierii. Kun kansio on auki, lohkojen paikka ja koko
  eivät muutu tilasta toiseen (valitsematta, ladataan, ladattu, soi, rajaus, kuukausinäkymä): kasettipinon korkeus on
  vakio (`ROWS`: 3, TV:ssä 2), tietolaatikko on vakiokorkuinen ja soivan pätkän rivin paikka säilyy tyhjänäkin
  (`visibility`). Poikkeus on aloitus (alla). Kun muutat näitä, mittaa lohkojen paikat kaikissa tiloissa.
- **Aloitus** (`.main.alku`, käyttäjän päätös: ei tyhjiä ikkunoita): ilman kansiota näkyy vain sininen koodi-ikkuna
  keskellä (kuvaruutu isompana, enintään 760 px, TV:ssä 640), ei aikajanaa eikä listoja. Sivu käynnistyy aina siihen:
  osoitteen tai viimeksi avatun kansion koodi (`viideo-koodi`) on valmiina kentässä, ja kansio aukeaa vasta OK:lla
  (TV:ssä valmiina olevalla koodilla kohdistin on OK-napissa, koska OK kentässä avaa näytön näppäimistön).
  Kaukosäädintilassa ikkunassa on kehote *Paina ⏎ Enter* (TV:ssä *Paina OK*; käyttäjän päätös), ja Enter avaa kansion,
  vaikka kenttä ei olisi valittuna.
- **Mikään ei käynnisty itsestään** (käyttäjän päätös): sivun käynnistys ei avaa kansiota, kansion avaus ei valitse pätkää, kohdistimen siirto ei lataa,
  latauksen jälkeen ei soiteta, pätkän loputtua seuraava ei ala, eikä koko kansion taustalataus ala ilman painallusta.
  Jokainen askel on oma komentonsa.
- **Lataus ennen toistoa** (käyttäjän linjaus: kasetti syötetään soittimeen): pätkä ladataan `fetch`illä kokonaan
  muistiin (blob); muistissa on yksi pätkä kerrallaan (`loadClip`, `unload`). Lataus näkyy kuvaruudussa karkeana:
  iso kasetti, *LADATAAN*, 20 palikan jana, prosentit ja megatavut. Valmis pätkä jää kuvaruutuun tilaan *■ STOP*
  (`S.played`), ja toisto on seuraava painallus samaan kohtaan (`act`: ensin lataa, sitten toista). Latauksen voi
  perua (`cancelLoad`; käyttäjän päätös): hiiritilassa nappi *Peruuta*, kaukosäätimellä Esc (teksti *Esc peruuta*), TV:ssä
  takaisin; kohdistin jää pätkään, ja hyllyn lataus samasta pätkästä keskeytyy, ellei koko kansion lataus ole käynnissä. Epäonnistunut lataus
  hakee listan uudelleen (enintään kerran minuutissa) ja aloittaa alusta; muuten *Verkkovirhe* ja *Uudelleen*.
- **Hylly: koko kansio laitteelle** (käyttäjän päätös): otsikkorivin nappi *↓ Laitteelle n/N* (`#shelf`, `shelfToggle`)
  aloittaa pätkien tallennuksen yksi kerrallaan selaimen levytallennukseen (Cache API `viideo-hylly-1`, avain
  `/viideo/hylly/<key>`), myös TV-sovelluksessa; uusi painallus keskeyttää. Teksti *Ladataan n/N*, *Tauko n/N*,
  *Tila loppui*, lopuksi *Kaikki laitteella*. Hyllyssä oleva pätkä soi laitteelta ilman latausta; erikseen ladattu pätkä
  menee myös hyllyyn (`shelfWant`), ja katsottavaksi ladattava ohittaa kesken olevan taustalatauksen. Aikajanalla kasetit
  näyttävät aina tavallisilta (käyttäjän päätös); laitteella oloa ei merkitä (`.nh`/`.ld`-luokat ilman tyyliä). Ennen jokaista pätkää tarkistetaan tila
  (`navigator.storage.estimate`); jos se ei riitä, hyllystä poistetaan muiden kansioiden ja vanhojen versioiden pätkät, ja
  jos ei vieläkään, *Tila loppui* ja pätkät ladataan kuten ilman hyllyä (muistiin). Epäonnistunut pätkä ohitetaan; kun
  muuta ei ole, tauko minuutiksi. Yli 3,5 tuntia vanha lista haetaan uudelleen ennen seuraavaa pätkää. Ilman `key`tä tai
  Cache API:a hyllyä ei ole.
- **Tiedostoselainta ei ole** (käyttäjän päätös): ei pätkälistaa, ei rivikohtaisia eikä koko kansion latauslinkkejä.
  Pätkät valitaan aikajanalta. Yksittäisen pätkän tallennukselle laitteen tiedostoihin ei vielä ole korvaajaa.
- **Kuvaruutu**: aloituksen koodilomake, haku ja koodin virheet ovat sinisellä ruudulla (`.tk`: valkea kenttä, siniset
  merkit); kansion ollessa auki toistovirhe on mustalla. Kun kansio on auki eikä mitään ole valittu, ruudussa on
  **virityskuva** (`#card`, `.vk`, `card()`; käyttäjän päätös) **vain sivun ensimmäisellä kerralla** (`S.vk`), kunnes
  ruutuun tulee jotain muuta (pätkä tai lumisade); sen jälkeen tyhjä ruutu (`S.tyhja`) on musta, eikä virityskuva palaa
  (käyttäjän päätös). Esc aikajanalla (TV:ssä takaisin) poistaa valinnan (`deselect`: pätkä pois soittimesta, kohdistin
  pois), jolloin ruutu tyhjenee ja ihmiset ja paikat näyttävät taas kaikki nimet. Kun kohdistin on
  pätkässä eikä mikään soi, ruutu näyttää sen (kansikuva vasemmalla ylhäällä, tekstit oikealla alhaalla;
  käyttäjän päätös): pieni kansikuva (kehys neljänneksen kohdalta, enintään 8 s, luetaan
  irrallisella videolla vain kohdistimen pätkästä), otsikko, kesto auki (*KESTO 2 MIN 2 S*) ja päiväys sanoin
  (*19 ELOKUUTA 2024*, *ELOKUU 2024*, väli ` – `) omilla riveillään, ei järjestysnumeroa (käyttäjän päätös), sekä kehote *⏎ LATAA* (TV:ssä
  *OK LATAA*, hiiritilassa *▶ LATAA*; napsautus lataa). Soiton aikana toinen pätkä näkyy vain kapeana rivinä kuvaruudun
  alalaidassa. Kuvaruudun alla ei ole merkkejä eikä säätimiä, eikä selaimen kuva kuvassa -nappia
  (`disablepictureinpicture`).
- **Ihmiset ja paikat** ovat aina näkyvissä vierekkäisinä listoina ilman otsikoita (ei takavalikoita; käyttäjän
  linjaus), nimen perässä pätkien määrä. Ne ovat sekä isäntiä että renkejä (käyttäjän malli, `tagMaster`, `tagClip`):
  kun listoissa ollaan (osio, hiiren osoitin listaikkunassa, TV:ssä kohdistin), ne näyttävät kaikki nimet ja valinta
  rajaa: muut kasetit poistuvat aikajanalta (vuosiakseli pysyy); uusi valinta samaan nimeen poistaa rajauksen. Muuten,
  kun kohdistin on pätkässä, listat näyttävät vain sen pätkän ihmiset ja paikat. Napin `data-k` on aina koko listan
  järjestysnumero. TV:ssä pätkän tiedoissa tyhjä lista on itse nuolten kohde, josta pääsee kaikkiin nimiin (`tvTags`). Tiedot tulevat tiedostonimestä (`meta`):
  `1992-11 - 1993-01 - Otsikko - Ihminen - Ihminen - @paikka - paikka` (osat erottaa ` - `; alussa yksi tai kaksi
  päiväystä, sitten otsikko, ihmiset ja @-osasta alkaen paikat). Ihmiset ja paikat luetaan vain, kun nimi alkaa
  päiväyksellä tai siinä on @-osa, ettei tavallinen otsikko pilkkoudu. Ohjelmassa ei syötetä eikä lisätä tietoja
  (käyttäjän linjaus: ei wizardia). Listoissa ei ole vierityspalkkia: lista vierii itse niin, että kohdistimen rivi pysyy
  näkyvissä (käyttäjän päätös).
- `#koodi` vie koodin koodi-ikkunaan (avautuu OK:lla). **Pätkän valinta ei jää muistiin** (käyttäjän päätös): osoitteessa
  on vain koodi, ja vanha `#koodi/3` kelpaa pelkkänä koodina. Numerointi 1:stä koko kansion yli; sama numero
  tietolaatikossa ja kuvaruudun yläpuolella. Viimeisin toimiva koodi on localStoragessa (`viideo-koodi`); tuntematon
  koodi poistaa sen, verkkovirhe ei. Eject (pelkkä ⏏, ei sanaa; käyttäjän päätös) unohtaa koodin.
- **Ohjaustapa** (käyttäjän päätös): kaukosäädin (`kake`, oletus) tai hiiri, jotka sulkevat toisensa pois. Valinta on
  kaksi 40 px:n neliötä yläpalkin keskellä (alle 880 px toisella rivillä): 1 neljä erillistä nuolinäppäintä ja 2 hiiren
  osoitin, piirrettyinä 1 px:n pikseleinä kovilla varjoilla (`.ic-k`,
  `.ic-m`), valitsematon harmaana ja valittu ääriväreillä (musta ääriviiva, valkoinen täyttö; käyttäjän päätös); ne toimivat molemmilla; valinta on
  localStoragessa `viideo-ohjaus`, kosketuslaitteella oletus on hiiri, TV:ssä aina kaukosäädin. Kaukosäädintilassa
  `html.kake body *` ei ota osoitinta vastaan (paitsi vaihtonappi); hiiritilassa näppäimet eivät tee mitään (paitsi
  F-näppäimet, kirjoituskenttä ja 1); osoittimen alla oleva aikajana- tai listaikkuna on valittu osio. `:hover`-säännöt ovat `html.hiiri`-alkuisia.
- **Hiiritila**: kasetin napsautus lataa ja toinen napsautus toistaa (kosketuksella ensimmäinen napautus siirtää
  kohdistimen). Kuvaruudun napsautus on toisto/tauko (odottaa 250 ms, ettei tuplanapsautus ensin pysäytä),
  tuplanapsautus on koko ruutu. Valintasarjaa ei näytetä.
- **Kaukosäädintila** (näppäimistö, ei Ctrl/Cmd/Alt-yhdistelmillä) osioittain: osiot ovat yläpalkki (hylly, eject),
  kuvaruutu, aikajana, ihmiset ja paikat; **alapalkkiin ei pääse** (käyttäjän päätös, alla). Kansion avautuessa mikään ikkuna ei ole
  aktiivinen, ja kaukosäädintilassa kuvaruutu on valittuna (käyttäjän päätös). **Ikkuna aktivoituu vain Enterillä** (käyttäjän päätös): nuolet ja Tab vain
  valitsevat ikkunan (6 px:n sininen kehys, `S.top`), Enter täyttää sen siniseksi valkoisella kehyksellä ja vie
  kohdistimen sisään. **Aktiivisesta ikkunasta poistutaan vain Escillä** (käyttäjän päätös): listoissa ▲▼ kiertää
  päästä toiseen eikä ◀▶ tee mitään; aikajanalla reunalla ei tapahdu mitään (kuukausinäkymässä ◀▶ jatkaa vuoteen).
  Valittujen ikkunoiden välillä nuolet kiertävät renkaan (käyttäjän malli, `RING`, `ringGo`): kuvaruudusta ▲
  ohjaustavan neliöihin, ▼ aikajanaan, ▶ ihmisiin, ◀ paikkoihin; aikajanasta ▲ ja ▶ ihmisiin; ihmisistä ◀ kuvaruutuun,
  ▼ aikajanaan, ▶ paikkoihin, ▲ ohjaustavan neliöihin; paikoista ◀ ihmisiin, ▶ ja ▼
  aikajanaan, ▲ ejectiin. Hiiritilasta tultua (ei valintaa) ensimmäinen nuoli valitsee renkaan mukaan (▲▶ ihmiset, ◀▼ aikajana); Tab ja
  Shift+Tab kiertävät ikkunoita. Yläpalkin neljä nappia ovat kukin oma laatikkonsa renkaassa
  ilman aktiivitilaa (käyttäjän päätös): kohdistin (sininen kehys) näkyy heti, Enter painaa, ◀▶ viereiseen nappiin, ▼
  alla olevaan ikkunaan (valituksi), ▲ ja Esc eivät tee mitään. Palataan sinne, mistä
  tultiin (käyttäjän päätös): aikajanan ▲ palaa siihen ikkunaan, josta aikajanaan tultiin (`S.from`: kuvaruutu
  tai lista), paikkojen ▶ kuvaruutuun, jos paikkoihin tultiin sieltä (`S.paikoille`), listan ▲ palaa
  siihen yläpalkin nappiin, josta listaan tultiin (`S.ylaNappi`), ja ohjaustavan neliöstä ▼ palaa kuvaruutuun, jos
  sieltä tultiin (`S.ylaTulo`). **Kuvaruutu omana ikkunanaan** (käyttäjän päätös): valittuna sininen kehys, aktiivisena
  valkoinen kehä sinisen sisällä; toiston (video tai lumisade) aikana kehys on vain mustan reunuksen paksuinen sininen
  (`.soi`). Aktivointi pimentää virityskuvan (käyttäjän malli: virityskuva, Enter musta, Enter lumisade). Kun ruutu on tyhjä (virityskuva tai musta), aktiivisen kuvaruudun Enter tai play (välilyönti, P;
  myös pelkästään valittuna, hiiritilassa napsautus) käynnistää **lumisateen** (`snow`, kohinasilmukka kankaalla); ei
  koskaan itsestään. Pause tai Esc pysäyttää sen mustaan (Esc myös kuvaruudun valintaan; käyttäjän päätös). Lumisade loppuu, kun kuvaruutuun tulee jotain muuta. Kun ruudussa on pätkä, play on
  tavallinen toisto. Aktiivisessa ikkunassa nuolet ja Enter toimivat
  osion sisällä (aikajanalla ◀▶ lähin kasetti siihen suuntaan, ei koskaan kasetista vuosilukuun; vuosiluvusta ◀▶ vuosilukuihin;
  ▲▼ vain samassa sarakkeessa, ja sarake kiertää: pinon alimmasta ▼ ja ylimmästä ▲ vuosilukuun, vuosiluvusta ▲ alimpaan
  ja ▼ ylimpään kasettiin; käyttäjän päätös). Yläpalkin
  kohdistin on sininen kehys napin ympärillä (`.yk`); valittu ohjaustapa erottuu ääriväreistään. Neliön napautus siirtää
  kohdistimen siihen neliöön (käyttäjän päätös), myös hiiritilasta kaukosäätimeen vaihdettaessa. **Ei haamuvalintaa**
  (käyttäjän päätös): aikajanalta poistuttaessa kohdistin poistuu (`leaveAika`), kuvaruutu tyhjenee (tai näyttää
  soittimessa olevan pätkän) ja listat näyttävät kaiken; paikka muistetaan näkymättä (`S.last`), ja palatessa kohdistin
  palaa siihen. Esc aikajanalla unohtaa senkin. Kun muistettua paikkaa ei ole, aikajanan aktivointi (Enter) valitsee
  kronologisesti ensimmäisen näkyvän pätkän (käyttäjän päätös); pelkkä valinta ei valitse pätkää.
  Ohjaustavan voi vaihtaa näppäimistöllä (käyttäjän päätös: kaiken pitää onnistua näppäimistöllä): neliöissä Enter,
  aloituksen koodi-ikkunasta ▲ neliöihin (◀▶, Enter, ▼ takaisin) ja missä tahansa kirjoituskentän ulkopuolella 1
  (kaukosäädin) tai 2 (hiiri); 1 toimii myös hiiritilassa. Enter kohdistimen pätkässä lataa, toinen Enter toistaa; vuosiluvulla avaa kuukaudet; nimessä valitsee.
  Esc peruu askeleen (lataus, kuukaudet, vuosiluvun tai napin valinta, pätkän valinta) ja nousee sitten osion valintaan (sininen kehys): nuolet valitsevat osion, Enter menee sisään. P ja välilyönti toisto ja tauko (lataa ensin, jos pätkä ei
  ole soittimessa), R ja F kelaus, K koko ruutu. Enter ja välilyönti käsitellään aina osion mukaan (ei valitun napin omaa
  napsautusta).
- **Toisto**: video soi `<video playsinline>`-elementissä ilman selaimen säätimiä. Kelausjanaa eikä laskuria ole.
  Pätkän loputtua kuva pysähtyy *■ STOP*-tilaan; seuraava ei ala (toistologiikan tasot ovat suunnitteilla, tusina-rata).
  R ja F **rullaavat** (käyttäjän päätös: kela pyörii, ei hyppää): 0,5 s 100 ms:n välein; sama näppäin uudelleen tai P
  pysäyttää ja jatkaa toistoa, jos se oli päällä (`wind`, `windStop`). Hyppy (merkitty kohta pätkän sisällä) on oma
  toimintonsa, jota ei vielä ole.
- Kuvaruutunäyttö videon päällä vasemmassa yläkulmassa: *■ STOP*, *▶ PLAY*, *‖ PAUSE*, *»* ja *«*. Esikatselussa tila
  näkyy koko ajan (käyttäjän päätös), ja STOPissa vasemmassa alakulmassa kehote *Paina P toistaaksesi* (hiiritilassa
  *Napsauta toistaaksesi*); koko ruudulla tila näkyy vain hetken (2 s) eikä kehotetta ole.
  Virityskuvan aikana (käyttäjän malli, `ruutuVcr`) aktivoitu kuvaruutu näyttää *■ STOP* ja kehotteen; lumisateessa
  *▶ PLAY* ja alalaidassa hento ohje, miten aikajanalle pääsee (*Aloittaaksesi katselun valitse kasetti aikajanalta: Tab, tai Esc ja ▼*;
  hiiritilassa napsautus). Tekstit mustalla pohjalla. Kelauksen merkki on « ja », ei VHS:n pikakelausta eikä äänikirjojen kaarinuolia (käyttäjän linjaus).
- **Koko ruutu** (`requestFullscreen` kuvaruutuosiolle, iPhonessa `webkitEnterFullscreen`; TV:ssä `#tv.full`): vain kuva,
  reunoilla ei mitään (käyttäjän päätös). Enter näyttää 3 s ajan vasemmassa alakulmassa numeron, otsikon ja ajan
  (`fsInfo`). ◀▶ kelaa, ▲▼ vaihtaa pätkää (lataa, ei toista), välilyönti ja P toisto ja tauko.
- Kestot luetaan irrallisilla videoelementeillä enintään neljästä tiedostosta kerrallaan; ilman kestoa tieto jää pois.
- **Kohdistin** (käyttäjän malli): yksi pätkä kerrallaan on kohdistimena, negatiivina (kasetti umpivalkoinen, kelat
  onttoina). Yläpalkin napit ja vuosiluvut negatiivina tai ääriviivalla (`.kk`, `.yk`). **Valitun osion ikkuna on
  sininen** (`.sec-on .blk { --win: var(--blue) }`; käyttäjän päätös), myös hiiritilassa ja TV:ssä (kohdistimen ikkuna). Aikajanan yläpuolella oleva
  tietolaatikko näyttää aina samassa paikassa kohdistimen pätkän (numero, otsikko, alikansio, kesto, tila *ladataan*,
  *soi*, *tauko* tai *ladattu · ⏎ toista*) tai sen, mitä Enter tekee yläpalkin napissa tai vuosiluvulla (`awayInfo`).
  Keltaista ei käytetä korostukseen.
- Aikajana: päiväys pätkän nimestä, puuttuvat osat alikansion nimestä (`parseDate`, `when`). *Kesä* ei ole kuukausi;
  *joulu*, *juhannus* ja *vappu* ovat. Vuosinäkymässä tyhjät vähintään kolmen vuoden jaksot ovat `…`-sarake ja päiväämättömät
  `?`-sarake janan perässä; vuoden kuukausinäkymä avautuu vuosiluvusta vain, jos jollakin pätkällä on kuukausi. Ilman vuosia
  aikajana näyttää kaikki ?-sarakkeessa. Aikajanan yläpuolella ei ole otsikkoa eikä ohjetekstiä; kuukausinäkymän
  napit (*◀ Vuodet ‹ vuosi ›*) ovat tietolaatikon oikeassa reunassa.

### TV-tila ja Android TV -sovellus

- `viideo/?tv` (sovellus avaa sivun näin): `html.tv`, viewport `width=960` ja body 960 × 540; muualla (selain,
  näytön näppäimistön pienentämä ikkuna) `zoom` sovittaa ruudun ikkunaan. TV-säännöt ovat `html.tv`-alkuisia ja koodi
  `TV`-ehdon takana: **työpöytänäkymä ei saa muuttua** (vertaa ennen ja jälkeen kuvina kaikilla leveyksillä).
- Kaikki toimii nuolilla, OK:lla ja takaisin-näppäimellä, koska Android TV -tikkujen kaukosäätimissä (Epsonin
  projektorien ELPAP12) ei ole mediapainikkeita. Nuolet siirtävät kohdistinta lähimpään kohteeseen siihen suuntaan
  (`tvMove`, `nearest`): kasetit, vuosiluvut, ihmiset ja paikat, hylly ja eject (`S.away`; tietolaatikko kertoo, mitä OK
  tekee). OK lataa kohdistimen pätkän, toinen OK soittaa sen kokoruudussa (`#tv.full`, CSS:llä, ei Fullscreen API:a).
  Kokoruudussa ◀▶ kelaa, ▲▼ vaihtaa pätkää, OK on toisto ja tauko. Ihmiset ja paikat ovat tietolaatikon alla.
- Mediapainikkeet ovat lisä niille säätimille, joissa niitä on (käyttäjän päätös: kokonaisuus ei muutu niiden takia;
  siksi ne eivät ole alapalkin ohjeessa). Sovellus välittää ne `KeyboardEvent.key`-niminä (`MediaPlayPause`, `MediaPlay`, `MediaPause`, `MediaStop`,
  `MediaFastForward`, `MediaRewind`, `MediaTrackNext`, `MediaTrackPrevious`; hyppynäppäimet kelauksena; `ChannelUp` on
  seuraava pätkä kuten kanavanumero). Selatessa ▶ tekee kohdistimen pätkälle saman kuin OK, samoin ▶‖, kun mikään ei soi
  (soivan ▶‖ pysäyttää); kokoruudussa ▶‖, ▶ ja ‖ ovat toisto ja tauko ja ■ pysäyttää ja palaa selaukseen (`tvMedia`).
- **Takaisin on Esc ja peruu yhden askeleen**: latauksen, kokoruudusta selaukseen soivalle pätkälle, pätkän valinnan
  (ruutu tyhjenee; ks. *Kuvaruutu*), kuukausista vuosiin, napin,
  nimen tai vuosivalinnasta kohdistimelle, koodilomakkeelta edelliseen koodiin samaan pätkään (eject ei unohda koodia
  TV-tilassa ennen kuin uusi aukeaa). Sopimus sovelluksen kanssa: sivu kutsuu `preventDefault`ia vain, kun se perui
  jotain; muuten sovellus menee taustalle. Älä nappaa Esciä ehdoitta, tai takaisin ei koskaan vie sovelluksesta pois.
- TV-tilassa piilossa: ohjaustavan vaihtonappi sekä aikajanan zoom- ja vuosinapit. Alapalkin ohje on symbolisarja
  ◀▲▼▶ OK ESC ilman selitteitä (`#tvkeys`).
- Sovellus `android/viideo/` (`fi.tusinasaa.viideo`, nimi *VideoKoti*): WebView-kääre ilman riippuvuuksia, lataa
  `viideo/?tv`:n verkosta (workerin CORS sallii vain Pagesin alkuperän, ja sivu päivittyy ilman uutta APK:ta).
  Sivu ei tiedä sovelluksesta; `assets/silta.js` nojaa `#video`on ja `__vkNappain`-sopimukseen (yllä) ja ilmoittaa
  soiko video (näyttö päällä) ja onko tekstikenttä valittuna (OK avaa silloin näytön näppäimistön, muuten OK on Enter).
  Kun muutat näitä, aja sillan testi (tusina-rata `loki/`). Valmis APK `viideo/videokoti.apk` (`android/README.md`);
  allekirjoitusavain `android/viideo/julkinen.jks` on repossa tarkoituksella kuten soittimessa: älä vaihda sitä, tai
  päivitys vaatii poiston, joka tyhjentää tallennetun koodin.
- Sovelluksen banneri (Android TV:n aloitusnäyttö) ja kuvake syntyvät sivun logosta ja REC-napista
  `android/scripts/videokoti-kuvake.js`:llä; kun logo tai nappi muuttuu pysyvästi, aja se. Logon väliaikaista
  *MeilonViideo*-tekstiä ei ole vietty banneriin.

### Ilme

Mittapuu on Sonyn videokameran (Hi8, 1990-luku) kuvaruutunäyttö televisiossa (käyttäjän linjaus): karua tekniikkaa,
ei Windows-ikkunoita (ei edes Windows 95:n), ei Super Nintendon kaltaista hiottua pikselitaidetta, ei nestekidenäytön
palapalkkeja eikä 2020-luvun soitinnappeja. Kerrokset:

- **0 laitteisto** (alapalkki, kameran runko): tumma harmaa `#1e1e20` (käyttäjä: tummemmaksi, Sonyn kameran tuntu),
  yläkulmat pyöristetyt. Ainoa paikka, jossa on
  järjestelmäfontteja, pyöreyttä ja varjoja. Vasemmassa alakulmassa REC-koriste: punainen START/STOP-nappi **matalana
  lieriönä** (tasavärinen kansi, kylki kovana varjona, pehmeä pudotusvarjo) mustan lukitusrenkaan keskellä; renkaasta
  lähtee oikealle alas vipu, jossa on säteen suuntaiset tarttumaurat. Ei liukuvärejä, kiiltoa eikä valkoista pistettä
  (käyttäjän päätökset). Nappi on aivan vasemmassa yläkulmassa: sama marginaali vasemmalle ja ylös (5 u), ja vasemman
  yläkulman pyöristys (29 u) on samankeskinen renkaan kanssa; oikea yläkulma on suora (käyttäjän päätös). Sen oikealla
  puolella samalla rivillä logo ja `TUSINASOFT` (ei ©:tä eikä vuosilukua; käyttäjän päätös), välissä 22 u. VideoKoti on 32 u;
  logon, TUSINASOFTin ja ohjeen nappien alareuna on mustan lieriön pinnan alareunassa (`#keys { align-self: flex-end }`); TUSINASOFT pysyy 13,1 px:nä (TV-tilassa 9,8) palkin pienentyessä (käyttäjän päätös:
  kaikki muu reippaasti pienemmäksi).
  Perusviiva sama kuin logon alareuna
  (ei varjossa olevaa kylkeä eikä vivun nipukkaa; käyttäjän päätökset).
  Palkin mitat (REC, taskumarginaali, kulman säde, välit, logo) ovat yksikön u monikertoja; palkki on ohut (käyttäjän
  päätös): u = 0,6 px (TV-tilassa 0,5625), palkin korkeus 74,6 u ≈ 45 px, eikä palkki kasva leveämmällä näytöllä.
  Kapealla (alle 960 px) painatukset rinnakkain samalla perusviivalla; alle 480 px TUSINASOFT pienenee jäljelle jäävän
  tilan verran (`7.8vw − 19.7px`, vähintään 8 px, harvennus .16em).
  Logon teksti on väliaikaisesti *MeilonViideo* (käyttäjän päätös; leveys `--lh × 7,1136`), samoilla kirjainmuodoilla.
  VideoKoti on piirretty SVG-poluiksi 1990-luvun Handycam-logon (toinen logo, 1988–2003)
  kirjainten tapaan: pystysuora, raskas (viiva 18 % versaalista), x-korkeus 76 %, ulkokulmat hieman pyöristetyt,
  sisäaukot suorakulmaiset, tiivis välistys; vaalean harmaa, ei kaltevuutta. V on pystysivuinen ja vain alaosa
  viistyy kärkeen (**B, käyttäjä lukinnut**; logon y välttää vinoviivoja). Handycam-nimeä tai -merkkiä ei käytetä.
  TUSINASOFT on Helvetica Neue 400 (ei ohut; käyttäjän päätös), ei kursiivia, väljästi harvennettu, Hi8-painatuksen kulta `#d4b474`. Oikealla
  ohjain yhtenä rivinä, rauhallisesti eikä sarjatulena (käyttäjän päätös): jokaisessa kohdassa kehystetty näppäin ja
  sen oikealla puolella merkitys, ei mitään päällekkäin: ⏎ MENE, ESC POISTU, ▲▼ OTTO, ◀▶ «» (kelaus), P ▶‖ ja K koko
  ruutu (neljä erillistä kulmaa, väleissä aukko; ei koko neliötä). Hiiritilassa vain P ja K (`.kn` piiloon). R, F ja
  Tab toimivat, mutta ohjeessa niitä ei ole (käyttäjän päätös).
  Napit ovat 18 px:n neliökehyksiä (`#888888`, logo `#9d9d9d`) ja **pelkkiä painatuksia** (käyttäjän päätös: alapalkkiin
  ei pääse kirveelläkään): `span`eja, ei fokusta, `pointer-events: none` ja `user-select: none` koko palkille. Ohjeen oikea reuna on 30 px oikealla sivun sisällön oikean reunan ja palkin oikean reunan puolivälistä.
  Alle 880 px leveydellä ohjainta ei ole.
- **1 käyttöjärjestelmä**: kohtalaisen vaalea harmaa `#b3b3b3`, tumma teksti. Kansion nimi ja soiva pätkä kuvaruudun
  yläpuolella ovat suoraan tällä pinnalla. Lohkoilla ei ole otsikoita (käyttäjän päätös: ne selittävät itsensä).
- **2 lohkot**: kuvaruutu mustana 4:3-suorakulmiona, aikajana sekä ihmiset ja paikat tummanharmaina (valittu sinisenä) (`#3e3e3e`) suorakulmioina, joita
  reunustaa 3 px musta viiva (käyttäjän päätös: musta reuna vain harmaan ja harmaan välissä). Ei otsikkopalkkeja,
  varjoja eikä jakoviivoja.
- **Matala aikajana** (käyttäjän päätös): pinossa enintään kolme riviä (TV:ssä kaksi); yksi yli: ylimmällä rivillä
  kaksi kasettia; useampi yli: ylimmällä rivillä yksi kasetti ja `+`, ja sen kasetti vaihtuu ▲▼:lla (`.prow.yli`,
  `yliStep`). Kuukausinäkymän akselin alussa vuosi (Enter tai napsautus palaa vuosiin). Työpöydällä tietolaatikko ei
  vie tilaa.
- **3 tietolaatikko**: aikajanalla ei tekstiä (käyttäjän päätös: pätkän tiedot näkyvät kuvaruudussa); tietolaatikon
  teksti on vain ruudunlukijoille ja paikka tyhjänä (kehikko ei muutu), kuukausinäkymässä siinä paluu vuosiin. **Aikajanalla vain valkoista ja
  sinistä** (käyttäjän päätös: ei harmaata, ei mustaa tietolaatikkoa); akseli, vuosiluvut ja kasetit valkoisia. Listoissa
  nimet ja lukumäärät ovat harmaita, kunnes lista on aktivoitu; aktiivisessa (sinisessä) listassa nimet valkoisia,
  lukumäärät harmaita (käyttäjän päätös).
- **Pikselikirjasin**: kerroksissa 1–3 kaikki teksti ja symbolit (myös ↓, ⏏, ▶) ovat samaa 5 × 7 -pikselikirjasinta
  (isot kirjaimet, ÄÖÅ; muut tarkkeet perusmuotoonsa), joka on piirretty CSS:llä: merkki on yksi `u × u` -elementti ja
  muut pikselit kovia varjoja (`--u`: perusteksti 2 px, otsikko 3–4 px, kuvaruutunäyttö 4 px, kapealla
  3 px). **Tekstiin ei koskaan reunusta eikä varjoa** (käyttäjän sääntö); kuvaruutunäytön teksti on pelkkä valkoinen.
  Koodikentän selaimen teksti on näkymätön; sama teksti näkyy
  pikselikirjasimella ja lopussa umpinainen kohdistin. Varsinainen teksti on näkymättömänä ruudunlukijoille.
- **Värit**: mustavalkoharmaa ja sininen `#1f3cff` valitulle ikkunalle (alla). Ei keltaista eikä oranssia.
- **Kasetti** 36 × 22 px: ontto 3 px:n kehys, sisällä kaksi kahdeksankulmaista kahden pikselin paksuista kelalenkkiä,
  joiden alareunat yhdistää nauha (2 px:n pikselit, box-shadow-kuvio).
- **Sininen on vain valitun ikkunan väri** (käyttäjän päätös: muu sinisen käyttö hämmentää): valittu osio
  (`.sec-on .blk`) ja aloituksen koodi-ikkuna, joka on silloin ainoa ikkuna. Aktiivisen aikajanan aikana kuvaruutu (kohdistimen
  pätkä) pysyy mustana; lataus on aina valkoisena sinisellä (käyttäjän päätökset). Korostukset (kohdistimen kasetti, vuosiluku, nimi) ovat vitivalkoisia `#fff`, myös laitteelta puuttuvan
  kasetin kohdistin (käyttäjän päätös). Muita korostusvärejä ei ole; virheet ovat mustalla tai aloituksessa sinisellä.
- **Virityskuva** (`canvas#card.vk`, `drawCard`; käyttäjän päätös): käyttäjän oman mallitestikuvan sommittelu ja värit
  **tarkasti**, vain pikseleinä, ei omia tulkintoja (yleisen PM5544-tyylin tulkinta hylätty). Koko kuva kankaan omin
  pikselein 384 × 288 (käyttäjän päätös: hieno, sama pikselikoko kaikkialla), suurennetaan kovin pikselein
  (`image-rendering: pixelated`). Mallin sommittelu kaksinkertaisena; viivat, raidat ja ympyrä yhden pikselin levyisiä.
  Tummanharmaa `#3e3e3e` ruudukko valkein viivoin; iso valkoinen ympyrä; väripalkit harmaa–keltainen–syaani–vihreä–
  magenta–punainen–sininen–musta; harmaaporras; valkoinen keskikaista ja musta nimikenttä jakolinjalla (vasemmalla
  tiivis `VIDEO`, oikealla harvennettu `KOTI`, sivun pikselikirjasin terävin kulmin 2 × 2 -pikselein, ei pehmennystä eikä kursiivia);
  taajuusraidat ja okra; musta kiila; punainen ja violetti liuku mustaan kahtenatoista portaana; harmaa lohko.
- **Vain CSS ja järjestelmäfontit; ei kuvia (ei SVG:täkään), fonttitiedostoja, animaatioita eikä häivytyksiä**
  (käyttäjän päätös: kokemusta kohotetaan, ei monimutkaisteta). Kuvaruudun lumisade on kuvaruudun sisältöä,
  ei käyttöliittymän animaatio, eikä alkaa itsestään. Ei valmistajien eikä televisiokanavien nimiä eikä logoja.
- Testivideot ovat neutraaleja (harmaa ruutu ja teksti): kirjava testisignaali sekoittuu kuvissa sivun ilmeeseen.
- Alatunniste `TUSINASOFT` (ilman ©:tä ja vuosilukua) on laitteistokerroksen painatus, ei juuren CLAUDE.md:n
  *Alatunniste*-osion keskitetty rivi (käyttäjän päätökset).

### Konehuone (`viideo/konehuone/`)

Macilla ajettavat pilkontatyökalut DVD-lähteille: `valmistele.sh`, Reaperin `VideoKoti-Tuo.lua` ja `VideoKoti-Vie.lua`
sekä `vie.sh`. Periaatteet ja tiedostomuodot ovat kansion `README.md`:ssä; lue se ennen muutoksia. Tärkeimmät:
ruutunumerointi (`setpts=N/(25*TB)`, `asetpts=N/SR/TB`, `-reinit_filter 0`) on sama valmistelussa ja viennissä, eikä
sitä saa muuttaa vain toiseen; leikkauslistan käyttäjän rivit säilyvät Vien uudelleenajossa; skriptien pitää toimia
macOS:n bash 3.2:lla ja perl 5.30:llä. Kuvaan ja ääneen ei tehdä muita säätöjä kuin lomittelun purku ja neliöpikselit
(käyttäjän päätös; korkeintaan koko aineiston perusnormalisointi myöhemmin). Leikkauslistat, nimet ja vientikansiot
ovat käyttäjän koneella eivätkä tule repoon.
