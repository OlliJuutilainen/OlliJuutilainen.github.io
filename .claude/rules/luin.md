---
paths:
  - "luin.html"
  - "luin/**"
  - "android/luin/**"
  - "docs/viitteet/**"
---
## Luin

Tässä on vain se, mitä koodista ei näe tai minkä voisi helposti rikkoa. Yksityiskohdat ovat kehittäjän oppaassa
(*opas*, luvut mainittu alla), joka on yksityisessä tusina-rata-repossa: `oppaat/luin-kehittajan-opas.md`.

Käyttäjälle näkyvä teksti puhuu yksikössä, ei *meistä* (*kerro*, ei *kerro meille*), koska kehittäjä on yksi ihminen; poikkeus
on leikillinen puhetapa kuten *Tusinasoftin johtoryhmä*. Kehittäjä on käyttäjälle *Olli* (*suoraan Ollille*, ei *kehittäjälle*);
lisäosan tietosuojasivu jää muodolliseksi.

### Tiedostot

- `luin.html` (juuressa, koska ohjelman nimi on luin.html): pino ja lukija samalla sivulla. Tekstien sisältö on
  IndexedDB:ssä (`luin/tekstit.js`, `LuinTekstit`, lupauksia), kaikki muu localStoragessa (opas 2.3); palvelinta ei ole,
  paitsi postilaatikko ja noudon välityspalvelin. Älä palauta tekstejä localStorageen (5,2 milj. merkkiä koko sivustolle). Testit lukevat tekstin
  `LuinTekstit.lue()`:lla; testin localStorageen kylvämät `luin-teksti:`-avaimet siirtyvät kantaan latauksessa. `tekstit.js?v=` kuten md.js:n.
  `lue()` lukee localStoragen ensin (siellä teksti on vain varavirtana tai siirtämättömänä, siis uudempana).
- **Toinen välilehti** (`storage`-kuuntelija, `OMA_KOHTA`): toisen välilehden `luin-lista` korvaa muistissa olevan (avoimen tekstin
  nimike pysyy samana oliona ja pitää lukukohtansa), ja avoimen tekstin merkinnät yhdistetään. Uusi muistissa pidettävä kopio
  localStoragesta päivitetään samassa kuuntelijassa, tai vanhempi välilehti kirjoittaa sen päälle.
- **Valmis teksti** (käyttäjän päätös): pinosta avattu yli `VALMIS_RAJA`n teksti tallentuu jäsennettynä ja tavutettuna omaan
  kantaansa `luin-valmiit` (`valmisLue`/`valmisKirjoita`, enintään kuusi), ja uudelleenavaus ohittaa jäsennyksen ja tavutuksen.
  Valmis käytetään vain, kun `valmisAvain()` täsmää: tekstin sormenjälki, md.js:n `?v=`, tämän sivun koodin sormenjälki,
  tavutus ja Sisälmys. Jos `piirraTeksti()`n osa ennen `piirraTeksti2()`ta alkaa riippua muusta asetuksesta, lisää se
  avaimeen. Valmiista avatun tekstin `nyt.doc.html` on null; HTML:ää tarvitseva koodi jäsentää sen `nyt.md`:stä kuten
  `piirraTeksti()`. Testi `valmis-testi.js`.
- **Tusina** (käyttäjän päätös, opas 2.3): pinossa enintään 12; tuleva teksti laskee pisimpään koskemattoman kellarin
  veivihyllystöön (`e.luettu` + `e.laskeutui`, tietorivillä *laskeutui*). Uusi tapa tuoda teksti pinoon kutsuu `pinoonTuli()`a ja `tusina()`a.
- `luin/md.js`: Markdown-jäsennin ja suomen tavutus, yhteinen lukijalle ja Latomolle. Tekstin tunnus pinossa ja Postihuilussa
  on `tekstiTunnus()`, ei `slug()`: slug antaa jokaiselle kreikkalaiselle tai kyrilliselle otsikolle saman `osio`n.
- `luin/sanaselitys.js` (`LuinSana`): sanaselityksen moottori (ketju, määritelmät, perusmuoto, alkuperä, istunto), yhteinen
  luin.html:lle ja sanaselityssivulle; luin.html:ssä vain tekstin ympäristö (`skYmparisto()`, `skKieli()`). `?v=` kuten md.js:n
  (sivut luin.html ja `luin/sanaselitys.html`). Muutos koskee molempia: aja `sanaselitys-testi.js`, joka testaa myös sivun.
- **Lukemiston merkki** (käyttäjän valinta): kolme selkänauhoin piirrettyä kirjaa hyllyllä, keskimmäinen nostettu ruosteella (`svg.lukemisto`), pinon
  *LUKIMESSA LUETTAVAA* -linkin perässä (alleviivaus vain sanojen alla kuten sanaselityksessä) ja sivustot.html:n otsikossa;
  sama SVG kahdesti, pidä yhtenevinä. Luonnokset tusina-radassa `myssy/luin-lukemiston-merkki-3.html` (C1).
- `luin/sanaselitys.html` (opas 4.3): sanaselitys omana sivunaan (alaotsikko kursiivilla *lukimen ulkopuolisena*), käyttäjän oikotie; pinon linkeissä heti
  *LUKIMESSA LUETTAVAA* -linkin alla samassa kappaleessa ennen Latomoa, tekstinä *Sanaselitys* (pysty, ruoste), perässä sanaselityksen merkki (linssi ruosteella kuten IK_SANASTO, lambda harmaalla; ei alleviivausta); rivi on yksi linkki, alleviivaus vain sanan alla, ei sen jälkeisen välin eikä merkin (käyttäjän päätös). Logo ja pinomerkki kuten muilla alasivuilla (käyttäjän päätös; alasivujen pinomerkin vasemmalla *Takaisin pinoon* samassa linkissä, `.km-teksti`, jottei merkki näytä avoimen sivun nimeltä); pinomerkki on `body`n lapsi, koska kapeassa 34rem-palstassa muiden sivujen kaava siirtäisi sen pinon kohdalta. Kieli on tuntematon (`skKetju('')`, ei kielihuomautusta), paitsi kreikan kirjaimilla tai kun
  alussa on kielikoodi ja kaksoispiste (`fi:`, `en:`, käyttäjän päätös): silloin haku on kuin sen kielen leipätekstissä.
  Osoitteen #-osa on haku (`#fi:käsitteen`; selaimen hakusanaksi `#%s`). Raksin paikka on mitattu erikseen (ei ikkunan yläreunusta).
  **Kielivalikko** (käyttäjän päätös: oletus *kaikki kielet*, ei muistia) rajaa ketjun ja selityksen kieleen (`LuinSana.rajaa()`,
  `o.rajaus`); vain sivu käyttää sitä, lukimen ikkuna ei. Kielet ovat lukemiston (`sivustot.html`) kielirivin kielet ilman
  sivustoluokkia *monikielinen* ja *muut kielet*: kun kielirivi saa uuden kielen, lisää se valikkoon, `SK_NIMI`in ja `SK_ELAT`iin.
  **Tieteen termipankki vain sivulla** (`LuinSana.termit()`, istunnon `o.termit`; käyttäjän päätös: lukimessa kone arvaisi alan ja
  vastineen lukijan puolesta). Osumat valitsimessa Wikisanakirjan edellä (*Tieteen termipankki* / *Wikisanakirja*), yksi käsite ilman
  Wikisanakirjaa suoraan. Käsite vain Käsite-mallineen ja Liittyvä nimitys -osuman sivulta (määritelmän maininta ei kelpaa).
  **Linssi vain, kun alkuperää on** (käyttäjän päätös): termipankin `lisätiedot_fi`:n kielilyhenteellä alkava rivi tai otsikon sanan
  Etymology-osio Wikisanakirjassa sen kielessä. Kielirajaus koskee haetun nimityksen kieltä. Lukimen ikkuna ei saa hakea termipankista (testi).
  **Sanakirjavalikko** (käyttäjän päätös: mitkä tahansa päälle ja pois, myös Wiktionary; oletuksena Wiktionary ja Tieteen termipankki;
  ei suomenkielistä Wikisanakirjaa): viimeistä ei saa pois, ja valinta muistetaan laitteella (`luin-sanakirjat`). Termipankki on moottorissa
  (yllä): Wiktionaryn kanssa istunto on ennallaan; ilman sitä istunto on pelkkä termipankki (`o.wikt === false`: ketju tyhjä, ei yhtään
  Wikisanakirjan pyyntöä, vastine on sivun uusi haku `sx-hae` kielikoodin kanssa, ΛΟΓΟΣ ja ΕΤΥΜΟΝ ovat sivun hakuja), ja termipankki saa
  perusmuodon `LuinSanakirjat.tpPerusmuoto()`:sta (*käsitteen* → *käsite*, `t.haettu`). Kun Wiktionary ja termipankki ovat pois, moottoria
  ei ajeta (`.sx-oma`: kehyksessä vain otsikko, raksi ja tila).
- `luin/sanakirjat.js` (`LuinSanakirjat`): sanaselityssivun muut sanakirjat (Logeion, Wörterbuchnetz, DPD, Kölnin Monier-Williams) osioina
  moottorin selityksen alla, ei lukimen ikkunassa. `?v=` kuten md.js:n (sivu `luin/sanaselitys.html`). Sivu ei saa nojata Wiktionaryyn
  (käyttäjän pyyntö): jokainen lähde arvaa perusmuodon itse (Logeionin `find`, DPD, Kölnin simple-search, Wörterbuchnetzin ja termipankin
  päätesäännöt `perusmuodot()`, jotka lähde todentaa olemassa oleviksi). Wiktionaryn kanssa moottorin `o.selitetty` antaa sen perusmuodot
  lisäehdokkaiksi, ja Wiktionaryn linkki tai ΛΟΓΟΣ vaihtaa sanan kaikissa. Osioiden luokat ovat `.sx-*`, ei `.sk-*` (testi lukee moottorin
  osan niillä). Logeionin ja Wörterbuchnetzin artikkelirajapinnat ovat sivustojen omia, eivät julkaistuja. Wörterbuchnetzin artikkeli haetaan
  vasta pituuden (seuraavan hakusanan `textid`) jälkeen, enintään `WB_RAJA` sanaa (Grimmin *geist* on 120 000 sanaa, 30 Mt). DPD:n vastaus on
  raskas (noin 350 kt), siksi se on oletuksena pois. Köln torjuu otsattoman Chromiumin tunnisteen (403/429): testaa tallenteilla, älä kierrä.
- `luin/latomo.html` (*Latomo*): tarkistaa md:n, täydentää etukentän, siirtää tekstin Luiniin tekstikannan siirrolla (`asetaSiirto()`)
  tai antaa .md:n ladattavaksi. Ohje kirjoittajalle: `luin/latomo-ohje.html`.
  **Latomomerkki** (käyttäjän valinta, luonnos *Kehys*: lukittu forme) on Latomon otsikon perässä ja pinon *Uusi teksti LATOMOSSA*
  -rivillä (rivi yhtenä linkkinä kuten Sanaselitys); sama polku molemmissa, muuta yhdessä. Kehys harmaalla, keskusta ruosteella.
  Pinon alla olevien linkkien merkit ovat harmaalla kuten otsikon pinomerkki, eivät musteella (käyttäjän päätös); ruosteiset korostukset pysyvät.
- `luin/docx/docx.js` (`LuinDocx.muunna(puskuri)`, opas 7.9): Word (.docx, .dotx) Markdowniksi Latomon tekstikenttään (`lueWord()`).
  Ladataan vasta Word-tiedostosta, `?v=` on SHA-1:n alku (md-testi tarkistaa). mammoth.js versio nimessä (`LISENSSIT.md`), Turndown
  lisäosan kirjastoista leikkurin asetuksin. Ei .doc-muotoa. Käyttäjän oikeita Word-tiedostoja (kurssimateriaali, yliopiston
  mallipohja) ei viedä julkiseen repoon: testiaineisto on synteettinen (`luin/kehitys/docx-aineisto.py`), oikeat annetaan testille polkuina.
- `luin/mika-on-markdown.md`: *Mikä on Markdown* -teksti, avautuu lukimeen uuteen välilehteen
  Latomon johdannon alta (`luin.html#u=luin/mika-on-markdown.md`; ei ponnahdusta, Latomoa ei sotketa). Sisältö ja sävy ovat
  käyttäjän (myös iA Writerin, MarkTextin, Typoran ja Obsidianin esittely; poikkeus Latomon ohjeen iA Writer -linjaan).
  Verkko-osoitteet ovat paljaina sulkeissa, koska verkkolinkit ovat lukimessa oletuksena pois ja linkkiteksti näkyisi ilman osoitetta.
  Ei `luin/tekstit/`-kansioon (robots.txt estää sen).
- `luin/pikaohje.md` ja `luin/kayttoohje.md`: ohjeet kirjoina lukimessa (`#u=`). Pinon linkeistä ylimpänä on versaalina
  *LUiN-OPISTO* (`luin/opisto.html`, sivun nimi *LUiN-opisto*: pikaohje, *Toimintokortisto* eli kayttoohje.md ja *Mikä on Markdown*) ja sen alla sisennettynä *Pikaohje*; toimintokortistoon ei ole pinosta suoraa
  linkkiä (käyttäjän päätös). Uusi lukimen oma teksti lisätään LUiN-opiston listaan. Kielimallin kirjoittamia koko toiminnasta; alussa kehittäjän saate (Markdown-konventiot, *Saate*), jonka
  sanat ovat käyttäjän: älä siloittele. Kun käyttäjälle näkyvä toiminta muuttuu, tarkista ne. Vanha HTML-ohje on tusina-tavarassa.
  Ei `luin/tekstit/`-kansioon (robots.txt).
