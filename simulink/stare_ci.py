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
    python3 simulink/stare_ci.py stare
        Tipărește (JSON) starea fiecărui flux: commitul testat, pașii, dacă intrările s-au schimbat de atunci și
        parametrii modelului cu PMSM care diferă de calculele actuale. Folosit de raport/genereaza_raport.js.

„În verificare”: după commitul testat de un flux s-a schimbat cel puțin un fișier pe care fluxul îl citește (căile
din „on: push: paths” ale fluxului, fără .github/). Rezultatele sunt atunci ale rulării anterioare și se refac la
rularea următoare, pe care aceeași modificare o declanșează.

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


def rezerva_energie(soc, soc_bp, ocv):
    """Partea din energia bateriei rămasă la SOC = soc: ∫_0^soc OCV dq / ∫_0^1 OCV dq, cu OCV(SOC) liniară pe porțiuni
    (tabelul blocului Datasheet Battery). Geamănul MATLAB: simulink/rezerva_energie.m. Cerința de 30 % din P3 este o
    rezervă de energie, deci se compară cu această valoare, nu cu SOC-ul rămas."""
    E = [0.0]
    for k in range(len(soc_bp) - 1):
        E.append(E[-1] + (soc_bp[k + 1] - soc_bp[k]) * (ocv[k] + ocv[k + 1]) / 2)
    x = min(max(soc, soc_bp[0]), soc_bp[-1])
    k = max(i for i in range(len(soc_bp) - 1) if soc_bp[i] <= x)
    u = ocv[k] + (ocv[k + 1] - ocv[k]) * (x - soc_bp[k]) / (soc_bp[k + 1] - soc_bp[k])
    return (E[k] + (ocv[k] + u) / 2 * (x - soc_bp[k])) / E[-1]


def rezerve_autonomie(R):
    """(SOC rămas, energie rămasă) în %, pentru 3 motoare și pentru un motor activ, din vehicul_autonomie.json.
    Energia rămasă vine din JSON (rezerva_energie_pct, scrisă de verifica_vehicul) sau, pentru rulările mai vechi,
    se calculează din SOC cu curba OCV a modelului (parametri_tractiune.json: soc, ocv)."""
    a = R.get("vehicul_autonomie.json")
    p = R.get("parametri_tractiune.json") or {}
    if not a:
        return None
    out = {}
    for cheie, sec in (("3", a), ("1", a.get("un_motor") or {})):
        if not sec:
            continue
        e = sec.get("rezerva_energie_pct")
        if e is None and p.get("soc") and p.get("ocv"):
            e = 100 * rezerva_energie(sec["soc_final"], p["soc"], p["ocv"])
        out[cheie] = (sec.get("rezerva_pct"), e)
    return out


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
        rz = rezerve_autonomie(R) or {}
        e3, e1 = (rz.get(k, (None, None))[1] for k in ("3", "1"))
        out["vehicul_autonomie.json"] = (
            f"ciclul P3 complet: {ro(s['distanta_km'], 1)} km, {ro(s['consum_Wh_km'], 1)} Wh/km; la sfârșit SOC "
            f"{ro(s['rezerva_pct'], 1)} % și energie {ro(e3, 1)} % (3 motoare), SOC {ro(u.get('rezerva_pct'), 1)} % și "
            f"energie {ro(e1, 1)} % (un motor activ); cerința P3: energie ≥ 30 %",
            [("550 < distanța < 565 km", 550 < s["distanta_km"] < 565),
             ("SOC final > 0", s["soc_final"] > 0),
             ("un motor activ consumă mai puțin", bool(u) and u["rezerva_pct"] > s["rezerva_pct"])])
    return out


def sha7(x):
    return f"`{x[:7]}`" if x else "necunoscut"


def cai_intrare(cheie):
    """Căile citite de un flux: „on: push: paths” din YAML-ul lui (fără .github/), ca pathspec-uri git."""
    txt = (RADACINA / FLUXURI[cheie]["yml"]).read_text(encoding="utf-8")
    m = re.search(r"^\s+paths:\s*\n((?:\s+- .*\n)+)", txt, re.M)
    spec = []
    for c in re.findall(r"- '([^']+)'", m.group(1) if m else ""):
        if c.lstrip("!").startswith(".github/"):
            continue
        spec.append(":(exclude,glob)" + c[1:] if c.startswith("!") else ":(glob)" + c)
    return spec


