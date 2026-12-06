# VideoKodin konehuone

Työkalut, joilla DVD-levyiltä siirretyt kotivideot pilkotaan VideoKodin pätkiksi Macilla (macOS 11 riittää). Lähteisiin ei
kirjoiteta: kaikki vaiheet muokkaavat levyn tekstimuotoista leikkauslistaa, ja vasta viimeinen komento pakkaa palat.

Tarvitaan `ffmpeg` (esim. valmis staattinen binääri polussa `/usr/local/bin/ffmpeg`), macOS:n oma `perl` ja Reaper 7.

| Tiedosto | Mitä tekee |
|---|---|
| `valmistele.sh` | `bash valmistele.sh "<levyn kansio>"`. Päättelee VOBien järjestyksen, tekee katselukopion ja leikkauskohtien ehdokkaat työkansioon `<yläkansio>/_VideoKoti/<levyn kansion nimi>/`. |
| `VideoKoti-Tuo.lua` | Reaperin toiminto: katselukopio uudelle raidalle ja ehdokkaat harmaiksi `?`-markkereiksi (vain kerran). |
| `VideoKoti-Vie.lua` | Reaperin toiminto: regionit (b-palat) ja niiden sisällä olevat markkerit (a-portaat) tiedostoon `leikkauslista.txt`. |
| `vie.sh` | `bash vie.sh "<työkansio>" [b-numerot]`. Pakkaa palat suoraan VOBeista: `vienti/<c>/<nimi>.mp4` ja sivudokumentti `<nimi>.txt`. |

## Periaatteet

- **Ruutunumero on levyn yhteinen kieli.** Ruutu n on levyn n:s purettu kuva alusta (25/s). Katselukopio, ehdokkaat,
  leikkauslista ja vienti laskevat ruudut samalla tavalla: aikaleimat tehdään ruutujen ja ääninäytteiden määrästä
  (`setpts=N/(25*TB)`, `asetpts=N/SR/TB`), koska levyn omat aikaleimat alkavat nimikkeiden rajoilla alusta, ja
  `-reinit_filter 0` estää suodinketjun uudelleenaloituksen (joka nollaisi laskurin). Jos toinen näistä muuttuu, muuta
  molempia.
- **Ääni** lasketaan näytteistä kuten kuva ruuduista. Jos nimikkeen ääni on eri mittainen kuin sen kuva (AC-3-kehys on
  32 ms), ero kertyy nimikkeen rajan jälkeisiin paloihin: keinotekoisella levyllä 16 ms rajaa kohden.
- **VOBien järjestys** luetaan jokaisen tiedoston ensimmäisestä navigointipaketista (DSI, `nv_pck_lbn` tavussa 0x40B:
  paketin sektori nimikesarjan alusta), ei nimistä eikä aikaleimoista. Aukko tai päällekkäisyys sarjassa kerrotaan.
  `VIDEO_TS.VOB`, `VTS_xx_0.VOB` ja macOS:n `._`-tiedostot ohitetaan.
- **Ehdokkaat**: `scdet`-pisteet pienennetystä kuvasta, paikallinen huippu ±12 ruutua ja vähintään `KYNNYS` (oletus 12),
  sekä `blackdetect`in mustan alku ja loppu. Ne ovat myös a-portaiden pohja (käyttäjän päätös: koneen ottokohdat
  kelpaavat portaiksi, väärät poistetaan käsin): Vie laskee b:n sisällä olevat `?`-markkerit a-portaiksi, paitsi alle
  12 ruudun päässä b:n reunasta olevat (ne ovat b:n rajoja). Siksi Tuo ei lisää ehdokkaita uudelleen projektiin, jossa
  niitä jo on.
- **Vienti**: lomittelun purku 50 kuvaan/s (`yadif=1`), neliöpikselit (`scale=trunc(ih*dar/2)*2:ih`), H.264 CRF 20,
  AAC 192k. Ei muita säätöjä kuvaan eikä ääneen. Kaikki valitut palat yhdellä läpiluvulla (`split` + `trim`);
  `ERIKSEEN=1` tekee ne yksitellen. Samannimiset palat saavat päätteen ` (2)` koko listan järjestyksessä.
- **Leikkauslista**: lohko `== b N ==` ja rivit `reaper`, `alku`, `loppu`, `nimi`, `a` (Vie kirjoittaa ne aina
  uudelleen) sekä käyttäjän rivit (`c`, `ihmiset`, `paikat`, `huom` ja muut), jotka säilyvät regionin numeron mukaan.
  `loppu` ei kuulu palaan. Suluissa oleva aika on vain luettavaksi.
- Skriptit ajetaan macOS:n bash 3.2:lla: ei assosiatiivisia taulukoita eikä `mapfile`a, ja tyhjä taulukko
  `set -u`:n alla kirjoitetaan `${t[@]+"${t[@]}"}`.
