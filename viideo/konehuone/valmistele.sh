#!/bin/bash
# VideoKoti: yhden DVD-levyn valmistelu leikkausta varten.
#
#   bash valmistele.sh "/polku/levyn kansioon" ["/polku/työkansioon"]
#
# Levyn kansiossa ovat DVD:n VOB-tiedostot (nimet saavat olla mitä tahansa). Alkuperäisiin ei kirjoiteta.
# Työkansio on oletuksena levyn kansion vieressä: <yläkansio>/_VideoKoti/<levyn kansion nimi>/. Sinne tulee:
#   lahde.txt       VOBien oikea järjestys (päätelty levyn sisäisistä sektoriosoitteista) ja koot
#   katselu.mp4     kevyt katselukopio Reaperiin: 25 kuvaa/s, ruutu n = levyn ruutu n
#   ehdokkaat.txt   kuvan äkkivaihdot ja mustat kohdat (kameran käynnistys/pysäytys -ehdokkaat)
# Kynnystä voi säätää: KYNNYS=8 bash valmistele.sh … (oletus 12; pienempi antaa enemmän ehdokkaita).

set -u
KYNNYS="${KYNNYS:-12}"

virhe() { printf '\nVIRHE: %s\n' "$*" >&2; exit 1; }

[ $# -ge 1 ] || virhe 'anna levyn kansio: bash valmistele.sh "/polku/levyn kansioon"'
command -v ffmpeg >/dev/null 2>&1 || virhe 'ffmpeg puuttuu (ks. ohjeen kohta 1).'
command -v perl >/dev/null 2>&1 || virhe 'perl puuttuu.'

LEVY="${1%/}"
[ -d "$LEVY" ] || virhe "kansiota ei löydy: $LEVY"
LEVY="$(cd "$LEVY" && pwd)"
NIMI="$(basename "$LEVY")"
TYO="${2:-$(dirname "$LEVY")/_VideoKoti/$NIMI}"
mkdir -p "$TYO" || virhe "työkansiota ei voi tehdä: $TYO"
TYO="$(cd "$TYO" && pwd)"

TMP="$(mktemp -d /tmp/videokoti.XXXXXX)" || virhe 'väliaikaiskansiota ei voi tehdä.'
trap 'rm -rf "$TMP"' EXIT

echo "Levy:      $LEVY"
echo "Työkansio: $TYO"
echo
echo "1/3  VOBien järjestys"

# Jokaisen VOBin alussa on DVD:n navigointipaketti, johon on kirjoitettu sen sektorin numero koko nimikesarjan
# alusta. Siitä saadaan tiedoston paikka sarjassa, vaikka nimet ja aikaleimat olisivat muuttuneet.
# Valikko-VOBit (VIDEO_TS.VOB ja VTS_xx_0.VOB) eivät kuulu sarjaan.
perl - "$LEVY" > "$TMP/jarjestys.txt" <<'PERL' || exit 1
use strict; use warnings;
my $dir = shift;
opendir(my $dh, $dir) or die "Kansiota ei voi lukea: $dir\n";
my @vob = sort grep { /\.vob$/i && !/^VIDEO_TS\.VOB$/i && !/^VTS_\d\d_0\.VOB$/i && !/^\._/ } readdir $dh;
closedir $dh;
die "Kansiossa ei ole nimikkeiden VOB-tiedostoja.\n" unless @vob;
my @rows;
for my $f (@vob) {
  my $p = "$dir/$f"; my $size = -s $p;
  open(my $fh, '<:raw', $p) or die "Ei aukea: $f\n";
  my ($idx, $lbn);
  for my $i (0 .. 8191) {                      # 16 Mt riittää: navigointipaketti on vähintään sekunnin välein
    my $r = read($fh, my $s, 2048); last unless $r && $r == 2048;
    if (substr($s, 0x26, 4) eq "\0\0\1\xBF" && substr($s, 0x400, 4) eq "\0\0\1\xBF" && ord(substr($s, 0x406, 1)) == 1) {
      ($idx, $lbn) = ($i, unpack('N', substr($s, 0x40B, 4))); last;
    }
  }
  close $fh;
  die "Tiedostosta $f ei löytynyt DVD:n navigointipakettia; onko se DVD-Videon VOB?\n" unless defined $lbn;
  warn "Huom: $f ei ole tasan 2048 tavun sektoreita ($size tavua).\n" if $size % 2048;
  push @rows, [$lbn - $idx, $size, $f];
}
@rows = sort { $a->[0] <=> $b->[0] } @rows;
my $ok = 1; my $odotus = 0;
for my $r (@rows) {
  if ($r->[0] != $odotus) {
    $ok = 0;
    if ($r->[0] > $odotus) { warn sprintf "Huom: ennen tiedostoa %s puuttuu %d sektoria (%.0f Mt). Puuttuuko VOB?\n", $r->[2], $r->[0] - $odotus, ($r->[0] - $odotus) * 2048 / 1e6 }
    else { warn "Huom: tiedosto $r->[2] menee päällekkäin edellisen kanssa. Onko kansiossa ylimääräinen VOB?\n" }
  }
  $odotus = $r->[0] + int($r->[1] / 2048);
}
print join("\t", @$_), "\n" for @rows;
print STDERR $ok ? "Järjestys on aukoton.\n" : "Järjestyksessä on aukko tai päällekkäisyys (yllä).\n";
PERL

N=0
CONCAT="concat:"
while IFS="$(printf '\t')" read -r alku koko tiedosto; do
  N=$((N + 1))
  printf '     %d. %s\n' "$N" "$tiedosto"
  ln -s "$LEVY/$tiedosto" "$TMP/$N.vob"
  [ $N -gt 1 ] && CONCAT="$CONCAT|"
  CONCAT="$CONCAT$TMP/$N.vob"
done < "$TMP/jarjestys.txt"

INFO="$(ffmpeg -hide_banner -nostdin -probesize 100M -analyzeduration 100M -i "$CONCAT" 2>&1)"
echo "$INFO" | grep -q 'Video:' || virhe "ffmpeg ei löydä videota: $(echo "$INFO" | tail -3)"
echo "$INFO" | grep 'Video:' | head -1 | grep -q '25 fps' || echo "Huom: video ei näytä olevan 25 kuvaa/s (PAL); ruutunumerot olettavat 25:n."
AMAP=(); AFILT=""
if echo "$INFO" | grep -q 'Audio:'; then
  AFILT=";[0:a:0]asetpts=N/SR/TB[a]"
  AMAP=(-map "[a]" -c:a aac -b:a 128k)
else
  echo "Huom: levyllä ei ole ääntä."
fi

echo
echo "2/3  Katselukopio ja ehdokkaat (kestää noin levyn mittaisen ajan tai vähemmän)"
# Aikaleimat lasketaan ruutujen ja näytteiden määrästä, ei levyn omista aikaleimoista: nimikkeiden rajoilla ne
# alkavat alusta. Vientikomento laskee ruudut täsmälleen samoin.
ffmpeg -hide_banner -nostdin -v error -stats -y \
  -probesize 100M -analyzeduration 100M -reinit_filter 0 -i "$CONCAT" \
  -filter_complex "[0:v:0]setpts=N/(25*TB),yadif=0:-1:0,scale=480:360,setsar=1,split=2[k][d];[d]scale=128:96,scdet=threshold=100,blackdetect=d=0.2:pic_th=0.95,metadata=mode=print:file=$TMP/meta.txt,nullsink$AFILT" \
  -map "[k]" -c:v libx264 -preset veryfast -crf 26 -g 25 -bf 0 -pix_fmt yuv420p \
  ${AMAP[@]+"${AMAP[@]}"} -fps_mode passthrough -video_track_timescale 25 -movflags +faststart \
  "$TMP/katselu.mp4" || virhe 'ffmpeg keskeytyi.'

echo
echo "3/3  Kirjoitan tiedostot"
mv -f "$TMP/katselu.mp4" "$TYO/katselu.mp4" || virhe 'katselukopiota ei voi siirtää työkansioon.'

# Ehdokkaat: äkkivaihto (scdet-pisteet; paikallinen huippu ±12 ruutua, pisteet ≥ KYNNYS) sekä mustan alku ja loppu.
perl - "$TMP/meta.txt" "$KYNNYS" > "$TMP/ehdokkaat.txt" 2> "$TMP/ruutuja.txt" <<'PERL' || virhe 'ehdokkaiden laskenta epäonnistui.'
use strict; use warnings;
my ($file, $kynnys) = @ARGV;
open(my $fh, '<', $file) or die;
my ($n, @score, @c) = (-1);
while (<$fh>) {
  if (/^frame:(\d+)/) { $n = $1; next }
  if (/^lavfi\.scd\.score=([\d.]+)/) { $score[$n] = $1; next }
  push @c, [$n, 'musta alkaa', ''] if /^lavfi\.black_start=/;
  push @c, [$n, 'musta loppuu', ''] if /^lavfi\.black_end=/;
}
my $last = $n;
for my $i (1 .. $last) {
  my $s = $score[$i] // 0; next if $s < $kynnys;
  my $huippu = 1;
  for my $j ($i - 12 .. $i + 12) { next if $j == $i || $j < 0 || $j > $last; my $t = $score[$j] // 0;
    if ($t > $s || ($t == $s && $j < $i)) { $huippu = 0; last } }
  push @c, [$i, 'vaihto', sprintf('%.0f', $s)] if $huippu;
}
sub tc { my $f = shift; sprintf '%d:%02d:%02d:%02d', int($f / 90000), int($f / 1500) % 60, int($f / 25) % 60, $f % 25 }
print "# VideoKoti: leikkauskohtien ehdokkaat. ruutu = levyn ruutu (25/s) alusta; aika h:mm:ss:ruutu\n";
print "# ruutu\taika\tlaji\tvahvuus\n";
printf "%d\t%s\t%s\t%s\n", $_->[0], tc($_->[0]), $_->[1], $_->[2] for sort { $a->[0] <=> $b->[0] } @c;
print STDERR $last + 1, "\n";
PERL
RUUTUJA="$(cat "$TMP/ruutuja.txt")"
EHDOKKAITA="$(grep -vc '^#' "$TMP/ehdokkaat.txt")"
mv -f "$TMP/ehdokkaat.txt" "$TYO/ehdokkaat.txt"

{
  echo "# VideoKoti: levyn lähde. valmistele.sh kirjoitti tämän."
  echo "# Jos levyn kansio siirtyy, korjaa vain kansio-rivi. VOB-rivien järjestys on levyn oikea järjestys."
  echo "kansio: $LEVY"
  echo "ruutuja: $RUUTUJA"
  echo "kuvanopeus: 25"
  while IFS="$(printf '\t')" read -r alku koko tiedosto; do
    printf 'vob: %s\t%s\t%s\n' "$tiedosto" "$koko" "$alku"
  done < "$TMP/jarjestys.txt"
} > "$TYO/lahde.txt"

echo
echo "Valmis. Levyllä on $RUUTUJA ruutua ($((RUUTUJA / 1500)) min $(((RUUTUJA / 25) % 60)) s) ja $EHDOKKAITA ehdokasta."
echo "Työkansio: $TYO"
