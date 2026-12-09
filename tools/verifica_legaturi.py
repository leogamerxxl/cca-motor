#!/usr/bin/env python3
"""Verifică legăturile relative din toate fișierele Markdown ale depozitului.

    python3 tools/verifica_legaturi.py            # toate fișierele .md (fără node_modules și .git)
    python3 tools/verifica_legaturi.py --arhiva   # include și arhiva/ (copiile înghețate au legături vechi)

Pentru fiecare legătură [text](cale) sau ![text](cale) care nu este URL extern verifică:
  - că fișierul sau folderul țintă există (căile sunt relative la fișierul .md, cu %XX decodat);
  - că ancora #... există în fișierul .md țintă, după regula GitHub de generare a ancorelor din titluri.
Codul de ieșire este 1 dacă există legături rupte.
"""
import re
import sys
import unicodedata
from pathlib import Path
from urllib.parse import unquote

RAD = Path(__file__).resolve().parent.parent
EXCLUS = {"node_modules", ".git"}
LEG = re.compile(r"!?\[(?:[^\[\]]|\[[^\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
TITLU = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")


def ancora(text):
    """Ancora GitHub a unui titlu: litere mici, fără punctuație (păstrează litere, cifre, _ și -), spațiu → -."""
    text = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", text)      # legături: doar textul
    text = re.sub(r"<[^>]+>", "", text)                          # etichete HTML
    text = text.replace("`", "").replace("*", "")
    text = text.strip().lower()
    out = []
    for ch in text:
        cat = unicodedata.category(ch)
        if ch in "-_ " or cat[0] in "LN" or cat == "Mn":
            out.append("-" if ch == " " else ch)
    return "".join(out)


def ancore(cale, cache={}):
    if cale not in cache:
        vazute, rez = {}, set()
        in_cod = False
        for linie in cale.read_text(encoding="utf-8").splitlines():
            if linie.lstrip().startswith("```"):
                in_cod = not in_cod
                continue
            m = None if in_cod else TITLU.match(linie)
            if m:
                a = ancora(m.group(2))
                k = vazute.get(a, 0)
                vazute[a] = k + 1
                rez.add(a if k == 0 else f"{a}-{k}")
            for idm in re.findall(r'<a\s+(?:name|id)="([^"]+)"', linie):
                rez.add(idm)
        cache[cale] = rez
    return cache[cale]


def fisiere_md(cu_arhiva):
    for p in sorted(RAD.rglob("*.md")):
        parti = set(p.relative_to(RAD).parts)
        if parti & EXCLUS:
            continue
        if not cu_arhiva and p.relative_to(RAD).parts[0] == "arhiva" and p.name != "README.md":
            continue
        yield p


def verifica(cu_arhiva=False):
    rupte, total = [], 0
    for md in fisiere_md(cu_arhiva):
        in_cod = False
        for nr, linie in enumerate(md.read_text(encoding="utf-8").splitlines(), 1):
            if linie.lstrip().startswith("```"):
                in_cod = not in_cod
                continue
            if in_cod:
                continue
            for tinta in LEG.findall(linie):
                if re.match(r"^[a-z][a-z0-9+.-]*:", tinta, re.I) or tinta.startswith("//"):
                    continue                                       # http:, https:, mailto: ...
                total += 1
                cale_txt, _, anc = tinta.partition("#")
                tinta_p = (md.parent / unquote(cale_txt)).resolve() if cale_txt else md
                if not tinta_p.exists():
                    rupte.append((md, nr, tinta, "fișierul nu există"))
                    continue
                if anc and tinta_p.suffix == ".md":
                    if unquote(anc).lower() not in ancore(tinta_p):
                        rupte.append((md, nr, tinta, "ancora nu există"))
    return total, rupte


if __name__ == "__main__":
    total, rupte = verifica("--arhiva" in sys.argv)
    for md, nr, tinta, motiv in rupte:
        print(f"{md.relative_to(RAD)}:{nr}: {tinta} – {motiv}")
    print(f"{total} legături relative verificate, {len(rupte)} rupte")
    sys.exit(1 if rupte else 0)