- Kehittäjän opas ei ole julkisessa repossa eikä Luinissa (käyttäjän päätös). Kun toiminta muuttuu, päivitä opas tusina-radassa.
- `luin/lisaosa/` (*Lukimeen*, opas 7.5): selainlisäosa (MV3, Firefox, Firefox Android ja Chromium samalla
  koodilla, ei taustaskriptiä). Rajapinta Latomoon on vain `latomo.html#lisaosa`, `#md`, `#avaa` ja `#lataa` (`latomoon.js`; taustavälilehti sulkeutuu vain, jos `#lataa` lisää `body`yn `a[download]`-linkin, ja kirjoittaa odotuksen ajaksi Latomon kuittauksen `#lataa-tila` perään sulkeutumisesta):
  jos nimeät ne uudelleen, lisäosa lakkaa toimimasta. **Poimintatila** (käyttäjän päätös: *Poimi lukimeen* ei näytä Latomoa):
  `latomo.html#lisaosa` saa `html.poiminta`n jo `<head>`issä, ja näkyvissä on vain *Poimitaan lukimeen…*; Latomo tulee näkyviin, jos
  ensimmäisen `#md`-syötteen jälkeen samassa tehtävässä ei kutsuttu `vieLukimeen()`ia (latomoon.js painaa `#avaa`n heti syötteen perään),
  jos syötettä ei tule 4 s:ssa tai vienti epäonnistuu. Lisäosan ohittaminen kokonaan vaatisi uuden lisäosaversion; testi `lisaosa-testi.js`. Postihuilu käyttää lisäksi `#laatikko-koodi` (attribuutti `data-ei-muistia`), `#laheta`, `#kk-tila`
  (alkaa *Ladottu postitettavaksi*; 0.4.0 odottaa *Lähetetty*) ja `#kk-virhe` sekä `#laatikko-virhe`; vanhat asennetut lisäosat käyttävät niitä yhä.
  Sarja (Perseuksen kirjat erikseen) käyttää lisäksi `#sarja`a; saman tunnuksen saavat kirjat (*Republic Αʹ*, *Βʹ*) erotetaan
  `LuinMD.sarjanTunnukset()`illa sekä lukimen tuonnissa että Latomon postihuilussa. Leikkeen etukentän korvamerkki `leikattu:` kytkee Latomon
  leikesiivouksen (`siivoa()`: yläindeksit, otsikkoriviton HTML-taulukko, tyhjät linkit, peräkkäiset alaviitemerkit yhdeksi `[^ryhma-N]`:ksi,
  jotta yksi merkki avaa kaikki); muuta niitä yhdessä. Sisennetty taulukko (alaviitteen tai luettelon jatko) tulee riveiksi
  välipistein, koska md.js ei piirrä taulukkoa niissä. Haetut alaviitteet
  (`[^viite-N]`, jatkorivit sisennettyinä ilman `>`:tä) ja SEP-sovite toistavat md.js:n `sivunViitteet()`:n ja
  kirjallisuusluettelon (`p.bib` vain kappaleista) sääntöjä: kun muutat niitä, aja `lisaosa-testi.js`. Lukevasta osasta taivutetut
  muodot (*Poimi lukimeen*), tuotteesta *Luin* (käyttäjän päätös); asetusten Maalaus-valinta on *Lukimen*. Koko nimistö
  (pääotsikko *Luin.*, alaotsikko *HTML*, virallinen *LUiN.HTML*, osoite, lyhyt muoto, lisäosa): opas 1.3.
  Lisäosan nimi on *Lukimeen* (juoksevassa tekstissä *lukimeen-lisäosa*) ja sen ensimmäinen nappi *Poimi lukimeen*
  (käyttäjän päätös), pienin alkukirjaimin, i-napissa hakasulkeet. Versiota ei nosteta eikä zippejä anneta pyytämättä; sivuston
  uudet nimi- ja ulkoasulinjaukset viedään lisäosaan vasta silloin (kirjaa odottavat tähän; nyt ei odottavia). Lisäosan versionumero ei yksin kerro koodia:
  sovitteita lisätään versiota nostamatta, joten paketoimaton asennus on sen hetken tilannekuva. Kauppaosoitteen
  `lis%C3%A4%C3%A4-lukimeen`, Firefoxin tunnisteen `lisaa-lukimeen@tusinasoft` ja `lisaa-lukimeen.xpi`:n saa jättää.
  Logos- ja Wikipedia-sovitteet (opas 7.5) tekevät vain md.js:n jo ymmärtämää Markdownia,
  koska moottoria ei saanut muuttaa: Logoksen viittaukset ovat alaviitteitä, joiden tekijä–vuosi md.js linkittää kirjallisuus-
  luettelon osioon; Wikipedian wikilinkit ovat tekstissä tekstiä, ja loppuluettelossa ovat vain Pääartikkeli-, Katso myös- ja
  Lisätietoja-ohjausrivien artikkelit ja Katso myös -osio (käyttäjän päätös: kaikki wikilinkit ovat liikaa). Alaviitemerkki `XLUINVIITE…X` on ei-ahne, jotta vierekkäiset merkit eivät sulaudu.
  marxists.org-, Wait But Why- ja OECS-sovitteet (opas 7.5; OECS on psykologian SEP:n vastine)
  tekevät nekin vain md.js:n ymmärtämää Markdownia. OECS:n viittauksista poistetaan APA:n pilkku (*Mitchell 2009*) tarkoituksella:
  md.js linkittää vain SEP-muodon. oecs.mit.edu (PubPub) estää pilvikontin, joten sen runko on todentamatta
  (vastine oecs.knowledgefutures.org). Kun muutat niitä tai `samanSivunViitteet()`:ä, aja `hakuteos-pesukone.js` (rikki ja epäilyttävä 0).
  Encyclopedia.com-sovite (koko sivusto, opas 7.5) leikkaa aihesivulta yhden artikkelin (valinta,
  muuten lukukohta) ja kirjoittaa `teos`-kentän hakuteoksesta; Encyclopedia.com on md.js:n `KANTAJA`, jotta lisätietona näkyy hakuteos.
  IRED-sovite (IPA:n psykoanalyysin sanakirja FlippingBookina, opas 7.5) hakee hakusanan sivut sivuston
  hakukoneteksteistä; sovitteen regexeissä ei saa olla sisäkkäisiä valinnaisia kvanttoreita (jumittavat välilehden).
  SAET-sovite (St Andrews Encyclopaedia of Theology, opas 7.5): viittaukset ovat jo SEP-muotoa; Attributions-osio
  (lähdepainos, käännökset) jää tekstiin, Copyright-rivi etukenttään.
  Gutenberg-sovite (opas 7.5) leikkaa koko kirjan. `samanSivunViitteet()`:n kolmas parametri (jatkoehto) estää
  leipätekstin valumisen viitteeseen; ilman sitä käytös on ennallaan. Yhden viitteen laatikossa (`div.footnote`, `.pg-viite`)
  kaikki sisarukset ovat jatkoa (runot, TEI:n `p.tei-p`), muualla vain samanlainen lohko. Hakemisto (`Index`-otsikosta seuraavaan
  samantasoiseen) poistetaan ennen alaviitteitä, koska sen kirjainlinkki A näyttää viitemerkiltä. Nelinumeroinen viitetunnus kelpaa
  vain hakasulkeissa (`TUNNUS_PITKA`; paljas luku on vuosi). Pesukone syöttää leikkeen Latomoon kuten lisäosa (ei `fill`).
  gutenberg.org estää pilvikontin (503); pesukoneen välimuistin voi täyttää peilistä (`aleph.gutenberg.org/cache/epub/<n>/`).
  New Advent- ja CCEL-sovitteet (opas 7.5) kokoavat lyhyen luvun sivulta koko kirjan (enintään 250 sivua samalta
  sivustolta; tietosuojasivu mainitsee). Molemmat ovat md.js:n `KANTAJA`-sivustoja, joten lisätietona on tekijä.
  Psyche–Aeon-sovite (opas 7.5): ingressi jätetään pois tarkoituksella (kursiivina se olisi Luinissa alaotsikko ja
  lähdeviitteessä); anfangi `span.ld-dropcap` on osanvaihdon ainoa merkki.
  European Journal of Psychoanalysis -sovite (opas 7.5): lohkot (Bibliography, Notes, Bio, Publication Date) tunnistetaan
  otsikkosanasta, koska numerointi vaihtelee; APA-pilkku pois kuten OECS:ssä. Etukentässä `tyyppi: tieteellinen`, `teos` ja `numero`
  ilman `sivusto`a (viite toistaisi lehden nimen); `article:published_time` on WordPressin aika, ei julkaisupäivä.
  LacusCurtius-sovite (opas 7.5): Thayerin osoitteissa on `*` (`Isis_and_Osiris*/A.html`), joten niitä ei saa
  kirjoittaa `/* */`-kommenttiin (päättää kommentin). Kääntäjä vain varmasta etusivun lauseesta, muuten kenttä jää tyhjäksi.
  Pykälät ovat leikkeessä `<sup>`:na, jotka Latomo muuntaa (`^2^`); raakaleikkeestä md.js varoittaa niistä.
  Korpora.org/kant-sovite (opas 7.5): teos kootaan sisällysluettelon ja sivujen `<title>`-nimiön mukaan; AA-sivunumerot
  ovat yläindeksejä `4:393` (pahvin vaatimus: näkyvinä merkkeinä). Kappaleraja sivunvaihdossa on mitattu arvaus (opas 7.5); älä muuta
  rajaa mittaamatta uudelleen.
  Wikisource kulkee `wikipedia()`-funktiossa (`ws`; opas 7.5): kun muutat sitä, aja sekä `--sarja wikipedia` (leikkeiden pitää
  pysyä ennallaan) että `--sarja wikisource`.
  Perseus-sovite (opas 7.5) lukee teoksen TEI-XML:n XML:nä, ei `hae()`:lla (HTML-jäsennin rikkoo tyhjät `milestone`it).
  Kirjan nimi alkutekstin kielellä (`psKirja()`, käyttäjän päätös): Ilias Α–Ω ja Odysseia α–ω aakkosin, muu kreikka
  numeroin keraialla (*Republic Αʹ*, 6 = Ϛʹ; keraia U+0374, ei U+02B9, jota Literatassa ei ole), latina roomalaisin (*de Finibus I*),
  vain englanninkielinen *Book 1*. Ei englantilaista *Book*ia alkukieliseen tekstiin.
  Kreikkalaisen teoksen nimi kreikaksi (*Πολιτεία Αʹ*), kun leikkeessä on alkuteksti: Perseus antaa nimen vain englanniksi, joten
  nimet ovat taulukossa `PS_KREIKKA_NIMET` (NFC); puuttuva jää englanniksi. Lisää uusi teos taulukkoon.
  Valinnat ponnahdusikkunassa (opas 7.5): kielet ja kirjat menevät leikkurille muuttujassa
  `__lukimeenPs` (ikkuna asettaa sen `executeScript`-funktiolla ennen tiedostoja), ja XML pysyy sivun muistissa (`__lukimeenPsXml`).
  Ilman valintoja leike on tavulleen sama kuin ilman valintaikkunaa; testi `perseus-valinnat-testi.js` (vertaa pesukoneen leikkeisiin).
  *Kukin omaksi tekstikseen* (opas 7.5): leikkeen `sarja` → `odottaa.sarja` → Latomon piilokenttä `#sarja` (JSON,
  lisäosarajapinta) → siirron `sarja` → lukimen `tuo()`. Muuta ketju yhdessä. Sovitteen `sarja`-taulukko ei ole etukentän
  `sarja:` (julkaisusarjan nimi, merkkijono).
  Samat valitsimet palvelevat Runebergin Raamattua: `ps.nimet` (kirjanappien lyhenteet, `ps.kuvaukset` koko nimet) ja `ps.ryhmat`
  (salmiakkivalinnat, jotka valitsevat kirjat; luvun sivulla *tämä luku* = `psValinta.luku` ilman kirjoja ja *tämä kirja*).
  Kuvateksti on sovitteissa kokonaan kursiivinen kappale, joka alkaa tunnisteella (`*Table 1. …*`; opas 3.2): md.js tunnistaa sen
  siitä (`kuvateksti()`, `p.kuvateksti`), joten älä vaihda muotoa; puuttuvan taulukon huomautus tulee perään hakasulkeissa.
  **Sisältökuva** (`muunna()`): `figure`-elementin kuva tai sovitteen merkitsemä `img[data-luin-kuva]` (arvona saa olla kuvan
  osoite) jää md-kuvaksi, jonka md.js näyttää linkkinä *[kuva: alt]* hakematta sitä; muut kuvat (koristeet, kuvakkeet) pois.
  Ilman tätä kuvaan viittaava teksti jäi tyhjän päälle. Alt jää pois, kun kuvateksti sanoo saman. Korostus, jonka edellä on heti
  toinen korostus, saa alaviivan (`***X***_. Y_`, `∃*x*__∀__*y*`), koska samat merkit sulautuvat; md.js jäsentää sisäkkäisen
  `***X* Y**`:n (`md-testi.js`). `valmista()` poistaa viiteotsikon, jonka alle ei jäänyt mitään. Manifold lukee osion sivun
  tilasta (`window.__INITIAL_STATE__`:n bodyJSON, `mfTilasta()`), koska palvelimen HTML:ssä ei ole `.manifold-text-section`ia;
  Manifoldin robots.txt kieltää Clauden, joten koko kirjan kokoamista ei voi mitata pesukoneella.
  **Editioiden muutoskerros näkyy** (käyttäjän päätös; HKB, PROPYLÄEN, Hume, Schelling, schleiermacher, WvH): tekijän poisto
  `~~…~~` (`kirjeYliviivaus()`: ei `<del>`ia Turndownille, joka tekisi alaindeksin; reunavälit merkkien ulkopuolelle), tekijän
  lisäys ⸂…⸃ (`kirjeLisays()`), toimittajan lisäys [hakasulkein]; myös kun sivuston oletusnäkymä piilottaa kerroksen.
  TextGridin lähdepainos menee etukentän `lähdepainos`-avaimeen, jonka md.js näyttää Lähde-osiossa.
  Taulukon lyhyt solu (`td.lyhyt`) katkeaa vain välilyönnistä, ellei `ahtaatTaulukot()` merkitse taulukkoa ahtaaksi (opas 3.2).
  Rivinvaihto lisäosan leikkeessä on kenoviiva (Turndown `br: '\\'`), ei kaksi välilyöntiä; md.js:n `p.rivit` (kenoviivarivit tai
  lyhyt yksirivinen) on sisentämätön kummallakin kappalejaolla (käyttäjän päätös: sisennys vain leipätekstiin, opas 3.2).
  Pisteeseen päättyvä lyhyt kappale on `p.rivit` vain merkittynä (`merkittyLyhyt()`: versaali, kokonaan korostettu tai jakson lopun
  päiväys): pelkkä sanaraja tekisi dialogin vastauksista (*Yes.*, *I nodded.*) sisentämättömiä. Älä löysää ehtoja mittaamatta.
  `ladonta: asiakirja` (Snellman-sovite, opas 7.5): md.js ottaa otsikkolohkon vain etukentästä, ja tekstin alun lyhyet rivit
  (kirjeen paikka ja päiväys, puhuttelu) jäävät tekstiin. Latomo säilyttää avaimen tuntemattomana kuten lomitetun käännöksen. Latomo päättelee
  etukentän poikkeamat samalla ladonnalla (`valmis()`): muuten kirjeen päiväysrivi pudottaa `julkaistu`n.
  Snellman-sovitteen pykälä (oma kappaleensa `§ 1`, `§ 2.`, `§ 19. Logiikasta`) on `####` kuten md.js:n pykäläsarja, ja luento
  (`1. luento`, `Kertaus 4. ja 5. luento, § 3`) `##` (`snOts()`; käyttäjän havainto: pykälät eivät olleet väliotsikoita);
  sääntötekstin rivin alku `§ 6 Näihin …` ja viittaus `§ 6, …` jäävät tekstiksi. `ladonta: asiakirja` -tekstissä md.js ei
  huomauta otsikoiden numeroinnista, koska aukot ovat lähteen (luentoluonnoksesta puuttuvat 5. ja 12. luento).
  Kreikan sivulta lomitettu käännös (`psLomitus()`): etukentän `ladonta: lomitettu käännös` tekee md.js:ssä
  lainauksista `blockquote.kaannos`ia; Latomo säilyttää avaimen tuntemattomana. Kohdistus viitenumeroista (`sup[data-ps]`), ei kappaleista.
  dhammatalks.org-sovite (opas 7.5): kirjan kokoaminen nojaa etusivun `.book-toc`:hen; etukentän `alaotsikko`
  tulee vain sovitteelta (yleinen leike ei kirjoita sitä).
  Open Journal Systems -sovite (opas 7.5; Problemos ja muut journals.vu.lt:n lehdet): tunnistus alustasta (generator ja
  `citation_*`, kokotekstin osoitteesta artikkelisivu), ei verkkotunnuksesta. Otsikko on kokotekstin `h1`, koska `citation_title` ja
  `citation_language` voivat olla toisella kielellä kuin artikkeli. VU:n alaviitemerkki viittaa tiedostonimeen (`1_X.html#footnote-016`),
  ei sivun ankkuriin. Pdf-artikkelista tiivistelmäleike metatiedoista. Testi myös `hakuteos-pesukone.js --sarja ojs`.
  VLE-sovite (vle.lt, opas 7.5) lukee sivun skriptin renderöimän rungon tai, ilman sitä, raa'an rungon ja `ajax.php`:n:
  pidä polut samana (ne antavat saman leikkeen). Hakuteospesukone ajaa vle.lt:n omat skriptit; testi `--sarja vle`.
  EUR-Lex-sovite (opas 7.5): TXT/HTML-sivun XHTML jäsentyy text/html-tyyppinä rikki (tyhjä `<a id>` jää auki ja kopioituu),
  joten kääreiden purku alussa on tarpeen. EUR-Lex haastaa toistuvat haut (AWS WAF, myös curl): pesukoneen välimuistin voi täyttää
  Cellarista (`publications.europa.eu/resource/celex/<CELEX>`, sama asiakirja). Leikkeen etukentässä on avain `laji` (EUR-Lex, Find Case Law).
  Find Case Lawin skripti kirjoittaa kappalenumerot linkeiksi (piiloteksti, työkaluvihje, numeron korostus katoaa): aja `--sarja fcl` myös `--elava`lla, tulosten pitää olla samat.
  HUDOC (`hudoc()`, opas 7.5): asiakirja on Wordista muunnettua HTML:ää ilman otsikko- ja lainausmerkintöjä, joten otsikot, lainaukset,
  korostukset ja kansilehti luetaan asiakirjan omasta `<style>`-lohkosta (luokka → tyyli), ei sivun lasketuista tyyleistä. Lähteeksi
  `#documentUrl`: sivun osoitteen #-osa (`eng#{"itemid":…}`) katoaa leikkeen osoitteesta. Finlex (`finlex()`): vain oikeuskäytäntö (säädökset
  yleiselle leikkeelle, käyttäjän linjaus: luettavaa, ei tietokantoja); luokkanimissä on käännöksen tiiviste (`uKldUa_akomaNtoso`), joten
  valitsimet ovat loppuosasta. Kumpikin on skriptisovellus: aja `--sarja hudoc` ja `--sarja finlex` aina `--elava`lla.
  WiBiLex (`wibilex()`, die-bibel.de) luetaan palvelimen renderöimästä sivusta: sivun oma skripti korvaa artikkelin otsattomassa
  selaimessa 404-sivulla (sen rajapinta vastaa 400), joten `--sarja wibilex` ajetaan ilman `--elava`a. CloudFront antaa curlille 403:n
  mutta selaimelle sivun, joten pesukone hakee die-bibel.de:n sivut selaimella. Themelioksen (`themelios()`) julkaisuaika tulee numeron
  sivulta (`/themelios/issue/51-2/`), ei sivun JSON-LD:stä (siirtopäivä).
  TextGrid (`textgrid()`, opas 7.5): teossivulla teksti on sivun TEI-muunnoksessa; laitoksen ja kokoelman sivu kootaan
  TextGridin koostepalvelusta (`textgridlab.org/1.0/aggregator/html/textgrid:<tunnus>`, CORS sallittu), ei portaalin `?mode=xml`-näkymästä,
  joka katkeaa kolmen sekunnin muunnosrajaan. Vakiosivujen laitos on HTML-kommentissa `milestone (sigel)`: kommentit eivät saa kadota
  ennen sivujen lukua. Pesukone antaa textgridlab.orgin vastaukset CORS-otsakkeella; testi `--sarja tg`.
  Schelling Nachlass-Edition (`schellingNachlass()`): lukuteksti kuten sivun oletusnäkymä, ja sivun skriptin muutokset (ponnahduskääreet,
  täydennysten värit, KaTeX) puretaan, jotta leike on sama skriptin kanssa ja ilman; testi `--sarja schelling` (myös `--elava`, samat tulokset).
  PsychOpen-sovite (`psychopen()`) on lähetysjärjestyksessä `ojs()`:n edellä, koska PsychOpen on OJS ja `ojs()` tekisi siitä tiivistelmäleikkeen.
  OJS:n metatiedot luetaan `ojsArvo()`lla (Filosofija. Sociologija koodaa entiteetit kahdesti); tyhjä tiivistelmä ei ole tiivistelmä.
  Persée (`persee()`, opas 7.5) hakee artikkelin sivut samasta osoitteesta kuin sivun htmx (`/doc/page/<asiakirja>/<sivu>`, HTML),
  `PE_RINNAKKAIN` kerrallaan uudelleenyrityksin; robots.txt sallii vain hakukoneet, joten pesukone hakee persee.fr:ää vain nimetyllä `--sarja persee`lla (ei kaikkien sarjojen
  ajossa) ja sekunnin välein (käyttäjän päätös: lisäosa hakee vain avatun artikkelin sivut kuten sivu itse).
  Etukentän `vakiosivut` on lyhyt viite ilman sivua (*Dogan 1960,*), jotta kopion lyhyt viite on (Dogan 1960, 27). Koneluvun siivouksen
  ehdot (juokseva otsake, tavutus, kappaleliitos, viitemerkit) on mitattu `--sarja persee`lla (myös `--elava`lla sama): älä löysää mittaamatta.
  Cambridge Core (`cambridge()`): `pmcNumeroviitteet()` vain, kun kirjallisuus on numeroitu (tekijä–vuosi-linkin teksti on pelkkä vuosi,
  joka näyttäisi sille numerolta); testi `--sarja cambridge`.
  OJS:n artikkelin ja gallerian tunnus voi olla polkunimi (`[^/]+`: Journal für Psychologie, Athenea Digital, Quaderns de Psicologia); testi `--sarja ojs4`.
  Cappelen Damm Forskningin (NOASP) gallerian sivu täyttää `#htmlContainer`in skriptillä; `ojs()` hakee raa'an HTML:n itse
  (`download/…?inline=1`), jotta leike on sama skriptin kanssa ja ilman, ja `noasp()` muuttaa sen yleiseen muotoon; testi `--sarja noasp`.
  Kielikello ja Kielitoimiston ohjepankki (`kotus()`): Kielikellon painetun lehden artikkelin vuosi tulee numerosta (1/1995), ei
  `article:published_time`sta (verkkoon siirron aika); testi `--sarja kotus`.
  Classics in the History of Psychology (`chp()`, opas 7.5) kokoaa kirjan hakemistosivun (`index.htm`) linkeistä myös luvun sivulta
  (enintään `KK_RAJA`). Sivut ovat windows-1252:ta vain sivun metassa, joten pesukone antaa tavut sellaisinaan kuten avesta.orgin.
  Sitovien välilyöntien lausekkeessa ei saa olla `(?:\u00a0|\s)`-vaihtoehtoa kvanttorin sisällä (`\s` sisältää sen; jumittaa välilehden). Testi `--sarja chp`.
  GRETIL-sovite (opas 7.5): kaksiosaisen säenumeron ensimmäinen osa on luku (otsikko lähteen nimirivistä tai kolofonista, muuten
  numero; nimeä ei keksitä), analyysisarake (padapāṭha) on lomitettu käännös (käyttäjän päätös: Kielet-asetuksen *käännös* on silloin analyysi), kappaleiden väliset toisinnot alaviitteitä; testi `--sarja gretil`.
  Wisdom Library (`wisdomlib()`, opas 7.5) kokoaa puun (kirja, osa tai luku, tekstisivulta yläluku, enintään `KK_RAJA`);
  alaviitteen tunnus on sivuston ID, koska numerointi alkaa jokaisella sivulla alusta, ja kansitietojen *by* on käännöksissä
  kääntäjä (`suomentaja`). Bibliotheca Augustana (`augustana()`, opas 7.5): kaksi sivupohjaa; vanhassa uusi kappale alkaa
  sitovin välilyönnein sisennetystä rivistä (lähdekoodin tavalliset välilyönnit eivät näy selaimessa, joten ne eivät sisennä),
  porro-ketjua seurataan vain saman tiedostoetuliitteen sivuille ja hakemiston linkkiteksti on luvun otsikko; testi `--sarja ba`.
  Access to Insight (`accesstoinsight()`) lukee tiedot sivun ATIDoc-kommentista; testi `--sarja ati`.
  Georg Simmel Online (`simmel()`), Directorio Franciscano (`directorioFranciscano()`) ja The Roman Law Library (`rll()`) kertovat
  merkistön vain sivun metassa tai eivät lainkaan, joten pesukone antaa niiden tavut sellaisinaan kuten avesta.orgin. Simmelin sivumerkit
  `(-> 33)` ovat vakiosivuja (`vakiosivut:`), ja ekskurssin paikalle jää Luinin huomautus, koska lisäosa ei hae muita sivuja. Directorio
  kokoaa kirjan hakemistosta (enintään `KK_RAJA`; yksikin epäonnistunut haku: vain avattu sivu). RLL on kehyssivusto: teksti on kehyksessä,
  jossa on eniten viiteankkureita, ja Digestassa ja Codexissa `ladonta: asiakirja`, koska tittelinumerot (18.1.0.) eivät jatka
  numerointia. Supreme Court of Canadan (`scc()`) päätös on saman sivuston kehyksessä (`?iframe=true`); sivuston DataDome torjuu tiheät
  haut, joten pesukone hakee sitä curlin omalla tunnisteella kahden sekunnin välein: älä kierrä tarkistusta. Noba Project (`noba()`) ja
  In-Mind (`inMind()`) jakavat tekijän esittelyn `esittelyKappale()`n; Jewish Encyclopedian (`jewishEncyclopedia()`) vuodet ovat
  niteittäin `JE_VUODET`issa. Testit `--sarja simmel`, `noba`, `inmind`, `je`, `dirfran`, `scc`, `rll`.
  Pensées de Blaise Pascal (`penseesPascal()`, penseesdepascal.fr, opas 7.5): Wordin HTML:ää; yksisarakkeinen taulukko on tekstilaatikko,
  ja sen rivi taustalla `#8294AC` on Pascalin pystyviivalla yliviivaama kohta (`~~…~~` ja Luinin huomautus avertissementin paikalle).
  Fragmentin alun tietorivit ovat yksi rivikappale (erillisinä md.js jakaa ne otsikkolohkoon ja leipätekstiin). Nipun sivulta
  koko nippu; pesukoneen ensimmäinen ajo täyttää välimuistin, vasta toinen kokoaa (`--sarja pdp`).
  Perseids CTS (`cts()`) käyttää Perseus-sovitteen apufunktioita (`psXml`, `psJaksot`, `psKirja`, `psKreikkaNimi`): kun muutat
  niitä, aja myös `--sarja cts`. Standard Ebooksin lukusivut ovat XHTML-asiakirjoja (`application/xhtml+xml`; pesukone antaa ne
  samalla tyypillä): `standardEbooks()` tuo sivun HTML-asiakirjaan, koska XML-asiakirjassa `epub:type` ei osu CSS-valitsimeen
  ja `innerHTML` kaatuu; sivuilla on ansalinkki `/honeypot` (IP-esto), jota sovite ei saa seurata. Hume Texts Online
  (`hume()`) ja Rousseau Online kirjoittavat sivut vakiosivuiksi (`SBN`, `Mil`, `Genève`); testit `--sarja hume`, `celt`, `se`, `rousseau`.
  PROPYLÄEN- ja HKB-sovitteet kirjoittavat poiston itse `~~…~~`:ksi, koska Turndownin GFM tekee `<del>`:stä `~x~`, jonka md.js
  lukee alaindeksiksi; kirjeen kirjoituspaikka on otsikossa, ei `paikka`-kentässä (se on lähdeviitteessä kustannuspaikka).
  Pesukone hakee avesta.orgia 2 s välein (429) ja antaa sen tavut ilman merkistöä; testit `--sarja propylaen`, `hkb`,
  `schleiermacher`, `wvh`, `livius`, `avesta`.
  augustinus.it kokoaa koko teoksen vain teoksen kehyssivulta, kun pääkehyksessä on hakemisto tai oletussivu (`koko`); avattu
  kirja leikataan yksin tavulleen kuten ennen (`--sarja aug`). Koko teoksessa kohta sisältää kirjan (1.5.6).
  Wikisourcen *lyhyet laatikot ennen ensimmäistä pitkää kappaletta* -poisto ei saa viedä väliotsikon käärettä (`div.mw-heading`)
  eikä kappaleen sisältävää div:iä (motto). Wikisource kokoaa teoksen sisällysluettelosivulta (`wsOsat()`, `wsKokoa()`, opas 7.5):
  alasivut tai sivut, joiden otsake linkittää sisällysluetteloon tai toiseen osaan; puhdistus on `wikiPuhdista(el, d)` (d: sivu,
  jonka viiteluettelosta viitteet luetaan). Yksittäisen sivun leike ei muutu: aja `--sarja wikipedia`, `wikisource` (myös sv:n
  Fänrik Ståls sägner, Julqvällen, Vårt land) ja `wikimuut` ennen ja jälkeen.
  Projekt Runeberg (`projektRuneberg()`, opas 7.5): teoksen tai niteen sivu kootaan sisällysluettelosta (artikkelit ja skannattujen
  sivujen rivit), artikkelin ja skannatun sivun sivulta vain se, enintään `RB_RAJA` (600) sivua (tietosuojasivu). Koneluettu teksti
  riveistä kappaleiksi ja runoiksi `rbLohkot()`issa: tasattu proosa ulottuu palstan reunaan, runo liehuu (mitattu; älä löysää
  rajoja mittaamatta), ja alkuun Luinin huomautus *[Teksti on lähteessä koneluettu …]* (md.js:n `RE_HUOM` tuntee alkusanan *Teksti*).
  Vanhan e-tekstin `<pre>` (Raamattu) ei saa jäädä koodilohkoksi (tasalevyinen kirjasin): `rbPre()` tekee numeroiduista kohdista
  numeroidun luettelon ja muusta `rbLohkot()`in kappaleet.
  Raamattu (`rbRaamattu()`): etusivu ja Uuden testamentin 1938 e-tekstin luvut kootaan omana tapauksenaan, koska sisällyksen
  faksimiliniteet (vt1933/, ut1938/) estävät yleisen kokoajan. Kirjat `RB_UT` (vuoden 1938 nimet ja järjestys; näkyvät lyhenteet kirkkoraamatun, *Luuk.*, *1. Kor.*, käyttäjän päätös:
  Runebergin omat *Lk*, *1Kr* ovat vain #-avaimia) ja ryhmät
  `RB_UT_RYHMAT`; Heprealaiskirje kuuluu muihin kirjeisiin, ei Paavalin (käyttäjän päätös), ja *Paavalin aidot kirjeet*
  (`#aidot-kirjeet`) ovat tutkijoiden yksimielisesti Paavalin itsensä kirjoittamina pitämät seitsemän (käyttäjän päätös). Rajaus ikkunan valinnoista
  (`__lukimeenPs`: kirjat, luku, erikseen) tai osoitteen #-osasta (`#lk`, `#evankeliumit`, `#rm,1kr`); ilman niitä etusivu antaa koko
  UT:n ja luvun sivu luvun. Lähde-kenttä toistaa rajauksen. Jakeet ovat kappaleita numero yläindeksinä ja etukentässä `kohdat: yläindeksit`
  (`rbJakeet()`), kuten uskonkirjat.netin Raamattu 1933/38 (sama teksti; `ukRunko()`): muuta yhdessä. Runebergin Raamattu ei ole
  hakemistossa (käyttäjän päätös: sama teksti on uskonkirjat.netissä kirjoittain ja ryhmittäin; tusina-radan runeberg-keräin ohittaa
  `raamattu/`). Testit: `raamattu-valinnat-testi.js` ja pesukoneen `--sarja raamattu` (`--sarja pr` ennallaan).
  **Uskonkirjat.netin kirjat ja ryhmät** (`uskonkirjat()`, `ukKoonti()`): samat valitsimet ja #-avaimet kuin Runebergin Raamatussa
  (`RB_UT`, `RB_UT_RYHMAT`, `rbUtRisu()`), joten luvun sivulta kootaan kirja, ryhmä tai koko UT luku kerrallaan (`UT_LUKUJA`, kuusi
  kerrallaan `utLuku()`lla) ja rinnakkaisteksti kunkin luvun mukaan. Ilman valintaa ja #-osaa leike on luku kuten ennen. Hakemiston
  merkinnät (tusina-radan keräin `uskonkirjat`: 27 kirjaa ja ryhmät, osoite ensimmäinen luku ja #-avain) käyttävät samoja avaimia:
  muuta yhdessä.
  **Tekstin valinta** (ikkunan *Teksti* ja *Rinnalla*; `utLuku()`, jota `laparola()` ja `uskonkirjat()` kutsuvat): molemmilla
  sivustoilla samat neljä tekstiä (`UT_TEKSTIT`), kukin parhaasta lähteestään (käyttäjän päätös): SBL kappaleineen ja
  tekstivariantteineen sekä aksentoitu bysanttilainen teksti laparolasta, Textus Receptus ja Raamattu 1933/38 uskonkirjat.netistä.
  Westcott–Hort ja Tischendorf eivät ole tarjolla (käyttäjän päätös); variantit vain SBL:n kanssa. Valinnat kulkevat sovitteen
  tunnuksen alla muuttujassa `__lukimeenTv` (`{ teksti, rinnalla, variantit }`, ikkuna muistaa sivustoittain: `tv`), ja sovite
  palauttaa `tv`-tuloksen (tekstit, tehty valinta, `haettavat`). Sisältöskripti ei saa toisen sivuston sivua (ei CORS-otsaketta):
  sovite palauttaa osoitteen `tv.haettavat`issa, ikkuna (`ponnahdus.js`, `VIERAAT`) hakee sen evästeettä ja ajaa leikkurin
  uudelleen sivut muuttujassa `__lukimeenHaetut` (osoite → HTML, tyhjä: ei saatu; silloin varateksti ja syy metarivillä).
  Pesukone tekee saman toisen kierroksen. Sivustot ovat manifestin `host_permissions`issa eivätkä valinnaisia, koska valinnaisen
  oikeuden pyyntöä ikkunasta ei ole todennettu Firefoxissa. Lähde on päätekstin sivuston osoite, toisen sivuston osoite on
  etukentässä `rinnakkaisteksti` (md.js näyttää sen Lähde-osiossa); oikeudet vain uskonkirjat.netin teksteistä. Ilman valintoja
  leike on sivun mukainen, paitsi uskonkirjat.netin SBL- (MorphGNT) ja bysanttilaisella sivulla, joiden teksti haetaan laparolasta.
  Toinen teksti lomitetaan jakeittain `lomitaJaksot()`illa (sama kuin Perseuksen käännös; `sup[data-ps]`). Kreikkalaisen tekstin
  otsikko on kreikaksi (käyttäjän pyyntö; `UT_KIRJAT`: inscriptio versaalein ja luku keraialla kuten Perseuksen kirjoissa,
  *ΚΑΤΑ ΛΟΥΚΑΝ ΙΑʹ*, *ΙΩΑΝΝΟΥ Α, Εʹ*), Raamatun 1933/38 vuoden 1938 kirjan nimellä kuten Runebergin Raamatussa (`utSuomi()`,
  *Evankeliumi Luukkaan mukaan, luku 11*; käyttäjän päätös); sama kirjaluettelo suomenkielisin nimin (nykyiset ja vuoden 1938) on tusina-radan
  hakemiston laparola-keräimessä: muuta yhdessä. Hakemiston kreikkalaiset ja suomenkieliset kirjat löytyvät samoilla hauilla (käyttäjän
  päätös: *luuk*, *joh*, *evank*, *uusi test*, *raamat*): kummankin keräimen asiasanat *Raamattu*, *Uusi testamentti* ja Luukkaalle ja
  Apostolien teoille *Luukkaan kaksoisteos*. Jae, jota vain rinnakkaistekstissä on (Mt 17:21 Textus
  Receptuksessa), on oma tyhjä kappaleensa numeroineen ja lainauksena (`lomitaJaksot()`:n kolmas parametri; Perseus ilman sitä),
  ei edellisen jakeen jatko. Molemmat sivustot tallentavat näyttövalinnat evästeeseen, joten leikkurin ja ikkunan haut ovat
  evästeettömiä (`muistiTeksti(u, ms, true)`, `credentials: 'omit'`): muuten leike muuttaisi käyttäjän asetukset sivustolla.
  Laparolan robots.txt kieltää automaattiset `index.php?`-haut: testit ajetaan välimuistista, ei hakemalla laparolasta. Raamattu
  1992 ei ole tarjolla (sivuston copyright-tiedote kieltää kopioinnin). Testit `tekstivalinta-testi.js` ja pesukoneen
  `--sarja laparola` ja `--sarja uskonkirjat`.
  Litteraturbanken (`litteraturbanken()`) on Angular-sovellus: leike lukee sivuston rajapintaa (`/api/get_work_info`,
  `/txt/<id>/res_<n>.html` ja `ocr_<n>.html`), ei sivua, joten pesukone ajaa sen ilman sivun skriptejä. Enintään `LB_RAJA` (600)
  sivua, muuten avoimen sivun osa; faksimilin koneluku käyttää `rbLohkot()`ia sanojen paikoista mitatuin reunoin. Pesukone hakee
  runeberg.orgia 2 s välein (Crawl-delay), joten ensimmäinen ajo täyttää välimuistin ja vasta toinen kokoaa teokset; testit
  `--sarja pr` ja `--sarja lb`. Kumpikin on md.js:n `KANTAJA`.
  Avoin Kalevala (`avoinKalevala()`, opas 7.5) on TEI Publisher -sovellus: leike lukee asiakirjan rajapinnasta
  (`/api/document/<polku>`, polku sivun `pb-document`ista), ei sivua. Huomautus haetaan merkinnän tunnuksesta, ei tyypistä
  (lähteen tyyppinimissä on kirjoitusvirheitä). Lönnrotin alaviitteet (`table type=footnotes`, *3: 1.*) kohdistetaan juoksevasta
  säelaskusta, koska painetussa numeroinnissa on poikkeamia. Runoluettelosta koko Kalevala (4,2 Mt, noin 18 000 alaviitettä:
  raskain sovitteen leike). Sama muunnin (`akRunko()`) lukee SKS:n Kantelettaren (`/exist/apps/kanteletar`), jonka TEI on erilainen
  (runo `div type=poem`, säenumero `l rend=number`, viite tekstissä): muutos koskee molempia. Proosan lomassa olevat säkeet (Kantelettaren Alkulause) ovat
  lainauksia (`lainausAlue`, käyttäjän päätös: proosa on esipuheen leipätekstiä, säkeet sen esimerkkejä), ja Alkulauseen `fw type=sub` on lainatun
  laulun otsikko, ei juokseva otsikko. md.js pudottaa otsikon lopun
  `[^x]`:n välilyönnin jälkeen, joten otsikon merkki liitetään ilman välilyöntiä. Testi `--sarja kal`.
  **Laajuus ikkunassa** (käyttäjän päätös): runon sivulla *tämä runo*, kaikkialla *koko Kalevala* ja juonikaaret `AK_KAARET`
  (Lemminkäinen 11–15 ja 26–30, Kullervo 31–36; rajat Avoimen Kalevalan kommentaareista). Vain selvärajaiset monen runon kaaret:
  limittyviä (Sammon taonta ja ryöstö, kosinnat) ja yhden runon kaaria (Marjatta) ei tarjota. Valinnat kulkevat `__lukimeenPs`issä
  kuten Raamatussa (`ps.kirjat` tyhjä: ei kirjanappeja); kaaren voi antaa myös runoluettelon osoitteen #-osana
  (`runot.html#kullervo`), ja lähde on runoluettelo #-osineen. Ilman valintoja leike on tavulleen ennallaan; testi `kalevala-laajuus-testi.js`.
  Runojen kommentaarit (`div type=commentary`: folkloristiikka, kulttuurihistoria, kirjallisuus; satojen sanojen esseitä) ovat
  tekstin lopun *Kommentaarit*-luvussa otsikkoinaan, eivät reunushuomioita (`kommentaari()`, `akKommentaarit()`); säkeen alaviite on
  laji ja md.js:n ristiviittaus `[otsikko][]`, joka osuu ensimmäiseen samannimiseen otsikkoon: pidä otsikot yksilöllisinä (tarkenteet).
  Esipuheen numeroidut kommentaarit jäävät alaviitteiksi.
  **Alaviitteiden lajit** (ikkunan *Alaviitteet*): Kalevalan huomautukset lajeittain (`AK_LAJIT`: Lönnrot, sananselitys, kommentaari
  alalajeittain, käsikirjoitusero) valittaviksi; laji huomautusosasta (`div type`), alalaji `span rend`istä tai tunnuksesta, ei merkinnän
  tyypistä. Pois jätetyt kulkevat sovitteen tunnuksen alla muuttujassa `__lukimeenLajit` (yleinen `lajit()`, ikkuna muistaa: `lajit`);
  uusi sovite saa valitsimet palauttamalla `lajit`-tuloksen. Lönnrotin alaviitteen käsikirjoitusero tulee vain, kun molemmat lajit ovat
  mukana. Määrät lasketaan valinnasta riippumatta. Kantelettaressa ja SKVR:ssä ei lajeja. Ilman valintoja leike on tavulleen sama;
  testi `lajit-testi.js` (vertaa `--sarja kal`:n leikkeisiin). Ibsen, Bokselskap ja Holberg: alla.
  SKVR (`skvr()`) kulkee samassa muuntimessa ehdolla `o.skvr` (l-rivit kappaleiksi, references-huomautukset, keruutiedot):
  aja sekä `--sarja kal` (leikkeiden pitää pysyä tavulleen ennallaan) että `--sarja skvr --elava` (runoluettelo ja haku piirtyvät
  vasta sivun skriptistä). Yksittäisen runon `ladonta: asiakirja` pitää keruutiedot ja lyhyen runon tekstinä (muuten md.js tekee
  niistä otsikkolohkon tietorivejä).
  Kalliope (`kalliope()`): runon ja teoksen sivulta koko kokoelma teoksen sivun sisällyksestä, tekstit omilta sivuiltaan; pesukoneen
  ensimmäinen ajo täyttää välimuistin (lisäosan haku ehtii aikakatkaisuun), vasta toinen kokoaa. Testi `--sarja kl`.
  Henrik Ibsens skrifter (`ibsen()`, opas 7.5): runko on `#content` (näytelmät, kirjeet) tai `#contentBrev` (runot), tekstisivun
  tunnistaa kolofonista. Kommentaari ja tekstikritiikki ovat erillisiä paloja (`img.sakkommentar[hx-get]`, `*_xref`), jotka haetaan
  `IB_RINNAKKAIN` kerrallaan; palvelin kuristaa tiheät haut (403), joten `ibHae()` yrittää uudelleen. Selain koodaa palan osoitteen
  `|`:n muotoon `%7C`: pesukoneen välimuistin täyttö rinnakkain on tehtävä samoilla nimillä (*Peer Gynt* 1 824 palaa). md.js ei tee
  toistuvasta samasta numerosta juoksevaa otsikkoa (puhuja *V. EBERKOPF*). Testi `--sarja ib`. Lajit (`IB_LAJIT`: kommentti, tekstikritiikki)
  valittavissa kuten Kalevalassa; pois jätetyn lajin paloja ei haeta.
  Henry Parlands Skrifter (`parland()`): vanha SLS-alusta, teksti `interface.php`:n JS-oliolitteraalista (`plJasenna()`, ei evalia),
  leikataan `slsRunko()`lla: sen muutos koskee myös Parlandia (aja `--sarja sls` ja `--sarja pl`). Kirjaksi kootaan vain teosryhmä
  (*Sönder …*, *Idealrealisation (1929)*), ei toimittajan ryhmiä. Testi `--sarja pl`.
  Bokselskap.no (`bokselskap()`) ja Ludvig Holbergs Skrifter (`holberg()`), opas 7.5: koneisto (kommentti, tekstikritiikki, toisinto)
  alaviitteiksi lemman perään yhteisellä `lemmaPaikka()`lla (Bokselskapin kommentti on editiosta riippuen lemman edellä tai perässä).
  Bokselskapin sivun skripti korvaa koneiston kuvakkeilla ja poistaa tekstit, joten luvut haetaan aina palvelimen HTML:nä, myös
  avattu; Holberg hakee koko teoksen ja kommentaarin tulostusnäkymästä (`doc.view=print`) lukunäkymästäkin. Kumpikin vain palvelimen
  renderöimiä sivuja, ei rajapintoja. Testit `--sarja bs` ja `--sarja hb` (Peder Paars: 5,8 Mt:n tulostusnäkymä).
  Lajit valittavissa kuten Kalevalassa (`BS_LAJIT`, `HB_LAJIT`), laji koneiston luokasta. Bokselskapin tekijän alaviite on `span.footnote`, joka
  alkaa *Note i orig.utg.* tai *Forfatternote* (muut ovat tekstikritiikkiä). Holbergin alaviitteen sisäinen koneisto tulee vain, kun sekä
  Holbergin alaviitteet että sen oma laji ovat mukana, ja `kombiTekst` vain tekstikritiikin ja toisintojen kanssa; kumpaakaan ei lasketa.
  Ibsenin palat, Bokselskapin luvut ja Holbergin tulostusnäkymät ovat sivun muistissa (`muistissa()`, `__lukimeenMuisti`; tyhjää tai
  epäonnistunutta ei pidetä), joten valinnan muutos ei hae uudelleen. Testi `lajit-editiot-testi.js` (vertaa pesukoneen leikkeisiin).
  PubMed antaa skriptittömälle haulle evästetarkistuksen (203), jota ei kierretä; Duodecim (`duodecim()`) on Angular-sovellus,
  joten pesukone ei aja sitä, ja se mitataan sivun skriptit ajavalla selaimella. Duodecimin `RAHOITUS` on *mainokset* (mainospaikka
  `app-adds`), joten se ei ole tuettujen listassa.
  Springer Nature-, PLOS- ja Frontiers-sovitteet (opas 7.5) käyttävät PMC:n `pmcNumeroviitteet()`ia asetuksin: kun muutat
  sitä, aja `--sarja pmc` (tavulleen ennallaan) ja `--sarja lehdet`. PMC:n tekijä–vuosi-viittaus linkittyy, koska sovite kirjoittaa
  kohdan alkuun viittauksen nimiön `Brunton et al. (2013).` (Vancouver-kohdasta md.js ei löydä tekijää eikä vuotta) ja Cochranen
  tutkimustunnuksen `Smith (1997a) {published data only}.` otsikon sijaan: älä poista näitä alkuja siistiäksesi luetteloa. Lehden
  nimi kirjoitetaan sivun lyhenteen mukaan (`pmcLehti()`). Numeroviittauksen linkin tekstissä saa olla hakasulkeet (`<a>[37]</a>`, vanha PLoS Medicine). Lääketieteen kierros: `--sarja laake`. Toinen kierros (vaikeat syötteet): `--sarja laake2`; Frontiersin ja Springer Naturen kaavat syntyvät vasta sivun skriptistä, joten mittaa
  myös `--elava`lla. Kaavat tekstiksi `mathTeksti()` (MathML: PMC, PLOSin JATS-XML, Frontiers) ja `texTeksti()` (Springer Naturen TeX): indeksin sisältö
  ilman välilyöntejä (Latomon `~…~`), sisäkkäinen indeksi Unicodena, peräkkäiset samat indeksit pilkulla (`~a~~b~` olisi yliviivaus); tuntematon TeX
  jää koodiksi, ei arvata. Lohkokaavan numero on em-välin takana: md.js tekee siitä `p.kaava`n. **Luinin huomautus** (käyttäjän pyyntö: omat rajat
  tiedostava muoto) on hakasulkeissa suomeksi Luinin sanastolla (`[kaava]`, `[Kaava (3) on lähteessä kuvana.]`, `[Taulukko on lähteessä kuvana.]`):
  md.js:n `huomautus()` tunnistaa sen alkusanasta ja lähte-sanasta (`span.huom`, harmaa kursiivi kuten `[kuva]`), joten uusi huomautus käyttää
  samaa sanastoa. **Julkaisun tila** (takaisin vedetty, korjattu, päivitetty, esipainos) sivun ilmoituksesta etukenttään `tila:` ja `tila-lähde:`;
  md.js:n `tila()` tekee siitä yläotsakkeen kuten rahoitushuomautuksesta (`p.tila`, takaisin vedetyssä ruoste). Arvoja on vain nämä neljä. Taulukon solun pystyviiva suojataan ja rivinvaihto on välilyönti (`muunna()`:n `taulukonSolu`, `ojsSolu()`): muuten rivi hajoaa. Springer Nature ja PLOS näyttävät mainospaikkoja mutta elävät
  artikkelimaksuista, joten niillä ei ole `RAHOITUS`ta (käyttäjä ei ole ottanut kantaa).
  Lisäosa on Chrome Web Storessa listaamattomana (opas 7.5; linkki kuvakkeineen Latomossa): manifestin `description` enintään 132 merkkiä, ja kaupan
  zipistä poistetaan `browser_specific_settings`. Kun lisäosan `version` nousee ja muutos on yhdistetty, anna käyttäjälle heti
  pyytämättä molemmat zipit liitteenä (Firefoxin allekirjoitukseen ja Chrome Web Storeen, `manifest.json` juuressa), ei pakkausohjetta.
  Kun käyttäjä pyytää uutta versiota, tuo aina zipit; älä koskaan tarjoa muuta päivitysreittiä
  (paketoimattoman lataus, `git pull`), ellei käytäntöä vaihdeta (käyttäjän päätös). Firefoxiin Mozillan allekirjoittama XPI `luin/lisaa-lukimeen.xpi`
  (Latomon linkki; Mozillan kaupassa listaamaton): kun uusi versio allekirjoitetaan, korvaa tiedosto. Kaupan tietosuojaosoite on `luin/tietosuoja.html`: kun lisäosa alkaa
  lukea, säilyttää tai lähettää jotain uutta, päivitä sivu.
- `luin/pdf/pdf.js` (`LuinPdf`, Imuroi › PDF, `imuroiPdf()`; selvitys ja mittaukset tusina-radan `loki/luin-pdf-ulostus-*`): lukimen
  jäsentämä ja tavuttama teksti (`pdfAineisto()`: sama `tavutaArtikkeli()` kuin lukimessa; `merkitseAlkuteksti()` vaihtaa `art`-, `nyt`- ja
  `samaKirj`-muuttujat hetkeksi) latoutuu piilokehyksessä Paged.js:llä ja kirjoitetaan pdf-libillä mittaamalla merkit (`Range.getClientRects`).
  Ladataan vasta pyydettäessä, `?v=PDF_V`: nosta, kun pdf.js muuttuu. Kirjastot `luin/pdf/` versio nimessä (`LISENSSIT.md`). Asettelu ja
  PDF käyttävät samoja kirjasimia, tai mitat eivät täsmää: `literata-pdf-*.ttf` (täysi Literata staattisina instansseina; TTF, koska fontkit
  ei osajoukota woff2:ta) ja varakirjasin `luin-merkit.ttf` (DejaVu Sansin osajoukko Literatasta puuttuville merkeille, nimetty uudelleen
  Bitstream Veran lisenssin vuoksi, `DejaVu-LICENSE.txt`; välilyönti ja yhdysmerkki mukana). Paged.js:n ansat, joihin ratkaisu nojaa:
  `srcdoc` ei käy (`about:srcdoc` ei kelpaa URL:n pohjaksi, siksi `document.write`); sisarvalitsimet (`p + p`) muuttuvat matalan spesifisyyden
  attribuuttivalitsimiksi, joten lohkojen sisennys, välit, tasaus ja display jäädytetään ennen sivutusta (`JAADYTA`; ilman displayta
  tyyliattribuutillinen elementti on Paged.js:lle piilotettu ja sen sivunvaihto ohitetaan); sivua pidempi alaviite kaataa sivutuksen
  (alkaa alusta, loppuu kesken), joten yli `PITKA_VIITE` sivusta on lohkona kappaleensa perässä; kirjoitin tarkistaa, että jokainen
  `data-b`-lohko on sivuilla tasan kerran. Kirjoittimessa ligatuurin jälkimmäinen merkki saa leveydettömän laatikon (kuuluu sanaan),
  sanan mitattu leveys on merkkiväliä (Tc) ja sanaväli venytetty välilyönti (Tz), jotta tasattu rivi pysyy tekstinpoiminnassa koossa.
  PDF:ään tulevat merkinnöistä vain alleviivaukset ja vain valinnasta (käyttäjän linjaus: kirjaukset ja kirjanmerkit tekisivät jäljestä
  suttuisen; ei lisävipuja niille): `pdfAlleviivaukset()` käärii ne ennen tavutusta `span.pdf-al`:iin (`data-al`), ja kirjoittimen `koriste()`
  yhdistää saman alleviivauksen palat riviltään yhdeksi viivaksi. Testi `pdf-testi.js` (vertaa myös lukimen ja PDF:n lohkotyylit).
  Formaatti, tekstikoko ja mustavalko tulevat imurointiasetuksista (`pdfAineisto()`:n `muoto`, `koko`, `mustavalko`; pdf.js `sivuMitat()`):
  vaakamarginaali kasvaa, kun rivi ylittäisi `MITTA` (36 em); alaviite ja otsakkeet suhteessa leipätekstiin. **Mustavalko on todella
  mustavalko, ei harmaasävy** (käyttäjän päätös): `MV_CSS` tekee teemamuuttujista mustia, ja kirjoittimen `vari()` muuntaa jokaisen
  ei-valkoisen värin mustaksi. Älä palauta harmaita.
- **Imurointiasetukset** (käyttäjän pyyntö; ULOSTUS › Imuroi › Imurointiasetukset, `imuAsetHtml()`, `imuAsetus()`): kolmas porrastaso
  (`yla: 'imuroi'`; `avaaAli()` pitää koko ketjun avoimena). Osiot TEKSTITIEDOSTO (käyttäjän nimi: ei saa luulla liittyvän PDF:n tekstiin) ja PDF avautuvat ja supistuvat otsikostaan samassa laatikossa,
  auki enintään yksi (käyttäjän linjaus: kummankaan osion valintaa ei saa luulla molempia ohjaavaksi); supistettu osio pitää leveytensä.
  TEKSTITIEDOSTO: *Markdown* (oletus) / *Pelkkä teksti*, kumpikin kahtena rivinä tiedostopäätteineen (*(.md)*, *(.txt)* selitteenä eli haaleana ja pienempänä, `lk-selite`; käyttäjän päätös; pelkällä tekstillä Imuroin kohta on *.txt*), *Sisällytä merkinnät tiedostoon* (oletus pois); jakoviiva;
  PDF: *Sivukoko* (ei vierasperäistä *Formaatti*a, käyttäjän päätös) A4 (oletus) / *Sähköpapyros* (157,1 × 209,5 mm; A5 poistettu, käyttäjän päätös), *Tekstikoko* 8–12 pt (oletus 9,
  käyttäjän päätös), yksi kytkin *Muste ja valkoinen* (mustavalko, oletus pois) ja sen alla *Alleviivaukset* (oletus pois; käyttäjän päätökset).
  Laitteen asetuksia (`aset.imu*`, `aset.pdf*`).
  Oletusvalinnoilla .md on tavulleen pinon teksti. Pelkkä teksti syntyy lukimen tekstistä (`tekstiksi()`), ei Markdownista.
  Merkinnät tiedostoon ovat **CriticMarkupia** (alleviivaus `{==…==}`, kirjaus perään `{>>…<<}`, kirjanmerkki `{>>kirjanmerkki<<}`; sama
  kummassakin muodossa). Lisäsopimukset ovat takaisinluvun ehto, älä poista: `{===…===}` tekijän `==…==`:n päällä, `{>><<}` erottaa
  vierekkäiset kirjauksettomat, limittäinen kirjauksena `{>>Limittäinen alleviivaus: ”…”<<}`, palan reunan `=` suojataan (`\=`), paljas
  osoite `<…>`:ksi, kun merkki osuisi sen loppuun (GFM nielaisee `=`:n ja `}`:n osoitteeseen), koodissa merkit kirjaimellisina.
  Markdownissa kohta haetaan lähteestä (`merkinnatLahteeseen()`), ja md.js todentaa tuloksen koko tiedostona (lohkojen määrän pysyessä
  kaikki hylätyt kerralla): älä ohita todennusta. Mitä ei voi kirjoittaa, menee vaakaviivan jälkeiseen loppuosaan (`CM_LISATYT`, `CM_MUUT`,
  `CM_ORVOT`; vanhat `CM_LOPPU` ja *Luinin lisäämissä* luetaan yhä) eikä katoa. **Tekstin omat CriticMarkupin merkit** luetellaan loppuosan
  alkuun järjestysnumeroin `cmMerkit()`in luettelossa (`CM_OMAT`, `omatMerkit()`: vienti ja sama vienti omat merkit peitettyinä), ja
  vienti kokeilee takaisinluvun (`omatToimivat()`); jos merkit sekoittuvat tai koe ei anna samaa tekstiä, tilalle `CM_EI`. Siitä tuonti
  vaatii Latomossa valinnan (siirron `kaikki`: kaikki merkit merkintöinä tai kaikki pois; käyttäjän linjaus: valinta, joka muuttaa tekstiä,
  ei estoa). Kenoviivan jälkeinen merkki on `esc`: koodissa merkintä (kenoviiva on tekstiä), muualla suojattu tekstin merkki.
  **Takaisinluku** (`merkitystaTekstiksi()`, `tuoMerkitty()`; Latomon `tuontiMuoto`): merkitty tiedosto tulee aina **uutena tekstinä**
  merkintöineen tai ilman (käyttäjän päätös: ei yhdistetä olemassa oleviin merkintöihin) ja päättyy pinoon ilmoituksin kuten uusi
  laitos. Ohjeissa ei kannusteta muokkaamaan merkintöjä muissa ohjelmissa (käyttäjän linjaus), vaan niissä sanotaan, että merkinnät
  palaavat varmasti vain muokkaamattomasta tiedostosta ja .txt ilman muotoilua. .md ja .txt eroavat muotoilussa, merkintätapa on
  sama: älä yhtenäistä muotoja. Testit `imurointi-testi.js` ja `takaisinluku-testi.js`.
- `luin/kehitys/logo.js` tulostaa logon SVG:n, joka on kopioitu seitsemään sivuun (luin.html, Latomo, Latomon ohje,
  tietosuoja, palaute, tuetut sivustot, LUiN-opisto). Nimen tekstimuoto (aria-label, infolaatikko) on *LUiN.HTML*; tiedostonimet ja polut ovat `luin.html`.
  i:n piste on Lukimeen-salmiakki (`glis()`:n `ontto`): `kuvake.svg`:n mittasuhteet, kärki versaalien
  korkeudella, ja ulkoreunan koillissärmä jatkuu glissandoviivan yläreunaksi. Viiva on ruostetta N:n vinoviivaan asti ja kulkee N:n
  takaa (`vaijeri`; `'eteen'` toimii myös); N:n alta loppupisteeseen musteella. Loppupiste on
  täytetty koverakylkinen. HTML-rivin kirjaimet ovat keskellä yläpuolisia paksuja runkoja (`hlinja`; mitat `logo.js`:ssä).
- Luinin kuvake on Lukimeen-lisäosan salmiakki: `luin/kuvakkeet/` (välilehden SVG
  tumman teeman ruosteineen, 32 px Safarille, 180 px kotivalikkoon paperitaustalla), linkitetty samoihin
  sivuihin. Neliöt ovat salmiakkia. Linkin esikatselu (`og:image`, absoluuttinen osoite) on tumman teeman väreillä, koska
  viestimet ovat useimmiten tummia (käyttäjän päätös): kaikilla sivuilla, myös Latomossa, leveä LUiN.HTML-logo
  (`jako-logo-tumma-4.png`, 1200 × 630, niin kapea, että keskineliöksi rajattunakin näkyy kokonaan; salmiakkineliö on korttina
  liian korkea).
  Kun kuva muuttuu, vaihda tiedostonimi: viestimet pitävät vanhan osoitteen kuvan välimuistissa.
  Kaikki kuvakkeet, myös lisäosan, syntyvät `luin/kehitys/lisaosa-kuvakkeet.js`:stä; muuta ne yhdessä.
- `luin/palaute.html`: viesti kehittäjälle (nimi ja sähköposti vapaaehtoisia, vain viesti pakollinen) reitille
  `POST /api/palaute`. Worker toimittaa viestin kehittäjän postilaatikkoon tekstinä (salaisuus `PALAUTE_LAATIKKO`, ei repoon),
  joten se kantautuu Luinin pinoon Postihuilun tapaan. Linkit: Asetusten alin pieni *palaute* (`?mista=asetukset`; ei pinossa),
  infolaatikon loppusanojen *pyyntöä* (`?mista=tietoa`; loppusanat ja allekirjoitus käyttäjän) ja Latomon plussan takana *kerro* (`?mista=`). Testi `palaute-testi.js`.
- Latomon lisäosarivin pikku plussa avaa sivustotoiveiden kappaleen (käyttäjän sanamuoto),
  jossa on linkki tuettujen sivustojen listaan `luin/sivustot.html` (omana sivunaan uudessa välilehdessä, ei ponnahdusta,
  koska lista kasvaa). Kun leike.js saa uuden sovitteen, lisää sivusto sen listaan `#sivustot` koreineen (`data-aihe`, pääkori ensin,
  `yleiset` = kaikkiruokainen sivusto tai yleinen tietosanakirja; `data-laji`; `data-kieli`; sanasto sama kuin `LK_EHDOTUS`), jotta haku ja korisuodattimet
  (näkyvät linkkirivit, mukaan/pois, pois karsii pääkorin tai pääkielen; yhden sivuston kielet ja kieleltään monikieliset sivustot (ei `data-kieli`-arvoja; ei *monikielinen*-koria, käyttäjän päätös) *muut kielet*; rivit aihe, laji ja kieli
  ladattaessa supistettuina, nimi avaa, supistettuna näkyvät vain valitut korit, käyttäjän päätös, ei muistia); korit ovat aakkosjärjestyksessä, *muut kielet* viimeisenä (käyttäjän päätös, ei määrän mukaan) löytävät sen,
  paitsi jos sivusto näyttää mainoksia eikä siellä ole lahjoitusnappia (alla *Rahoitushuomautus*). **Supersalmiakki** (Luinin logo eli
  `luin/kuvakkeet/kuvake.svg` ruosteella, omassa vasemmassa sarakkeessaan; nimet ja kirjainotsikot alkavat samasta x:stä; selite erottuu listasta pienempänä, johdantoa himmeämpänä ja lohkona sisennettynä nimien kohdalle, käyttäjän päätös) vain Luinin sertifioimille eli käyttäjän itse siedettävästi läpikäymille: SEP, Wikipedia, marxists.org,
  Ensyklopedia Logos, Snellmanin kootut teokset (koko korpus pesty, `snellman-pesukone.js`) ja Perseus Digital Library. Älä lisää sitä kysymättä.
  Suodatuksessa kieli-rivin alla on pelkkä salmiakki (`button.salmiakki`, käyttäjän päätös; ei selitteeseen, joka on pelkkää tekstiä):
  rivinimien sarakkeessa listan salmiakkien koossa, toimii kuten kori (mukaan, pois, ennalleen; `tila.salmiakki`), myös otsikko-osumille.
  Lepotilassa se on haalea ruoste (`--ruoste-haalea`), mukaan täysi ruoste ja alleviivaus, pois harmaa ja yliviivaus (käyttäjän päätös).
  Valittuna sen oikealla korien sarakkeessa on rajaus (`.sm-rajaus`: hyvin himmeä versaalikursiivi, pois-tilassa yliviivattuna, lepotilassa
  piilossa; käyttäjän päätös), pelkkää CSS:ää napin `data-tila`sta.
  Rivinimet ovat versaalina (HAKU, AIHE, LAJI, KIELI; käyttäjän päätös). Rivinimien tekstit ja salmiakki on tasattu oikealle musteen mukaan, kulmat riippuvat tekstin jälkeen tasauksen ulkopuolella, ja korit
  alkavat kaikilla riveillä samasta x:stä (käyttäjän päätökset; testi mittaa kuvasta): kun muutat rivinimiä, kulmaa tai salmiakkia, aja testi.
  Mutrudollaria (mainosten varassa elävä sivusto, jolle voi silti lahjoittaa) ei näytetä selitteessä eikä listassa, koska yksikään sivusto ei kanna sitä;
  älä palauta selitettä ennen kuin merkittäviä sivustoja on. Listan selitteissä J. L. Runeberg on yksin mainittuna *Runeberg*,
  mutta Fredrikan rinnalla *J. L. Runeberg* ja *Fredrika Runeberg* (käyttäjän päätös), alkukirjaimet ja sukunimi
  `&nbsp;`-sidottuina; haun `norm()` lukee sidotun välilyönnin tavallisena.
- **Otsikkohaku** (käyttäjän päätös: tarkka verkko): sivustot-sivun hakukenttä etsii kolmesta kirjaimesta alkaen myös
  sovitesivustoilta kerätyistä otsikoista. Luettelot `luin/hakemisto/otsikot.txt`, `otsikot-gutenberg.txt`, `otsikot-pohjola.txt`
  (Projekt Runeberg ja Litteraturbanken) ja `otsikot-oikeus.txt` (Finlexin ennakkopäätökset) ovat tusina-radan
  `hakemisto/julkaise.js`:n tuotteita, eivät käsin muokattavia: aja se uudelleen, kun hakemisto pestään tai listan nimiä muutetaan
  (otsake on sivuston nimi täsmälleen kuten listassa). Ei Faded Pagea eikä PROPYLÄENiä. Sivu lataa ytimen vasta ensimmäisellä
  otsikkohaulla ja Gutenbergin, pohjoismaiset ja oikeuskäytännön sen jälkeen yksi kerrallaan (`LISAT`; haku toimii jo niitä odottaessa); `robots.txt` kieltää kansion.
  Merkinnän osoitteessa voi olla #-osa, jonka sovite lukee (Raamattu.uskonkirjat.netin kirjat ja ryhmät); nouto välittää sen leikkurille. Osumia voi olla
  kymmeniätuhansia: korien luvut lasketaan yhdellä läpikäynnillä (`laskeOtsikot()`) ja järjestys lokeroimalla, ei korikohtaisesti.
  Korit rajaavat osumia (merkinnän omat aihekorit ja kieli, muuten sivuston), ja korin luku on otsikkohaun aikana otsikko-osumien määrä.
  Osumat ovat sivustoittain (käyttäjän päätös): yksi rivi sivustoa kohden (nimi ja osumien määrä), napautus avaa ja sulkee. Haku-rivi
  (*otsikko*, *tekijä*, *asiasana*; käyttäjän päätös: kolme hakua, jotta tutkimus ei huku alkuteosten alle) toimii korien tavoin:
  mukaan = vain nämä kentät, pois = karsii merkinnän, jos hakusana osuu kenttään. Luettelossa on siksi asiasanataulukko ja
  muut otsikot (muoto julkaise.js:ssä).
  **Hakukieli** (käyttäjän päätös: perus-boolean, ei pystyviivaa; `jasennaHaku()`, sama sivustolistassa): välilyönti tai `AND`,
  `OR`, `NOT` ja sulut, operaattorit vain isoin kirjaimin; lainausmerkeissä kokonainen sana tai fraasi kuten lukimen haussa.
  `OR` sitoo tiukemmin kuin `AND` (`"paul" st OR saint` = paul AND (st OR saint)). Haku ilman operaattoreita ja lainausmerkkejä antaa
  tavulleen samat osumat kuin ennen hakukieltä; kun muutat jäsennintä, vertaa vanhaan.
- **Nouto** (`luin/nouto.js`, `LuinNouto`): otsikkohaun osuman *lukimeen* (`../luin.html#nouda=<osoite>`, uusi välilehti) tuo tekstin
  lukimeen ilman lisäosaa ja ilman Latomon näkymää (käyttäjän päätös): luin näyttää pinon ilmoituksin ja lataa Latomon näkymättömään
  kehykseen (`latomo.html#nouda=`), joka kertoo tuloksen `postMessage`lla `{ luinNouto: { ok, syy, u } }`; onnistunut tuodaan kuten
  `#tuo`, virheestä ilmoitus ja linkki sivulle. Suoraan avattu `latomo.html#nouda=` toimii näkyvänä. Latomo lataa nouto.js:n (`?v=` kuten
  md.js:n, vain Latomo), joka hakee sivun workerin reitiltä
  `POST /api/nouto` (osoite rungossa, ei URL:ssa: ei pyyntölokeihin; reittiä ei lokiteta), jäsentää sen DOMParserilla (sivun skriptit eivät
  aja Luinin alkuperässä) ja ajaa **saman `lisaosa/leike.js`:n** funktiona, jonka parametrit varjostavat `document`, `location`, `window`
  (`getSelection` null), `fetch` (välityksellä), `DOMParser` (HTML saa sivun osoitteen pohjaksi) ja `Readability` (`baseURI`/`documentURI`
  sivun osoitteeksi). Jos leike.js alkaa käyttää muuta sivuun sidottua (asettelu, `document.URL`, uusi globaali), lisää se varjoihin ja aja
  `nouto-vertailu.js` (lisäosan tapa vs. nouto samasta välimuistista; rivit eroavat 0). leike.js ladataan `no-cache`lla, ei `?v=`:llä.
  Tulos tekstikenttään ja `#sarja`an kuten latomoon.js:ssä, ja `vieLukimeen()` (sama kuin *Avaa lukimessa*).
  Worker välittää vain `luin/hakemisto/palvelimet.txt`:n palvelimille (julkaise.js:n tuote kuten otsikot; `www.` ja ilman ovat sama;
  uudelleenohjauksen kohdekin; ketjun evästeet seuraaville pyynnöille), vain tekstiä ja enintään 30 Mt. User-Agent on rehellinen
  (`LuinNouto`); **älä naamioi sitä selaimeksi**: torjuva sivusto jää noudon ulkopuolelle. `EI_NOUTOA` ja `EI_NOUTOA_OSOITE`
  (sivustot.html): skriptistä syntyvä teksti (Finlex) ja torjuvat sivustot ilman linkkiä. Linkki (käyttäjän päätös): pienet
  harvennetut versaalit ilman alleviivausta, ei nappia; hajurako on välilyönnin `word-spacing` (`.lk-vali`), ei marginaali, jotta
  rivittynyt linkki ei sisenny. Latomon *Verkkosivulta*-kenttä (`hae()`, käyttäjän pyyntö) käyttää samaa noutoa (`leikkaaSivu()`), mutta
  leike jää tekstikenttään eikä mene suoraan lukimeen; virheestä syy, linkki sivulle ja kehotus poimia lisäosalla. Testi `nouto-testi.js`.
  **Valintalaatikko** (käyttäjän päätös: aukeaa noudossa ja Verkkosivulta-kentässä kuten lisäosan ikkunassa; `luin/valinnat.js`,
  `LuinValinnat`, `?v=` kuten nouto.js:n): kun leike palauttaa `ps`-, `tv`- tai `lajit`-tuloksen, Latomo piirtää samat valitsimet kuin
  `ponnahdus.js` (logiikka on sen kopio: muuta yhdessä; muisti localStoragen `luin-valinnat`issa). Valinnat kulkevat nouto.js:lle
  (`leikkaa(u, { valinnat })`), joka asettaa leikkurin muuttujat kuten ikkuna ja pitää sivun ja leikkurin muistin (`SIVUT`,
  `__lukimeenMuisti`), joten muutos ei hae samaa uudelleen. Toisen sivuston sivut (`tv.haettavat`) haetaan välityspalvelimen kautta yksi
  kerrallaan (`HAETUT`). Lukimen kehyksessä Latomo kertoo `{ valinnat: true }` ja korkeutensa (`{ korkeus }`), luin näyttää kehyksen
  laatikkona (`.nouto-tausta`, `iframe.nouto-kehys`; kehystä ei siirretä toiseen elementtiin, koska se latautuisi uudelleen), *Lukimeen*
  vie, *älä!*, Esc ja ulkopuolinen napautus (niellään) peruvat (`{ peru: true }`); aikaraja ei koske valitsemista. Valinnaton leike
  menee suoraan kuten ennen. Testi `nouto-valinnat-testi.js`.
  Gutenbergin kirja haetaan PGLAF:n peilistä (`gutenberg.pglaf.org/cache/epub/<n>/`, nouto.js `peili()`; julkaise.js:n `PEILIT` vie sen
  palvelinlistaan), koska Gutenbergin ohje ohjaa automaattisen haun peileille; leikkurin lähteeksi jää kirjan sivu. Robottitarkistus
  (Anubis, Cloudflare, AWS WAF) tunnistetaan otsakkeista (worker, `challenge` 502) tai sivun omista merkeistä (nouto.js `TARKISTUKSET`;
  ei Cloudflaren `/cdn-cgi/challenge-platform/`ia, joka on tavallisillakin sivuilla), ja syy kerrotaan. Sitä ei kierretä.
- **Laji *kaunokirjallinen*** on pääkorina vain sivustoilla, joiden tekstit ovat enimmäkseen kaunokirjallisuutta (Standard Ebooks,
  Folger, Faded Page, Folktexts, Gutenberg-DE, TextGrid, Litteraturbanken, Avoin Kalevala, SKVR, Henrik Ibsens skrifter, Kalliope, Журнальный зал); kaikkiruokaisilla ja sekakirjastoilla
  (Gutenberg, Wikisource, Projekt Runeberg, Perseus …) se on toisena, jotta pois-valinta ei karsi niitä.
- **Korien nimet** (käyttäjän päätökset): *uskonto* (ei *perimmäisyys*), *Lääkäri & Juristi* (yksikkö ja isot alkukirjaimet, kieli poskessa; oikeus ja lääketiede;
  kielet ja kielitiede ovat *kirjallisuutta*), *yleiset* (kaikkiruokaiset sivustot ja yleiset tietosanakirjat, myös Wikipedia; ei
  *kaikkiruokainen*), *luonnontieteet* (ei *tiede*: luonnontieteet, matematiikka ja tekniikka; suomen laaja *tiede* kattaisi myös
  filosofian ja historian), *fennomania* (1800-luvun suomalaisen kansallisen herätyksen piiri, myös Runeberg ja Topelius; merkinnän
  tekijästä tai asiasanasta tusina-radan `hakemisto/korit.js`:ssä). Sivustolistassa fennomania on myös sivustoilla, joilla on piirin
  tekstejä (Gutenberg, Wikisource, Projekt Runeberg, Litteraturbanken; korin viimeisenä, joten se ei ole pääkori), koska Runebergilla
  ei ole omaa verkkoeditiota. Sivuston kori periytyy vain merkinnälle, jolla ei ole omia koreja; näiden sivustojen merkinnöillä on
  aina. *Kansanperinne* (kansanrunous, sadut, tarinat, mytologia ja folkloristiikka, aineisto ja tutkimus) leikkaa alojen poikki
  kuten fennomania, eikä kumpikaan estä kaikkiruokaisen sivuston pääkoria (`korit.js`:n `POIKKI`); merkinnälle lähteen aiheista myös
  LoC-luokan rinnalla, joten Gutenbergin mytologiahylly tulee mukaan (käyttäjän päätös: sekoittuminen ei haittaa). Sama sanasto `LK_EHDOTUS`ssa.
- Asetuskiekon SVG on luin.html:ssä kahdesti (`.ratas`-nappi pinossa, `#ratas-polku` lukijassa): pidä yhtenevinä.
- `android/luin/` (opas 7.6): Android-kääre *Luin.* (`fi.tusinasaa.luin`). WebView lataa
  `luin.html`:n verkosta; `luin.html` tietää sovelluksesta vain `window.LuinApp`in olemassaolon (`NAPIT_AINA`: sivunkäännön tavat saa
  sammuttaa kaikki, koska napit kääntävät aina), vaan silta `android/luin/src/main/assets/silta.js` kytkee
  sen (`window.LuinApp`). Silta nojaa tunnisteisiin `#lukija` (äänenvoimakkuusnapit ovat PageDown/PageUp vain sen näkyessä),
  `body`n taustaväriin, latomon `#md`:hen sekä siihen, että lataukset ovat `URL.createObjectURL`- ja `a.click()`-latauslinkkejä
  ja kopiointi `navigator.clipboard`ia: kun muutat niitä, aja `silta-testi.js`. **Kääreestä ei tehdä uutta versiota pyytämättä**
  (käyttäjän päätös): älä muuta `android/luin/`:ta (myös `silta.js` on APK:n sisällä), älä nosta `versionCode`a
  äläkä rakenna `luin/luin.apk`:ta, ellei käyttäjä pyydä. Korjaa sovelluksen ongelmat `luin.html`:ssä, jonka sovellus lataa verkosta. Allekirjoitusavain `android/luin/julkinen.jks` on repossa tarkoituksella kuten
  soittimessa; älä vaihda sitä, tai päivitys vaatii poiston ja pino katoaa.
  APK:n linkit (käyttäjän päätös: ei tyrkytetä): asetusten alimpana *palaute*-linkin vieressä vain Android-selaimessa (`#aset-apk`,
  ei sovelluksessa) ja toimintokortiston luku 13. Linkissä ei ole `download`-attribuuttia (Pages antaa APK-tyypin): silta sieppaa
  `a[download]`-linkit, ja `silta-testi.js` vaatii, ettei sivulle jää niitä.
- `docs/viitteet/`: viitetyylin varanto (Teologian tyyli 2021, APA 7 -turvaverkko, sinetöity lisälehti, joka avataan
  vain todelliseen tarpeeseen). Etusija ja ratkaistut kysymykset ovat sen `README.md`:ssä. Kun muutat viitteen
  kokoamista (`kokoaViite`) tai lähdeviittausten linkitystä, tarkista varanto ja aja `node docs/viitteet/vertaa-luin.js`.
- Hegel-repon `pdf_to_markdown.py` kirjoittaa etukentän, jonka Latomo lukee (opas 7.1): lähde eriteltynä (`journal`,
  `volume`, `issue`, `pages`), ei `source`-avainta, koska Latomo lukisi sen verkko-osoitteeksi. Pidä avaimet yhteensopivina.

### Käyttäjän linjaukset

- **Nimet pienellä keskellä virkettä** (opas 1.3): käyttäjälle näkyvässä suomenkielisessä tekstissä
  *luin*, *latomo*, *postihuilu*, *pino*, *laatikkolause*, *lukimeen-lisäosa*, *luin-linkki*. Iso alkukirjain vain virkkeen,
  otsikon, sivun nimen ja nappinimen alussa (*Luin.*, *Pinoon*, *Latomon ohje*), napin tai kentän nimen lainauksessa
  (`span.ui`: *Postihuilu*, *Arvo*, *Merkinnät*) ja englanninkielisessä tekstissä. Ei koske koodin kommentteja eikä kehittäjän opasta.
- **Perusmuoto on aina *luin*; sanaa *lukin* ei ole** (käyttäjän päätös): se ei ole taivutusten muunnelma vaan yksiselitteisesti
  väärin, myös koodin kommenteissa, testeissä ja keskustelussa (*mitä luin näyttää*, ei *mitä luin näyttää*). *Luin–lukimen* on
  säännönmukainen kuten *soitin–soittimen*: perusmuoto heikossa asteessa. Koukku `.claude/hooks/ei-vaaraa-perusmuotoa.py` hylkää
  sanan Bash-, Edit- ja Write-kutsuista (tämä tiedosto on poikkeus); älä ohita sitä.
- **Luin ei taivu käyttäjälle näkyvässä tekstissä** (opas 1.3): taivutetut muodot ovat (*lukimen pino*,
  *lukimessa*, *lukimeen*, *lukinta*), ei *luinin*, *luinissa*, *luiniin*. *Luinin* vain vahvasti koko organisaation laajuisesta
  entiteetistä (*Luinin sertifioima*, Latomon *Luinin ystäviä ovat…*), ja silloin aina isolla, erisnimenä. Raja (käyttäjän linjaus):
  luin-työkalu on toimija, joten sen itse tuottama on *lukimen* (etukentästä syntyvät Lähde, Tekijänoikeudet ja otsikkolohko: vienti
  *Merkinnät lukimen lisäämissä kohdissa*; sovitteen leikkaama teksti). *Luinin* on porukan käsityötä tai sivuston osaa: käyttäjän
  lukimessa luettavaksi kirjoittamat tekstit, *Luinin Latomo-osio*. Latomo on paikka Luinin sivustolla, ei toimija.
- **Pino ja kellarin veivihyllystö**: käyttöliittymässä lukulista on *Pino* ja luettujen
  näkymä *Kellarin veivihyllystö* (kaikilla Luinin sivuilla ja lisäosassa; k:lla). Nimi on aina kokonainen, ei pelkkä
  *veivihyllystö* (pituus on käyttäjän valinta: sana toistuu harvoin). *Veivi-* eikä *kampi-* (käyttäjän päätös): hyllystöä
  liikutetaan veivaamalla kampea, ja teko on lähempänä ymmärrystä kuin esine; merkki ja sen nimi *kampi* (`KAMPI`, *Kellarin kampi*
  alla) jäävät. Pino taipuu sisäpaikallissijoissa (*pinoon*, *pinossa*, *pinosta*,
  ei *pinolle*), samoin kellarin veivihyllystö (*kellarin veivihyllystöön*, *-ssä*, *-stä*). Koodin tunnisteet (`luin-lista`, `#lista`,
  `tila.arkisto`, reitti `#arkisto`) ovat vanhoja nimiä; älä nimeä niitä uudelleen. Uuteen käyttäjälle näkyvään tekstiin ei *lukulistaa*, *uumenta*, *hyllyä*,
  *pölyhyllyä* eikä *arkistohyllyä* (käyttäjän nimeämiä poikkeuksia ovat *kellarin veivihyllystö* ja porrasvalikon *HYLLYTYS*,
  *Hyllytä* ja *Oletko aivan hylly?*).
- **Kellarin veivihyllystö ja valinta**: luetuksi merkitty teksti jää `luin-lista`an lipulla
  `e.luettu` (aika), ja `#arkisto` vain suodattaa, joten mitään ei kopioida. Pinossa ei ole Postihuilua, ohjeita eikä
  Latomoa (käyttäjän rajaus; poikkeus nimikkeen valikon *Latomo*-kohta, alla); linkki kellarin veivihyllystöön on himmeänä ja vain, kun siellä on jotain.
- **Pinon alla** (`.pino-ala`): 1. *Soita postihuilua* laatikkonappina palstan laidassa, vain kun laatikkolause on annettu
  (hakee laatikon heti ja lähettää odottavat merkinnät), ja oikeassa laidassa kellarilinkki päällekkäisinä riveinä KELLARIN / VEIVIHYLLYSTÖ (`.kk-yla`, käyttäjän päätös; kellarin oma otsikko yhdellä rivillä), alarivin vasemmalla kampi yhden tekstirivin kokoisena kuten ö-mapin paluulinkissä (säde .894 em, rako .4 em; käyttäjän päätös: tekstin ja merkin koko kuin *pino*-linkissä, ei kahden rivin korkuista pyörylää; jatkeviiva linkin täytteenä, ei `::before`, koska murtopikselinen korkeus teki portaan): napin rivillä alareunat tasan, ja jos se ei mahdu, napin alla. **Alalaidan näkymälinkit** (kellarilinkki, ö-mappi, *pino*, ö-mapin paluu) ovat ilman paikallissijoja (käyttäjän päätös: *kellarin veivihyllystö*, *ö-mappi*, *pino*) ja .74rem, paitsi pinon kaksirivinen kellarilinkki .64rem (käyttäjän päätökset: kahtena rivinä .74rem on liian iso). Yhtenäinen ja yksinkertainen viivasto (käyttäjän päätös): kaikissa sama pieni väkänen (.3662 × .5859 em, ei omaa täytettyä kärkeä), viiva ja väkäsen viiva .0977 em, rivikorkeus 1.8 ja viiva linkkilaatikon alla, jotta väkänen mahtuu tekstin ja viivan väliin. Koko ei seuraa Soita postihuilua -nappia eikä palstan leveyttä, eikä kellarilinkkiä mitoiteta napin korkuiseksi (käyttäjän päätös); testit `omappi-testi.js` ja `postihuilu-testi.js`. Alleviivaus on taustapalkki ja `svg.veivi` sekä `svg.nuoli` palkin kulmissa 1 px:n laatikkoina, kaari ja kärki sisemmissä svg:issä: muuten ne ja viiva pyöristyvät eri laitepikseleihin (sauma, ontuva kärki); palkki päättyy kärkeen, 2. linkit. Soiton kuittaus ei valittele tyhjästä laatikosta: *Huilua soitettiin.*, ja vain
  todella kantautunut posti mainitaan (käyttäjän päätös; myös asetusten *Soita huilua!* ja `#l=`). Käsikirjastoon kantautunut
  mainitaan erikseen (`kantautui(n, kk)`), myös merkintäpaketin luokittelun sinne viemä; laatikossa ollut mutta kantautumaton teksti
  syineen vain painalluksesta, ei automaattisesta hausta (`eiKantautunut()`). Tekstiä ei kirjata nähdyksi ennen kuin se on pinossa
  (kaatunut lisäys jäisi pysyvästi tulematta). Testi `laatikko-kuittaus-testi.js`. **Postihuilu
  on poissa pinosta** (käyttäjän päätös: esitäyttämätön laatikko on epätyydyttävä ja paikka laatikkolauseelle liian näkyvä); lause annetaan
  asetuksissa tai `#l=`:llä. Linkkien mitat em:inä, joten kammet, renkaat ja nuolet seuraavat kokoa. Sanat
  *Luin.* ja *Poimi pinoon* ovat käyttäjän. Valinnan merkki on asetusten kytkimen salmiakki (ei ruutua: "ei Windows 95").
- **Ö-mappi** (käyttäjän nimi; `#omappi`; opas 2.4): taipuu *ö-mappiin*, *ö-mapissa*, *ö-mapista*. Kellarin veivihyllystön
  nimikkeen ja valittujen valikon HYLLYTYS-alavalikossa pinoon noston rinnalla *Laita ö-mappiin* (vahvistus *Laitetaanko mappiin ö?*,
  *Jöö* / *Öö ei*; käyttäjän sanat), sieltä *Poimi kellarin veivihyllystöön*. `e.omappi` (aika)
  lisätään, `e.luettu` jää; ö-mapin teksti ei näy pinossa eikä kellarissa. Linkki (`#om-linkki`, *ö-mappi*) on kellarin alalaidassa vain,
  kun siellä on jotain, ja kuin kellarilinkki (käyttäjän linjaus): kammen paikalla Ö on mappisulkimen rengas, jonka litteästä pohjasta
  alleviivaus jatkuu oikealle nuoleen. Alalaidan linkkien tekstit ovat ilman paikallissijoja (käyttäjän päätös): *kellarin veivihyllystö*,
  *ö-mappi*, *pino*. Viivan, väkäsen ja kammen paikat on mitattu viimeisen kirjaimen musteesta: kun teksti muuttuu, mittaa uudelleen.
  Rengas (käyttäjän linjaukset): viiva keskilinjoineen, ei pystyyn venynyt soikio; pohja litteä ja alleviivauksen paksuinen, kyljet
  paksuimmat hiukan keskikohdan alapuolella, ja niistä viiva kapenee portaattomasti laen raon reunaan hiusviivaksi (ei viistettä:
  klassisemman kirjasimen tuntu), ja piikkien kärjet limittyvät hiukan kaikissa ö-renkaissa, joten rengas on kiinni (`rako` -.4), ei paksua makkaraa. Kapenemisen eksponentti `kap` on 1 kaikissa koissa (ei skaalaudu renkaan mukana: suurennettuna se laihduttaisi yläkerran). Pohjan litteys vain sen verran, että alleviivaus jatkuu luontevasti; alakulmat pyöreät, ei kulmikasta leukaa
  (käyttäjän linjaus: rajattu muutos on aina kohti ö:mäisyyttä). Ö:n pisteet ovat renkaan pienoiskopioita (sama muoto, kapeneminen ja rako
  suhteessa, 6 % matalampia, viiva 1,7 × emon suhde näkyvyyden vuoksi; `orengas.js` laskee ne emosta), samaa tyyliä emo-ö:n kanssa.
  Yläkertaa ei laihduteta erikseen (käyttäjän linjaus: pienenä ja Sysinissä se häviäisi). Kaikkien renkaiden ja pisteiden kyljet ja laki ovat 1,2-kertaiset
  alkuperäiseen (`orengas.js`:n `PAKSU`, käyttäjän pyyntö). Iso Ö (käyttäjän valinta): laki 11,89 px perusviivan yläpuolella ja pohja viivalla 6,46 px sen alla
  (linkin koossa 10,24 px, mitattu viivan paikka rivikorkeudella 1.8), yhdysviiva renkaan keskellä, rako renkaasta tekstiin .27 em; kaikki mitat em:einä, koska
  selaimen suurennettu tekstikoko kasvattaa vain em-mittoja; testi mittaa tekstikoot ×1,3 ja ×1,8. Linkin rengas on otsikon renkaan
  suurennos (`orengas.js`:n `LAKI_L` ja `ALA_L`; aja `orengas.js` ja kopioi polku ja mitat luin.html:ään, kun muutat niitä). Väkänen on tekstin perässä,
  viimeinen kirjain `span.vika` ilman harvennusta, ja väkäsen musteen kärki palstan reunassa. Polut ja mitat tuottaa `luin/kehitys/orengas.js`; muuta parametreja siellä, älä polkuja käsin. Ö-mapin
  otsikko on *Mappi ö* (käyttäjän linjaus: osastolla eri kirjoitusmuoto kuin muualla), jossa ö on rengas ilman alleviivausta kirjaimena,
  luontevan kirjoituksen kokoisena (1,43 × versaali-O ja alakaaren sisäreuna .9 px perusviivan alla: isompi, mutta tunnistettavasti osa tekstiä), ei kammen kokoisena (`OTS_OMAPPI`; nimi `aria-label`issa). Kellarin veivihyllystössä ja ö-mapissa ei ole ylhäällä *Takaisin pinoon* -tekstiä eikä pinomerkkiä (käyttäjän päätös: logo riittää); ö-mapin vasemmassa alakulmassa paluu kellarin
  veivihyllystöön (`#ark-paluu`, `.paluu`): **käyttäjän design, älä muuta sitä kysymättä** (kerran jo korvattu ja palautettu): kellarilinkki
  peilattuna, nuoli vasemmalle ja kampi `scaleX(-1)` tekstin oikealla, .16 em Ö:n jälkeisen harvennuksen takana (käyttäjän pyyntö: tiivis hajurako; musteesta musteeseen .56 em); nuolen mitat em:einä. **Paluulinkki pinoon** (`.takaisin-linkki`, käyttäjän linjaus): kellarin veivihyllystön vasemmassa alakulmassa
  *pino* (`#ark-pinoon`): ensin pinomerkki, sitten teksti, ja koko matkan vasemmalle osoittava chevron-nuoli, viiva koko tekstin mittainen (O:n oikeaan musteeseen, mitattu sovite).
  Pinomerkki on ö-mappi-linkin Ö:n kokoinen (käyttäjän päätös: vetää vertoja Ö:lle): istuu viivalla kuten Ö-rengas (alimman kirjan pohja on viiva,
  merkki viivastossa), musteen laki Ö-renkaan musteen laen tasolla, nuolen kärki .5 em merkin vasemmalla (sakara ei osu merkkiin) ja teksti .4 em merkin jälkeen;
  mitat em:einä ja viiva taustapalkkina kuten ö-mapin linkissä, samalla rivillä ja korkeudella kuin ö-mappi-linkki (`.ala-linkit`). Testi `omappi-testi.js`.
- **Viivasto** (käyttäjän vaatimus: saumat kohdalleen): alalaidan linkkien (kellarilinkki, ö-mappi, *pino*, ö-mapin paluu) viiva,
  jatke, kaari, rengas tai pinomerkki ja nuolen kärki ovat yhdessä `svg.viivasto`ssa, jonka origo on viivan yläreunassa. Älä palauta niitä erillisiksi
  laatikoiksi (reunaviiva, `::before`/`::after`, erillinen svg): selain pyöristää laatikot laitepikseleihin eri tavalla kuin svg:n sisällön, ja
  saumat menivät 0,4–1,9 laitepikseliä ohi. Testeissä sisäkkäisen svg:n näkymän rajat `getScreenCTM`:llä (`getBoundingClientRect` on muste).
- **Kellarin kampi**: kellarilinkin ulkokaari kääntyy alhaalta suoraksi nuolen varreksi;
  kellarin otsikon perässä (`KAMPI`) sama kampi otsikon harmaalla ilman vartta, ja kaari jatkuu alhaalta kehää 70° oikealle
  ylös. Pinon otsikon perässä samalla idealla pinomerkki (`PINOM`). Molemmat hyvin pieninä (kampi 1,05 em, pinomerkki 1,15 em
  leveä), rako 1 em viimeisestä kirjaimesta, keskikohta samalla korkeudella perusviivasta kuin kellarilinkin kammen napa (testi mittaa).
  Navan renkaan pää on leikattu kammen suuntaisesti molemmissa kammissa (vaakasuora pää näyttää typerältä):
  rengas jatkuu 75°:een ja `clipPath` (`KAMPI_LEIKKAUS`, evenodd-lovi) leikkaa sen idän pisteen kautta.
  Nimikkeen valikkonappi on `button.jako` (latomo-testi ja ulkoklikkauksen poikkeus nojaavat siihen). Zip-vienti
  (`vieZip()`) jäsentää avaamattoman tekstin erilliseen dokumenttiin (`virtuaaliNyt()`) ja käyttää `merkinnatMd()`:tä: pidä
  tulos samana kuin tekstin oma vienti.
- **Pinomerkki** (käyttäjän päätös): paluu pinoon on kolmen kirjan pino
  kaikilla Luinin sivuilla, ei pirtti eikä kotimerkki. Sama polku monessa paikassa (etsi polulla); muuta ne yhdessä. Koko 40 px
  (musteen alareuna logon kärjen tasolla, vasen laita `--v-laita`), viiva `stroke-width: .9` eli 1,05 px. Koodin tunnisteet (`.koti`,
  `a.kotimerkki`) ovat vanhoja nimiä.
- **Pinomerkin paikka**: yläoikealla (alasivut: Latomo, ohjeet, palaute, tietosuoja) vaakapaikka on sama kaikkialla eli
  pinon asetuskiekon vasemmalla puolella, ja musteen alareuna on logon loppupisteen alakärjen tasolla (ei kiekon keskilinjalla).
  Navin yläpalkissa merkki on vasemmalla palkin keskilinjalla.
- **Logo on aina linkki pinoon**: luin.html:ssä `a.logo-linkki`, alasivuilla `a.koti`. Kellarin veivihyllystössä ja ö-mapissa ei ole
  ylhäällä paluutekstiä eikä merkkiä (yllä); kellarista pinoon vie myös alalaidan *pino*.
- **Ei kaveriversiota** eikä sen mainostusta. Käyttöönotto (oma worker, repo, Dropbox) on myöhempi kysymys (opas 9).
- **Jakaminen on erittäin sivuosassa**: vain pinon nimikkeen pieni valikkonappi (kolme salmiakkia).
- **Suunnat** (käyttäjän ajattelutapa, ei ehdoton sääntö: *Hyllytä*, *Laita ö-mappiin*, *Nosta käsikirjastoon* ja *Irrota käsikirjastosta*
  ovat käyttäjän poikkeuksia): Luin on maailman ydin ja pino lähinnä sitä. Ydintä kohti liike on *poimimista* (verkosta lukimeen, kellarista pinoon,
  ö-mapista kellariin), siitä pois *viemistä* (merkinnät pinosta, pinosta käsikirjastoon). Uudet siirtonimet seuraavat tätä.
- **Porrasvalikko** (käyttäjän linjaus, `naytaPorras()`; nimikkeen ja valittujen valikko): pääkohdat *ULOSTUS*, *SISUSTUS* ja
  *HYLLYTYS* (käyttäjän nimet, versaalina; koodin avaimet `vienti`, `latomo`, `luin` ovat vanhoja nimiä), kukin avaa alavalikon; merkki on
  yksinkertainen natsanuoli (käyttäjän linjaus: ei koristeellista kärkeä). Pääkohdat ja ULOSTUKSEN ja SISUSTUKSEN kohdat ovat samat
  kaikissa näkymissä (pino, kellarin veivihyllystö, ö-mappi); vain HYLLYTYKSEN kohdat vaihtelevat näkymän mukaan (käyttäjän päätös). ULOSTUS:
  lähdeviite ylimpänä, *Kopioi lähdeviite*, *Kopioi linkki* tai *Linkitä tiedostoon*, *Imuroi* (alakategoria, käyttäjän nimet: *.md* ylempänä,
  sitten *.pdf* ja niiden alla alakategoria *Imurointiasetukset*; Imuroinnissa tiedostopäätteinä, asetuksissa kirjoitettuina (*Tekstitiedosto*, *PDF*); osa `yla`-kentällä, paluurivi vie yläosaan myös rinnakkain, viipymäavaus vain pääkohdille), *Vie merkinnät*
  (`vieMerkPinosta()`: laatikko otsikolla *Vie merkinnät tekstitiedostoon*, asetusten viennin valinnat `aset.vieAl` ym. ilman
  asetusten pitkää selitystä, tiedosto kuten tekstin oma vienti, `merkinnatTekstista()`), *Huiluta laatikkoon*. SISUSTUS: *Luokittele*, *Muuta metatietoja*, *Lado uusi laitos*. HYLLYTYS (`luinKohdat()`, sijainnin mukaan, käyttäjän nimet):
  pinossa *Hyllytä* (pino valuu kellariin itsestään, eikä nimi saa vihjata, että käyttäjän pitäisi siivota; vahvistus *Oletko aivan hylly?*,
  *Olen* / *En*, sama monelle tekstille) ja *Vie käsikirjastoon*; kellarin veivihyllystössä *Nosta käsikirjastoon*, *Poimi pinoon* ja *Laita ö-mappiin* (tässä järjestyksessä, käyttäjän päätös);
  käsikirjalle *Irrota käsikirjastosta*, *Poimi pinoon* ja *Laita ö-mappiin* (käyttäjän päätös; ULOSTUS ja SISUSTUS kuten muilla);
  ö-mapissa *Poimi kellarin veivihyllystöön* ja *Poimi käsikirjastoon*; sekavalinnalle *Siirrä käsikirjastoon* (`kkSana()`; käsikirjaston
  vahvistusnappi on sama kuin valikon kohta, kysymys *Viedäänkö/Nostetaanko/Poimitaanko/Siirretäänkö/Irrotetaanko*), käsikirjoja ja muita
  sekoittavalle ei käsikirjaston kohtaa (Luokittele hoitaa); *Anna pölyyntyä* / *Puhalla pölyt* (alla) vain pinossa;
  alimpana aina punainen *Poista* (ei *Poista ö-mapista* tms.). Valintojen tekstit isolla alkukirjaimella ja ilman
  loppupistettä. Alavalikko ei avaudu vasemmalle (käyttäjän
  päätös): pääkohtien oikealle samaan laatikkoon (`.rinn`, aukko väliviivassa avoimen kohdalla, hiirellä avaus viipymällä), kun se mahtuu
  napin oikeaan reunaan tasattujen pääkohtien oikealle, muuten pääkohtien tilalle ylärivin paluunuolella (`.sisak`); pääkohtien nuoli
  osoittaa aina oikealle laidassa. Tapa mitataan (`porrasTapa()`, alavalikolle aina enimmäisleveys 19,5 rem, jolla 1280 px:n ikkuna on
  vielä rinnakkain) eikä sitä päätellä laitteesta. Pääkohdat eivät saa liikkua:
  ankkuri (`popPaikka.reuna`) päätetään ensimmäisellä avauksella, piilotettu alavalikko antaa vain leveytensä, ja viipymäavaus odottaa
  hiiren todellista liikettä (`porrasLukko`). Kaikki on `#pop`issa, joten ulkoklikkaus ja mahtuminen ovat yhteiset. Testi `porras-testi.js`;
  muut testit avaavat pääkohdan `porras-apu.js`:n `avaaOsa()`lla.
- **Pöly** (*Anna pölyyntyä*, käänteinen *Puhalla pölyt*; käyttäjän nimet): nimike hyvin himmeänä (`e.merkLuettu`, `li.luettu-merk`,
  `--viiva`; vanhat nimet) kaikissa näkymissä, mutta pölyvalinnat vain pinossa (käyttäjän päätös: kellarin veivihyllystöstä ja ö-mapista ei pääse pölystä, ulos vain pinoon, jossa pölyttää tai puhaltaa vapaasti; ö-mappiin laitettu pölyyntyy aina, ja ö-mapista kellariin siirto ei pyyhi pölyä). Pöly säilyy siirroissa kellariin, ö-mappiin ja pinoon (`pinoonTuli()` ei poista sitä;
  käyttäjän päätös) ja lähtee vain puhaltamalla ja käsikirjastoon siirtyessä (myös merkintäpostin luokittelusta, `posti.js`
  `yhdistaLk()`, ja latauksessa jääneenä): käsikirjalla ei ole pölyä eikä pölykohtaa (käyttäjän päätös). Tusinan ja kellarin
  järjestykseen se ei vaikuta.
- **Pinon järjestys** (käyttäjän päätös, `pinoJarj()`): pölyiset pohjalla, muuten viimeksi koskettu ensin (`pinoAika()`:
  avaus tai pinoon tulo; Postihuilun kautta kantautuminen on samanarvoinen kuin avaus). Järjestys lasketaan, ei `lista`n
  järjestyksestä: testin kylvössä `added`/`pinoon`/`opened` ratkaisevat.
- **Linkitä tiedostoon** (`kysyTiedosto()`): linkittömällä tekstillä *Kopioi linkin* paikalla.
  Hyväksyy julkisen .md-osoitteen (Dropbox muunnetaan kuten Latomossa), jos leipäteksti on sama kuin pinossa
  (`leipaMuuttui()`, sama sääntö kuin tietojen säädössä), ja kirjoittaa sen etukentän `osoite:`-riviksi, jotta
  *Muuta metatietoja* säilyttää sen. Testi `linkki-testi.js`.
- **Laatikon ohi napautus vain sulkee sen** (käyttäjän päätös, koko Luin, `nielaise()`): auki olevan ponnahduksen
  tai infolaatikon vihjeen ulkopuolinen napautus ei laukaise linkkiä, nappia eikä sivunkääntöä. Uusi ohimenevä laatikko
  käyttää samaa document-tason kaappauskuuntelijaa. Vain `isTrusted`-napautus nielaistaan (ohjelman `a.click()` lataa
  tiedostot ponnahduksen ollessa auki). Testi `ulkoklikkaus-testi.js`.
- **Valikko mahtuu aina ruudulle** (käyttäjän päätös, koko Luin, `sijoitaPop()`): ruutua korkeampi ponnahdus saa ruudun
  korkeuden ja vierii (`.vierii` vain silloin, jottei napin vihje leikkaudu muualla), ja alareuna leikkaa napin tekstin
  (`puolikasNappi()`), koska mobiilin vierityspalkki näkyy vasta vieritettäessä. Leveys mitataan vasemmasta yläkulmasta (edellisen
  valikon paikassa oikeassa laidassa se puristui ja valikko kasvoi). Tekstikentän ollessa ponnahduksessa rajana on `visualViewport`
  (näppäimistö). Uusi ponnahdus kulkee `naytaPop()`n kautta, ja paikallaan kasvava sisältö kutsuu `sijoitaPop()`a. Ikkunan `resize`
  sijoittaa avoimen valikon uudelleen vain, kun se ei mahdu tai vierii (`sovitaPop()`), jottei se hypi osoitepalkin piiloutuessa.
  Testi `valikko-testi.js`.
- **Tiedot ja uusi laitos** (käyttäjän nimi, opas 7.1, `tuoPinosta()`): *Muuta metatietoja* lukitsee
  leipätekstin (merkinnät eivät saa voida irrota muualta kuin otsikkolohkosta); *Uusi laitos* antaa muokata ja kysyy
  tallennettaessa: toinen laitos merkintöineen, ilman merkintöjä vai korvaava. Merkinnät siirretään lohkot rinnastamalla
  (`kohdista()`), ei pelkällä katkelmahaulla (se osuu naapurikappaleeseen). Tietojen säätö päivittää otsikkolohkon rivin, joka on
  tekijä tai julkaisuaika sellaisenaan (`paivitaRivit()`), ja poistaa tyhjennetyn kentän rivin; muu leipäteksti pysyy lukittuna. **Pino pysyy pinona**: laitos näkyy vain tietorivin
  *2. laitos* -sanoina, ei kansioita, ryhmiä eikä erikoisvärejä (käyttäjän päätös). Testi `laitos-testi.js`. Lukutietoja ei lisätä viitteeseen pakolla (kytkin `aset.viiteLisa`, oletus pois).
- **Luokittelu ja kellarin järjestys** (opas 2.5):
  pino pysyy omassa järjestyksessään (yllä) eikä näytä luokittelua; järjestykset ja välikortit (`li.valiots`) vain kellarin veivihyllystössä.
  Nimikkeen kentät (`asiasanat`, `ajoitus`, `kasikirja`) ovat totuus ja etukentän `asiasanat:`/`ajoitus:` niiden peili: avaimeton
  tuonti ei pyyhi niitä (`lkMdsta(…, false)`), vain *Muuta metatietoja* ja korvaava laitos (`tosi`, etukenttä kirjoitetaan ennen
  Latomoon siirtoa). Käsikirjasto ei mene etukenttään. Ehdotukset eivät lisää mitään ilman napautusta, eikä luokittelemattomista
  muistuteta (käyttäjän päätös: ei pelillistä). **Käsikirja ei ole pinossa eikä ö-mapissa** (käyttäjän päätös): se on aina kellarin
  veivihyllystössä ylimpänä omana *Käsikirjasto*-välikorttinaan kaikissa järjestyksissä, tuonti ja Postihuilu eivät nosta sitä;
  valikossa *Vie/Nosta/Poimi/Siirrä käsikirjastoon*. HYLLYTYKSEN *Poimi pinoon* ja *Laita ö-mappiin* irrottavat sen ensin käsikirjastosta
  (`irrotaKk()`, `lkMuuttui()`), ja *Irrota käsikirjastosta* jättää sen kellarin veivihyllystöön: lukematon saa `e.luettu`-ajan kuten Hyllytä-kohdassa
  (myös ö-mappiin laitettu, jottei se palaa sieltä pinoon). Luokittelun kytkimestä pois otettu palaa sinne, minne `e.luettu` ja `e.omappi` sen vievät
  (lukematon pinoon). Sijainti aina `kellarissa()`/`pinossa()`/`omapissa()`-funktioilla, ei suoraan `e.luettu`sta. Sanat *asiasana*, *ajoitus*, *käsikirjasto*, *luokittele*, *järjestys* (ei *tagi*,
  *kategoria*, *hylly*). Testit `luokittelu-testi.js` ja `linkki-testi.js` (valikon järjestys). **Sanaston huolto**
  (*sanasto*-linkki nappien alla): nimeäminen koskee koko kokoelmaa, ja toiseksi sanaksi nimetty yhdistyy siihen; ei poistoa.
  **Välikortti on suodatin** (`button.vo`, `tila.kortti`): napautus näyttää vain sen ryhmän, toinen napautus tai
  *kaikki kortit* palauttaa kaikki. Valinta ja valittujen valikko käyttävät `nakyvat()`a, ei `naytettavat()`a. Kortti pysyy
  harmaana (kortiston jakaja ilman värejä); ruoste on vain *kaikki kortit* -napissa. **Järjestys-nappi** (käyttäjän päätös):
  lukimen laatikkonappi pienenä ja himmeänä (.74rem, 28 px, kehys `--viiva`, merkki ja teksti `--harmaa`: ei sivun kirkkain
  asia), vain lajittelunuoli ja voimassa oleva järjestys, ei nimitekstiä (nimi `aria-label`issa ja vihjeenä; pitkä järjestys
  rivittyy napin sisällä); *sanasto* ja *kaikki kortit* pieninä linkkeinä sen alla. Kellarissa ei ole hakua (käyttäjän päätös:
  ei istu veivihyllystöön; ei palauteta kysymättä). Asiasanaehdotusten `LK_EHDOTUS` on Luinin korisanasto (käyttäjän päätös:
  sama kuin sovitesivustojen koreissa, ei alakoreja, Wikipedia koriin *yleiset*); uudelle sovitteelle rivi sinne.
  **Signum** (`e.signum`, etukentän `signum:`, Luokittelessa ja Latomossa; merkintäpostin `lk.sg`, jota vanha paketti ilman avainta ei
  pyyhi): vapaa järjestysavain, luonnollinen järjestys, kortti on signumin ensimmäinen sana (kokoelma: `HEG-SEM 1`, `HEG-SEM 2`).
  **Kieli ja pituus** ovat tekstin ominaisuuksia (`e.kieli`, `e.sanat`, `e.kp`), jotka lasketaan tekstistä taustalla vasta näissä
  järjestyksissä (`kpTaydenna()`); luin.html:n `TX.kirjoita` vanhentaa ne, joten uusi tekstin kirjoitus kulkee sen kautta.
  **Käänteinen järjestys** (`aset.kellariKaant`): kortit ja tekstit toisin päin, kiinteät ryhmät (`JARJ_KIINTEA`) paikallaan ja
  kokoava kortti (`JARJ_LOPPUUN`) viimeisenä; uusi *Ilman …* -kortti lisätään sinne. **Aikajana** (`piirraKkJana()`) vain ajoituksen
  mukaan: vuosisadat aikajärjestyksessä (myös käänteisenä), jakso on välikortin suodatin. **Lähteen avainsanat** (leike.js
  `lahteenAvainsanat()`, etukentän `lähteen-avainsanat:`, ei `keywords:`, jonka md.js lukee asiasanoiksi) ovat vain ehdotuksia
  (`e.lahdeSanat`, sanastossa oleva painaa enemmän); niitä ei kirjoiteta asiasanoiksi. Testi `kellari-jarjestys-testi.js`.
- **Rahoitushuomautus** (käyttäjän päätös, opas 3.2 ja 7.5): sovitteiden sivustoja ei poisteta (Luin on myös
  itsenäisen käytön väline), mutta leike.js:n `RAHOITUS` kirjoittaa etukenttään `rahoitus:` ja md.js tekee tekstin alkuun
  hakasulkeisen yläotsakkeen. 1) Mainokset ilman lahjoitusnappia: sivusto piiloon tuettujen listasta, huomautus mainos-
  rahoituksesta. 2) Mainokset ja lahjoitus: ensin *Huom. huom.!*, sitten kehotus harkita lahjoitusta. 3) Lahjoitukset ilman
  mainoksia: vähemmän moralisoiva toteamus. Vain sovitesivustoille, ei yleiselle leikkeelle eikä Bloggerille. Uudelle
  sovitteelle tarkista sivuston mainokset ja lahjoitusmahdollisuus.
