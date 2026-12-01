#!/usr/bin/env python3
# PreToolUse-koukku: Luinin perusmuoto on aina "luin" (luin–lukimen kuten soitin–soittimen). Hylkää Bash-, Edit- ja
# Write-kutsun, jonka syötteessä on väärä takaperoinen perusmuoto kokonaisena sanana (taivutetut "lukimen",
# "lukinta" ym. sallitaan). Poikkeus: .claude/rules/luin.md, jossa sääntö itse mainitsee sanan.
# Sana kootaan osista, jotta tämä tiedosto ei sisällä sitä.
import json, re, sys

SANA = 'luk' + 'in'
d = json.load(sys.stdin)
syote = d.get('tool_input') or {}
polku = str(syote.get('file_path') or '')
if polku.endswith('.claude/rules/luin.md'):
    sys.exit(0)
teksti = json.dumps(syote, ensure_ascii=False)
if re.search(r'(?<!\w)' + SANA + r'(?!\w)', teksti, re.IGNORECASE):
    print('Hylätty: sanaa "' + SANA + '" ei ole. Perusmuoto on aina "luin" (luin–lukimen kuten soitin–soittimen). '
          'Korjaa sana ja yritä uudelleen.', file=sys.stderr)
    sys.exit(2)
sys.exit(0)
