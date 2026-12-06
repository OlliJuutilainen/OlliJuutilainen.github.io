# Tusinasää 12 (Android)

Tämä hakemisto sisältää Android-sovelluksen, joka käynnistää Tusinasään työpajaversion
(`tusinapaja.html`) WebView-näkymässä. Sovellus lataa sivun verkosta
(`https://ollijuutilainen.github.io/tusinapaja.html`), jotta tuorein frontti päivittyy ilman
uutta buildiä. Verkoton ympäristö ei ole tuettu, koska itse työpajasivu hakee säätiedot
API-kutsuilla. Sijainti tulee deeplinkistä (esim. QR-koodista) joko koordinaatteina tai
Cloudflare Worker -palvelusta haettavana tunnisteena, tai koodista, jonka käyttäjä liittää
koodisivulle (`tusinasaa-koodi.html`). Perusversio avaa koodisivun, kun sillä ei ole linkkiä.
Koordinaattilinkki `60.2633, 25.3244` saa otsikon **"TUSINASÄÄ 12 · LEMMINKÄISEN TEMPPELI"**.

## Valmis APK

Julkinen APK on **https://ollijuutilainen.github.io/tusinasaa.apk** (perusversio, release). Sen latauslinkki on
Tusina·mää-sivulla (`minun-tusinasaa.html`) ja `oma-tusinasaa.html`:ssä. Uusi versio: nosta `versionCode`/`versionName` tiedostossa
`app/build.gradle`, rakenna ja kopioi:

```bash
./gradlew :app:assemblePerusRelease
cp app/build/outputs/apk/perus/release/app-perus-release.apk ../tusinasaa.apk
```

Sovellus lataa sivut verkosta, joten APK päivitetään vain, kun kääre muuttuu. Ensiavauksen muutokset tehdään
koodisivulle `tusinasaa-koodi.html`.

### Allekirjoitus

Perusversio (debug ja release) allekirjoitetaan repon avaimella `app/julkinen.jks` (salasana `tusinasaa`). Avain on
julkinen tarkoituksella kuten Luinissa: Macilla rakennettu debug-versio ja julkinen APK asentuvat toistensa päälle.
Älä vaihda sitä: eri avaimella allekirjoitettu versio vaatii vanhan poistamisen, ja poisto hävittää tallennetun linkin.
Ennen tätä avainta Macin debug-avaimella asennettu perusversio pitää poistaa kerran
(`adb -s <SERIAL> uninstall fi.tusinasaa`). Sijaintiversiot (Haakis) allekirjoitetaan edelleen Macin debug-avaimella.

## Rakentaminen

```bash
./gradlew :app:assemblePerusDebug
```

Rakennettu APK löytyy `app/build/outputs/apk/debug/` -hakemistosta. Se voidaan asentaa
esimerkiksi `adb install` -komennolla. Huomaa, että juuriprojektiin on liitetty myös
kehitysvaiheessa olevat moduulit (`:odotushuone`, `:ouroboros`), keikkasoitin
(`:soitin`), Luin (`:luin`) ja VideoKoti (`:viideo`). Siksi komennossa on moduuliprefiksi `:app:` – ilman sitä Gradle rakentaa
kaikki moduulit.

Projektissa on mukana Gradlen 8.14.3 wrapperi ja Android Gradle Plugin 8.3.2.

## Asentaminen laitteelle

Kun olet tässä `android`-hakemistossa ja Android-laite on yhdistetty USB:llä sekä ADB
on sallittu, voit asentaa debug-version suoraan komennolla:

```bash
./gradlew :app:installPerusDebug
```

Gradle kokoaa sovelluksen tarvittaessa ja kutsuu taustalla `adb install` -prosessia
vain `:app`-moduulille. Näin kehitysvaiheen sivuprojektit (`:odotushuone`,
`:ouroboros`) eivät päädy laitteelle vahingossa. Jos tarvitset muiden moduulien
asennuksia, kohdenna komento vastaavaan moduuliin (esim. `./gradlew :ouroboros:installDebug`).

## Sijaintiversiot (Haakis)

Sovelluksesta on kaksi varianttia (`productFlavors` tiedostossa `app/build.gradle`):