- **Lähde tekstin lopussa** (käyttäjän päätös: lähteen kunnioitus, ei vain etukentässä; opas 3.2, md.js `lahdeOsio()`):
  verkko-osoitteellisen `lähde:`n tekstin loppuun ennen Tekijänoikeuksia *Lähde*-osio sanoin (sivusto, `ylläpitäjä`, `polku`,
  haettu) ja osoitteena, myös `alkuteksti`. Ei pois kytkettävä. Lisää uudelle sovitteelle `yllapitaja` ja `polku`, kun sivu kertoo
  ne (Snellman). Snellmanin alkuteksti on vain huono OCR-pdf, joten siitä ei tehdä kielivalintaa eikä lomitusta.
- **Lisätieto** (käyttäjän hierarkia, opas 7.3): nimen jälkeinen rivi pinossa ja jakolinkin esikatselussa on
  `LuinMD.lisatieto()`: verkkojulkaisun sivusto (ei tekijä) › alaotsikko › kirjan osan teos › tekijä. Gutenbergin kaltainen
  kantajasivusto ei ole julkaisu. Pidä pino ja jakolinkki samassa funktiossa. Julkaisupäivä pinossa on avoin kysymys.
- **Jakolinkki** (opas 7.3): *Kopioi linkki* antaa oman workerin `luin` (`worker/luin/`, ei
  `tusinasaa-worker`: käyttäjän päätös) sivun `?t=&u=`, jotta esikatselussa näkyy tekstin nimi. Sivulla ei saa olla `og:url`ia, meta refreshiä eikä 302:ta: hakijat seuraisivat niitä
  `luin.html`:ään ja näyttäisivät taas *Luin.*. Julkaisu: `npx -y wrangler@3.114.17 deploy --config worker/luin/wrangler.toml`.
