#!/bin/bash
# VideoKoti: b-palat leikkauslistasta mp4:ksi.
#
#   bash vie.sh "/polku/työkansioon"          kaikki leikkauslistan b-palat
#   bash vie.sh "/polku/työkansioon" 1 3 4    vain nämä (numerot leikkauslistan "== b N ==" -otsikoista)
#
# Lukee työkansion lahde.txt:n ja leikkauslista.txt:n ja pakkaa palat suoraan alkuperäisistä VOBeista (ei
# katselukopiosta) kansioon <työkansio>/vienti/<c>/<nimi>.mp4; ilman c:tä suoraan vienti/-kansioon. Jokaisen palan
# viereen tulee sivudokumentti <nimi>.txt (nimi, c, ihmiset, paikat, a-portaat sekunteina palan alusta, lähde).
# Kuva: lomittelun purku 50 kuvaan/s, neliöpikselit (4:3 → 768 × 576), H.264. Ääni AAC. Muita säätöjä ei ole.
# Kaikki valitut palat tehdään yhdellä levyn läpiluvulla. ERIKSEEN=1 bash vie.sh … tekee palat yksi kerrallaan
# (hitaampi: levy luetaan alusta jokaista palaa varten).

set -u
virhe() { printf '\nVIRHE: %s\n' "$*" >&2; exit 1; }