- **perus** (`fi.tusinasaa`, "Tusinasää 12"): avautuu deeplinkillä tai koodilla. Se muistaa viimeksi avatun
  token+avain-linkin (esim. `oma-tusinasaa.html`:n tekemän) ja avaa sen, kun sovellus käynnistetään ilman linkkiä;
  muuten koodisivun. Token+avain-linkille ei lisätä oletuskoordinaatteja: jos purku epäonnistuu, sivu näyttää
  virheen.
- **haakis** (`fi.tusinasaa.haakis`, "Tusinasää Haakis"): asentuu perusversion rinnalle omalla
  kuvakkeellaan ja avaa aina sisäänrakennetun token+avain-parin. Sillä ei ole VIEW-suodattimia,
  joten `tusinasaa://`-linkit menevät edelleen perusversiolle.

Haakis-version token ja avain **eivät ole repossa**. Lisää ne Macin tiedostoon
`~/.gradle/gradle.properties` (generaattorin tulosteesta: `t=` ja `k=` Android-linkistä):

```properties
tusinasaa.haakis.token=<TOKEN>
tusinasaa.haakis.key=<AVAIN>
```

Rakennus ja asennus:

```bash
./gradlew :app:installHaakisDebug
```

Jos ominaisuudet puuttuvat, Gradle keskeyttää Haakis-rakennuksen virheeseen. Huomaa, että
`:app:assembleDebug` rakentaa molemmat variantit ja kaatuu siis samaan, ellei ominaisuuksia ole
asetettu. Jos purku epäonnistuu (esim. tokenia ei ole KV:ssä), sivu näyttää virheen eikä
vaihda oletussijaintiin.

Uusi sijaintiversio tehdään samalla mallilla: uusi flavor `build.gradle`en, kansio
`app/src/<nimi>/` (`AndroidManifest.xml` + `res/values/strings.xml`) ja ominaisuudet
`tusinasaa.<nimi>.token` / `.key`.

## Soitin (keikkasoitin)

Moduuli `:soitin` (`fi.tusinasaa.soitin`, nimi "Soitin") avaa keikkasoittimen
(`https://ollijuutilainen.github.io/soitin/`) WebView-näkymässä samaan tapaan kuin Tusinasää
avaa työpajasivun. Sivu ladataan verkosta, koska worker antaa keikkatiedot vain
`ollijuutilainen.github.io`-alkuperälle. Sovellukseen paketoitu sivu ei saisi niitä.

Keikka avataan tunnuksella. Ensimmäisellä käynnistyksellä sovellus näyttää **Omat keikkani**
-näkymän, johon kirjoitetaan keikan tunnus (`k7f3qa2m`), kaverin keikan tunnus
(`k7f3qa2m@soitin.kaveri`) tai liitetään koko soittimen linkki. Myöhemmin sovellus avaa
käynnistyessään suoraan soittimeen viimeisimmän keikan, jossa soitto on todella alkanut
(audio-elementin `playing`; pelkkä play-painallus ei riitä, jos ääni ei lähde). Jos mitään
ei ole vielä soitettu, aukeaa viimeksi latautunut keikka.

### Valmis APK

Julkinen APK on osoitteessa **https://ollijuutilainen.github.io/soitin/soitin.apk**. Se on
release-rakennus ilman tunnusta, joten sen voi jakaa kenelle tahansa. Puhelimessa: avaa linkki
selaimessa, avaa ladattu tiedosto ja salli kerran asennus selaimesta.

Uusi versio: nosta `versionCode`/`versionName` tiedostossa `soitin/build.gradle`, rakenna ja
kopioi:

```bash
./gradlew :soitin:assembleRelease
cp soitin/build/outputs/apk/release/soitin-release.apk ../soitin/soitin.apk
```

Release-rakennukseen ei tule tunnusta, vaikka `soitin.tunnus` olisi asetettu.

### Allekirjoitus

Kaikki versiot allekirjoitetaan repon avaimella `soitin/julkinen.jks` (salasana `soitin`).
Avain on julkinen tarkoituksella: se ei suojaa mitään, vaan sen ansiosta Macilla rakennettu
debug-versio ja julkinen APK asentuvat toistensa päälle ja Omat keikkani säilyy päivityksessä.
Ennen tätä soitin allekirjoitettiin Macin omalla debug-avaimella, joten vanha asennus
(esim. Light Phonessa) pitää poistaa kerran ennen uutta:
`adb -s LP3LHMA541401108 uninstall fi.tusinasaa.soitin`