- **Ei sanaa *lukulaite*** käyttäjälle näkyvään tekstiin (käyttäjän päätös: Luin ei ole laite eikä e-lukijan
  kilpailija). Virallinen kuvaus on *internetin lukemisen tyyssija* (infolaatikko, käyttöohje, `og:description`, jakoworker).
  i-nappien kehys on hakasulkeet, ei salmiakki (pinon tietoa, Postihuilu, laatikkolause Luinissa ja Latomossa; salmiakit
  ovat täällä valintoja, luettelomerkkejä ja kunniamerkkejä). Lisäosan ponnahduksessa on samoin hakasulkeet, ja sen valintaruudut ovat asetusten kytkimen salmiakkeja.
- **Sysi, TCF-valkaisu ja sähköpapyrosointi** (`aset.kontrasti`, `SAHKOPAPERI`): vaaleassa
  kontrastikytkin (*TCF-valkaisu*) muuttaa **vain taustan** #fff:ksi ja musteen täysmustaksi, ei muita sävyjä (hidas
  sähköpaperitila toistaa harmaat, sotkuinen on vain tausta). Tummassa vastaava kytkin on *Sysi* (`aset.sysi`):
  tausta #000, tekstivärit himmeämpiä ja lämpimämpiä, viivat himmeämpiä kuin tummassa. Ei yötila eikä
  meripihkaa. Muste-kontrasti 10,5 on käyttäjän valitsema keskitie. Sivuvärit ovat musteesta kauempana kuin tummassa
  (muuten lomitetun käännöksen kielet eivät erotu); älä kavenna eroja. Ei oranssiin eikä punaiseen. Arvot CSS:n kommentissa. TCF-vihje (käyttäjän sanat): **vain hiirellä**
  viipymästä (1 s), ja hiiren lähtö kytkimeltä sulkee heti; kosketusnäytöllä ei vihjettä lainkaan (liikaa häiriötä). *Sähköpapyrosoi asetukset*
  on **kertanappi, ei kytkin** eikä muista mitään: kun asetukset ovat taulun mukaiset, samassa paikassa on *Oletusasetukset*
  (`laitteenOletus()`, vain taulun avaimet). Ohut suorakaidenappi, otsikkoa pienempi ja `--huomio`n värinen; painallus tanssittaa **vain napin
  alaa kehineen**: pelkkä musta (`mustin`, ei Sysi) ja TCF vuorotellen, ei tavallisten teemojen välisävyjä, 0,7 s vaihe;
  neljännessä jää lopputilan oikea väri (papyrosointi: musta, TCF, musta, TCF lähtöteemasta riippumatta), asetukset
  vaihtuvat siinä ja kuittaus jää `PAPYRUS_MS` (2,2 s). Tanssin mustassa teksti ja kehä ovat poikkeuksellisesti #fff. Tämä on käyttäjän tilaama tarkoituksellinen poikkeus
  animaatiokiellosta (sähköpaperin virkistysvitsi); ei koko näytön valoshowta. Taulun sisältö on käyttäjän
  (vaalea, TCF, sivunkääntö, reuna ja nuolinapit, ei pyyhkäisyä, laitteen painikkeet). Testi `sahkopaperi-testi.js`.