def intrari_schimbate(cheie):
    """Fișierele citite de flux care diferă între commitul testat și copia de lucru: listă (goală = rezultate actuale)
    sau None dacă commitul testat nu este cunoscut local."""
    sha = ((citeste(STARE, {}) or {}).get(cheie) or {}).get("commit")
    if not sha or git("cat-file", "-e", sha + "^{commit}")[0] != 0:
        return None
    cod, txt = git("diff", "--name-only", sha, "--", *cai_intrare(cheie))
    return [x for x in txt.splitlines() if x] if cod == 0 else None


def flux_actual(cheie):
    """True dacă rezultatele fluxului corespund copiei de lucru. Fără istoricul git al commitului testat: pentru
    modelul cu PMSM se compară parametrii exportați cu calculele etapelor (tabel_parametri), pentru modelul de vehicul
    starea este necunoscută și se tratează ca „în verificare”."""
    sch = intrari_schimbate(cheie)
    if sch is not None:
        return not sch
    return tabel_parametri()[1] if cheie == "simscape" else False


def tabel_rezultate(actual=None):
    """actual: {flux: True/False}; False = intrările fluxului s-au schimbat după rularea testată (flux_actual)."""
    actual = actual or {k: flux_actual(k) for k in FLUXURI}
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
                                f"{marcaj(stare_txt, sec, actual[cheie])} |")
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
                            f"{marcaj(stare_txt, sec, actual[cheie])} |")
    note = [s.get("nota") for s in stare.values() if isinstance(s, dict) and s.get("nota")]
    return "\n".join(rows + ([""] + [f"> {n}" for n in note] if note else []))


def marcaj(stare_txt, sec, parametri_actuali):
    """Starea afișată: PASS / FAIL / nerulat; dacă parametrii s-au schimbat după rulare, și „în verificare”."""
    if parametri_actuali or stare_txt == "nerulat":
        return f"**{stare_txt}**"
    return f"**{stare_txt}** la {sha7(sec.get('commit'))}; **în verificare** la commitul curent (§ 6.1)"


def lista_parametri():
    """(nume, ce este, valoarea din ultima rulare, valoarea actuală, zecimale, sursa) pentru parametrii modelului cu
    PMSM care vin din etapele 3–4, sau None dacă lipsesc fișierele."""
    p = citeste(REZ / "parametri_tractiune.json")
    e3 = citeste(RADACINA / "etapa3-tema-motor" / "rezultate" / "rezultate_python.json")
    e4 = citeste(RADACINA / "etapa4-convertoare" / "rezultate" / "rezultate_python.json")
    if not (p and e3 and e4):
        return None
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
    return lista


def diferente_parametri():
    """Parametrii din lista_parametri() care diferă (relativ > 1e-9): [(nume, ce, ultima rulare, actual, zecimale)]."""
    return [(n, ce, a, b, d) for n, ce, a, b, d, _ in (lista_parametri() or [])
            if abs(a - b) / max(abs(b), 1e-300) > 1e-9]


def tabel_parametri():
    """Parametrii modelului cu PMSM din ultima rulare (parametri_tractiune.json) față de calculele actuale ale
    etapelor 3–4: (text Markdown, True dacă sunt aceiași)."""
    lista = lista_parametri()
    if lista is None:
        return "Lipsesc fișierele de rezultate necesare comparației.", False
    rows = ["| Parametru | Ce este | În ultima rulare CI | Calculul actual | Sursa calculului | Diferență |",
            "|---|---|---|---|---|---|"]
    n_dif = 0
    for nume, ce, a, b, d, sursa in lista:
        rel = abs(a - b) / max(abs(b), 1e-300)
        dif = "aceeași valoare" if rel <= 1e-9 else f"{ro(100 * (a - b) / b, 2)} %"
        n_dif += rel > 1e-9
        rows.append(f"| `{nume}` | {ce} | {ro(a, d)} | {ro(b, d)} | {sursa} | {dif} |")
    concl = ("Parametrii modelului cu PMSM din ultima rulare sunt aceiași cu calculele actuale."
             if n_dif == 0 else
             f"{n_dif} parametri diferă de calculele actuale: rezultatele de mai sus sunt ale rulării anterioare și "
             "se refac la următoarea rulare a fluxurilor din GitHub Actions.")
    sch = []
    for k in FLUXURI:
        lst = intrari_schimbate(k)
        sec = (citeste(STARE, {}) or {}).get(k) or {}
        if lst is None:
            sch.append(f"- `{k}`: commitul testat nu este în istoricul local; starea se deduce din tabelul de mai sus."
                       if k == "simscape" else f"- `{k}`: commitul testat nu este în istoricul local; rezultatele se "
                       "tratează ca „în verificare”.")
        elif not lst:
            sch.append(f"- `{k}`: niciun fișier citit de flux nu s-a schimbat după {sha7(sec.get('commit'))}.")
        else:
            arata = ", ".join(f"`{x}`" for x in lst[:6]) + (f" și încă {len(lst) - 6}" if len(lst) > 6 else "")
            sch.append(f"- `{k}`: {len(lst)} fișiere citite de flux s-au schimbat după {sha7(sec.get('commit'))} "
                       f"({arata}): **în verificare**.")
    return "\n".join(rows + ["", concl, "", "Fișierele citite de fiecare flux, față de commitul testat:", ""] + sch), \
        n_dif == 0