[ $# -ge 1 ] || virhe 'anna työkansio: bash vie.sh "/polku/työkansioon" [numerot]'
command -v ffmpeg >/dev/null 2>&1 || virhe 'ffmpeg puuttuu.'
TYO="${1%/}"; shift
[ -f "$TYO/lahde.txt" ] || virhe "työkansiossa ei ole lahde.txt:tä (aja ensin valmistele.sh): $TYO"
[ -f "$TYO/leikkauslista.txt" ] || virhe "työkansiossa ei ole leikkauslista.txt:tä (aja Reaperissa VideoKoti-Vie): $TYO"
TYO="$(cd "$TYO" && pwd)"

TMP="$(mktemp -d /tmp/videokoti.XXXXXX)" || virhe 'väliaikaiskansiota ei voi tehdä.'
trap 'rm -rf "$TMP"' EXIT

# Lähde: VOBit oikeassa järjestyksessä, koot tarkistetaan.
LEVY="$(sed -n 's/^kansio: //p' "$TYO/lahde.txt" | head -1)"
[ -d "$LEVY" ] || virhe "levyn kansiota ei löydy: $LEVY
Jos levy on siirtynyt, korjaa kansio-rivi tiedostossa $TYO/lahde.txt."
N=0; CONCAT="concat:"
while IFS="$(printf '\t')" read -r tiedosto koko alku; do
  N=$((N + 1))
  [ -f "$LEVY/$tiedosto" ] || virhe "VOB puuttuu: $LEVY/$tiedosto"
  [ "$(wc -c < "$LEVY/$tiedosto" | tr -d ' ')" = "$koko" ] || virhe "VOBin koko on muuttunut: $tiedosto"
  ln -s "$LEVY/$tiedosto" "$TMP/$N.vob"
  [ $N -gt 1 ] && CONCAT="$CONCAT|"
  CONCAT="$CONCAT$TMP/$N.vob"
done <<EOF
$(sed -n 's/^vob: //p' "$TYO/lahde.txt")
EOF
[ $N -gt 0 ] || virhe "lahde.txt:ssä ei ole VOB-rivejä."
RUUTUJA="$(sed -n 's/^ruutuja: //p' "$TYO/lahde.txt" | head -1)"

INFO="$(ffmpeg -hide_banner -nostdin -probesize 100M -analyzeduration 100M -i "$CONCAT" 2>&1)"
AANI=0; echo "$INFO" | grep -q 'Audio:' && AANI=1

# Leikkauslista → suunnitelma, ffmpegin suodinketju ja sivudokumentit.
perl - "$TYO" "$RUUTUJA" "$AANI" "$TMP" ${@+"$@"} <<'PERL' || exit 1
use strict; use warnings;
my ($tyo, $ruutuja, $aani, $tmp, @valitut) = @ARGV;
my $levy = (split m{/}, $tyo)[-1];
open(my $fh, '<', "$tyo/leikkauslista.txt") or die "leikkauslista.txt ei aukea\n";
my (@b, $nyt);
while (my $r = <$fh>) {
  $r =~ s/\r?\n$//;
  if ($r =~ /^==\s*b\s+(\d+)/) { $nyt = { n => $1 }; push @b, $nyt; next }
  next unless $nyt && $r =~ /^([^:#][^:]*):\s?(.*)$/;
  $nyt->{$1} = $2;
}
die "Leikkauslistassa ei ole yhtään b-palaa.\n" unless @b;
my %valittu = map { $_ => 1 } @valitut;
my @tyo = @valitut ? grep { $valittu{$_->{n}} } @b : @b;
for my $v (@valitut) { die "Leikkauslistassa ei ole b-palaa $v.\n" unless grep { $_->{n} == $v } @b }
sub tc { my $f = shift; sprintf '%d:%02d:%02d:%02d', int($f / 90000), int($f / 1500) % 60, int($f / 25) % 60, $f % 25 }
sub siisti { my $s = shift // ''; $s =~ s{[/:\\]}{-}g; $s =~ s/[\x00-\x1f]//g; $s =~ s/^[\s.]+|\s+$//g; $s }
# Nimet koko listan yli, jotta samanniminen pala saa saman (2)-päätteen, vietiinpä se yksin tai muiden kanssa.
my (%kaytetty, @filt, @split, @asplit);
for my $p (@b) {
  my $nimi = siisti($p->{nimi}); $nimi = sprintf('b%02d %s', $p->{n}, $levy) if $nimi eq '';
  my $c = siisti($p->{c});
  my $pohja = ($c ne '' ? "$c/" : '') . $nimi;
  my $u = $pohja; my $i = 2;
  while ($kaytetty{lc $u}) { $u = "$pohja ($i)"; $i++ }
  $kaytetty{lc $u} = 1;
  $p->{polku} = $u;
}
open(my $plan, '>', "$tmp/suunnitelma.txt") or die;
my $k = 0;
for my $p (@tyo) {
  my ($s) = ($p->{alku} // '') =~ /(\d+)/; my ($e) = ($p->{loppu} // '') =~ /(\d+)/;
  die "b $p->{n}: alku tai loppu puuttuu.\n" unless defined $s && defined $e;
  die "b $p->{n}: loppu ($e) ei ole alun ($s) jälkeen.\n" unless $e > $s;
  die "b $p->{n}: loppu ($e) on levyn lopun ($ruutuja) jälkeen.\n" if $ruutuja =~ /^\d+$/ && $e > $ruutuja;
  my $u = $p->{polku};
  $k++;
  my $a = $p->{a} // ''; $a =~ s/\([^)]*\)//g;
  my @a = map { sprintf '%.2f', ($_ - $s) / 25 } grep { $_ > $s && $_ < $e } ($a =~ /(\d+)/g);
  open(my $sd, '>', "$tmp/$k.txt") or die;
  print $sd "# VideoKoti: b-palan tiedot. a = porraskohdat sekunteina palan alusta.\n";
  print $sd "nimi: ", ($p->{nimi} // ''), "\n", "c: ", ($p->{c} // ''), "\n";
  print $sd "ihmiset: ", ($p->{ihmiset} // ''), "\n", "paikat: ", ($p->{paikat} // ''), "\n";
  print $sd "a: ", join(', ', @a), "\n";
  print $sd "huom: ", ($p->{huom} // ''), "\n" if defined $p->{huom} && $p->{huom} ne '';
  printf $sd "lähde: %s, ruudut %d–%d (%s–%s)\n", $levy, $s, $e, tc($s), tc($e);
  close $sd;
  printf $plan "%d\t%d\t%s\t%s\n", $k, $p->{n}, $u, sprintf('%s–%s', tc($s), tc($e));
  push @split, "[s$k]"; push @asplit, "[t$k]";
  my $v = "trim=start_frame=$s:end_frame=$e,setpts=PTS-STARTPTS,yadif=1:-1:0,scale=trunc(ih*dar/2)*2:ih,setsar=1[v$k]";
  my $au = sprintf("atrim=start_sample=%d:end_sample=%d,asetpts=PTS-STARTPTS[a$k]", $s * 1920, $e * 1920);
  push @filt, "[s$k]$v"; push @filt, "[t$k]$au" if $aani;
  open(my $yksi, '>', "$tmp/suodin-$k.txt") or die;
  print $yksi "[0:v:0]setpts=N/(25*TB),$v", ($aani ? ";[0:a:0]asetpts=N/SR/TB,$au" : '');
  close $yksi;
}
close $plan;
my $f = "[0:v:0]setpts=N/(25*TB),split=$k" . join('', @split);
$f .= ";[0:a:0]asetpts=N/SR/TB,asplit=$k" . join('', @asplit) if $aani;
open(my $ff, '>', "$tmp/suodin.txt") or die; print $ff join(';', $f, @filt); close $ff;
PERL
[ -s "$TMP/suunnitelma.txt" ] || exit 1

ULOS="$TYO/vienti"
koodaus() { # lisää taulukkoon K palan $1 ulostulon tiedostoon $2
  [ $AANI = 1 ] && K+=(-map "[a$1]" -c:a aac -b:a 192k)
  K+=(-map "[v$1]" -c:v libx264 -preset fast -crf 20 -profile:v high -pix_fmt yuv420p -fps_mode passthrough
    -movflags +faststart "$2")
}
aja() { # $1 = suodinketju, loput = ulostulot
  local suodin="$1"; shift
  ffmpeg -hide_banner -nostdin -v error -stats -y \
    -probesize 100M -analyzeduration 100M -reinit_filter 0 -i "$CONCAT" \
    -filter_complex "$suodin" "$@" || virhe 'ffmpeg keskeytyi; keskeneräiset tiedostot ovat nimellä .kesken-N.mp4.'
}
echo "Levy:  $LEVY"
echo "Vienti: $ULOS"
echo
while IFS="$(printf '\t')" read -r k n polku aika; do
  printf '  b %s  %s  →  %s.mp4\n' "$n" "$aika" "$polku"
  mkdir -p "$(dirname "$ULOS/$polku")" || virhe "kansiota ei voi tehdä: $(dirname "$ULOS/$polku")"
done < "$TMP/suunnitelma.txt"
echo

if [ "${ERIKSEEN:-0}" = 1 ]; then
  while IFS="$(printf '\t')" read -r k n polku aika; do
    echo "b $n"
    K=(); koodaus "$k" "$(dirname "$ULOS/$polku")/.kesken-$k.mp4"
    aja "$(cat "$TMP/suodin-$k.txt")" "${K[@]}" < /dev/null
  done < "$TMP/suunnitelma.txt"
else
  K=()
  while IFS="$(printf '\t')" read -r k n polku aika; do
    koodaus "$k" "$(dirname "$ULOS/$polku")/.kesken-$k.mp4"
  done < "$TMP/suunnitelma.txt"
  aja "$(cat "$TMP/suodin.txt")" "${K[@]}"
fi

echo
while IFS="$(printf '\t')" read -r k n polku aika; do
  kansio="$(dirname "$ULOS/$polku")"
  mv -f "$kansio/.kesken-$k.mp4" "$ULOS/$polku.mp4" && mv -f "$TMP/$k.txt" "$ULOS/$polku.txt" \
    || virhe "tiedostoa ei voi nimetä: $ULOS/$polku.mp4"
  printf '  valmis: %s.mp4 (%s Mt)\n' "$polku" "$(( $(wc -c < "$ULOS/$polku.mp4") / 1000000 ))"
done < "$TMP/suunnitelma.txt"
echo
echo "Valmis: $ULOS"