- **Sysin** (`aset.sysin`, Sysin oikealla): yölukutila,
  jota käyttäjä pitää hämäryyden ylärajana (muste 5,0: **ei himmeämmäksi kysymättä**). Sivuvärien Y-suhde musteeseen kuten Sysissä
  (erottuvuus), ruoste poikkeuksena .42, ettei näytä harmaalta. Arvot CSS:n kommentissa. CLARVS sulkee
  Sysin (ja Sysinin) pois. **Sysin on Sysin alakytkin**: vielä pienempi, näkyvissä vain Sysin ollessa valittuna
  (paikka varataan `visibility`llä, ei hyppelyä). **Sysinin ollessa päällä Sysin napautus antaa tavallisen Sysin**
  (Sysin pois), ei sammuta kumpaakin (käyttäjän päätös). Papyrosointinappi on Sysinissäkin tavallinen.
- **Teeman alakytkimet** (`aset.kontrasti` = TCF, `aset.sysi` = Sysi, `aset.sysin`): **Vaalean tai Tumman napautus antaa
  aina perusteeman** ja sammuttaa kaikki kolme (käyttäjän päätös), paitsi CLARVSin alla, jossa muisti säilyy. **Toisen teeman alakytkimet eivät
  näy lainkaan** (`.piilossa`, paikka varattuna): vaaleassa ei Sysiä eikä Sysiniä, tummassa ei TCF:ää. CLARVS on molempien yhteinen
  ja pitää kutinsa teemaa vaihdettaessa; se **peittää** TCF:n ja Sysin muistia pyyhkimättä, joten sen sammutus palauttaa edellisen
  (esim. Sysinin). **CLARVSin ollessa päällä mikään alakytkin ei näy** (paikka varattuna).
- **CLĀRVS · ET · DISTĪNCTVS** (käyttäjän nimi, makronit tarkoituksella anakronistisesti; Literatassa
  ei ole valmiita Ā- ja Ī-merkkejä, joten ne ovat yhdistyvällä makronilla U+0304, `aset.clarus`; kursiivissa harvennus irrottaa makronin kirjaimestaan, joten Ā ja Ī ovat `span.mk`-laatikoissa, joiden harvennus on marginaalina `--ls`): korkea kontrasti samana valintana
  kummassakin teemassa (valkoinen/musta). Välisävyjä enintään kaksi: yksi harmaa ja ruoste (okra = muste, valo = paperi,
  valitsemattomilla ei himmennystä); älä lisää kolmatta. Sulkee Sysin/TCF:n pois. **Teeman ruudukko, kiinteät paikat, ei hyppelyä**
  (`.teema-ruudukko`): Vaalea ja alla TCF, Tumma ja alla Sysi (Tumma TCF:n oikealla), alimmalla rivillä harvennettu CLARVS,
  vaaleassa vasemmassa laidassa ja tummassa Tumman kohdalla (ahtaalla harvennus tiivistyy, `sijoitaClarus()`).
  Harvennus on kummassakin teemassa sama: vaaleassa viimeisen kirjaimen oikea reuna on tasan Tumma-sanan oikeassa reunassa.
  Alakytkimet Sivunkäännön lisäkytkimiä pienempinä (asiantuntijan valintoja). Himmeys:
  valitsematon CLARVS (.6) > oman teeman valitsematon alakytkin (`.ala`, .42). Nimi Descartesin nimiösivun tapaan (V eikä U), interpunkti väleineen
  (ilman välejä ahdas). Hiirellä viipymästä vihje *kirkkaasti erottuva*
  (käyttäjän sanat, `#cd-vihje`), muuten kuten TCF-vihje (`VIHJEET`).
- **Viitenumerot näkyvät aina**; niitä ei saa asetuksista pois.
- **Sivunkäännön tavat** (opas 4): *Reunanapautus*, *Pyyhkäisy*, *Nuolinapit* (`sivunapit`) ja pahnan pohjimmaisena
  *Laitteen painikkeet* (`sivuLaite`; näppäimistö, sivunkääntönäppäimet, äänenvoimakkuus; pois ollessaan
  näppäimet eivät käännä, äänenvoimakkuutta ei estetä). Pakollinen viimeinen tapa vain kolmesta ensimmäisestä (`PAKKOTAVAT`), koska
  selaimessa ei tiedetä, onko laitteessa painikkeita; Android-sovelluksessa myös laitteen painikkeet kelpaavat. Lista on tiiviimpi
  (25 px, .76rem) kuin muut nipukat, jottei neljä riviä veny.
- **Kohdat osanvaihdoista** (opas 3.2, md.js `RE_VALI`): otsikottoman jakson `–––`/`* * *`/`---`/⁂
  tekevät kohdat (i), (ii) … (`res.kohdat`, `vali`), eivät otsikoita. Kohta on vaihdon jälkeinen lohko, ei merkki. Sisälmyksessä
  ne ovat alkusanoineen (`sisalmysKohdat()`, `alkusanat()`; testi `sisalmys-vali-testi.js`): tekstin oma
  sisällysluettelo ja `toc` eivät muutu.
- **Kohdat yläindekseistä** (opas 3.2): etukentän `kohdat: yläindeksit` (Perseus-sovite) tekee
  yläindeksinumeroista aikajanan kohtia ja vedon pysäkkejä (`res.kohdat`, `nyt.kohdat`), **ei otsikoita eikä `toc`-rivejä**:
  `toc`in varassa ovat Sisälmys, merkintöjen osiot ja paikannin. Perseuksessa book on luku ja section kohta; kirjaimellisen
  kohdan numero-osa on osio (Valtio: Stephanus-sivu 327, kohta 327a). Ciceron luvut (caput) eivät
  ole tasoa: viitenumeron tasot luetaan teoksen `refsDecl`istä.
  Kohtanumero on `sup.kohta` ja harmaa (`--harmaa`; käyttäjän päätös; okra on merkintöjen, ruoste napautettavan).
  Numeron perässä oleva välilyönti on näkymässä kapea sitova välilyönti (U+202F, `sup.kohta.sidottu`), koska tasaus venytti
  tavallisen sanaväliksi ja kappale näytti alkavan sisennettynä. Vaihto tehdään `piirraTeksti2()`ssa vasta `nyt.txt`:n luvun
  jälkeen: `nyt.txt`:ssä väli pysyy tavallisena, muuten merkintöjen katkelmat eivät enää täsmää ja merkinnät irtoavat.
  Kohdan numerolla alkava kappale on leipätekstiä eikä otsikkolohkon tietorivi, vaikka se olisi lyhyt ja välimerkitön (jae).
- **Kielet** (`aset.lomitus`, opas 3.2): lomitetussa käännöksessä molemmat, alkuteksti tai käännös
  pelkällä CSS-luokalla; piilotettu kieli pysyy DOMissa (kohdat, merkinnät ja aikajana eivät muutu). Älä poista piilotettua tekstiä
  DOMista äläkä jäsennä tekstiä tilan mukaan uudelleen. `asettele()`:n `art.className` pyyhkii luokan, siksi `lomitusLuokat()`.
  **Valinta on yhtä kieltä** (käyttäjän päätös: käännös ei kulje alkutekstin kanssa sanasta sanaan, joten kielirajan ylittävä merkintä
  ei tarkoita mitään): `valintaPaloiksi()` rajaa palat `yhteenKieleen()` ankkurin eli valinnan alkupään kieleen (`valinnanKieli()`;
  yksikielisessä tilassa näkyvä kieli; otsikot ja käännöksettömät kappaleet ovat yhteisiä), ja kokonaan piilossa olevat palat jäävät pois.
  Siksi luonnos, alleviivaus ja valikon toiminnot ovat samaa kieltä, ja merkintä näkyy samoissa merkeissä kaikissa tiloissa. Toisen kielen
  alleviivaukset eivät ole törmäyksen esteitä (`alValit()`). Selaimen maalauksessa korostus on selaimen oma (Molemmat: molemmat kielet),
  eikä sitä taivuteta. Vanhoja kielirajan ylittäviä merkintöjä ei korjata; kahvan veto rajaa ne kiinteän pään kieleen.
  Valikon kopio, lausekäännös ja sanaselitys käyttävät vain näkyvää tekstiä (`nakyvatPalat()`, käyttäjän päätös), ja Ctrl+C:n teksti
  on selaimen `getSelection().toString()` (ohittaa `display: none` -tekstin). Testit `lomitus-merkinta-testi.js` ja `lomitus-kopio-testi.js`.
  *Molemmat* on rinnakkain (`div.pari`, opas 3.2) aina, kun kaksi vähintään `RINN_MIN` em:n palstaa mahtuvat, myös sivutettuna ja
  kosketusnäytöllä (mahdollisimman usein, palstat saavat kaventua). Alkuteksti kelluu, pari on `flow-root`,
  ei reunushuomioita; sivutettuna `parienAlut()` pitää parin puolet samalla sivulla.
  Sivutettuna lomitetun käännöksen luku alkaa aina uudelta sivulta kuten pääluku (käyttäjän päätös; Valtion kirjat):
  kun ylin otsikkotaso on osio (`h3`), `lomitetunLuvut()` antaa otsikoille `sivulle`-luokan kerralla ennen mittausta
  (`alalukujenAlut()`). Älä palauta siirtoja otsikko kerrallaan: jokainen asettelee koko palstoituksen. Kapealla ruudulla
  pari on `display: contents` eikä sillä ole laatikoita (`getClientRects()` tyhjä).
  Rinnakkain käännös on `--sitaatti`-värinen vain, kun alkuteksti ja käännös ovat samaa kirjaimistoa (`paaKirjaimisto()`,
  `samaKirj`, luokka `sama-kirjaimisto` `lomitusLuokat()`issa); eri kirjaimistolla (kreikka–englanti) palstat ovat neutraalit
  (käyttäjän päätös). Testi `lomitus-testi.js`.
- **Värit eivät ole soittimen**: ruskea, okra, ruoste, paperi ja muste, kuusi väriä teemaa kohti. Sähköpaperi: ei varjoja,
  ei läpikuultavuutta, ei animaatioita. **Ruoste = napautettava.** Tarkoituksellinen poikkeus: lähdeviittauslinkki
  `a.lahde` on `--harmaa` ja sillä on `--viiva`-alleviivaus.
- **Latomon `--harmaa` poikkeaa tarkoituksella** muista Luinin sivuista (Latomon tekstistä suuri osa on pientä harmaata,
  joka näyttäisi ruskealta ruskealla). luin.html ja Latomon ohje pitävät omat arvonsa; älä yhtenäistä kysymättä.
