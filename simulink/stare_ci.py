#!/usr/bin/env python3
"""Starea testelor Simulink din GitHub Actions și tabelul de rezultate din simulink/README.md.

    python3 simulink/stare_ci.py scrie simscape build=success capturi=success ...
        Folosit de pasul de commit din .github/workflows/simscape.yml și vehicul.yml. Scrie secțiunea fluxului
        în simulink/rezultate/stare_ci.json: commitul testat, numele fluxului, rularea și rezultatul fiecărui pas
        (steps.<id>.outcome: success / failure / cancelled / skipped). Pentru fiecare fișier de rezultate
        păstrează și commitul la care valorile lui s-au schimbat ultima dată („scris_la”).
    python3 simulink/stare_ci.py readme
        Rescrie blocurile <!-- AUTO:... --> din simulink/README.md din rezultate/*.json și stare_ci.json.
    python3 simulink/stare_ci.py uneste simscape SECTIUNE.json
        În pasul de commit, după git pull --rebase: păstrează secțiunile celuilalt flux de pe server și pune
        secțiunea acestui flux din SECTIUNE.json (scrisă de „scrie” când STARE_CI_SECTIUNE este setată).

Numai biblioteca standard Python, ca să ruleze direct pe mașina GitHub Actions.
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

AICI = Path(__file__).resolve().parent
RADACINA = AICI.parent
REZ = AICI / "rezultate"
STARE = REZ / "stare_ci.json"
README = AICI / "README.md"

# Pașii testați ai fiecărui flux (id-ul pasului din YAML) și fișierele de rezultate pe care le scrie fiecare.
FLUXURI = {
    "simscape": {
        "yml": ".github/workflows/simscape.yml",
        "pasi": [
            ("build", "construirea și compilarea modelelor Simscape", []),
            ("capturi", "exportul parametrilor modelelor", ["parametri_tractiune.json"]),
            ("incarcator", "încărcătorul CC-CV", ["incarcator.json"]),
            ("pornire", "pornirea cu PWM real", ["pmsm_pornire.json"]),
            ("ciclu", "ciclul P3 scurtat, varianta medie", ["pmsm_ciclu.json"]),
            ("slabire", "slăbirea câmpului până la 220 km/h", ["pmsm_slabire_camp.json"]),
        ],
    },
    "vehicul": {
        "yml": ".github/workflows/vehicul.yml",
        "pasi": [
            ("vbuild", "construirea modelului la nivel de vehicul", []),
            ("cicluri", "ciclul FTP75", ["vehicul_cicluri.json"]),
            ("performanta", "accelerarea la maxim pe pante 0–30 %", ["vehicul_performanta.json"]),
            ("autonomie", "autonomia pe ciclul P3 complet", ["vehicul_autonomie.json"]),
        ],
    },
}
REZULTATE_PERMISE = {"success", "failure", "cancelled", "skipped"}


def git(*args):
    r = subprocess.run(["git", *args], cwd=RADACINA, capture_output=True, text=True)
    return r.returncode, r.stdout.strip()


def citeste(cale, implicit=None):
    try:
        return json.loads(Path(cale).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return implicit


def valori_schimbate(fisier):
    """True dacă fișierul de rezultate diferă de versiunea din commitul curent (sau este nou)."""
    cale = REZ / fisier
    if not cale.exists():
        return False
    rel = str(cale.relative_to(RADACINA))
    if git("ls-files", "--error-unmatch", rel)[0] != 0:
        return True
    return git("diff", "--quiet", "HEAD", "--", rel)[0] == 1


def commit_din_istoric(fisier):
    """Commitul testat care a scris ultima dată fișierul, din mesajul „... from <sha>” al commitului CI."""
    cod, msg = git("log", "-1", "--format=%s", "--", f"simulink/rezultate/{fisier}")
    m = re.search(r"from ([0-9a-f]{7,40})\b", msg) if cod == 0 else None
    if not m:
        return None
    cod, sha = git("rev-parse", "--verify", "--quiet", m.group(1) + "^{commit}")
    return sha if cod == 0 and sha else m.group(1)


def scrie(cheie, perechi):
    if cheie not in FLUXURI:
        sys.exit(f"Flux necunoscut: {cheie} (cunoscute: {', '.join(FLUXURI)})")
    pasi = {}
    for p in perechi:
        nume, _, rezultat = p.partition("=")
        rezultat = rezultat or "skipped"
        if rezultat not in REZULTATE_PERMISE:
            sys.exit(f"Rezultat necunoscut pentru {nume}: {rezultat}")
        pasi[nume] = rezultat
    asteptati = [p[0] for p in FLUXURI[cheie]["pasi"]]
    lipsa = [p for p in asteptati if p not in pasi]
    if lipsa:
        sys.exit(f"Lipsesc pașii {', '.join(lipsa)} pentru fluxul {cheie}.")
    sha = os.environ.get("GITHUB_SHA") or git("rev-parse", "HEAD")[1]
    stare = citeste(STARE, {}) or {}
    vechi = stare.get(cheie, {}).get("fisiere", {})
    fisiere = {}
    for _, _, lista in FLUXURI[cheie]["pasi"]:
        for f in lista:
            if valori_schimbate(f):
                fisiere[f] = sha
            else:
                fisiere[f] = vechi.get(f) or commit_din_istoric(f)
    sectiune = {
        "commit": sha,
        "workflow": os.environ.get("GITHUB_WORKFLOW", cheie),
        "pasi": {p: pasi[p] for p in asteptati},
        "fisiere": fisiere,
    }
    if os.environ.get("GITHUB_RUN_ID"):
        sectiune["run_id"] = int(os.environ["GITHUB_RUN_ID"])
        sectiune["run_url"] = (f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/"
                               f"{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ['GITHUB_RUN_ID']}")
    stare[cheie] = sectiune
    salveaza(stare)
    if os.environ.get("STARE_CI_SECTIUNE"):      # copia secțiunii, pentru „uneste” după git pull --rebase
        Path(os.environ["STARE_CI_SECTIUNE"]).write_text(json.dumps(sectiune, indent=2), encoding="utf-8")
    print(f"stare_ci.json: {cheie} @ {sha[:7]}: " + ", ".join(f"{k}={v}" for k, v in sectiune["pasi"].items()))


def uneste(cheie, fisier_sectiune):
    """După git pull --rebase: celelalte secțiuni vin din ramura de pe server (FETCH_HEAD), secțiunea acestui flux
    din copia scrisă de „scrie”. Așa un flux nu readuce valori vechi ale celuilalt flux, chiar dacă rebase-ul a
    rezolvat un conflict în favoarea commitului CI. Apoi regenerează tabelul din README."""
    cod, txt = git("show", "FETCH_HEAD:simulink/rezultate/stare_ci.json")
    try:
        stare = json.loads(txt) if cod == 0 else {}
    except ValueError:
        stare = {}
    stare[cheie] = json.loads(Path(fisier_sectiune).read_text(encoding="utf-8"))
    salveaza(stare)
    readme()


def salveaza(stare):
    REZ.mkdir(exist_ok=True)
    STARE.write_text(json.dumps(stare, indent=2, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")


# ---------------------------------------------------------------- tabelul din README
def ro(x, d=1):
    """Număr în format românesc: virgulă zecimală, spațiu pentru mii."""
    if x is None:
        return "—"
    s = f"{x:,.{d}f}"
    return s.replace(",", " ").replace(".", ",").replace("-", "−")


def celula(t):
    """Text pentru o celulă de tabel Markdown („|” din formule nu trebuie să închidă celula)."""
    return str(t).replace("|", "\\|")


def verificari(R):
    """Criteriile din verifica_tractiune.m și verifica_vehicul.m, recalculate din valorile salvate în JSON.
    Pentru fiecare fișier: (valorile principale, lista criteriilor (text, îndeplinit))."""
    p = R.get("parametri_tractiune.json") or {}
    bus = p.get("bus")
    out = {}
    if p:
        out["parametri_tractiune.json"] = (
            f"f_PWM invertor {ro(p['finv'] / 1e3, 0)} kHz, DC-DC {ro(p['fdc'] / 1e3, 0)} kHz; L_dc {ro(p['Ldc'] * 1e6, 2)} µH, "
            f"C_dc {ro(p['Cdc'] * 1e3, 3)} mF; R_s {ro(p['Rs'] * 1e3, 1)} mΩ; I_max {ro(p['Imax'], 1)} A; k_V {ro(p['kV'], 2)}",
            [("tensiunea la viteza de colț ≤ U_dc/√3",
              p["verificare"]["U_colt_V"] <= p["verificare"]["Umax_faza_V"])])
    c = R.get("incarcator.json")
    if c:
        cv = c["CV"]
        out["incarcator.json"] = (
            f"CC {ro(c['I_CC_A'], 2)} A (referință {ro(c['I_CC_ref_A'], 2)} A); CV {ro(cv[0]['U_V'], 2)} V "
            f"(referință {ro(c['U_CV_ref_V'], 0)} V), {ro(cv[0]['I_A'], 2)} A; oprire: {ro(cv[1]['I_A'], 4)} A",
            [("|I_CC − ref| < 12 %", abs(c["I_CC_A"] - c["I_CC_ref_A"]) < 0.12 * c["I_CC_ref_A"]),
             ("CV: |U − U_CV| < 0,6 V, I_tăiere < I < I_CC, neoprit",
              abs(cv[0]["U_V"] - c["U_CV_ref_V"]) < 0.6 and c["I_taiere_ref_A"] < cv[0]["I_A"] < c["I_CC_ref_A"]
              and cv[0]["terminat"] == 0),
             ("oprire la I_tăiere: oprit, |I| < 0,2 A", cv[1]["terminat"] == 1 and abs(cv[1]["I_A"]) < 0.2)])
    s = R.get("pmsm_pornire.json")
    if s:
        tol = 0.1 * max(abs(s["iq_ref_A"]), 20)
        out["pmsm_pornire.json"] = (
            f"i_q {ro(s['iq_A'], 1)} A (referință {ro(s['iq_ref_A'], 1)} A), i_d {ro(s['id_A'], 1)} A; cuplu măsurat "
            f"{ro(s['T_masurat_Nm'], 1)} N·m (electric {ro(s['T_electric_Nm'], 1)} N·m); U_dc {ro(s['Udc_min_V'], 1)}…"
            f"{ro(s['Udc_max_V'], 1)} V; PWM {ro(s['f_PWM_invertor_Hz'] / 1e3, 0)} kHz",
            [("|i_q − i_q*| < 10 %", abs(s["iq_A"] - s["iq_ref_A"]) < tol),
             ("|i_d| < 10 % din i_q* (sub viteza de bază i_d* = 0)", abs(s["id_A"]) < tol),
             ("|T_măsurat − T_electric| < 15 %",
              s["T_masurat_Nm"] > 0 and abs(s["T_masurat_Nm"] - s["T_electric_Nm"]) < 0.15 * abs(s["T_electric_Nm"])),
             ("ω > 0, I_bat medie > 0", s["omega_final_rad_s"] > 0 and s["Ibat_medie_A"] > 0)])
    s = R.get("pmsm_ciclu.json")
    if s:
        out["pmsm_ciclu.json"] = (
            f"v max {ro(s['vmax_kmh'], 2)} km/h, eroare max {ro(s['verror_kmh'], 2)} km/h; U_dc {ro(s['Udc_range_V'][0], 1)}…"
            f"{ro(s['Udc_range_V'][1], 1)} V; I celulă {ro(s['Icel_range_A'][0], 2)}…{ro(s['Icel_range_A'][1], 2)} A; "
            f"descărcat {ro(s['E_discharge_Wh'], 1)} Wh, încărcat {ro(s['E_charge_Wh'], 1)} Wh",
            [("47 < v max < 53 km/h, |v final| < 1 km/h", 47 < s["vmax_kmh"] < 53 and abs(s["vfinal_kmh"]) < 1),
             ("0,88 < U_dc/800 V < 1,12", bus is not None and s["Udc_range_V"][0] > 0.88 * bus
              and s["Udc_range_V"][1] < 1.12 * bus),
             ("−25 A < I celulă < 60 A", s["Icel_range_A"][0] > -25 and s["Icel_range_A"][1] < 60),
             ("energie recuperată la frânare > 1 Wh", s["charge_during_braking_Wh"] > 1
              and s["E_discharge_Wh"] > s["E_charge_Wh"]),
             ("bilanțul de sarcină < 2·10⁻⁵", abs(s["soc_coulomb_error"]) < 2e-5)])
    s = R.get("pmsm_slabire_camp.json")
    if s:
        out["pmsm_slabire_camp.json"] = (
            f"v max {ro(s['v_max_kmh'], 1)} km/h; i_d min {ro(s['id_min_A'], 0)} A; |i| max {ro(s['i_max_A'], 0)} A "
            f"(I_max {ro(s['Imax_A'], 0)} A); U_dc {ro(s['Udc_min_V'], 0)}…{ro(s['Udc_max_V'], 0)} V; "
            f"0–100 {ro(s['t_0_100_s'], 2)} s, 0–200 {ro(s['t_0_200_s'], 2)} s (urmează rampa referinței)",
            [("v max > 205 km/h", s["v_max_kmh"] > 205),
             ("i_d min < −30 A (slăbirea câmpului activă)", s["id_min_A"] < -30),
             ("|i| max < 1,05·I_max", s["i_max_A"] < 1.05 * s["Imax_A"]),
             ("0,88 < U_dc/800 V < 1,12", bus is not None and s["Udc_min_V"] > 0.88 * bus and s["Udc_max_V"] < 1.12 * bus)])
    s = R.get("vehicul_cicluri.json")
    if s:
        f = s.get("FTP75", {})
        out["vehicul_cicluri.json"] = (
            f"FTP75: {ro(f.get('distanta_km'), 2)} km, {ro(f.get('consum_Wh_km'), 1)} Wh/km la baterie, recuperat "
            f"{ro(f.get('recuperare_pct'), 1)} %, eroare max {ro(f.get('eroare_max_kmh'), 2)} km/h",
            [("ciclul FTP75 rulat", bool(f))]
            + [(f"{k}: eroare < 3 km/h, SOC bloc = numărare (±0,005)",
                c["eroare_max_kmh"] < 3 and abs(c["soc_bloc_minus_numarare"]) < 0.005) for k, c in s.items()])
    s = R.get("vehicul_performanta.json")
    if s:
        v = s["v_max_kmh"]
        out["vehicul_performanta.json"] = (
            f"pe drum orizontal: 0–100 {ro(s['t_0_100_s'][0], 2)} s, 0–200 {ro(s['t_0_200_s'][0], 2)} s, "
            f"v max {ro(v[0], 1)} km/h; panta maximă la pornire {ro(s['panta_maxima_pct'], 1)} %",
            [("|t 0–100 − 3,66 s (P2)| < 0,4 s", abs(s["t_0_100_s"][0] - 3.66) < 0.4),
             ("v max ≥ 315 km/h", v[0] >= 315),
             ("v max scade cu panta", all(b - a <= 0.5 for a, b in zip(v, v[1:])))])
    s = R.get("vehicul_autonomie.json")
    if s:
        u = s.get("un_motor", {})
        out["vehicul_autonomie.json"] = (
            f"ciclul P3 complet: {ro(s['distanta_km'], 1)} km, {ro(s['consum_Wh_km'], 1)} Wh/km, rezervă "
            f"{ro(s['rezerva_pct'], 1)} % (3 motoare) și {ro(u.get('rezerva_pct'), 1)} % (un motor activ)",
            [("550 < distanța < 565 km", 550 < s["distanta_km"] < 565),
             ("SOC final > 0", s["soc_final"] > 0),
             ("un motor activ consumă mai puțin", bool(u) and u["rezerva_pct"] > s["rezerva_pct"])])
    return out


def sha7(x):
    return f"`{x[:7]}`" if x else "necunoscut"


def tabel_rezultate(parametri_actuali=True):
    """parametri_actuali = False: parametrii salvați la ultima rulare diferă de calculele actuale (tabel_parametri)."""
    stare = citeste(STARE, {}) or {}
    R = {f.name: citeste(f) for f in sorted(REZ.glob("*.json")) if f.name != STARE.name}
    V = verificari(R)
    rows = ["| Test (pasul din CI) | Fișier în `rezultate/` | Valori | Criterii (recalculate din JSON) | Valori scrise la | "
            "Ultima rulare CI | Stare |", "|---|---|---|---|---|---|---|"]
    for cheie, flux in FLUXURI.items():
        sec = stare.get(cheie, {})
        for pas, descriere, fisiere in flux["pasi"]:
            rezultat = sec.get("pasi", {}).get(pas)
            rulare = f"{sha7(sec.get('commit'))}: {rezultat}" if rezultat else "—"
            if sec.get("run_url"):
                rulare = f"[{rulare}]({sec['run_url']})"
            for f in fisiere or [None]:
                if f is None:
                    stare_txt = {"success": "PASS", "failure": "FAIL"}.get(rezultat, "nerulat")
                    rows.append(f"| {descriere} (`{pas}`) | — | — | — | — | {rulare} | "
                                f"{marcaj(stare_txt, sec, parametri_actuali)} |")
                    continue
                valori, criterii = V.get(f, ("fișierul lipsește", []))
                ok = all(c[1] for c in criterii) if criterii else None
                crit = "<br>".join(f"{'✓' if c[1] else '✗'} {celula(c[0])}" for c in criterii) or "—"
                if rezultat == "success" and ok:
                    stare_txt = "PASS"
                elif rezultat == "failure" or (rezultat == "success" and ok is False):
                    stare_txt = "FAIL"
                else:
                    stare_txt = "nerulat"
                rows.append(f"| {descriere} (`{pas}`) | `{f}` | {celula(valori)} | {crit} | "
                            f"{sha7(sec.get('fisiere', {}).get(f))} | {rulare} | "
                            f"{marcaj(stare_txt, sec, parametri_actuali)} |")
    note = [s.get("nota") for s in stare.values() if isinstance(s, dict) and s.get("nota")]
    return "\n".join(rows + ([""] + [f"> {n}" for n in note] if note else []))


def marcaj(stare_txt, sec, parametri_actuali):
    """Starea afișată: PASS / FAIL / nerulat; dacă parametrii s-au schimbat după rulare, și „în verificare”."""
    if parametri_actuali or stare_txt == "nerulat":
        return f"**{stare_txt}**"
    return f"**{stare_txt}** la {sha7(sec.get('commit'))}; **în verificare** la commitul curent (§ 6.1)"


def tabel_parametri():
    """Parametrii modelelor din ultima rulare (parametri_tractiune.json) față de calculele actuale ale etapelor 3–4."""
    p = citeste(REZ / "parametri_tractiune.json")
    e3 = citeste(RADACINA / "etapa3-tema-motor" / "rezultate" / "rezultate_python.json")
    e4 = citeste(RADACINA / "etapa4-convertoare" / "rezultate" / "rezultate_python.json")
    if not (p and e3 and e4):
        return "Lipsesc fișierele de rezultate necesare comparației.", False
    pm, dc, inv = e3["pmsm"], e4["dcdc"], e4["invertor"]
    lista = [
        ("p.Ldc", "bobina DC-DC [µH]", p["Ldc"] * 1e6, dc["L"] * 1e6, 2, "etapa 4, `dcdc.L`"),
        ("p.Cdc", "condensatorul circuitului intermediar [mF]", p["Cdc"] * 1e3, dc["C"] * 1e3, 4, "etapa 4, `dcdc.C`"),
        ("p.Idis", "curentul maxim al bateriei [A]", p["Idis"], dc["I_bat_max"], 1, "etapa 4, `dcdc.I_bat_max`"),
        ("p.finv", "frecvența PWM a invertorului [kHz]", p["finv"] / 1e3, inv["f_pwm"] / 1e3, 0, "etapa 4, `invertor.f_pwm`"),
        ("p.Rs", "rezistența de fază [mΩ]", p["Rs"] * 1e3, pm["Rs"] * 1e3, 2, "etapa 3, `pmsm.Rs`"),
        ("p.Imax", "curentul maxim de fază (vârf) [A]", p["Imax"], pm["I_FOC"], 1, "etapa 3, `pmsm.I_FOC`"),
        ("p.pp", "perechi de poli", p["pp"], pm["pp"], 0, "etapa 3, `pmsm.pp`"),
        ("p.Ld", "L_d [µH]", p["Ld"] * 1e6, pm["Ld"] * 1e6, 0, "etapa 3, `pmsm.Ld`"),
        ("p.psi", "ψ [Wb]", p["psi"], pm["psi"], 3, "etapa 3, `pmsm.psi`"),
        ("p.kV", "rezerva de tensiune k_V", p["kV"], pm["kV"], 2, "etapa 3, `pmsm.kV`"),
    ]
    rows = ["| Parametru | Ce este | În ultima rulare CI | Calculul actual | Sursa calculului | Diferență |",
            "|---|---|---|---|---|---|"]
    n_dif = 0
    for nume, ce, a, b, d, sursa in lista:
        rel = abs(a - b) / max(abs(b), 1e-300)
        dif = "aceeași valoare" if rel <= 1e-9 else f"{ro(100 * (a - b) / b, 2)} %"
        n_dif += rel > 1e-9
        rows.append(f"| `{nume}` | {ce} | {ro(a, d)} | {ro(b, d)} | {sursa} | {dif} |")
    concl = ("Parametrii modelelor din ultima rulare sunt aceiași cu calculele actuale."
             if n_dif == 0 else
             f"{n_dif} parametri diferă de calculele actuale: rezultatele de mai sus sunt ale rulării anterioare și "
             "se refac la următoarea rulare a fluxurilor din GitHub Actions.")
    return "\n".join(rows + ["", concl]), n_dif == 0


def readme():
    if not README.exists():
        return
    txt = README.read_text(encoding="utf-8")
    bloc_parametri, parametri_actuali = tabel_parametri()
    blocuri = {"rezultate": tabel_rezultate(parametri_actuali), "parametri": bloc_parametri}
    for k, bloc in blocuri.items():
        a, b = f"<!-- AUTO:{k} -->", f"<!-- /AUTO:{k} -->"
        if a in txt and b in txt:
            i, j = txt.index(a) + len(a), txt.index(b)
            txt = txt[:i] + "\n" + bloc + "\n" + txt[j:]
    README.write_text(txt, encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "scrie":
        scrie(sys.argv[2], sys.argv[3:])
    elif len(sys.argv) == 4 and sys.argv[1] == "uneste":
        uneste(sys.argv[2], sys.argv[3])
    elif len(sys.argv) == 2 and sys.argv[1] == "readme":
        readme()
    else:
        sys.exit(__doc__)