def date_etape():
    """Rezultatele etapelor 3–4 și datele de intrare folosite în note (sau None)."""
    return (citeste(RADACINA / "etapa3-tema-motor" / "rezultate" / "rezultate_python.json"),
            citeste(RADACINA / "etapa4-convertoare" / "rezultate" / "rezultate_python.json"),
            citeste(RADACINA / "etapa3-tema-motor" / "date" / "motor_ales.json") or {},
            citeste(RADACINA / "etapa3-tema-motor" / "date" / "ipoteze_masina.json") or {},
            citeste(RADACINA / "etapa4-convertoare" / "date" / "convertoare.json") or {})


def nota_slabire(R):
    """Cât din zona de slăbire acoperă testul Simscape și tensiunea magistralei față de motoare (din JSON)."""
    s, p = R.get("pmsm_slabire_camp.json"), R.get("parametri_tractiune.json") or {}
    e3, e4, mot, _, cv = date_etape()
    if not (s and e3 and p.get("r") and p.get("gear")):
        return None
    import math
    n = s["v_max_kmh"] / 3.6 / p["r"] * p["gear"] * 30 / math.pi
    pv, pn = e3["puncte"][3], e3["puncte"][2]
    t = (f"Testul Simscape de slăbire a câmpului acoperă începutul zonei de slăbire: până la {ro(s['v_max_kmh'], 1)} km/h "
         f"(≈ {ro(n, 0)} rot/min din {ro(pn['n'], 0)}), cu i_d ≥ {ro(s['id_min_A'], 0)} A și |i| ≤ {ro(s['i_max_A'], 0)} A. "
         f"Slăbirea adâncă, până la v_max (i_d = {ro(pv['id'], 0)} A la {ro(pv['n'], 0)} rot/min) și n_max (i_d = "
         f"{ro(pn['id'], 0)} A), este verificată numai cu modelul d-q cvasistatic al etapei 3 și prin harta de pierderi "
         "folosită de modelul de vehicul.")
    umax = mot.get("U_dc_max_V")
    if umax and s["Udc_max_V"] > umax:
        mod = (cv.get("dcdc") or {}).get("modul") or {}
        rez = (e4 or {}).get("invertor", {}).get("rezerva")
        t += (f" În același test magistrala urcă până la {ro(s['Udc_max_V'], 0)} V, cu "
              f"{ro(100 * (s['Udc_max_V'] / umax - 1), 1)} % peste tensiunea maximă a motoarelor ({ro(umax, 0)} V, "
              "`motor_ales.json`). Criteriul testului este banda de ±12 %, deci testul trece, dar vârful este în afara "
              "domeniului motorului.")
        if mod.get("U_DS_V") and rez:
            t += (f" Modulul SiC rămâne sub {ro(rez * mod['U_DS_V'], 0)} V ({ro(100 * rez, 0)} % din "
                  f"{ro(mod['U_DS_V'], 0)} V). Remedii: o buclă de tensiune DC-DC mai rapidă sau limitarea puterii "
                  "recuperate.")
    return t