- **"Vinoneliöestetiikkaa, ei palluraestetiikkaa."** Koverakylkiset salmiakit, antiikva (Literata, `luin/fontit/`, OFL),
  klassinen tyyli. Kirjasinvalintaa ei ole: groteski palaa vain, jos koko ohjelman ulkoasu sovitetaan siihen.
  Tarkoituksellinen poikkeus: sanaselityksen merkin (`IK_SANASTO`) linssi on pyöreä.
  Ohjelman kuoressa ei ole kreikkaa (käyttäjän päätös; marginaali on *mikro, meso, makro*), paitsi sanaselityksessä
  (käyttäjän päätös: lingua francat vuodelta 0 ja 2026): merkkien lambda ja linssi-epsilon sekä otsikot ΛΟΓΟΣ ja ΕΤΥΜΟΝ.
  Kreikka tulee erillisistä osajoukoista `literata-kreikka*.woff2` (U+0370–03FF) ja
  `literata-kreikka-laaja*.woff2` (polytoninen U+1F00–1FFF), koska päätiedostoissa ei ole kreikkaa. Samoin latinan laajennus
  (`literata-latina*`) ja kyrillinen (`literata-kyrilli*`) Literata-perheen unicode-range-sääntöinä. IPA:n merkit, joita Literatassa
  ei ole, ovat Charis SIL:n osajoukko **omana perheenään `LuinIPA`** heti Literatan jälkeen `--antiikva`ssa, ei Literata-perheen sääntö:
  selain piirtää rypään (n̩, d̪) yhdellä kirjasimella, ja perheen säännön unicode-rangeen olisi pitänyt ottaa perusmerkit, jolloin
  tiedosto latautuisi jokaiselle sivulle. OFL:n varattu nimi ei saa jäädä (siksi *Luin IPA*). Säännöt, tiedostot ja nimeäminen:
  `luin/kehitys/kirjasimet.py`; kun muutat niitä, kopioi säännöt kaikille sivuille, joilla on kreikan säännöt.
  **Kirjasimet ennen ensimmäistä asettelua** (`avaa()`, `fonttiLataukset()`): avaus lataa tekstin merkkien tarvitsemat kirjasimet
  (Literata ja kursiivi osajoukkoineen, `LuinIPA` vain merkeille, joita Literatassa ei ole: `LITERATAN_DIAKRIITIT` on woff2-tiedostojen
  merkistö) enintään `FONTTI_MS` (400 ms), muuten raskas teksti asettui kahdesti. `loadingdone` ei asettele uudelleen asettelua ennen
  ladatulla kirjasimella (`ladattuEnnen`). Kun lisäät kirjasimen tai osajoukon, päivitä `fonttiLataukset()`.
- **Suljettu lukuympäristö ilman häiriötekijöitä**: verkkolinkit ovat oletuksena pois (`aset.verkkolinkit`), myös
  kirjallisuusluettelon DOI-linkit. Kuvat näkyvät linkkeinä, koska lukija ei hae mitään kolmannelta osapuolelta.
- **Sanat ovat käyttäjän**: *kirjaus* (alleviivaukseen liitetty muistiinpano; käyttöliittymässä aina tämä sana),
  *Sisälmys* eikä *Sisällys* tai *sisällysluettelo* (ensisijainen nimi navissa, tekstin alun otsikossa ja ohjeiden otsikoissa; asetuksissa *Sisällysluettelo*, koska *Sisälmys* ei toimi yksin ilman kontekstia; ohjeiden juoksevassa tekstissä *sisällysluettelo* käy vaihteluna, ja vieraan sivuston sisällysluettelo on sisällysluettelo). Peruutusnappi on *älä!* (pienellä, huutomerkillä, kursiivi,
  `--harmaa`), ei *Ei*; poikkeuksina käyttäjän leikilliset parit *Olen* / *En* (Hyllytä) ja *Jöö* / *Öö ei* (Laita ö-mappiin). Latomon tyhjennyksen vahvistus on pelkkä *Oletko aivan varma?* ilman lainausmerkkejä ja sanojan
  nimeä (ei sitaattivitsejä; älä palauta). Latomon pääpainike on *Avaa lukimessa*.
- **iA Writer -pohjasta (`luin/ia-writer/`) on luovuttu**, koska se ei toimi käyttäjän iA Writerissä: älä tarjoa
  sitä ratkaisuksi äläkä kehitä sitä. Tavoite on vain, että sama md näyttää iA Writerin oletusesikatselussa
  järkevältä. Latomon ohje ei mainosta iA Writeria eikä neuvo sen käyttöä; se mainitaan vain, kun se vastaa
  kysymykseen *miksi juuri näin*.
- **Ensikäytön oletukset** (käyttäjän päätös): aikajanalla kosketusnäytöllä luvut ja osiot, hiirellä kaikki tasot (`aset.janaTasot`, tasot erillisiä kytkimiä); kosketusnäytöllä ja sähköpaperilla sivunkääntö ja kaikki sen tavat (myös painikkeet) päällä, hiirellä vieritys (`sivutusOletus()`). Sähköpaperin tunnistusta ei ole todennettu oikealla laitteella.
- **Mikro-marginaali on myös pidempi rivi** (`MITTA`, `mitta()`, CSS `--mitta`): 40 em, Meso ja Makro 33 em. Siksi Marginaali-rivi näkyy aina. Vierityksen reunushuomiot ratkaistaan 33 em:llä, ja Mikro pitenee niiden kanssa vain jäljelle jäävään tilaan. Uusi mittaa käyttävä laskelma käyttää `mitta()`a tai `asettele()`n `mi`:tä, ei kiinteää 33:a.
- **Kirjasinkoon oletus kosketusnäytöllä riippuu ruudusta** (`oletusKoko()`): kunnes käyttäjä säätää kokoa (`aset.kokoKasin`), `aset.koko` lasketaan joka latauksella. Uusi koon muuttaja asettaa `kokoKasin = 1`. Käyttöliittymän (palkit, napit) koko on laitteen tiheyden asia, ei tämän.
- Uusi oletus koskee vain ensikäyttöä. Tallennettuja asetuksia muutetaan vain kerran, `aset.av`-numeron avulla. Tallennetut asetukset ohittavat OLETUKSEN, joten päätetty oletus ei näy vanhalla käyttäjällä ilman `av`-siirtoa. Muuttaessasi oletusta nosta `av` ja siirrä.

### Markdown-konventiot (opas 3)

- **`##` luku, `###` osio, `####` kohta** (käyttäjän päätös): kirjoittajan merkitsemät tasot ovat merkitseviä, eikä md.js ohita
  niitä pituuden perusteella. **Kun Luin luo rakenteen itse** eikä tekstissä ole vielä otsikoita (Latomon luurangotus, `luuranko()`,
  opas 7.1), tasot valitaan pituudesta (käyttäjän suuntaviivat, `OMA_*`): yksi taso on osio, ellei jaksoissa ole hyvin paljon tekstiä;
  kahdesta tasosta lyhyet ylimmät jaksot ovat osio ja kohta, pitkien lukujen kohtalaiset alajaksot osioita ja lyhyet kohtia; kolme
  tasoa on luku, osio ja kohta. Luinin omat tekstit kirjoitetaan valmiiksi oikealle tasolle: lyhytjaksoinen pikaohje `###`-otsikoin.

- **Käyttäjän omat konventiot menevät yleisen Markdownin edelle**: otsikkolohko (`#`, kursiivi alaotsikko, tietorivit
  `<br>`:llä), `luku-2-1`-tunnisteet, versaalikursiivi (`.caps`), alaviitteet sivuhuomioiksi,
  kirjallisuusluettelo `p.bib`:ksi. Lainausmerkkejä ei muuteta. Muuten noudatetaan iA Writerin protokollaa;
  Pandocin `^[…]` toimii yhä.
- **Versaalikursiivi** (`.caps`, käyttäjän päätös): lukujen (`h2`) alla numeroimaton osio on versaali ja numeroitu kevyt kursiivi;
  tekstissä ilman lukuja päinvastoin: numeroidut osiot ovat tekstin luvut (ohje), numeroimattomat proosan väliotsikoita (essee).
  Kirjallisuus, Lähde ja Tekijänoikeudet eivät ole lukuja (yksi loppuotsikko ei saa kääntää tyyliä). Artikkeli (`laske`) on teksti
  ilman lukuja. Kirjoittajan vipu on numero; käsin kirjoitettua versaalia ei tarvita. Testi `md-testi.js` (*versaali:*).