### Oletuskeikka (valinnainen)

Jos haluat, että debug-rakennus avaa ensimmäisellä käynnistyksellä suoraan tietyn keikan,
lisää Macin tiedostoon `~/.gradle/gradle.properties`:

```properties
soitin.tunnus=<tunnus>
```

Tunnusta ei kirjoiteta repoon: tunnuksella saa workerista keikan otsikon, äänilinkin ja
biisilistan, ja repo on julkinen. Ilman ominaisuutta sovellus kysyy tunnuksen.

Rakennus ja asennus Light Phone 3:een:

```bash
./gradlew :soitin:installDebug -Pandroid.injected.device.serial=LP3LHMA541401108
adb -s LP3LHMA541401108 shell am start -n fi.tusinasaa.soitin/.MainActivity
```

Key Mapperissa sovellus löytyy nimellä "KEICK•WALK" (versiot 0.7–0.11 "keick·walk.", sitä ennen "Soitin").

Toiminta:

- Soitto jatkuu, kun näyttö sammuu tai siirryt toiseen sovellukseen. Soiton ajaksi sovellus
  nousee etualapalveluksi ja pitää prosessorin hereillä (herätyslukko, enintään 6 h).
- Takaisin-painike soiton aikana vie sovelluksen taustalle. Tauolla se sulkee sovelluksen.
- Oikeassa yläkulmassa on kolme nappia: ☰ avaa Omat keikkani, ⟳ lataa sivun uudelleen ja
  × sulkee sovelluksen (myös kesken soiton). Napit lisää `silta.js`. Verkkoversiossa on vain
  oma ☰-nappi (`soitin/index.html`), ja sen lista on selainkohtainen.
- `src/main/assets/silta.js` syötetään sivulle, kun se on latautunut. Se kertoo sovellukselle,
  soiko ääni ja mikä kappale on menossa, sekä latautuneen keikan otsikon, lisätiedon ja
  biisien yhteiskeston. `soitin/index.html` ei itse tiedä sovelluksesta mitään.
- Omat keikkani (`soitin/lista/keikat.html`, tiedot `GigStore`) on soittimen päällä omana
  näkymänään, joten listan avaaminen ei katkaise soittoa. Takaisin-painike palaa soittimeen.
  Keikka tulee listaan vasta, kun se on latautunut; virheellinen tunnus ei tule. Lista
  järjestyy lisäyspäivän (uusin ensin), nimen (A–Ö) tai biisien yhteiskeston (pisin ensin)
  mukaan; uusi napautus kääntää suunnan. Yhteiskesto on kappalelistan biisien (ei
  ei-biisien) kestojen summa kaikista seteistä. Se selviää vasta, kun äänitiedoston pituus on
  tiedossa; siihen asti keikka on kestojärjestyksessä viimeisenä. Poisto ja nollaus vaativat
  toisen napautuksen. Nollaus tyhjentää listan sekä soittimen sivun asetukset, välimuistin
  ja evästeet.
- Kuulokkeiden ja muiden laitteiden mediapainikkeet ohjaavat soitinta: play/pause, seuraava
  (myös tuplapainallus), edellinen sekä pikakelaus eteen/taakse = ±15 s, jos laite lähettää
  sellaisen. Painallus painaa sivun omaa nappia `silta.js`:n `__soitinNappi`-funktion kautta,
  joten setin rajat pätevät kuten kosketuksella. Painikkeet toimivat ensimmäisestä soitosta
  sovelluksen sulkemiseen asti, myös tauolla.
- Jos sivu ei lataudu (esim. ei verkkoa), näkyy virheilmoitus sekä linkit "Yritä uudelleen" ja
  "Omat keikkani".
- Android 13:ssa ja uudemmissa soittoilmoitus näkyy vain, jos ilmoituslupa on myönnetty.
  Sovellus ei kysy sitä, mutta soitto toimii ilmankin. Halutessasi:
  `adb -s LP3LHMA541401108 shell pm grant fi.tusinasaa.soitin android.permission.POST_NOTIFICATIONS`

## Luin.