def nota_figura_pornire(R):
    """Figura pornirii are titlul fix „PWM 10 kHz” dacă a fost scrisă de o versiune veche a scriptului."""
    s = R.get("pmsm_pornire.json")
    cod, msg = git("log", "-1", "--format=%s", "--", "simulink/rezultate/pmsm_pornire_pwm.png")
    m = re.search(r"from ([0-9a-f]{7,40})\b", msg) if cod == 0 else None
    if not (s and m):
        return None
    cod, src = git("show", m.group(1) + ":simulink/verifica_tractiune.m")
    vechi = re.search(r"title\('Ultimele 20 ms ale pornirii, PWM (\d+) kHz'\)", src) if cod == 0 else None
    if not vechi or abs(float(vechi.group(1)) * 1e3 - s["f_PWM_invertor_Hz"]) < 1:
        return None
    return (f"Figura `pmsm_pornire_pwm.png` are în titlu „PWM {vechi.group(1)} kHz”, scris fix în scriptul de la "
            f"{sha7(m.group(1))}. Rularea a folosit {ro(s['f_PWM_invertor_Hz'] / 1e3, 0)} kHz (`f_PWM_invertor_Hz` în "
            "`pmsm_pornire.json`). Scriptul ia acum titlul din `p.finv`; figura se reface la următoarea rulare CI.")


def nota_autonomie(R):
    rz = rezerve_autonomie(R)
    if not rz or "3" not in rz:
        return None
    (s3, e3), (s1, e1) = rz["3"], rz.get("1", (None, None))
    t = (f"Rezerva pe ciclul P3 complet: cerința de 30 % din P3 este o rezervă de **energie** (W_bat = W_stocată/(1 − 0,3)). "
         f"SOC-ul rămas ({ro(s3, 1)} % cu 3 motoare, {ro(s1, 1)} % cu un motor activ) nu se compară direct cu ea: la SOC mic "
         f"tensiunea celulei este mică. Energia rămasă (∫OCV dq, `rezerva_energie.m`) este {ro(e3, 1)} %, respectiv "
         f"{ro(e1, 1)} %.")
    if e1 is not None and e1 < 30:
        t += (" Nici cu un singur motor activ cerința nu este îndeplinită. Calculul static al etapei 3 nu include consumul "
              "sistemelor auxiliare; modelul de vehicul îl include.")
    return t


def nota_dcdc_vehicul():
    e3, e4, _, ip, _ = date_etape()
    if not (e4 and ip.get("eta_dcdc")):
        return None
    return (f"Modelul de vehicul folosește pentru DC-DC randamentul calculat în etapa 4 ({ro(100 * e4['dcdc']['eta_calc'], 2)} %, "
            "numai pierderile tranzistoarelor). Etapa 4 îl consideră optimist și păstrează în calcule ipoteza de "
            f"{ro(100 * ip['eta_dcdc'], 0)} %, folosită și de etapa 3. Consumul și rezerva din modelul de vehicul sunt deci "
            "puțin optimiste față de această ipoteză.")


def _rezultate():
    return {f.name: citeste(f) for f in sorted(REZ.glob("*.json")) if f.name != STARE.name}


def note_rezultate():
    R = _rezultate()
    return "\n".join(f"- {t}" for t in (nota_slabire(R), nota_autonomie(R), nota_dcdc_vehicul(),
                                         nota_figura_pornire(R)) if t)


def readme():
    if not README.exists():
        return
    txt = README.read_text(encoding="utf-8")
    bloc_parametri, _ = tabel_parametri()
    blocuri = {"rezultate": tabel_rezultate(), "parametri": bloc_parametri, "note": note_rezultate()}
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
    elif len(sys.argv) == 2 and sys.argv[1] == "stare":
        st = citeste(STARE, {}) or {}
        print(json.dumps({k: {"commit": (st.get(k) or {}).get("commit"), "pasi": (st.get(k) or {}).get("pasi", {}),
                              "actual": flux_actual(k), "intrari_schimbate": intrari_schimbate(k)} for k in FLUXURI}
                         | {"parametri_diferiti": [dict(nume=n, ce=ce, rulare=a, actual=b, zecimale=d)
                                                   for n, ce, a, b, d in diferente_parametri()],
                            "rezerve_autonomie": rezerve_autonomie(_rezultate()),
                            "figura_pornire_titlu_vechi": nota_figura_pornire(_rezultate()) is not None},
                         ensure_ascii=False, indent=1))
    else:
        sys.exit(__doc__)