- Linkin kohde kulkee `sallittuHref()`n läpi (verkko- ja postiosoite, suhteellinen, #): `javascript:`, `data:` ym. ovat pelkkää
  linkkitekstiä myös viitelinkin määritelmästä.
- Lähdeviittaus- ja lyhennelinkit (opas 3.4) syntyvät md.js:n omasta päättelystä (`viittaukset()`) **vain varmalla
  yhteydellä**. Ei BibTeX:ää, Pandocia tms. (käyttäjän päätös). Lyhenteille ei tehdä merkintöjä tiedostoon. Linkit
  ovat vain alaviitteissä, eikä selitysosiosta linkitetä edelleen (minimalismi). Poikkeus leipätekstissä:
  sulkujen tekijä–vuosi ja kertova *Kahn (1979)* linkittyvät, kun luettelossa on niille tasan yksi kohta (SEP; käyttäjän
  päätös: sulut eivät ole alaviitteitä, linkkejä saa olla kuin tavallisessa lukulaitteessa,
  tappion riski hyvin pieni; `linkitaHaka()`, opas 3.4). Kun muutat viittauksia tai luettelon tunnistusta, aja
  `sep-pesukone.js`: väärä kohde ja rikki pitää olla 0.
- **Numeroviittaukset** (Vancouver, IEEE; opas 3.4, md.js *Numeroviittaukset*): vain kun tekstissä on tasan yksi numeroitu
  kirjallisuusluettelo 1…N. Leikkeen numerolinkki kirjallisuusankkuriin (`#bib.bib12`, `#reference-12`, `#CR12`) vie kohtaan, kun kaikki
  sellaiset linkit osuvat luetteloon; leipätekstin hakasulut `[3, 7–9]` vain koko tekstin tunnisteella (järjestys, kattavuus, toisto).
  Kaarisulkuja `(1)` ja yläindeksejä ei linkitetä tarkoituksella (luettelonumerot, potenssit `kg/m^2^`, laitokset `Smith^1^`).
  Kirjallisuus-, kuva- ja taulukkoankkuri ei ohjaudu luvun otsikkoon. Ansat ovat `md-testi.js`:ssä: niiden pitää jäädä ilman linkkiä.
- **Saate** (käyttäjän pyyntö; md.js, CSS `details.saate`): otsikkolohkoa heti seuraava `> [!huomautus]- Otsikko` (Obsidianin
  avautuva lainaus, `+` auki) ladotaan otsikkolohkon loppuun avautuvaksi viestiksi ilman lohkonumeroa kuten rahoitushuomautus,
  joten se ei siirrä kirjanmerkkejä eikä näy haussa. Muualla ja ilman `-`/`+`:aa (GitHubin `[!NOTE]`) lainaus on ennallaan. Avaus
  asettelee tekstin samaan kohtaan (`toggle` → `asettele(tila.ankkuri)`), eikä otsikkorivin napautus käännä sivua.
- Regexien `\b` ei toimi ä:n perässä; käytä `(?![\p{L}\p{N}])`.
- **md.js:n syöte on vihamielinen** (verkkoleike, postilaatikko, `#u=`): ei sisäkkäisiä tai peräkkäisiä valinnaisia kvanttoreita
  rivin loppuun (`\s*…\s*$`, `(.*?)\s*#*\s*$` olivat kuutiollisia), ei haun toistoa jokaisesta avaajasta (`parit()`, `eiSulje`),
  ja määritelmät prototyypittömiin olioihin (`Object.create(null)`). Kokeile uusi regex muutaman tuhannen välilyönnin rivillä.
- **`md.js?v=<SHA-1:n alku>`**: luin.html ja Latomo lataavat md.js:n versiotunnisteella, koska Pages antaa `max-age=600`
  ja selain pitää vanhan version. Kun muutat md.js:ää (myös kommenttia), päivitä tunniste (`md-testi.js` huomauttaa unohduksesta):
  `V=$(sha1sum luin/md.js | cut -c1-8); sed -i -E "s/md\.js\?v=[0-9a-f]+/md.js?v=$V/" luin.html luin/latomo.html`

### Lukija (opas 4)

- **Mobiili = kosketusnäyttö** `(pointer: coarse), (hover: none)`; hiiri on työpöytä myös kapeassa ikkunassa (leveysehdolla palkit
  piiloutuisivat työpöydällä). `hover: none` on välttämätön: Booxin Firefox ei täytä `pointer: coarse`a. Pidä ehto samana
  kaikissa kolmessa kohdassa (CSS `--v-laita`, `sivutusOletus()`, `MOBIILI`).
- **Napin avaavat alueet mobiilissa** (`ylaKaista()` ja `tyhjaKohta()`): turvakaistan alla yläpalkin
  korkuinen alue (`--yla`) on kokonaan napautusherkkä, kun palkit ovat kiinni, ja menee tekstin, linkkien ja reunanapautuksen
  edelle (ainoa, joka syrjäyttää reunanapautuksen). Lisäksi ilmeisen tyhjän kohdan napautus avaa navin (ei tekstiä, sivuhuomiota,
  kuvaa tai taulukkoa 1,5 em:n, väh. 28 px:n sisällä; rivien omat laatikot, joten lyhyen rivin oikea puoli on tyhjää); reunanapautus
  (jos päällä) on laitojen ensisijainen toiminto. Alue ei ole herkkä palkkien, paneelin, ponnahduksen, valinnan, maalauksen eikä
  palkkioppaan ollessa auki. Vain kosketus: hiirellä tyhjä kohta ei avaa ("hiirellä kauhea tapa").
- **Tekstin napautus ei avaa palkkeja** (ne avautuisivat vahingossa). Vain alakaistan tai alapalkin napautus avaa ja
  sulkee ne; vieritys ja sivunkääntö eivät vaikuta, eikä keskiklikkaus työpöydällä avaa ("hiirellä kauhea tapa").
  Alapalkissa ei ole natsaa eikä osion nimeä.
- Navinäkymän merkit ovat kahdessa linjassa musteesta mitattuina (`--v-laita` / `--o-laita`, opas 4.4). Laidat ovat
  kokonaislukuja, koska Chromium pyöristää SVG:n ja reunuksen paikan kokonaiseen CSS-pikseliin.
- **Verho** (`verhoAuki()`: navi, Asetukset tai navin laatikko auki): sen takana eivät toimi tekstin napautus,
  reunanapautus, pyyhkäisy, valinta eikä alleviivaus, eikä rulla käännä sivua. Toimivat: sivunkääntö näppäimillä sekä
  alapalkin kirjanmerkki- ja sivunapit (ahtaassa navinäkymässä ne ovat piilossa, ks. alla). Tekstialueen napautus sulkee Asetukset, Etsin ja Sisälmyksen tai navin;
  Merkinnät sulkeutuu vain napistaan tai raksistaan.
  Asetusten avaus sulkee navin.
- **Navin laatikot** (opas 4.7.2, `sijoitaLaatikot()`): **Etsi, Sisälmys ja Merkinnät** (käyttäjän päätös)
  avautuvat nappiensa järjestyksessä vasemmalle, keskelle ja oikealle, koko
  korkeudelle palkkien väliin ilman hajurakoa palkkeihin. Etsi on vasemmalla, koska siellä se ei koskaan peitä
  reunushuomioita (osumat näkyvät niissä livenä). Rinnakkain marginaaleissa (alla) tai, jos ne eivät mahdu, ruudun
  kolmanneksina, kun kolme 19rem:n saraketta rakoineen mahtuu laitojen väliin; muuten yksi kerrallaan koko leveydellä.
  Hyppy laatikosta ja navin sulku sulkevat kaikki kolme, paitsi että hakuosuma jättää rinnakkain Etsin auki, kun se on
  palstan vieressä eikä peitä osumaa (`suljeHypynTielta()`). Reunus on `--viiva` (muste ja `--harmaa` liian kirkkaita).
- **Marginaalit** (opas 4.7.2): Etsi vasemmassa ja Merkinnät oikeassa marginaalissa, ja
  **Sisälmys on palstan levyinen, ei koskaan leveämpi**. Laatikon ja palstan välissä on aina hienon hieno kaistale
  (`LAATIKKO_KAISTA`, 5 px), ja Sisälmys on palstan ja kaistaleiden levyinen. **Auki olevien
  laatikoiden väliin ei jää tilaa.** Laatikot täyttävät marginaalinsa ruudun reunaan. Merkinnät peittää reunushuomiot
  eikä väistä niitä (käyttäjän päätös). Vierityksessä palsta on keskellä ruutua aina, kun laatikot mahtuvat
  (`palstanSiirto()`, .wrapin `left`), joten marginaalit ovat yhtä leveät.
- **Ahdas navinäkymä** (opas 4.7.2, `naviAlas()`): mobiilissa, kun laatikot eivät mahdu
  rinnakkain, kolme laatikkonappia siirtyvät alapalkkiin (`#ala-laatikot`), jos mahtuvat: ensin palkkinuolen kanssa,
  sitten ilman (Light Phone 360 px), muuten ne jäävät aikajanan alle. Silloin navissa ei ole kirjanmerkkiä eikä
  sivunappeja, auki olevan laatikon nappi himmenee, laatikon ollessa auki aikajanakerros on piilossa (`laatikko-auki`),
  ja paljaan alapalkin napautus vie suoraan lukunäkymään.
- **Osiohyppy pitkällä painalluksella** (`osioAloita()`/`osioSivu()`, 1,1 s): reunanapautus (30 % laidoilla), sivunkääntöpainike ja PageDown/PageUp/nuolet/äänenvoimakkuusnäppäimet (toistotapahtuma hyppää myös, jos keyup puuttuu).
  Merkkipaalu (`osioPaalut()`, käyttäjän päätös): taso, jonka paalut osuvat alle kahdelle sivulle, ei kelpaa (ei kategoriaa, jolla ei ole tekstissä merkitystä); luku, jos sen keskiaskel on enintään `OSIO_ASKEL` (20) sivua, muuten osio (myös yläindeksikohtien osiot, Stephanus-sivu); kohta vain ilman lukuja ja osioita; muuten 10 sivua. Testi `osiohyppy-taso-testi.js`.
  Laidalla hyppy peruu jo alkaneen maalauksen (paikallaan pidetty sormi laidalla ei maalaa), **paitsi Sukkelan sanaselityksen sanaa**
  (`sanaSukkelana()`: sähköpaperilla luonnos näkyy viiveellä, ja hyppy pyyhkisi luonnoksen ennen selitystä; testi `osiohyppy-sana-testi.js`); näppäimen toisto ei käännä sivuja.
  Toisto tunnistetaan myös ilman `e.repeat`-lippua (`osioToisto()`: ei keyupia välissä tai alle 120 ms edellisestä keydownista), koska Light Phonen sovelluksessa pitkä painallus juoksuttaa sivuja; testeissä painallusten väli vähintään 120 ms.
  **Näppäin kääntää sivun vasta noustessaan** (keyup, enintään yksi sivu painallusta kohti, ei hypyn jälkeen): testin pelkkä keydown ei käännä. Laitteen näppäinten käytös Booxilla on todentamatta.
- **Seuraava viimeisellä sivulla avaa navin** (`seuraavaPainettu()`): vain tahallinen painallus (painike, reunanapautus, näppäin), ei vedon aikainen käännös, rulla eikä pyyhkäisy; verhon ollessa auki ei tapahdu mitään.
- `AudioVolumeDown`/`Up` kääntävät sivua siltä varalta, että selain välittää äänenvoimakkuusnäppäimet (Boox). Ei kuollutta koodia.
- **Aikajanan merkit nuottien tapaan**: suurempi aika-arvo ontompi (pääluku iso ontto salmiakki, alaluku pienempi
  täytetty, alaluvun alaluku lähes pistemäinen). Vain luettu osa on tekstin värinen; tulevat merkit ja kirjanmerkit
  ovat `--viiva`-harmaita, eivät pienempiä.
- **Peitto** (opas 4.4, `karsiPaallekkaiset()`): törmäys ei ole pelkkä lomittuminen, vaan kärjet menevät toistensa
  kehän sisäalaan. Merkin musteen pitää mahtua janalle, ja ensimmäisen näkyvän pääluvun vasemmalle puolelle mahtuu
  kuvitteellinen päälukumerkki (`testi.js` tarkistaa).
- **Veto**: vierityksessä ei ole magneettia (napautus ja veto vievät suhteelliseen kohtaan). Sivutettuna **veto** pysähtyy
  vain portaille (`janaPysakit()`, laskettu kerran vetoa kohden). **Portaiden laki** (käyttäjän päätökset, koodin kommentissa):
  porras on sivu ja sivulla yksi porras (etusija majakka, haamu, merkkipaalu, kirjanmerkki, viimeinen sivu, väliporras);
  merkkipaalut ovat alku, luvut ja osiot, **ei kohtia**; askel on **kymmenkanta**: pienin kahden potenssi, jolla veto ensimmäiseltä
  sivulta viimeiselle (N − 1 sivua) tekee alle kymmenen hyppyä (1–10 sivua 1, 11–20 sivua 2, 21–40 sivua 4 …); jokainen merkkipaaluväli
  (viimeinen viimeiselle sivulle) jaetaan `floor(väli / askel)` yhtä suureen osaan, joten mikään hyppy ei ole kahta askelta pitkä;
  kirjanmerkit, majakka ja haamu eivät siirrä väliportaita. Merkkipaaluton 10-sivuinen: joka sivu, 11-sivuinen: joka toinen sivu. **Napautus** (alle `JANA_VETO_PX` = 10 px sivuliikettä) vie mihin kohtaan
  tahansa kuten vierityksessä, ja osuma näkyvän salmiakin musteen x-alueelle vie sen keskukseen (`janaSalmiakit`; vain napautus,
  ei veto). Muuta magneettia ei lisätä. Poikkeus kumpaankin lukutapaan: osuma piirrettyyn kirjanmerkin nauhaan vie tasan
  kirjanmerkkiin (`janaNauhat`). Liikkeessä päivitetään vain transform, viivojen päät ja etappien `tuleva`-luokka, kerran
  ruudunpäivitystä kohden, eikä mitään, kun kohde ei vaihdu (sähköpaperi). Testi `jana-porras-testi.js`.
- ***Palaa takaisin* -laatikko vain tekstin sisäisestä linkistä, haulla ja aikajanalta ≥ 50 %** (käyttäjän
  päätös): tekstin linkki (`tapa` `'linkki'`: lähdeviittaus, alaviitteen ristiviittaus otsikkoon, muu ankkuri; myös ponnahduksesta)
  antaa laatikon. Sisälmys, Merkinnät, tuonnin kyltti ja ohjelman tekemä sisällysluettelo (`data-go`) jättävät vain kummitusmerkin
  tai ei mitään. Älä laajenna kysymättä.
- **Siirtymien kumousta ei ole** (käyttäjän päätös: ei tyydyttävää visuaalista ratkaisua; lukijaa auttavat
  majakka ja kirjanmerkit). Älä palauta sitä kysymättä.
- **Kokoruutu** (opas 4.9): **vain yläpalkin nappi, ei asetusta** (käyttäjän päätös). Nappi muistaa valinnan
  (`aset.kokoruutu`); selain sallii kokoruudun vain eleestä, joten tekstin avauksen jälkeinen ensimmäinen napautus vie
  kokoruutuun (`krAvaus`). Takaisin-eleen tai alasvedon jälkeen Luin ei palaa ennen seuraavaa avausta. Asentoa ei lukita.
  **Valinta muistetaan vain kosketusnäytöllä** (`krMuistaa()`, `MOBIILI`): tietokoneella Esc on tarkoituksellinen poistuminen, ja
  muistettu valinta veisi seuraavan tekstin ensimmäisellä napsautuksella tai näppäimellä kokoruutuun. Siellä vain nappi vie
  kokoruutuun, eikä se tallenna valintaa. Testi `kokoruutu-testi.js`.
- **Palkkivara** (opas 4.9): sivutettuna kosketusnäytöllä dokumentti on `150lvh` korkea (`html.palkkivara`; pienempi vara ei piilota palkkeja Bravella, `luin/kehitys/palkkikoe.html`), jotta pystypyyhkäisy vierittää ja selain piilottaa palkkinsa. Älä palauta `body.sivutus`:n `overflow: hidden`ia sinne äläkä käytä pystyeleitä sivutettuna muuhun (paitsi kokoruudun alasveto, jolloin vara on pois); uusi näkyvä elementti sivutettuna on `position: fixed`.
- **Palkkiopas** (pilotti, opas 4.9, `naytaPalkkiopas()`): iso pyyhkäisymerkki tekstin päällä avauksessa ja sivunkäännön valinnan jälkeen, vain kun selaimen palkit näkyvät (`100lvh` > ikkuna, ei selaimen nimeä). Kun se näkyy, leipäteksti himmenee värinä (`#palkkiopas:not([hidden]) ~ #sivu`, siksi opas on heti ennen `#sivu`a). Käyttäjän päätös: väri paletin haalea `--viiva` (himmennyksen ansiosta erottuu), neljä natsaa, **ei salmiakkeja eikä jäsentelyviivoja** (koristesalmiakit eivät ole tämän ohjelman juttu), selite enintään ison rivin levyinen (`.po-pieni` em-suhteessa). Versaali on toistaiseksi; sen poistoa harkitaan, älä poista kysymättä. Ei läpikuultavuutta, ei animaatiota, ei ota napautuksia; mikä tahansa napautus sulkee sen, tekstialueella tekemättä muuta. Älä tee siitä pientä äläkä siirrä tekstin alle kysymättä.
- **Turvakaista** (opas 4.9): kameran loven kohdalla musta `#turva` (`--turva` = `env(safe-area-inset-top)`, varasääntönä 32 px `paivitaTurva()`), ja kaikki näkymät alkavat sen alta. Light Phone säästetään (kaista 0). Kaistan napautus avaa ja sulkee navin kuten alakaista (vain mobiili ja lukija). Uusi kiinteä elementti tai yläraja ottaa `--turva`/`turva()`:n huomioon; `viewport-fit=cover` on välttämätön, jotta selain kertoo loven.
- **Erikoishaut** (opas 4.7.3): kenoviiva aloittaa erikoishaun (`/lainaus`, `/vieras`, kielet).
  Ehdotuksina vain tekstissä olevat; `ERIK`-taulun komentonimet ovat käyttäjälle näkyviä, älä vaihda niitä kysymättä.
  Lainausmerkkilainaus vaatii vähintään kolme sanaa (1–2 sanaa ovat termejä). Kohdat lasketaan kerran tekstiä kohden (`nyt.erik`).
- **Haun korostus sammuu sen omasta napautuksesta** (`sammutaKorostus()`; Esc lisänä, ei varaan):
  napautus ei tee muuta (ei sivunkääntöä, ei alleviivauksen valikkoa); pidä tarkistus reunanapautuksen edellä. Korostuksen
  ollessa päällä alapalkissa on painunut lasi (`#haku-sammuta`), joka sammuttaa sen; `korosta()` päivittää sen näkyvyyden.
- Kirjanmerkki menee aina kappaleen alkuun (`o: 0`; säännöt opas 4.3).
- **Tasattukin kaksirivinen kappale liehuu**, jos ensimmäisen rivin sanaväli olisi yli 1 em
  (`liehutaLyhyet()`, opas 5). Ei ulotu pidempiin kappaleisiin kysymättä. Uusi kirjoitus asettelussa tämän ja `tavutaPitkat()`:n
  jälkeen ei saa muuttaa rivitystä, tai luokka vanhenee.
- **Sisennys vain kappaleelle, jonka edellä on kappale** (CSS `p + p`): sisällysluettelon, otsikkolohkon, otsikon, lainauksen tai luettelon jälkeen ei sisennetä. Älä palauta poikkeusluetteloa.
  Tieto-osioiden kappaleet (Lähde, Tekijänoikeudet: md.js `p.oik`) eivät ole leipätekstiä: ei sisennystä eikä tasausta.
  Niiden nimiöt (*Osoite:*, *Alkukielinen teksti:*, *Merkintä lähteessä:*) ovat kursiivia rivin alussa, ja md.js tekee niistä
  `em.etiketti`n (harmaa kuten taulukon sarakeotsikko); osoite itse ei saa muotoilua, eikä selityksissä ole lihavointia (käyttäjän päätös).
  Uusi md.js:n tuottama tietokappale saa luokan, jottei `p + p` sisennä sitä.
- **Sivutettuna** pääluku alkaa aina uudelta sivulta (myös JS-varmistus `pakotettu`, koska kaikki työpöytäselaimet eivät
  noudata CSS:ää). **Sisällysluetteloa ei pakoteta omalle sivulleen**; se kulkee otsikkolohkon perässä.
- Merkintöjen tuonti (opas 4.6): ei virallista tiedostomuodon tunnistetta; vientiä muutetaan vain sen verran kuin
  tuonti ehdottomasti vaatii.
- Valinnan valikon alleviivausikonin 3 px:n ruosteviiva on liioiteltu tarkoituksella.
- **Valinnan ja alleviivauksen valikon raksi** (käyttäjän päätös): pieni laatikko valikon oikean yläkulman päällä, ei rivin nappi
  (rivissä se sekoittui poistoikonin raksiin ja vei kapealla ruudulla tilaa). Raksi pysyy, koska reunanapautus ja pitkä alleviivaus
  vievät ne alueet, joiden napautus vain sulkisi valikon. Napautusalue jatkuu laatikosta ulospäin, ja `sijoitaPop()` pitää laatikon
  ruudulla (`KULMA_YLI`). Napautusalue ei saa olla kahvan otteen päällä (valikko on kahvojen päällä, ja kosketuksen kohdistus vie
  otteen reunan kosketuksen raksille, jolloin kahvan veto sulkee valinnan): valinnan alla oleva valikko siirtyy otteen alle tai yläpuolelle.
- **Maalauskone** (käyttäjän päätös, pilotti, opas 4.3): Luinin oma maalaus (`aset.maalaus`, oletus) ottaa selaimen valinnan
  pois tekstistä tarkoituksella (`html.oma-maalaus`, käyttäjä: "lukurauhan astia, ei joka paikan höylä"); kopiointi
  on valikon napissa. Älä palauta valintaa "korjauksena". Sanaraja on `sanassa()`, jota käyttävät myös
  `valintaPaloiksi()` ja viennin `esiintymat()`: pidä ne samana. Kahvat vain alleviivauksen tai luonnoksen
  napautuksesta, ei maalauksen päätteeksi. Yhden sanan valinta (tuplaklikkaus, pitkä painallus ilman vetoa) avaa
  vain sanaselityksen (*Sukkela sanaselitys*, `aset.sukSana`), myös kun valikon sanaselitys on päällä; kytkimet ovat
  toisistaan riippumattomat. **Kerran laajentunut veto ei palaa sanan valinnaksi**: maalaus, joka palaa
  samaan sanaan, on maalaus (sukkelana alleviivaus, muuten valikko; `maal.laajeni`, hiiren tuplaklikkausveto `hiiriMaalasi`,
  selaimen tapa `tila.vedetty`), ja kahvasta muutettu luonnos avaa valikon myös yhteen sanaan supistuttuaan (`veto.muuttui`). Valinnan valikossa ei ole kirjanmerkkiä: kirjanmerkki vain alapalkin nauhasta.
- **Suurennuslasi on pinossa** (`LUPA_KAYTOSSA = false`, käyttäjän päätös; älä ota käyttöön kysymättä; jos lasi
  osoittautuu tarpeettomaksi, käyttäjä harkitsee sen poistoa). Pilotti, opas 4.3: kahvan kosketusvedossa (ei hiirellä) vedettävän pään rivi näkyy
  1,25-kertaisena rivin yläpuolella. Klooni tarvitsee alkuperäisen lasketut tyylit (`lupaKlooni()`); `#lupa` pysyy
  `pointer-events: none` eikä saa `.luin-ui`-luokkaa. Kahvan kohta luetaan otealueen läpi (`#kahvat.lapi`).
- **Kahvan pääty on ohut pystyviiva** (käyttäjän päätös, opas 4.3): alleviivauksen päässä on suora pystyviiva sanavälin keskellä,
  paksuudeltaan 1 CSS-pikseli kirjasinkoosta riippumatta; se ulottuu selvästi alleviivauksen alle ja reilusti ylös muttei ylemmän rivin puolelle
  (`KAHVA_X`, `KAHVA_VW`, `KAHVA_ALI`, `KAHVA_YLA`). **Päädykkeet** (käyttäjän päätös): yläpäässä pieni T (`KAHVA_T`) ja alapäässä
  loiva, kulmaton kaari, joka kiinnittyy pystyviivan alapäähän; pystyviivan paksuisia. Kaari on kuin T:n poikkiviiva, jonka jalkana
  ovat pystyviiva ja alleviivaus: kovera puoli ulospäin, kuvitteellisen ympyrän säde kiinnityskohdassa 135°:n kulmassa alleviivaukseen,
  sisempi (alas painuva) haara lyhyt ja sanasta poispäin nouseva ulompi haara ympyrän lakeen asti. Ympyrän koko, sisemmän haaran
  pituus ja kulma `KAHVA_KAARI`ssa. Kaaren päät ovat teräviä: viiste kulkee sisäreunasta ulkoreunaan asti, joten kärki on kaaren
  ulkoreunalla, ei viivan keskellä eikä sisäreunalla (`KAHVA_VIISTE`). Viiste kaartuu sisäreunasta ilman kulmaa (`KAHVA_HOYLA`;
  käyttäjän päätös): suoran viisteen alku näkyi kaaren alapinnassa töyssynä. Liitoksissa ei saa näkyä porrasta eikä piikkiä. Älä muuta muotoa kysymättä. Alleviivauksen viereinen välimerkki (pilkku, kaksoispiste, avaava sulku) saa peittää
  pystyviivan (käyttäjän päätös): älä siirrä viivaa sen takia. Ote on
  pystyviivan kohdalla rivin keskikorkeudella kuten maalauksessa, ja sen kursori on ulospäin osoittava nuoli (`w-resize` alussa,
  `e-resize` lopussa; käyttäjän päätös), ei käsi. Kahvat pysyvät näkyvissä myös vedon aikana ja jälkeen; alleviivaus pysyy
  yhtenäisenä (ei katkoviivaa).
  **Alleviivaus on maalattu taustana, ei `text-decorationilla`**: natiivi alleviivaus pyöristyy
  rivi riviltä eri tavoin, joten pääty ei osu viivaan millään kaavalla. Viiva on ankkuroitu merkin laatikon alareunaan, ja
  pääty on saman merkin taustaa (`k-alku` / `k-loppu`, `kahvaPaat()`, `kahvaMerkki()`). **Pystyviiva, T ja kaari ovat yksi SVG-kuva**
  (`--ali-kaari-a`, `--ali-kaari-l`; väri merkin `--ac`:sta, joten okraksi vaihtuva alleviivaus piirtää päädyn uudelleen): pieni,
  kokonaisten CSS-pikselien kokoinen (`--ali-kl` × `--ali-kk`) ja ankkuroitu omaan päähänsä; pystyviiva ja T terävinä (`crispEdges`),
  kaari pehmennettynä. Merkki laajenee pystyviivan ulkopuolelle `--ali-u`:n ja alapään alle `--ali-sd`:n (kokonainen CSS-pikseli) verran.
  **Alleviivaus päättyy pystyviivan keskelle, sen alle** (`--ali-bar-k`, luonnoksella `--ali-kw`, `--ali-kx`): taustan laatikko ja
  kuvan laatta pyöristyvät eri tavoin, ja alle puolen pystyviivan heitto jää näin piiloon. Älä jaa päätyä eri piirtotapoihin:
  kun pystyviiva oli liukuväritaso ja kaari erillinen kuva, pystyviivan litteä alapää näkyi kaaren reunassa porrastuksena tai jatkui
  sen läpi piikkinä, ja koko merkin levyinen kuva irtosi monirivisessä merkissä pystyviivasta; ulkoreunaan päättyvä alleviivaus taas jätti
  tyngän pystyviivan ohi. Muut paksuudet ja korkeudet ovat kokonaisia laitepikseleitä. Päädyn alaylitys ei saa siirtää valikkoa (`alRect()` vähentää `--ali-ya`:n ja `--ali-sd`:n). Älä palauta
  `text-decorationia` äläkä siirrä päätyä pseudo-elementteihin tai `#kahvat`iin. Testi mittaa päädyn kuvasta tiheyksillä 1 ja 2. Eleen jälkeinen haamuklikkaus nielaistaan (`tila.niele`).
- **Verkko-osoite kokonaan tai ei ollenkaan** (käyttäjän päätös): osoitteeseen (`a.url`) osuva pala laajenee koko osoitteeksi
  (`osoitteetKokonaan()` valinnassa, maalauksessa, sanassa ja kahvan vedossa), ja törmäyksen rajaama reuna osoitteen sisällä jättää osoitteen
  pois (`osoitteetPois()`). Vanhoja osittaisia ei korjata. Testi `takaisinluku-testi.js`.
- **Törmäys ja värit** (käyttäjän päätös): uusi alleviivaus pysähtyy vanhan rajaan, ei lomitu eikä yhdisty.
  Vierekkäiset vuorottelevat ruostetta ja okraa (ketjun vanhin ruoste); muita värejä ei tarvita. Kahvan pääty on aina
  samaa väriä kuin viiva, koska se on saman merkin taustaa (`--ac`). Samoin okrat ovat kirjauksen kynä
  tekstissä (`.kirm.okra`), valikon poistoikonin viiva (`ikPoista()`) ja kirjausruudun kohdekatkelman viiva (`.ali-teksti.okra`).
- **Alleviivauksen loppumerkit** (käyttäjän päätös, opas 4.3): lopetusmerkki vain kokonaiseen virkkeeseen, pilkku/kaksoispiste/puolipiste ei koskaan, valintaan jääneen avaajan sulkeva vastine heti sanan perässä mukaan. Säännöt ovat `valintaPaloiksi()`:ssa eikä naapuri vaikuta niihin; älä siirrä niitä törmäyskoodiin.
- **Kummitus ja pito** (opas 4.3, `kummitusAskel()`):
  tekstialueeseen ei kosketa. Kun liikkuva pää on 0,95 s sivun viimeisellä rivillä, alapalkin elementit katoavat näkyvistä ja
  käytöstä, ja palkkiin tulee palkin korkuinen neliö natsanuolineen marginaaliin: vasen reuna palstan oikean reunan linjassa,
  ja jos ei mahdu, ruudun reunassa koko ennallaan; vieressä palstan puolella *asdf →* (valinnan valikon alleviivausmerkki).
  Taaksepäin peilikuvana yläpalkissa: oikea reuna palstan vasemman reunan linjassa, vieressä *← asdf* (mobiilissa palkit ovat vedon aikana kiinni, joten neliö on tekstin
  yläpuolisen kaistan korkuinen; turvakaistan kanssa neliö ulottuu kaistan läpi, mutta natsa ja asdf ovat kaistan alla). Kääntö vain matkana (ulkoa sisään), 0,3 s viipymä, sitten neliö vaalenee 0,25 s (`--valo`,
  "ei adhd-räpsyä") ja sivu kääntyy. Pidon ajan pää pysyy rajan yli seuraavassa sanassa ja neliö palkissa, eikä sama sivu
  käänny uudelleen ("ei saa räpsyä"). **Sivutettuna laita ei käännä vedossa** (laidan ajastin ehtisi
  neliön edelle, kun sormi on viimeisen rivin lopussa ruudun reunan lähellä); älä palauta sitä. Rivi mitataan
  rajan lähimmästä sanan merkistä, ei rajasta (välilyönnin laatikko voi hypätä edelliselle sivulle).
- **Kirjauksen kynä** (käyttäjän päätös): ontto ohuella 1,35 px:n viivalla (`IK_KIRJAUS`; käyttäjän päätös: ohuin on paras, älä
  paksunna; valikon *Kirjaa*-kuvake ja kirjauksen poiston kynä ovat samaa onttoa kynää) juuri alleviivauksen oikean pään oikealla
  puolella: kärki osoittaa viimeiseen merkkiin (0,5 px sen oikean reunan vasemmalla) ja ohittaa heti perässä
  olevan alaviitteen numeron (`kynaKarki()`); korkeus on mitattu (`piirraKirjausmerkit()`). Rivin lopussa kynä on oikeassa
  marginaalissa. Vain kappaleen alun kirjanmerkin nauha väistetään (oikealle). Napautus näyttää kirjauksen, toinen napautus
  muokkaa. Testi `testi.js`.
- **Sanaselitys ja käännös** ovat ainoat lukijan verkkohaut, vain napautuksesta (poikkeus suljetusta lukuympäristöstä,
  käyttäjän päätös). DeepL-osoitteessa `/` on `\/`, ja lähdekieli on pakollinen (`auto` ei toimi). Kohdekieli on suomesta
  latina, muista suomi (`kohdeKieli()`). Käännös on oletuksena pois valikosta.
- **Sanaselitys** (käyttäjän päätös, opas 4.3): käyttöliittymässä *sanaselitys*, ei *sanakirja* (avain
  `aset.sanakirja` säilyy). Ensin aina tasan tekstin muoto, vasta sen puuttuessa kielikohtainen ketju (`skKetju()`). Tasan samoista muodoista (virkkeen alun *As* ja *as*) määritelmä ennen pelkkää taivutusviittausta (*plural of A*; `skTasan()`), muuten tekstin muoto ensin.
  Taivutusarvaukset (loppunapsu) vain tekstin kielestä, paitsi kursiivissa ja lainauksessa. Suomessa ennen napsua taulukkohaku (`tx`: tekstihaku indeksoi taivutustaulukot, *käsitteen* → *käsite*; erisnimellä vasta `ne`:n jälkeen, ettei *Kantin* osu *kantin* taulukkoon), ja napsussa pituusehto: yli kirjaimen tekstin sanaa pidemmät ehdokkaat vain, jos lyhyitä ei tule. Wikisanakirjassa ei surffata
  takaisin päin (Luin ei ole selain), merkki ei ole linkki, ja ulos vievät linkit ovat korkean kynnyksen takana. REST-rajapinnan kieliavaimiin ei luoteta (`skNormita()`: Translingual on avaimen `en` alla, muinaiskreikka avaimen `other`); kieli luetaan osan nimestä. Tekstin kielestä löytyvään sanaan ei näytetä muiden kielten tietoja (käyttäjän päätös: ensin suomi, sitten kaikki kielet: *edes* ei tuo latinaa, *is* ei afrikaansia; `r`-lippu ketjussa). Kursiivissa tämä liudentuu: tekstin kieli ensin, muut jäävät mukaan; ei kuitenkaan tekstin kielen pikkusanalle (`KIELET`-lista, `y.pikkusana`: *as* ei tuo suomea kursiivissa eikä lainauksessa). Suomenkielinen lainaus on kuin leipäteksti; muissa kielissä vain oman kielensä erottava lainaus (`y.omaKieli`), lyhyt lainaus liudentuu. Englannin iso alkukirjain keskellä virkettä (*Dasein*) jättää muut kielet mukaan, ja kreikan kaksi kieltä näkyvät yhdessä. Lainauksen sisäinen kursiivi on kursiivi. Translingual (`mul`) noudattaa samaa: pois tekstin kielestä löytyvältä, paitsi symbolin näköiselle kirjoitusasulle (IV, CO2, pH); muuten tekstin kielen, ketjun kielten, englannin ja suomen jälkeen; ISO 639 -kielikoodit eivät näy koskaan. Verkkovirhe pysäyttää ketjun. Enintään
  10 sanaa (`SK_SANAT`). Raksin paikka on mitattu lisää-linkistä; asetuksissakin lambda on tekstin värinen.
- **Alkuperä ja perusmuoto** (opas 4.3): selitysikkunan otsikossa ei ole lambdaa (valikossa ja
  asetuksissa on). Sanan perässä on alaindeksinä linssi-epsilon vain, kun sivulla on etymologia (osioluettelo haetaan heti);
  linssi ja ε alussa ruostetta, osoitettaessa ε muste, auki myös linssi muste. Kehä tiukasti ε:n päällä (diakriitit "kehän takana"); varsi sanan alle. **Ei
  linssiä valitsimeen**: vasta valitun sanan selitykseen. Selitysikkunan ylin rivi ΛΟΓΟΣ (vain kun selitys näkyy) ja laatikon
  ylin rivi ΕΤΥΜΟΝ ovat majuskeleita (ei lukumerkkejä) pienen otsikon koossa, harmaata haaleampina ja hyvin
  väljästi harvennettuina (käyttäjän päätös: huomaamaton, älä suurenna); raksit niiden riveillä. Ne eivät näytä linkeiltä, mutta vievät
  sanan λόγος / ἔτυμον selitykseen (käyttäjän vitsi; vihjeet *Sana (logos)*, *Alkuperä (etymon)*). Määritelmillä ei ole kehystä.
  Lisää-linkki on pelkkä plussa ilman kehystä; raksissa ei kehystä.
  **Etymologiaosiota ei jäsennetä yksinään** (`section=N`): mallineet lukevat kielen otsikkolaskurista, ja muu kuin sivun ensimmäinen
  kieli antaa Lua-virheen. Wikiteksti jäsennetään täyteotsikoiden perässä (`haeAlkupera()`).
  Mobiiliselain saa jäsennyksen `<section class="mf-section-N">`-kääreissä (Androidin Firefox): `skOsiot()` purkaa ne.
  Pilvikontista mobiilimuodon saa oikeasta rajapinnasta POSTilla mobiilin User-Agentin kanssa (GET antaa 429:n).
  **Perusmuoto ensin**: pelkkien taivutusviittausten sivu vaihtuu perusmuotoon, taivutus pienellä kursiivilla, sisennettynä ja sulkeissa otsikon alla Wikisanakirjan
  sanoin ((”käden” · genitive singular)); muoto pysyy, jos sillä on omia merkityksiä tai oma etymologia. Lambdaa ei poisteta
  muualta kysymättä.
- **Kopion paikannin**: luvun numero, ei sivunumeroita, sanallinen otsikko vain pakosta (käyttäjän päätös).
  Numero on md.js:n `paikat()`-paikannin (opas 3.2): kirjoittajan `4.3.4` sellaisenaan, muuten
  tunnisteiden ketju (*Osa II, 3b*), ja ylempi taso pois, jos alempi numerointi jatkuu sen yli (Korsgaardin Part II alkaa
  luvusta 6 → *6*). Kappaleen alun pykälä tai Tractatus-numero tarkentaa paikantimen kappaleeseen (`kohtamerkit`).
  Tarkkuus on aina alimman numerotason (käyttäjän päätös, `nollat()`): kattavasti kolmitasoisessa luvun alku
  *4.0.0*, kaksitasoisessa *4.0*; luvuittain alusta alkava pykälä alaluvun paikalla (*5.2*), jatkuva yksinään (*§ 88*).
  **Poikkeus: vakiosivut** (opas 3.2): etukentän `vakiosivut: AA` ja merkit `{4:429}` (tai sen
  puuttuessa sivunumeron näköiset yläindeksit) antavat paikantimeksi edeltävän sivun (*AA 4:429*) ja lyhyeksi viitteeksi pelkän sen.
  Ilman etukenttää aaltosulkeet ovat tekstiä; älä tee merkeistä vakiosivuja ilman sitä. Testi `vakiosivu-testi.js`.
- **Tasojen nimet ovat luku, osio ja kohta** (`h2`/`h3`/`h4`; käyttäjän päätös).
  **Ylin taso jää käyttämättä** (md.js `laske`, opas 3.2): korkeintaan kaksi tasoa ja joko yli 10 lukua tai teksti on artikkeli
  (`artikkeli()`: etukentän `teos` ja `numero`/`doi`/`sivut`, tai `sivusto` ilman kantajaa, ei kaunokirjallinen) → kaikki tasoa
  alemmas, sivuseikkojen alennus perutaan. Artikkelin otsikot ovat osioita, eivät lukuja (käyttäjän päätös); kirja, opinnäyte ja
  kolmitasoinen teksti pitävät luvut. **Juokseva otsikko** (lihavoitu numeroitu kappaleen alku sarjana, *Corollary 1:* …) on kohta
  (`res.kohdat`, `ajo`), ei otsikko; sen kappale (`p.ajo`) alkaa sisentämättä ja välin jälkeen (käyttäjän havainto: sisennettynä se näytti oudolta). **Etu- ja loppuosat** (`toc[].oheis`) ovat Sisälmyksessä varsinaisten lukujen tasolla ja
  erotettu välillä (`sisalmysRivit()`), ei sisennettyinä edellisen luvun alle (käyttäjän päätös). Etuosan (Abstract, Summary)
  osanvaihdon jälkeinen otsikoton teksti ennen ensimmäistä lukua (lehtiartikkelin johdanto) on varsinaista tekstiä: Sisälmyksen
  ylimmällä tasolla pelkin alkusanoin, ja `osioKohdassa()` (`nyt.etuLoppu`) antaa sille tekstin nimen eikä tiivistelmän
  viimeistä alaotsikkoa. Otsikkoa ei keksitä.
  Sisällys ja Sisälmys lukevat tasot tekstin ylimmästä tasosta (`tocRaja()`). **Aikajana ei siirrä tasoja**: Luvut, Osiot ja Kohdat
  ovat erillisiä kytkimiä (käyttäjän päätös), ja avoimen tekstin puuttuvat tasot ovat himmeitä (`janaTasotNyt()`).
- **Tekijänoikeusmerkintä** (käyttäjän päätös, md.js `oikeudet()`/`oikeusTaso()`, opas 3.2): etukentän
  `oikeudet:` (ja `oikeudet-lähde:`) → tekstin loppuun otsikko *Tekijänoikeudet*, merkintä sellaisenaan, kaverillinen selitys
  (rento sävy) ja virallinen linkki. Lisäosa kirjoittaa sen vain, kun lähde kertoo (SEP, Logos, Wikipedia,
  `rel="license"`); Latomossa se on valinnainen kenttä, oletuksena piilossa. Taso: kohta; kuivan loppuosion alla aina kohta;
  pelkkien osioiden tai pelkkien lukujen tekstissä sama taso; ilman otsikoita kohta yksin. Merkintä lisätään vasta tasojen
  laskennan jälkeen: se ei saa muuttaa muiden otsikoiden tasoja (`laske`, alennukset) eikä lohkonumeroita (kirjanmerkit),
  eikä sen kappaleista tule kirjallisuusluettelon kohtia (`md-testi.js` tarkistaa).
- **Iso kirjallisuusosio on luku** (käyttäjän päätös, md.js `bibLuku()`, opas 3.2): luvun tasolla oleva
  kirjallisuusotsikko, joka tekstin loppuun asti (myös sen jälkeiset osiot) vie ≥ 25 % tekstistä, pysyy lukuna ja sen
  alaotsikot osioina; alennukset (sivuseikat, `laske`) perutaan vain siltä.
- **Pykälä on korkeintaan alaluvun alaluku** (käyttäjän päätös, `pykalaSarjat()`, opas 3.2): Husserlin tapainen
  lyhyehkö pykälä, merkillä tai ilman, ladotaan `h4`:ksi myös ilman yläotsikoita. Pelkkien pykälien tekstissä
  sisällysluettelot näyttävät ylimmän olemassa olevan tason (`tocRaja()`).
- **Liettuan tavutus** (opas 5, md.js `tavutaLt()`): vain kappaleelle, jonka lukija tunnistaa liettuaksi (`tavutaDOM()`:n
  kolmas parametri); muu teksti tavuttuu suomen säännöin. Liettua on myös `KIELET`-listassa (käännös, sanaselitys,
  `/liettua`): listaan ei sanoja, jotka ovat toisen kielen listassa. md.js:n `BIB`/`OHEIS` tuntevat liettuan luettelonimet.
- **Kyrillinen tavutus** (opas 5, md.js `tavutaRu()`): kyrillinen sana tavuttuu venäjän tavusäännöin (konsonantti seuraavaan tavuun,
  й, ь ja ъ edelliseen, kaksoiskonsonantti väliltä); juuren ja johtimen rajaa säännöt eivät tunne. Myös `tavutaPitkat()`.
- **Tavutuskiellot** (opas 5): otsikoissa, `.sub`:ssa, `.meta`:ssa, sisällysluettelossa, lihavoinneissa ym. (`OHITA`
  md.js:ssä) ei ole pehmeitä tavuviivoja, ellei sana ole palstaa leveämpi. Kirjallisuusluettelo (`p.bib`) ei tavuta
  lainkaan (Teologian tyyli, APA 7).
- **Pitkä reunushuomio katkaistaan** (`sovitaHuomiot()`, opas 3): vain kun se työntäisi seuraavaa
  huomiota; *lisää…*/*vähemmän* on oma kelluke huomion perässä eikä siinä ole tekstisolmua (teksti `::before`). Älä siirrä nappia
  huomion sisään: ponnahdus, haku ja lohkon kohdat lukevat huomion sisältöä.
- **Ponnahdusteksti** (käyttäjän linjaus: kaikki tai ei mitään, `sovitaHuomiot()`): kun tekstissä on yli `SN_PITKA` (50) leipätekstin
  rivin korkuinen huomio tai vähintään `SN_OSUUS` (20 %) huomioista jäisi katkaistunakin yli `SN_KAUKANA` (12) riviä numeronsa alle,
  yksikään huomio ei ole reunuksessa (`.kaukana` kaikilla), ja numeron napautus tai haun osuma avaa sen viiteponnahdukseen kuten
  sivutettuna. Älä palauta sekatilaa (osa reunuksessa, osa ponnahduksessa): se jäi sattuman varaan. Päätös lasketaan katkaistuin
  korkeuksin, jottei *lisää…* vaihda tilaa. Ponnahdus sulkeutuu napautuksesta mihin tahansa (nielaistaan), Escistä ja vierityksestä.
  Ulkoklikkauksen poikkeus on vain ponnahduksen avaava numero (sivutettu tai `.kaukana`); muu numero sulkee. Viitenumerot ovat ruostetta
  kaikissa tiloissa, myös reunuksessa (käyttäjän päätös: tila näkyy reunuksesta; harmaa sekoittuisi kohtanumeroihin). Rajat on mitattu (opas 4): muuta niitä mittaamatta vain käyttäjän pyynnöstä.
- `#teksti { overflow-wrap: break-word }` estää vaakavierityksen (Light Phone, pitkät osoitteet); `testi.js` tarkistaa.

Ratkaisut, jotka näyttävät oudoilta mutta ovat mitattuja:

- `kohdanLaatikko` ottaa merkin laatikoista **viimeisen**: tavutusrajan jälkeisen merkin ensimmäinen laatikko on
  Chromiumissa edellisen rivin tavuviiva.
- Vierityksen kohta on rivi, jonka **keskikohta** on `YLA`:ssa, ja `mene()` vierittää merkin keskikohdan samaan;
  yläreunalla kohta ajautuisi joka kokomuutoksella rivin ylöspäin.
- Sivutettuna kohdassa voi olla `ed`: sivu ilman tekstilohkoja (sisällysluettelo) ankkuroidaan seuraavan lohkon alkuun
  `ed` sivua ennen sitä.
- Sivutettuna `hr.ennen-lukua` (`---` juuri ennen `##`:tä) piilotetaan, koska viiva jäisi yksin omalle sivulleen.
- Vierityksessä pelkkä ikkunan korkeuden muutos ei asettele tekstiä uudelleen (mobiilin osoiterivi).
- **Raskas teksti** (`sovellaTaiLykkaa()`, opas 4.5): kun `tila.asetteluMs` > `RASKAS_MS`, `ASETTELU`-asetukset
  asetellaan kerran Asetusten sulkiessa, ja paneelin ylälaidassa on ilmoitus (`#raskas-tieto`, käyttäjän päätös; sanoissa ei *latoa* eikä *ladonta*, ettei sekoitu Latomoon). Odotuksen aikana
  ei saa asettaa `--koko`a eikä kielten luokkaa tai kutsua `asettele()`a. Uusi asetusnappi kulkee `sovellaTaiLykkaa()`n kautta. Testi `raskas-testi.js`.
  Avatun tekstin ensimmäinen asettelu ei kerro raskautta (`tila.kylma`, `avaaNyt()`): se on kylmä ja kestää toistuvaa selvästi kauemmin,
  joten mitta on toistuva asettelu kuten asetuksen napautus (sama tekstin uudelleenpiirto tavutusta vaihtaessa ei ole kylmä).
- `tavutaPitkat()` mittaa ensin kaikki ja kirjoittaa vasta lopuksi, ja `sovellaAsetukset()` asettelee vain
  `ASETTELU`-listan asetuksilla. Älä lomita kirjoituksia mittausten väliin: sivutettuna jokainen asetuksen napautus
  kestäisi pitkällä tekstillä sekunteja.

### Latomo (opas 7)

- **Etukenttään vain se, mikä poikkeaa tekstistä päätellystä**: kandidaatintutkielma läpäisee Latomon tavulleen samana.
- Kaikki on vapaaehtoista, otsikko riittää. *Tekstityyppi* on oletuksena *ei määritelty* (ei pakollista kategoriaa).
  Kaunokirjallisen tekstin `teos`-kenttä on *Kokoelma* (käyttäjän sateenvarjosana, ei *novellikokoelma*).
- **Leike on blogi vain blogin merkeistä** (käyttäjän päätös: väärä blogi on pahempi kuin puuttuva laji, joka vaihdetaan SISUSTUKSESSA):
  lisäosa kirjoittaa `tyyppi: blogi` sovitteesta (sivustolistan `data-laji="blogi"` = leike.js `BLOGISOVITTEET`) tai yleisellä leikkeellä
  sivun merkeistä (`blogiko()`: yksi vahva tai neljä heikkoa, NewsArticle ei koskaan); Latomo päättelee tyypittömän leikkeen vain
  osoitteesta ja sivuston nimestä (`leikkeenTyyppi()`). `blogiOsoite()` on molemmissa: muuta yhdessä. md.js:n `tyyppiAvain()` ei lue
  muiden työkalujen yleisnimiä (`article`, `website`) lajiksi. Testit `blogi-testi.js` ja `latomo-testi.js` (*leikkeen laji*).
- Ehdotukset muuttavat tekstikenttää vain napista. Myös luurangotus (`luuranko()`, opas 7.1): hyvin merkitty teksti ei saa
  rakenne-ehdotusta (`md-testi.js` tarkistaa).
- **Leike tunnistetaan vain korvamerkistä `leikattu:`** (käyttäjän päätös): Latomossa ei ole muiden leiketyökalujen
  tilaa, kytkintä eikä ehdotusta, eikä niiden pohjien jäänteitä (ote-lainaus, loppurivit) siivota tai linkkivirheitä korjata.
  Leikkeen tekijä ja julkaisuaika kirjoitetaan runkoon otsikon alle (`nimiosivunRivit()`), kun alkulohkossa ei ole tietorivejä:
  silloin niihin tehdyt merkinnät viedään tiedostoon paikalleen eivätkä loppuosaan.
  Lisäosaa edeltänyttä leiketyökalua ei mainita sivuilla eikä koodissa (käyttäjän päätös). Kehittäjän opas kuvaa sitä yhä (etenkin
  luku 7.4); käyttäjä ei halua opasta nyt korjattavan. Latomon ohjeen alussa on huomautus *Ei tarkistettu, ei ajan
  tasalla*; poista vasta, kun ohje on tarkistettu.
- **Postihuilu** (käyttäjän nimi: Latomossa, Luinissa ja lisäosassa; opas 2.2):
  käyttäjälle näkyvät tekstit (Postihuilu, Laatikkolause, *Soita huilua!*, *Huiluta myös merkintöjä*, i-ohje, Latomon
  *TOISEN LAITTEEN PÄÄSSÄ* ja lisäosan johdanto) ovat käyttäjän sanamuotoja: älä siloittele. Latomo ei lähetä merkintöjä
  (käyttäjän päätös). Latomo kirjoittaa
  tekstin laatikkoon reitillä `POST /api/luin`, ja Luin hakee tekstit samalta reitiltä GET:llä. **Pitkä arvottu laatikon
  koodi (≥ 24 merkkiä) on itse avain**: ei salaisuutta workeriin eikä Päätettä uudelle käyttäjälle,
  laatikolle tai laitteelle (salakoodi workeria kohti ei skaalaudu).
  **Uusi laatikkolause on aina 24–52 merkkiä** (käyttäjän päätös; lauseella on voitava sekä lähettää että lukea),
  **vain a–z, 0–9 ja `-`** (käyttäjän päätös): isot kirjaimet luetaan pieniksi, **välilyönti (jaksokin) on yhdysmerkki**,
  muut merkit hylätään eikä niitä siistitä pois. **Kenttä näyttää lauseen välilyönnein** (`P.valein()`: Arvo, tallennettu
  lause, Latomon *TOISEN LAITTEEN PÄÄSSÄ*; käyttäjän päätös: muuten yhdysmerkit luullaan pakollisiksi); linkki ja ilmoitukset
  yhdysmerkein. `valein()` muuttaa vain yksittäisen yhdysmerkin kahden muun merkin välissä, jotta `koodi(valein(k)) === k`.
  Sääntö ja ohje ovat `luin/posti.js`:ssä, lisäosassa kopiona: muuta yhdessä. Vanha lyhyt koodi toimii vain lukemiseen. Kirjoitukset kulkevat Durable Objectin laskurin `LuinRaja`
  kautta (`LUIN_LASKURI`, `wrangler.toml`): 20 POSTia minuutissa osoitetta kohti ja 500 KV-kirjoitusta UTC-päivässä. Älä palauta
  Cloudflaren ratelimit-sidontaa tai isolaatin muistia: kumpikaan ei rajoita. Koodia ei kirjoiteta repoon.
  Worker hylkää merkintäpaketin ilman `v: 1`:tä ja pyynnön, jossa on sekä teksti että merkinnät; laatikon listaus on 1000 avainta.
  Pino hakee laatikon enintään minuutin välein ja tyhjän haun jälkeen kerran uudelleen (`haePinoon()`): KV:n listaus näyttää
  edellisen minuutin sisällä luetun tilan. Myös tyhjä *Soita postihuilua* ajastaa uusinnan, ja pakotetun haun siirtämään minuuttirajaan
  osuva uusinta siirtyy eikä putoa (`ajastaUusinta()`; muuten painallus viiveen aikana nieli pinon uusinnan). Testi `laatikko-uusinta-testi.js`. Ei jatkuvaa kyselyä: ilmaistasolla listauksia on 1000 päivässä, ja haku tekee kaksi. Reitti vaatii,
  että `tusinasaa-worker` on julkaistu tämän repon koodilla (julkaisu `main`ista itsestään, CLAUDE.md).
- **Postihuilun kuvio** (käyttäjän päätös): `luin/huilu.js` (`?v=` kuten md.js:n), piirto `piirraHuilu()`. Testi `postihuilu-testi.js`.
  Muokkaa pienin askelin, älä rakenna uudelleen (`SYLI`, testi mittaa).
  - **Yksikään huilu ei ole vaakatasossa**: aina 64° (`HUILUKULMA`), nokka ylhäällä oikealla. Kaistassa huilu kiertyy suunsa ympäri, joten viuhka ei muutu; siksakin 22° ja nuottien kallistus pysyvät 68°:n mukaisina.
  - Asetuksissa huilu on *Soita huilua!* -napin (oikeassa reunassa) yläpuolella oikealle siirrettynä; Arvo on laatikkolauseen tekstikentän oikealla puolella
    samalla rivillä (`.koodikentta`). Pinossa ei ole Postihuilua (*Pinon alla*).
  - **Vain alkuviuhka kaartuu**: viivat lähtevät alimman reiän kärjestä sileänä kaarena (syli, alla) ja jatkuvat sitten
    kulmikkaana siksakkina, selvin taittein (käyttäjä: aaltomuodon loputtomuudesta kvantteihin). Viivat ovat ohuita, mutta
    mitat isoja (huilu 6 px, viivaväli 8 px, siksak ±4,85 px): ohut viiva ei ole lupa pienentää.
  - **Väljä kolmilinja**: kolme viivaa, jakso 48, alamäki 22° vaakatasosta, siksak enintään
    neljä jaksoa, väli 8 (ylin viiva paikallaan, alin kaartuu syvemmin alas ja vasemmalle, `KAARROS`), nuotti välin korkuinen.
  - **Soitossa tasan kolme nuottia, aina napin x-välillä, ei koskaan kahta** (käyttäjän päätös). **Siksak päättyy tasan napin oikeaan reunaan**;
    **napin alku aina alakulmassa, kolmen välin päässä yläkulma ja napin loppu sen jälkeen alamäen puolivälissä** (`yli` .5),
    nuotti kunkin välin keskellä (`alkuX`, `loppuX`; jakso joustaa, 22° pysyy). Kapealla (alle 360 px), jossa kaarelle ei jää tilaa, väli kapenee niin, että kaari, laakso ja 3,5 väliä mahtuvat suusta napin loppuun, eikä napin alku silloin osu alakulmaan (`SYLI.vahintaan`); samalla kaari pienenee mittasuhteet säilyttäen (`kutistus`); pinon lohko enintään 22.5rem.
  - **Syli**: suusta kiihtyen alas ja vasemmalle, taite ja pitkä kaarros, **alin kohta suun kohdalla x-akselilla**, loiva nousu ja loiva harja yläkulmien
    korkeudella väliä ennen nappia, **laakso suora** (ei loiventumista) napin alun alakulmaan. Kukin viiva on C2-splini tukipisteiden kautta
    (käyttäjän päätös: ei tarpeettomia nopeita asteluvun kiihdytyksiä); kaikki lähtevät suusta ilmavirran suuntaisesti ja aluksi
    lähekkäin, keskimmäinen on ylimmän ja alimman painotettu keskiarvo (ääripäässä hiukan alimman puoleen). **Perustuslaki: viivat eivät
    koskaan leikkaa toisiaan** (käyttäjän päätös); välit eivät veny ilman syytä.
  - Nuotit ilmestyvät vasta painalluksesta (kelpaava lause), vain napin yläpuolelle, joka kerta uutena arvontana (ei portaita), eivätkä liiku.
    **Nuotti aina viivalla tai välissä, ei koskaan viivaston ulkopuolella, ja aina siksakin jakson keskellä**; ensimmäinen
    ja viimeinen soiva jakso rajaavat soiton, ei kahta tyhjää peräkkäin; **yksi nuotti jaksoa kohti, ei koskaan kahta ääntä päällekkäin**;
    salmiakki kallistuu alamäkiviivalla oikealle huilujen kulmassa (22° pystysuorasta), ylämäkiviivalla pystyssä; korkeus pelkkä arvonta (käyttäjä: ei melodiaestetiikkaa). Siksak päättyy aina
    kokonaisen palan lepokohtaan, joten kapeassa näytössä se lyhenee pala palalta.
  - Huilutettu = kantautunut laatikosta (`e.src === 'laatikko'`) eikä vielä avattu tässä selaimessa (`avaa()` asettaa `e.huiluNahty`, uudelleenlähetys poistaa sen): sama huilu nimen perässä (`HUILUTETTU`,
    keskikohta 0,29 em perusviivan yläpuolella). Merkintöjen merkki (`MERKITTY`: kirjanmerkki, alleviivaus
    tai kirjaus) on nimen ja huilun välissä, hienovarainen ja harmaa; viimeinen sana sidotaan merkkeihin (`nimiMerkein()`).
  - Sormireiät logon mittasuhteissa, sivukärjet irti reunaviivasta (`REIKA` 0,5),
    kärjet hipaisten, alin alakärki pohjaviivan sisäpinnassa (ketju ankkuroituu alhaalta). **Ääniaukko** (`AUKKO`, nokkahuilun ikkuna):
    melko ylhäällä matala täytetty siivu reikien värillä, sen päiden linjasta
    kelloa kohti tyhjä ääriviiva, jonka alaosassa leukaperät ja leveä leuka (45° sisäänpäin, puolivälissä keskiviivalle vaakaan). Ei ruostetta. Kaistan luokka ei saa olla
    `.asetus` (asetusrivin alareunaviiva). Nimikkeen kolme salmiakkia ovat pystyssä kärjet hipaisten.
  - Lisäosan Postihuilu-napissa on `vino()`-huilu ja sen oikealla **irrallinen** siksak-kolmilinja (väli 8, jakso 48, puolitoista jaksoa): viivaston, huilun
    ja tekstin keskilinjat ovat samalla korkeudella (`vertical-align: middle`). Napissa ei viuhkaa huilusta (ei toimi).
  - Älä tarjoa hylättyjä vaihtoehtoja (vaakahuilu, aaltoileva viivasto, lomittuvat reiät, terävä taite alussa, viisi reikää ja viisi viivaa).
    Viuhkan sisäviivojen jyrkkä käännös on tarkoituksellinen (`kaista()`): älä korjaa sitä kysymättä (historia commitissa f3f21b3).
- **Laatikkolauseen arpoja** (`luin/laatikkolause.js`, oikeaoppinen ja kohtalaisen muistettava):
  *Arvo* Latomossa, Luinin asetuksissa (täyttää, ei tallenna ennen *Soita huilua!*) ja lisäosassa (tavulleen sama kopio
  `luin/lisaosa/laatikkolause.js`). Kaava laatusana–tekijä–teonsana–luku–kohde–paikka, tasajakauma hylkäysotannalla ja tarkka
  lukumäärä (`MAARA`). **Ei lauseita, joista pitää poistaa ääkköset** (käyttäjän päätös): ei ääkkösiä, ei niistä
  pudotettuja muotoja (*delfiinia*) eikä oikeita sanoja, joiden ääkkösellinen vastine on yleinen (*etana*/*etänä*,
  *niittaa*/*niittää*). Samassa paikassa ei lähisynonyymejä. Kun muutat sanoja, aja `python3 luin/kehitys/laatikkolause-sanat.py`
  (`apt-get install voikko-fi python3-libvoikko`, `pip install wordfreq`) ja `laatikkolause-testi.js`, kopioi tiedosto
  lisäosaan ja päivitä `laatikkolause.js?v=` kuten md.js:n.
- **Huiluta laatikkoon** (opas 2.2, `huiluta()`): nimikkeen valikosta pinon tekstin runko laatikkoon
  tunnuksella `P.avain(id)`, jotta toinen laite saa saman tunnuksen ja merkinnät osuvat. Lähettäjä kirjaa lähetyksen nähdyksi
  (muuten oma haku nostaisi tekstin kellarista pinoon). Merkinnät perässä vain *Huiluta myös merkintöjä* -valinnalla. Testi `huiluta-testi.js`.
- **Merkintäposti** (opas 2.2): merkinnät kulkevat laatikossa omalla avaimellaan `luinm:`, ei
  tekstien joukossa. Vastaanotto aina, lähetys valinnasta (pinossa oletus, tekstin asetuksissa tekstikohtainen).
  Lähettäjä hakee ja yhdistää laatikon version ennen lähetystä; poistot ovat poistomerkintöjä (`merk.del`), jotka
  `tallennaMerkit()` kirjaa. Alleviivauksen kohta on kuvassa (`kohta()`): kahvasta muutettu saa ajan `st`, `yhdista()` ottaa
  uudemman, ja tasatilanne ratkeaa kummallakin laitteella samoin (muuten laitteet lähettävät vuorotellen omaansa).
  Kun muutat merkintöjen tietomuotoa tai tallennusta, aja `posti-testi.js`. Paketissa kulkee myös
  luokittelu (`lk`: asiasanat, ajoitus, käsikirjasto), kun lukija on luokitellut tekstin tällä laitteella (`e.lkT`, `lkMuuttui()`;
  ei tuonnin etukentästä); uusin voittaa kokonaisuutena (`P.yhdistaLk()`). Uusi luokittelun muuttaja kutsuu `lkMuuttui()`a.
  `posti.js?v=` on tiedoston SHA-1:n alku kuten md.js:n (luin.html ja Latomo).

### Testit (opas 8)

Aja repon juuressa:

- `node luin/kehitys/md-testi.js`: jäsennin ilman selainta (myös `md.js?v=`).
- `NODE_PATH=$(npm root -g) node luin/kehitys/latomo-testi.js [kuvakansio]`: Latomo selaimessa.
- `NODE_PATH=$(npm root -g) node luin/kehitys/docx-testi.js [--kirjoita] [muu.docx …]`: Word-muunnin Latomossa synteettisillä
  tiedostoilla (`python3 luin/kehitys/docx-aineisto.py` kirjoittaa ne); `--kirjoita` päivittää odotetut .md:t, muut polut ajetaan vertailutta.
- `NODE_PATH=$(npm root -g) node luin/kehitys/testi.js teksti.md [kuvakansio]`: lukija selaimessa (esim. tutkielmalla).
  Sivun testikoukku on `window.__luin`. Raskaalla tekstillä (Burckhardt) ladonta ja kirjasinten lataus siirtävät rivejä vielä
  avauksen jälkeen: mittaukset odottavat `valmis()`a.
- `NODE_PATH=$(npm root -g) node luin/kehitys/kellari-jarjestys-testi.js [kuvakansio]`: signum, kieli, pituus, käänteinen järjestys,
  aikajana ja lähteen avainsanat kellarin veivihyllystössä.
- `NODE_PATH=$(npm root -g) node luin/kehitys/lisaosa-testi.js [kuvakansio]`: lisäosa Chromiumissa artikkelista
  pinoon ja Lähetä postina.
- `NODE_PATH=$(npm root -g) node luin/kehitys/palaute-testi.js [kuvakansio]`: palautelomake workerin oikealla koodilla,
  kantautuminen Luiniin ja Latomon plussa.
- `NODE_PATH=$(npm root -g) node luin/kehitys/posti-testi.js [kuvakansio]`: postilaatikko ja merkintäposti kahdella
  laitteella workerin oikealla koodilla (muistissa oleva KV).
- `NODE_PATH=$(npm root -g) node luin/kehitys/hakuteos-pesukone.js [--nayta] [--elava] [--sarja s] [osoitteet]`: sovitteiden oikeat
  artikkelit lisäosan, Latomon ja md.js:n läpi; jäänteiden, virheiden ja rikkinäisten lähdelinkkien pitää olla 0. Ennen ja jälkeen
  samalla välimuistilla: ensimmäinen ajo `--ulos A`, toinen `--ulos B --vertaa A` (muuttuneet rivit artikkeleittain; sama
  `snellman-pesukone.js`:ssä). Tarkistussivua (PMC:n reCAPTCHA, Cloudflare) ei tallenneta eikä kierretä selaimella: se on
  pääsynvalvontaa. Pesukone luettelee sen sivut; hae ne myöhemmin harvemmin. `--elava`: sivun omat skriptit, tyylit ja kirjasimet verkosta (asiakirja yhä välimuistista), kun
  sisältö syntyy vasta skriptistä (MathJax).
- `NODE_PATH=$(npm root -g) node luin/kehitys/sep-pesukone.js [--nayta]`: seitsemän SEP-artikkelia lisäosan, Latomon ja
  md.js:n läpi; lähdelinkkien oikeellisuus ja linkittämättä jääneet (opas 3.4).
- `NODE_PATH=$(npm root -g) node luin/kehitys/snellman-pesukone.js [--vali kansio]`: Snellmanin koko korpus (2 949 asiakirjaa)
  lisäosan, Latomon ja md.js:n läpi, teksti sanoittain lähteeseen; kun muutat Snellman-sovitetta tai `ladonta: asiakirja`a,
  kadonneiden sanojen, viitesanojen, varoitusten ja jäänteiden pitää olla 0 (supersalmiakin ehto). Välimuistin täyttö kestää noin tunnin.
- `NODE_PATH=$(npm root -g) node luin/kehitys/sisalmys-vali-testi.js [kuvakansio]`: osanvaihtojen kohdat Sisälmyksessä.
- `NODE_PATH=$(npm root -g) node luin/kehitys/laatikkolause-testi.js [kuvakansio]`: laatikkolauseen arpoja ja Latomon Arvo.
- `NODE_PATH=$(npm root -g) node luin/kehitys/huiluta-testi.js [kuvakansio]`: pinon tekstin huilutus kahdella laitteella (myös `#u=`-tekstit).
- `NODE_PATH=$(npm root -g) node luin/kehitys/postihuilu-testi.js [kuvakansio]`: huilun geometria, `huilu.js?v=` kuvio asetuksissa, pinossa ei Postihuilua ja Soita postihuilua.
- `NODE_PATH=$(npm root -g) node luin/kehitys/laatikko-uusinta-testi.js`: pinon laatikkohaun uusinta KV:n listausviiveen aikana, myös Soita postihuilua -painallusten jälkeen (sivun kello kelataan).
- `NODE_PATH=$(npm root -g) node luin/kehitys/laatikko-kuittaus-testi.js`: Postihuilun kuittaukset vastaanottajalla (käsikirjastoon kantautunut, kantautumaton syineen, automaattisen haun hiljaisuus, asetukset).
- `NODE_PATH=$(npm root -g) node luin/kehitys/laitos-testi.js [kuvakansio]`: tiedot ja uusi laitos pinosta Latomoon ja takaisin
  (myös tekijä- ja aikarivin päivitys).
- `NODE_PATH=$(npm root -g) node luin/kehitys/takaisinluku-testi.js [kuvakansio]`: merkinnöin imuroitu .md ja .txt Latomon kautta
  uudeksi tekstiksi (merkinnät tasan samoissa kohdissa, Peru, ilman merkintöjä, muokattu tiedosto, omat CriticMarkupin merkit ja
  erottumattomien kirurginen valinta) sekä verkko-osoitteen alleviivaus kokonaan tai ei ollenkaan.
- `NODE_PATH=$(npm root -g) node luin/kehitys/omappi-testi.js [kuvakansio]`: ö-mappi, sen linkin rengas ja kellarin otsikon kampi.
- `NODE_PATH=$(npm root -g) node luin/kehitys/sivustot-testi.js [kuvakansio]`: tuettujen sivustojen haku, korisuodattimet ja otsikkohaku.
- `NODE_PATH=$(npm root -g) node luin/kehitys/linkki-testi.js [kuvakansio]`: Lataa md, Linkitä tiedostoon ja valikkojärjestys.
- `NODE_PATH=$(npm root -g) node luin/kehitys/ulkoklikkaus-testi.js [kuvakansio]`: laatikon ohi napautus hiirellä ja kosketuksella, kopioi linkki -napin vihje.
- `NODE_PATH=$(npm root -g) node luin/kehitys/valikko-testi.js [kuvakansio]`: ponnahdusvalikko pienellä ruudulla (vieritys, puolikas nappi, kierto, näppäimistö, leveys).
- `NODE_PATH=$(npm root -g) node luin/kehitys/pdf-testi.js [kuvakansio]`: Imuroi › PDF (valikko, lataus, edistyminen, A4, metatiedot,
  kirjanmerkit, linkit, merkit kirjasimissa, lukimen lohkotyylit PDF:ssä, lomitettu käännös ei muuta avointa tekstiä; teksti pdftotextillä, jos se on).
- `NODE_PATH=$(npm root -g) node luin/kehitys/imurointi-testi.js [kuvakansio]`: imurointiasetukset (valikko ja oletukset, .md tavulleen,
  merkinnät CriticMarkupina ja md.js:n todennus, pelkkä teksti, osioiden avaus, tekstikoko, PDF:n formaatit, rivin mitta, alleviivaukset ja mustavalko).
- `NODE_PATH=$(npm root -g) node luin/kehitys/porras-testi.js [kuvakansio]`: porrasvalikko (rakenne, rinnakkain ja sisäkkäin, ankkurit, kierto, HYLLYTYS eri sijainneissa, pöly ja sen säilyminen siirroissa).
- `NODE_PATH=$(npm root -g) node luin/kehitys/sahkopaperi-testi.js [kuvakansio]`: sähköpapyrosointi, vatkaus, Oletusasetukset, Sysi ja TCF-valkaisu.
- `NODE_PATH=$(npm root -g) node luin/kehitys/raskas-testi.js [kuvakansio]`: raskaan tekstin ladonta kerralla Asetusten sulkiessa.
- `NODE_PATH=$(npm root -g) node luin/kehitys/lomitus-testi.js [kuvakansio]`: lomitetun käännöksen palstojen värit (sama ja eri kirjaimisto, mobiili, Sysi, Kielet).
- `NODE_PATH=$(npm root -g) node luin/kehitys/lomitus-kopio-testi.js [kuvakansio]`: lomitetun käännöksen kopio Kielet-tiloissa (vain näkyvä
  teksti; Ctrl+C, valikon ja alleviivauksen kopiot, molemmat maalaustavat, 1280 ja 412 px).
- `NODE_PATH=$(npm root -g) node luin/kehitys/lomitus-merkinta-testi.js [kuvakansio]`: lomitetun käännöksen valinta yhtä kieltä (luonnos,
  alleviivaus, kopio, lausekäännös, sanaselitys) Kielet-tiloissa ja kielirajan yli, merkintä samana tilanvaihdon jälkeen, 1280 ja 412 px.
- `NODE_PATH=$(npm root -g) node luin/kehitys/tallennus-testi.js [kuvakansio]`: tekstikanta (siirto localStoragesta, iso teksti, ilman IndexedDB:tä) ja pinon tusina.
- `NODE_PATH=$(npm root -g) node luin/kehitys/valmis-testi.js`: valmis teksti (osuma, sama HTML ja doc, tavutuksen vaihto, muuttunut teksti, poisto, enintään kuusi).
- `NODE_PATH=$(npm root -g) node luin/kehitys/silta-testi.js [kuvakansio]`: Android-kääreen silta Luinin sivuilla mobiiliselaimessa.
- `node docs/viitteet/vertaa-luin.js`: viitteen kokoaminen Teologian tyylin esimerkkejä vasten.
- `NODE_PATH=$(npm root -g) node luin/kehitys/sanaselitys-testi.js [kuvakansio] [--ei-taittoa]`: sanaselitys tekosanastolla, lopussa sanaselityssivu, sen kielivalikko, tekotermipankki ja sanakirjavalikko (muut sanakirjat tekoaineistolla).
- `NODE_PATH=$(npm root -g) node luin/kehitys/vakiosivu-testi.js [kuvakansio]`: vakiosivujen merkit, paikannin ja Latomon säilytys.
- `NODE_PATH=$(npm root -g) node luin/kehitys/osiohyppy-sana-testi.js`: laidan pitkä painallus sanalla, Sukkela sanaselitys ja osiohyppy.
- `NODE_PATH=$(npm root -g) node luin/kehitys/osiohyppy-taso-testi.js`: osiohypyn merkkipaalun taso (Valtio, artikkeli, pitkä teksti, pelkät kohdat).
  Wikisanakirja antaa pilvikontista GET-pyynnöille 429:n (myös kohteliaalla User-Agentilla ja odottaen); action=parse
  toimii POSTilla, joten jäsennyksen voi kokeilla oikeaa rajapintaa vasten muuntamalla GETit POSTeiksi (`route.fetch`).

### Väliaikaiset tekstit

Kandidaatintutkielma on **väliaikaisesti** repossa (käyttäjän lupa): `luin/tekstit/kant-ja-elainetiikka.md`, pinon
linkki *Kokeiluteksti: Kant ja eläinetiikka* ja `robots.txt`:n rivi `Disallow: /luin/tekstit/`. Samoin
`luin/tekstit/dialectic-of-enlightenment.md` (ilman linkkiä, `luin.html#u=luin/tekstit/dialectic-of-enlightenment.md`).
Kun käyttäjä sanoo kokeilun päättyneen, poista tiedostot, linkki ja robots.txt:n rivi (`md-testi.js` käyttää molempia
fixtureina: korvaa ne ensin). Muita käyttäjän tekstejä ei viedä repoon ilman erillistä lupaa.
`luin/tekstit/burckhardt-renaissance.md` (Gutenberg-sovitteen leike, vapaa teksti) on jaettu jakolinkillä: poisto rikkoo linkin.

### Alatunnisteen ©-merkki

Yleissääntö on juuren CLAUDE.md:n osiossa *Alatunniste*. Luinin sivuilla (`luin.html`, Latomo, Latomon ohje,
lisäosan tietosuojasivu, palaute, tuetut sivustot, sanaselitys) ©-merkki on SVG: suora salmiakki, yhtä leveä kuin korkea (käyttäjän päätös), ja sen sisällä
Literatan oman ©-merkin sisempi C 1,1-kertaisena (`aria-label="©"`, `margin-right: .15em`). Muiden ohjelmien alatunnisteissa on tavallinen ©.