Moduuli `:luin` (`fi.tusinasaa.luin`, nimi "Luin.") avaa Luinin (`https://ollijuutilainen.github.io/luin.html`)
WebView-näkymässä. Sivu ladataan verkosta, joten Luin päivittyy itsestään; APK päivitetään vain, kun kääre muuttuu.
Mitä sovellus tekee selaimeen verrattuna, on kehittäjän oppaan luvussa 7.6 (yksityinen tusina-rata-repo, `oppaat/luin-kehittajan-opas.md`). Lyhyesti:
äänenvoimakkuusnapit kääntävät sivua lukimessa (alas = seuraava, pitkä painallus hyppää osioon), lataukset menevät
kansioon `Download/Luin`, kokoruutu piilottaa järjestelmän palkit, Luin aukeaa ilman verkkoa välimuistista, ja tekstin
tai .md-tiedoston voi jakaa latomoon (Jaa → Luin.).

Pino, merkinnät ja asetukset ovat sovelluksen omia (WebView:n localStorage). Selaimen pinon saa sovellukseen postihuilulla:
sama laatikkolause sovelluksen asetuksiin.

### Valmis APK

Julkinen APK on **https://ollijuutilainen.github.io/luin/luin.apk** (release). Macilta kaikkiin laitteisiin:

```bash
cd ~/OlliJuutilainen.github.io && git checkout main && git pull && git log --oneline -1
adb -s 9EC29B39 install -r luin/luin.apk          # Palma
adb -s d7537c46 install -r luin/luin.apk          # OnePlus Nord
adb -s LP3LHMA541401108 install -r luin/luin.apk  # Light Phone III
```

Uusi versio: nosta `versionCode`/`versionName` tiedostossa `luin/build.gradle`, rakenna ja kopioi:

```bash
./gradlew :luin:assembleRelease
cp luin/build/outputs/apk/release/luin-release.apk ../luin/luin.apk
```

### Allekirjoitus

Kaikki versiot allekirjoitetaan repon avaimella `luin/julkinen.jks` (salasana `lukimeen`). Kuten soittimessa avain on
julkinen tarkoituksella: sen ansiosta Macilla rakennettu debug-versio ja julkinen APK asentuvat toistensa päälle. Älä
vaihda sitä: eri avaimella allekirjoitettu versio vaatii vanhan poistamisen, ja poisto tyhjentää pinon.

### Rakennus Macilla

```bash
./gradlew :luin:installDebug -Pandroid.injected.device.serial=9EC29B39
adb -s 9EC29B39 shell am start -n fi.tusinasaa.luin/.MainActivity
```

Debug-rakennuksen sivun näkee Macin Chromessa osoitteessa `chrome://inspect`. Debug voi ladata Luinin myös muualta,
esimerkiksi emulaattorissa koneen omasta palvelimesta (repon juuressa `python3 -m http.server 8123`, sitten
`adb reverse tcp:8123 tcp:8123`):

```bash
./gradlew :luin:installDebug -Pluin.osoite=http://localhost:8123/
```

Light Phonessa sovellus löytyy Key Mapperista nimellä "Luin.".

## VideoKoti (Android TV)

Moduuli `:viideo` (`fi.tusinasaa.viideo`, nimi "VideoKoti") avaa VideoKodin TV-tilan
(`https://ollijuutilainen.github.io/viideo/?tv`) WebView-näkymässä, kaukosäätimellä ohjattavaksi. Sivu ladataan
verkosta, joten se päivittyy itsestään; APK päivitetään vain, kun kääre muuttuu. Sovellus näkyy Android TV:n
aloitusnäytössä bannerina ja asentuu myös puhelimeen, mutta sivu on tehty televisiolle. Sivun ja sovelluksen säännöt:
`.claude/rules/viideo.md`.

Kaukosäädin: nuolet valitsevat pätkän (▼ vuosiluvulle, OK avaa vuoden kuukaudet; ▲ ylimmästä *⏏ Vaihda*), OK katsoo
koko ruudulla, takaisin peruu askeleen ja vie lopuksi sovelluksen taustalle. Koko ruudulla ◀ ▶ kelaa 10 s, ▲ ▼ vaihtaa
pätkää ja OK on tauko. Mediapainikkeet toimivat, jos kaukosäätimessä on niitä: selatessa ▶ katsoo valitun pätkän kuten OK,
koko ruudulla ▶‖ on tauko ja ■ palaa selaukseen. Sovellus pysäyttää videon, kun se menee
taustalle, ja pitää näytön päällä videon soidessa.

### Valmis APK

Julkinen APK on **https://ollijuutilainen.github.io/viideo/videokoti.apk** (release).

Asennus televisioon Macilta verkon yli. Televisiossa kerran: *Asetukset › Laiteasetukset › Tietoja › Koontiversio*
OK:lla seitsemän kertaa (kehittäjäasetukset), sitten *Kehittäjäasetukset › USB-vianetsintä* päälle. IP-osoite on
verkkoasetuksissa. Ensimmäinen `adb connect` kysyy televisiossa luvan (salli).

```bash
cd ~/OlliJuutilainen.github.io && git checkout main && git pull && git log --oneline -1
adb connect <IP>:5555
adb -s <IP>:5555 install -r viideo/videokoti.apk
```

Ilman adb:tä APK:n voi ladata televisioon osoitteesta yllä esimerkiksi Play-kaupan Downloader-sovelluksella.

Koodi kirjoitetaan ensimmäisellä käynnistyksellä: OK koodikentässä avaa näytön näppäimistön (myös puhelimen
Google TV -sovelluksen näppäimistö käy). Macilta koodin voi antaa linkkinä (sama kuin katsojan linkki):

```bash
adb -s <IP>:5555 shell am start -a android.intent.action.VIEW -d 'https://ollijuutilainen.github.io/viideo/#<koodi>' -n fi.tusinasaa.viideo/.MainActivity
```

Sivu tarvitsee järjestelmän WebView'n version 105 tai uudemman; vanhemmasta sovellus ilmoittaa käynnistyessään.
Päivitys: Play-kauppa › *Android System WebView*.

Uusi versio: nosta `versionCode`/`versionName` tiedostossa `viideo/build.gradle`, rakenna ja kopioi:

```bash
./gradlew :viideo:assembleRelease
cp viideo/build/outputs/apk/release/viideo-release.apk ../viideo/videokoti.apk
```

### Allekirjoitus

Kaikki versiot allekirjoitetaan repon avaimella `viideo/julkinen.jks` (salasana `videokoti`). Kuten soittimessa avain on
julkinen tarkoituksella: Macilla rakennettu debug-versio ja julkinen APK asentuvat toistensa päälle. Älä vaihda sitä:
eri avaimella allekirjoitettu versio vaatii vanhan poistamisen, ja poisto tyhjentää tallennetun koodin.

### Rakennus Macilla

```bash
./gradlew :viideo:installDebug -Pandroid.injected.device.serial=<IP>:5555
```

Debug-rakennuksen sivun näkee Macin Chromessa osoitteessa `chrome://inspect`. Banneri ja kuvake syntyvät sivun logosta:
`node scripts/videokoti-kuvake.js` (tässä hakemistossa).

## QR-intentin pohja

Manifestissa on sekä `MAIN/LAUNCHER` -intentti että valmiit `VIEW`-intentit, jotka
hyväksyvät `https://ollijuutilainen.github.io/...`,
`https://localhost/...` sekä `tusinasaa://...` -linkit. Deeplink täyttää automaattisesti
WebView:lle välitettävät parametrit (lat/lon, otsikko sekä mahdolliset hash-tunnisteet).

## Aktiviteetin elinkaari

- `android:launchMode="singleTask"`: sovellus jää taustalle, kun vaihdetaan toiseen sovellukseen, ja näkyy
  viimeisimmissä. Käynnistimestä (myös Key Mapperista) avattu sovellus jatkaa siitä, mihin jäi; linkki
  (`tusinasaa://`, https) ladataan aina.
- Sulkeminen: säätiedotuksen oikean yläkulman raksi (`tusinapaja.html`, näkyy vain, kun sovelluksen
  `TusinaSovellus`-rajapinta on olemassa) kutsuu `finishAndRemoveTask()`.
- Taustalta palatessa sivu ladataan uudelleen, jos edellisestä latauksesta on yli 10 minuuttia (`STALE_MS`).
- `android:screenOrientation="portrait"` ja `android:resizeableActivity="false"` lukitsevat pystysuunnan.
