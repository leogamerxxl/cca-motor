#!/usr/bin/env python3
"""Rezumatul rezultatelor proiectului: tabelele din README.md (rădăcină) și din docs/VERIFICARE_COMPLETA.md.

    python3 tools/rezumat_rezultate.py

Rescrie blocurile <!-- AUTO:... --> din cele două fișiere. Fiecare număr este citit dintr-un fișier de rezultate:

    etapa2-calcule/rezultate/rezultate_python.json        P2, P3 (vehiculul mediu, puterea, bateria)
    etapa-calcul-1/CCA_Calcul1_Dinamica_GT63.xlsx         C1 (foaia „Rezultate”, valorile memorate; openpyxl)
    etapa3-tema-motor/rezultate/rezultate_python.json     P4 și modelul PMSM d-q
    etapa4-convertoare/rezultate/rezultate_python.json    P5, P6 (DC-DC, invertor, încărcător)
    simulink/rezultate/*.json                             modelele Simulink (scrise de GitHub Actions)

Starea testelor Simulink vine din simulink/rezultate/stare_ci.json, cu aceleași criterii ca simulink/stare_ci.py.
Comparația MATLAB/Octave – Python folosește aceeași regulă ca scripturile etapelor (toleranță relativă 1e-6).
Rulați scriptul după orice rulare a etapelor sau după o rulare CI care a schimbat rezultatele.
"""
import importlib.util
import json
import math
from pathlib import Path

RAD = Path(__file__).resolve().parent.parent
README = RAD / "README.md"
VERIF = RAD / "docs" / "VERIFICARE_COMPLETA.md"


def citeste(rel):
    p = RAD / rel
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def ro(x, d=1):
    """Număr în format românesc: virgulă zecimală, spațiu pentru mii, minus tipografic."""
    if x is None or (isinstance(x, float) and not math.isfinite(x)):
        return "—"
    s = f"{x:,.{d}f}"
    return s.replace(",", " ").replace(".", ",").replace("-", "−")


def pct(x, d=1):
    return ro(100 * x, d) if x is not None else "—"


# ---------------------------------------------------------------- date
E2 = citeste("etapa2-calcule/rezultate/rezultate_python.json")
E3 = citeste("etapa3-tema-motor/rezultate/rezultate_python.json")
E4 = citeste("etapa4-convertoare/rezultate/rezultate_python.json")
SIM = {n: citeste(f"simulink/rezultate/{n}.json") for n in
       ["parametri_tractiune", "pmsm_pornire", "pmsm_ciclu", "pmsm_slabire_camp", "incarcator",
        "vehicul_cicluri", "vehicul_performanta", "vehicul_autonomie", "stare_ci"]}
if not (E2 and E3 and E4):
    raise SystemExit("Lipsesc rezultatele etapelor 2–4: rulați întâi scripturile Python ale etapelor.")


def citeste_c1():
    """Indicatorii C1 din registrul Excel (valorile memorate), după începutul etichetei."""
    try:
        import openpyxl
    except ImportError:      # fără openpyxl blocul Pas 2 ar fi rescris cu „—”: oprire, nu documentație stricată
        raise SystemExit("openpyxl lipsește (necesar pentru valorile C1 din Excel): pip install openpyxl")
    wb = openpyxl.load_workbook(RAD / "etapa-calcul-1" / "CCA_Calcul1_Dinamica_GT63.xlsx", data_only=True)
    out = {}
    for r in wb["Rezultate"].iter_rows(values_only=True):
        if r and isinstance(r[0], str) and len(r) > 3 and isinstance(r[3], (int, float)):
            out[r[0]] = r[3]
    return out


C1 = citeste_c1()


def c1(prefix):
    for k, x in C1.items():
        if k.startswith(prefix):
            return x
    raise SystemExit(f"C1: nu găsesc indicatorul „{prefix}…” în foaia Rezultate a registrului Excel.")


def stare_ci_modul():
    spec = importlib.util.spec_from_file_location("stare_ci", RAD / "simulink" / "stare_ci.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


SC = stare_ci_modul()
ACTUAL = {flux: SC.flux_actual(flux) for flux in SC.FLUXURI}     # False: intrările fluxului s-au schimbat după rulare
_R = {f.name: SC.citeste(f) for f in sorted(SC.REZ.glob("*.json")) if f.name != SC.STARE.name}
REZ_AUT = SC.rezerve_autonomie(_R) or {}                       # {"3"/"1": (SOC rămas %, energie rămasă %)}
CRITERII = SC.verificari(_R)
PAS_FLUX = {pas: flux for flux, d in SC.FLUXURI.items() for pas, _, _ in d["pasi"]}
PAS_FISIER = {pas: (fis[0] if fis else None) for d in SC.FLUXURI.values() for pas, _, fis in d["pasi"]}


def stare_test(pas):
    """PASS / FAIL / nerulat pentru un pas din CI, ca în simulink/README.md § 6."""
    sec = (SIM["stare_ci"] or {}).get(PAS_FLUX[pas], {})
    rezultat = sec.get("pasi", {}).get(pas)
    fis = PAS_FISIER[pas]
    crit = CRITERII.get(fis, (None, []))[1] if fis else []
    ok = all(c[1] for c in crit) if crit else True
    if rezultat == "success" and ok:
        s = "PASS"
    elif rezultat == "failure" or (rezultat == "success" and not ok):
        s = "FAIL"
    else:
        s = "nerulat"
    sha = (sec.get("commit") or "")[:7]
    txt = f"**{s}** la `{sha}`" if sha else f"**{s}**"
    if not ACTUAL[PAS_FLUX[pas]] and s != "nerulat":
        txt += ", în verificare la commitul curent"
    return s, txt


def compara(stage):
    """Aceeași regulă ca funcțiile compara() din scripturile Python ale etapelor."""
    m = citeste(f"{stage}/rezultate/rezultate_matlab.json")
    py = citeste(f"{stage}/rezultate/rezultate_python.json")
    if m is None or py is None:
        return None, None
    nr, dif = 0, 0

    def rec(a, b):
        nonlocal nr, dif
        if isinstance(a, dict) and isinstance(b, dict):
            for k in a:
                if k in b:
                    rec(a[k], b[k])
        elif isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
            for x, y in zip(a, b):
                rec(x, y)
        elif isinstance(a, bool) or isinstance(b, bool):
            nr += 1
            dif += bool(a) != bool(b)
        elif isinstance(a, (int, float)) and isinstance(b, (int, float)):
            nr += 1
            dif += abs(a - b) > 1e-6 * max(1.0, abs(a))
        elif (a is None) != (b is None):
            dif += 1

    if stage == "etapa2-calcule":     # aceeași regulă ca compara_cu_matlab() din calcule_p2_p3.py
        return compara_e2(m, py)
    rec(m, py)
    return nr, dif


def compara_e2(m, py, tol=1e-6):
    nr, dif = 0, 0
    for cheie in ("medie", "gt63"):
        for bloc in ("p2", "p3", "baterie", "date"):
            for k, vm in m[cheie][bloc].items():
                vp = py[cheie][bloc].get(k)
                if isinstance(vm, bool) or isinstance(vp, bool):
                    nr += 1
                    dif += bool(vm) != bool(vp)
                    continue
                if not isinstance(vm, (int, float)) or not isinstance(vp, (int, float)):
                    continue
                nr += 1
                dif += abs(vm - vp) > tol * max(1.0, abs(vm))
        dm = m[cheie]["p3_discretizare"]
        for q in range(len(dm["n"])):
            for k in ("P01_med", "W01_med", "W01", "eroare_W01_med_pct", "eroare_W01_pct"):
                nr += 1
                vp = py[cheie]["p3"]["disc"][q][k]
                dif += abs(dm[k][q] - vp) > tol * max(1.0, abs(vp))
    return nr, dif


PARITATE = {s: compara(s) for s in ["etapa2-calcule", "etapa3-tema-motor", "etapa4-convertoare"]}


def paritate_txt(stage):
    nr, dif = PARITATE[stage]
    return "—" if nr is None else f"MATLAB = Python: {nr} mărimi, {dif} diferențe"


# ---------------------------------------------------------------- mărimi
D, CST = E2["medie"], E2["constante"]
T, CAL, PM, H, CAR = E3["tema"], E3["calibrare"], E3["pmsm"], E3["harta"], E3["caracteristici"]
S3, PAL, PCT = E3["sim"], E3["palier"], E3["puncte"]
DC, INV, CHG = E4["dcdc"], E4["invertor"], E4["incarcator"]
PT, PORN, CIC, FW = SIM["parametri_tractiune"], SIM["pmsm_pornire"], SIM["pmsm_ciclu"], SIM["pmsm_slabire_camp"]
INC, VC, VP, VA = SIM["incarcator"], SIM["vehicul_cicluri"], SIM["vehicul_performanta"], SIM["vehicul_autonomie"]
FTP, UNM = (VC or {}).get("FTP75", {}), (VA or {}).get("un_motor", {})
E3_IP = json.loads((RAD / "etapa3-tema-motor" / "date" / "ipoteze_masina.json").read_text(encoding="utf-8"))
N_VEH = sum(1 for _ in (RAD / "etapa2-calcule" / "date" / "date_documentare.csv").open(encoding="utf-8")) - 1


def g(o, *k):
    for x in k:
        if o is None:
            return None
        o = o[x] if isinstance(o, list) else o.get(x)
    return o


ST = {p: stare_test(p) for p in PAS_FLUX}
DIM = INV["nume"].index(next(x for x in INV["nume"] if x.startswith("dimensionare")))


# ---------------------------------------------------------------- blocurile din README.md
def lista(items):
    return "\n".join(f"- {x}" for x in items)


def rez(k):
    """Energia rămasă în baterie [%] pe ciclul P3 complet, modelul de vehicul: k = "3" sau "1" motoare active."""
    return REZ_AUT.get(k, (None, None))[1]


def pasi():
    b = {}
    b["pas1"] = lista([
        f"vehiculul mediu al celor {N_VEH} vehicule de serie: P = {ro(D['date']['P_doc'] / 1e3)} kW, "
        f"v_max = {ro(D['date']['vmax'] * 3.6)} km/h, M = {ro(D['date']['M'])} kg",
        f"accelerația medie 0–100 km/h: {ro(D['date']['a_doc'], 2)} m/s² (echivalent "
        f"{ro(D['p2']['ta_doc'], 2)} s)",
        f"bateria medie {ro(D['p3']['W_bat_doc_kWh'], 1)} kWh, autonomia medie WLTP "
        f"{ro(D['date']['autonomie'] / 1e3)} km, C_x = {ro(D['date']['Cx'], 4)}",
    ])
    b["pas2"] = lista([
        f"0–100 km/h al GT 63 cere µ ≈ {ro(c1('Coeficient de aderență necesar'), 2)}: accelerarea este limitată de "
        "aderență, nu de motoare",
        f"0–100 km/h: {ro(c1('Timp 0–100 km/h, μ = 0,85'), 2)} s cu µ = 0,85 și "
        f"{ro(c1('Timp 0–100 km/h, μ = 1,20 (anvelope'), 2)} s cu µ = 1,20 (oficial 2,4 s)",
        f"la 300 km/h motoarele dau {ro(c1('Puterea motoarelor la v_max'), 1)} kW; cu puterea continuă viteza "
        f"teoretică ar fi {ro(c1('Viteza maximă teoretică'), 0)} km/h",
    ])
    b["pas3"] = lista([
        f"P_max = {ro(D['p2']['P_max'] / 1e3)} kW la ax (limitată de aderența µ_a = {ro(CST['mu_a'], 1)}: "
        f"0–100 km/h în {ro(D['p2']['ta'], 2)} s), P_n = {ro(D['p2']['P_nom'] / 1e3)} kW la v_max",
        f"energia necesară în baterie W_bat = {ro(D['p3']['Wbat_kWh'], 1)} kWh (ciclul P3 de "
        f"{ro(D['p3']['autonomie'] / 1e3)} km, rezervă 30 %)",
        f"bateria: Molicel P50B {D['baterie']['Ns']}s{D['baterie']['Np']}p = {ro(D['baterie']['N'], 0)} celule, "
        f"{ro(D['baterie']['W_real_kWh'], 1)} kWh, {ro(D['baterie']['U_nom'], 0)} V "
        f"({ro(D['baterie']['U_min'], 0)}–{ro(D['baterie']['U_max'], 0)} V)",
        f"curentul pe celulă la P_max și U_min: {ro(D['baterie']['I_celula'], 1)} A (limita fișei "
        f"{E2['celula']['I_max_cont']} A)",
    ])
    b["pas4"] = lista([
        f"{T['N']} × YASA YM720 (1 față + 2 spate), reductor 1:{ro(T['k_rd'], 0)}; puterea pe motor limitată la "
        f"{ro(T['P_lim_motor'] / 1e3)} kW, frânarea recuperativă preia {pct(T['cota_rec'])} % "
        f"(T_rec = {ro(T['T_rec_max'])} N·m)",
        f"modelul PMSM d-q: K_t = {ro(PM['Kt'], 2)} N·m/A, R_s = {ro(PM['Rs'] * 1e3)} mΩ, "
        f"I_max = {ro(PM['I_FOC'])} A vârf ({ro(T['ME_I_max_rms'])} A RMS)",
        f"randamentul: {pct(PCT[0]['eta'], 2)} % în punctul nominal, η_max = {pct(H['eta_max'], 2)} % la "
        f"{ro(H['n_eta_max'], 0)} rot/min și {ro(H['T_eta_max'], 0)} N·m",
        f"simularea B (accelerare cu slăbire de câmp): 0–100 km/h în {ro(S3['B']['t_100'], 2)} s, i_d până la "
        f"{ro(S3['B']['id_min'], 0)} A",
        f"energia rămasă în baterie la sfârșitul ciclului P3, calcul static (fără consumul auxiliar, η_DC-DC = "
        f"{ro(E3_IP['eta_dcdc'], 2)}): {pct(PAL[0]['rezerva'])} % cu 3 motoare, {pct(PAL[2]['rezerva'])} % cu un motor activ "
        "(cerința P3: 30 %)",
    ])
    b["pas5"] = lista([
        f"DC-DC bidirecțional cu {DC['N_faze']} faze la {ro(DC['f_s'] / 1e3, 0)} kHz: L = {ro(DC['L'] * 1e6)} µH/fază, "
        f"C = {ro(DC['C'] * 1e3, 2)} mF, I_bat,max = {ro(DC['I_bat_max'], 0)} A, η = {pct(DC['eta_calc'], 2)} %",
        f"invertorul trifazat: f_PWM = {ro(INV['f_pwm'] / 1e3, 0)} kHz ({ro(INV['raport_f'], 0)} perioade pe perioada "
        f"electrică la n_max), η = {pct(INV['eta'][DIM], 2)} % la dimensionare",
        f"modulul SiC la M_max: {ro(INV['I_varf_tranz_Mmax'])} A ≤ I_D = {INV['I_D']} A, dar peste rezerva de "
        f"{ro(100 * (1 - INV['rezerva']), 0)} %",
        f"încărcătorul de {ro(CHG['P_AC'] / 1e3, 0)} kW: CC {ro(CHG['I_CC'], 2)} A, CV {ro(CHG['U_CV'], 0)} V, "
        f"{ro(CHG['t_total'] / 3600, 2)} h de la SOC = {pct(CHG['SOC0'], 0)} %",
    ])
    b["pas6"] = lista([
        f"pornirea cu PWM real (Simscape): i_q = {ro(g(PORN, 'iq_A'))} A față de referința "
        f"{ro(g(PORN, 'iq_ref_A'))} A, i_d = {ro(g(PORN, 'id_A'))} A — {ST['pornire'][1]}",
        f"ciclul P3 scurtat (Simscape, valori medii): U_dc = {ro(g(CIC, 'Udc_range_V', 0))}…"
        f"{ro(g(CIC, 'Udc_range_V', 1))} V, curentul pe celulă {ro(g(CIC, 'Icel_range_A', 0))}…"
        f"{ro(g(CIC, 'Icel_range_A', 1))} A — {ST['ciclu'][1]}",
        f"slăbirea câmpului (Simscape, test pe rampă): {ro(g(FW, 'v_max_kmh'))} km/h, i_d până la "
        f"{ro(g(FW, 'id_min_A'), 0)} A, |i| ≤ {ro(g(FW, 'i_max_A'), 0)} A — {ST['slabire'][1]}",
        f"modelul de vehicul: 0–100 km/h în {ro(g(VP, 't_0_100_s', 0), 2)} s, v_max = "
        f"{ro(g(VP, 'v_max_kmh', 0))} km/h, FTP75 {ro(g(FTP, 'consum_Wh_km'))} Wh/km — {ST['performanta'][1]}",
        f"ciclul P3 complet (modelul de vehicul, cu 600 W auxiliare): energia rămasă în baterie {ro(rez('3'))} % cu "
        f"3 motoare și {ro(rez('1'))} % cu un motor activ (SOC rămas {ro(g(VA, 'rezerva_pct'))} % / "
        f"{ro(g(UNM, 'rezerva_pct'))} %; cerința P3: energie ≥ 30 %) — {ST['autonomie'][1]}",
    ])
    nr_pasi = sum(len(d["pasi"]) for d in SC.FLUXURI.values())
    nr_pass = sum(1 for p in ST if ST[p][0] == "PASS")
    b["pas7"] = lista([
        "MATLAB/Octave și Python dau aceleași valori (toleranță relativă 10⁻⁶): "
        + "; ".join(f"etapa {i}: {PARITATE[s][0]} mărimi, {PARITATE[s][1]} diferențe"
                    for i, s in [(2, "etapa2-calcule"), (3, "etapa3-tema-motor"), (4, "etapa4-convertoare")]),
        f"testele Simulink din GitHub Actions: {nr_pass} din {nr_pasi} pași trecuți la ultima rulare"
        + ("" if all(ACTUAL.values()) else "; fișierele citite de modele s-au schimbat de atunci, deci rezultatele sunt "
           "„în verificare” până la rularea următoare"),
        f"cerința de proiectare neîndeplinită: rezerva de 30 % a energiei bateriei pe ciclul P3 complet. Modelul de "
        f"vehicul lasă {ro(rez('3'))} % cu 3 motoare cuplate și {ro(rez('1'))} % cu un singur motor activ",
        f"alte verificări cu rezultat NU, asumate prin proiect: frânarea recuperativă preia {pct(T['cota_rec'])} % "
        f"(restul este frâna mecanică); modulul SiC la M_max ({ro(INV['I_varf_tranz_Mmax'])} A) este peste rezerva de "
        f"{ro(100 * (1 - INV['rezerva']), 0)} % (≤ {ro(INV['rezerva'] * INV['I_D'], 0)} A); protecțiile bateriei de "
        f"500 A sunt prea mici pentru curentul de vârf (docs/VERIFICARE_COMPLETA.md § 7)",
    ])
    b["pas8"] = lista([
        f"pachetul: {D['baterie']['Ns']}s{D['baterie']['Np']}p, {ro(D['baterie']['N'], 0)} celule P50B, "
        f"{ro(D['baterie']['W_real_kWh'], 1)} kWh, {ro(D['baterie']['U_nom'], 0)} V ridicați la {ro(DC['U_dc'], 0)} V",
        f"grupul de propulsie: {T['N']} × {ro(T['P_lim_motor'] / 1e3)} kW pe motor",
        f"unitatea spate: YM720 cu reductor 1:{ro(T['k_rd'], 0)}, {ro(T['M_roti_disp'] / T['N'], 0)} N·m la roată "
        f"pe motor ({ro(CAL['M_max'], 0)} N·m × {ro(T['k_rd'], 0)} × {ro(T['eta_rd'], 2)})",
        "câteva valori din figuri sunt mai vechi decât calculele actuale; lista lor este în `design/README.md`",
    ])
    return b


def principale():
    rows = ["| Mărime | Valoare | Modelul care a produs-o | Verificare | Fișierul cu rezultatul |", "|---|---|---|---|---|"]
    e2, e3, e4 = (paritate_txt(s) for s in ["etapa2-calcule", "etapa3-tema-motor", "etapa4-convertoare"])
    j2, j3, j4 = ("`etapa2-calcule/rezultate/rezultate_python.json`", "`etapa3-tema-motor/rezultate/rezultate_python.json`",
                  "`etapa4-convertoare/rezultate/rezultate_python.json`")
    R = [
        ("Vehiculul mediu (masă / putere declarată)", f"{ro(D['date']['M'])} kg / {ro(D['date']['P_doc'] / 1e3)} kW",
         f"media celor {N_VEH} vehicule de serie (P1, P2)", e2, j2),
        ("Puterea maximă / nominală la ax", f"{ro(D['p2']['P_max'] / 1e3)} / {ro(D['p2']['P_nom'] / 1e3)} kW",
         "calculul P2 (forțe rezistente, aderență µ_a = 0,8)", e2, j2),
        ("Energia necesară în baterie → bateria aleasă",
         f"{ro(D['p3']['Wbat_kWh'], 1)} kWh → {D['baterie']['Ns']}s{D['baterie']['Np']}p, "
         f"{ro(D['baterie']['W_real_kWh'], 1)} kWh", "calculul P3 (ciclul de 557 km la 50 km/h, η = 0,8)", e2, j2),
        ("Motoarele și reductorul", f"{T['N']} × YM720, 1:{ro(T['k_rd'], 0)}; {ro(T['P_lim_motor'] / 1e3)} kW/motor",
         "tema P4 (catalog YASA + cerințele P2)", e3, j3),
        ("Randamentul motorului (nominal / maxim)", f"{pct(PCT[0]['eta'], 2)} % / {pct(H['eta_max'], 2)} %",
         "modelul PMSM d-q (etapa 3, harta 120 × 120)", e3, j3),
        ("Curentul maxim de fază", f"{ro(PM['I_FOC'])} A vârf", "modelul PMSM: I_max = M_max/K_t", e3, j3),
        ("0–100 km/h (calcul)", f"{ro(D['p2']['ta'], 2)} s (P2); {ro(S3['B']['t_100'], 2)} s (simularea B)",
         "P2 fără inerția rotoarelor; simularea B cu modelul PMSM (RK4)", f"{e2}; {e3}", f"{j2}, {j3}"),
        ("DC-DC: bobina / condensatorul", f"{ro(DC['L'] * 1e6)} µH/fază / {ro(DC['C'] * 1e3, 2)} mF",
         "calculul P5 (4 faze, 20 kHz, punctul P_max la 100 km/h)", e4, j4),
        ("Invertorul: f_PWM / randament la dimensionare",
         f"{ro(INV['f_pwm'] / 1e3, 0)} kHz / {pct(INV['eta'][DIM], 2)} %", "calculul P5 (modelul d-q al motorului)",
         e4, j4),
        ("Încărcarea 10 → 100 % la 22 kW", f"{ro(CHG['t_total'] / 3600, 2)} h", "calculul P6 (CC-CV)", e4, j4),
        ("Pornirea cu PWM real: i_q / i_q*", f"{ro(g(PORN, 'iq_A'))} / {ro(g(PORN, 'iq_ref_A'))} A",
         "Simscape, PMSM cu comutație (`cca_tractiune_YM720`)", ST["pornire"][1], "`simulink/rezultate/pmsm_pornire.json`"),
        ("U_dc pe ciclul P3 scurtat", f"{ro(g(CIC, 'Udc_range_V', 0))}…{ro(g(CIC, 'Udc_range_V', 1))} V",
         "Simscape, PMSM cu valori medii (`cca_tractiune_YM720_mediu`)", ST["ciclu"][1],
         "`simulink/rezultate/pmsm_ciclu.json`"),
        ("Slăbirea câmpului (test pe rampă până la 220 km/h)",
         f"{ro(g(FW, 'v_max_kmh'))} km/h; i_d ≥ {ro(g(FW, 'id_min_A'), 0)} A; |i| ≤ {ro(g(FW, 'i_max_A'), 0)} A",
         "Simscape, PMSM cu valori medii", ST["slabire"][1], "`simulink/rezultate/pmsm_slabire_camp.json`"),
        ("0–100 km/h / v_max / a_max (drum orizontal)",
         f"{ro(g(VP, 't_0_100_s', 0), 2)} s / {ro(g(VP, 'v_max_kmh', 0))} km/h / {ro(g(VP, 'a_max_ms2', 0), 2)} m/s²",
         "modelul la nivel de vehicul (`cca_vehicul_YM720`)", ST["performanta"][1],
         "`simulink/rezultate/vehicul_performanta.json`"),
        ("Consumul pe FTP75", f"{ro(g(FTP, 'consum_Wh_km'))} Wh/km", "modelul la nivel de vehicul", ST["cicluri"][1],
         "`simulink/rezultate/vehicul_cicluri.json`"),
        ("Energia rămasă în baterie pe ciclul P3 complet (3 motoare / un motor activ)",
         f"{ro(rez('3'))} % / {ro(rez('1'))} % (cerință 30 %); SOC rămas {ro(g(VA, 'rezerva_pct'))} % / "
         f"{ro(g(UNM, 'rezerva_pct'))} %",
         f"modelul la nivel de vehicul (η_DC-DC = {pct(DC['eta_calc'], 2)} % din etapa 4, 600 W auxiliare); calculul "
         f"static al etapei 3 (η_DC-DC = {ro(E3_IP['eta_dcdc'], 2)}, fără auxiliare) dă {pct(PAL[0]['rezerva'])} % / "
         f"{pct(PAL[2]['rezerva'])} %", ST["autonomie"][1], "`simulink/rezultate/vehicul_autonomie.json`"),
    ]
    for r in R:
        rows.append("| " + " | ".join(str(x).replace("|", "\\|") for x in r) + " |")
    return "\n".join(rows)


def glosar():
    rows = ["| Simbol | Ce este | Valoarea în proiect | De unde vine |", "|---|---|---|---|"]
    R = [
        ("p", "numărul de perechi de poli", f"{PM['pp']}", "ipoteză (YASA nu publică), `ipoteze_masina.json` → `pmsm`"),
        ("K_t", "constanta de cuplu: T = K_t·i_q", f"{ro(PM['Kt'], 2)} N·m/A", "K_t = 1,5·p·ψ"),
        ("ψ", "fluxul magneților", f"{ro(PM['psi'], 3)} Wb", "ipoteză, aceeași în Simscape"),
        ("L_d = L_q", "inductanțele pe axele d și q", f"{ro(PM['Ld'] * 1e6, 0)} µH", "ipoteză (magneți pe suprafață)"),
        ("R_s", "rezistența unei faze", f"{ro(PM['Rs'] * 1e3)} mΩ",
         f"din pierderile în cupru la punctul nominal ({ro(CAL['P_Cu_n'] / 1e3, 2)} kW)"),
        ("V_m", "tensiunea de fază maximă folosită de comandă (vârf)", f"{ro(PM['V_m'])} V",
         f"V_m = k_V·U_dc/√3, k_V = {ro(PM['kV'], 2)}"),
        ("I_max", "curentul de fază maxim (vârf)", f"{ro(PM['I_FOC'])} A ({ro(T['ME_I_max_rms'])} A RMS)",
         f"M_max/K_t; harta, cu frecările la viteza de colț: {ro(PM['I_max'])} A"),
        ("I_n", "curentul de fază la punctul nominal (vârf)", f"{ro(T['ME_I_n'])} A ({ro(T['ME_I_n_rms'])} A RMS)",
         "(M_n + cuplul pierderilor mecanice)/K_t"),
        ("n_b", "viteza de bază: de aici începe slăbirea câmpului la I_max",
         f"{ro(CAR['n_b'][0], 0)} rot/min la U_dc = {ro(CAR['U_dc'][0], 0)} V",
         f"modelul d-q (etapa 3, § 7); la I_max cuplul depășește anvelopa din catalog, iar pe anvelopă slăbirea începe la "
         f"{ro(CAR['n_baza_anv'], 0)} rot/min"),
        ("n_c", "viteza de colț: P_max/M_max", f"{ro(CAL['n_c'], 0)} rot/min", "catalog YM720"),
        ("n_max", "turația maximă", f"{ro(CAL['n_max'], 0)} rot/min", "catalog YM720"),
        ("f_PWM", "frecvența de comutație a invertoarelor și a DC-DC-ului",
         f"{ro(INV['f_pwm'] / 1e3, 0)} kHz / {ro(DC['f_s'] / 1e3, 0)} kHz",
         "invertor: 12·f_e,max (etapa 4, § 2); DC-DC: alegere de proiectare (etapa 4, § 1, `convertoare.json`)"),
        ("U_dc", "tensiunea circuitului intermediar", f"{ro(DC['U_dc'], 0)} V", "DC-DC-ul o menține constantă"),
        ("U_bat", "tensiunea bateriei (min – nominal – max)",
         f"{ro(D['baterie']['U_min'], 0)} – {ro(D['baterie']['U_nom'], 0)} – {ro(D['baterie']['U_max'], 0)} V",
         "190 celule în serie"),
        ("T_rec", "cuplul maxim de frânare recuperativă pe motor", f"{ro(T['T_rec_max'])} N·m", "aderența pe punți (P4)"),
        ("k_rd", "raportul reductorului (n_motor/n_roată)", f"{ro(T['k_rd'], 0)}", "n_max și v_max (P4)"),
    ]
    for r in R:
        rows.append("| " + " | ".join(r) + " |")
    return "\n".join(rows)


# ---------------------------------------------------------------- blocurile din docs/VERIFICARE_COMPLETA.md
def verificare_rezultate():
    rows = ["| Mărime | Simulare | Calcul / țintă | Modelul | Stare |", "|---|---|---|---|---|"]
    pante = g(VP, "pante_pct") or []
    R = [
        ("0–100 km/h (drum orizontal)", f"**{ro(g(VP, 't_0_100_s', 0), 2)} s**",
         f"{ro(D['p2']['ta'], 2)} s (P2); {ro(S3['B']['t_100'], 2)} s (etapa 3, simularea B)", "vehicul",
         ST["performanta"][1]),
        ("0–200 km/h", f"**{ro(g(VP, 't_0_200_s', 0), 2)} s**", f"{ro(S3['B']['t_200'], 2)} s (etapa 3, simularea B)",
         "vehicul", ST["performanta"][1]),
        ("Viteza maximă", f"**{ro(g(VP, 'v_max_kmh', 0))} km/h**",
         f"≥ {ro(D['date']['vmax'] * 3.6)} km/h; limitată de n_max = {ro(CAL['n_max'], 0)} rot/min la 1:{ro(T['k_rd'], 0)}",
         "vehicul", ST["performanta"][1]),
        ("Accelerația maximă", f"**{ro(g(VP, 'a_max_ms2', 0), 2)} m/s²**",
         f"{ro(D['p2']['a'], 2)} m/s² (aderența, µ = {ro(CST['mu_a'], 1)})", "vehicul", ST["performanta"][1]),
        ("Pante " + " / ".join(ro(x, 0) for x in pante[1:5]) + " %",
         "0–100 în " + " / ".join(ro(g(VP, 't_0_100_s', i), 2) for i in range(1, 5)) + " s; v_max "
         + " / ".join(ro(g(VP, 'v_max_kmh', i)) for i in range(1, 5)) + " km/h", "—", "vehicul", ST["performanta"][1]),
        ("Panta maximă la pornire", f"**{ro(g(VP, 'panta_maxima_pct'))} %**", "limitată de aderență", "vehicul",
         ST["performanta"][1]),
        ("FTP75", f"**{ro(g(FTP, 'consum_Wh_km'))} Wh/km** la baterie; {ro(g(FTP, 'recuperare_pct'))} % recuperat; "
         f"eroare de viteză ≤ {ro(g(FTP, 'eroare_max_kmh'), 2)} km/h", "—", "vehicul", ST["cicluri"][1]),
        ("Ciclul P3 complet (557 km, 50 km/h)",
         f"3 motoare: **{ro(g(VA, 'consum_Wh_km'))} Wh/km**, energie rămasă **{ro(rez('3'))} %** (SOC "
         f"{ro(g(VA, 'rezerva_pct'))} %); un motor activ: **{ro(g(UNM, 'consum_Wh_km'))} Wh/km**, energie rămasă "
         f"**{ro(rez('1'))} %** (SOC {ro(g(UNM, 'rezerva_pct'))} %)",
         f"energie rămasă ≥ 30 %; calcul static etapa 3 (fără auxiliare, η_DC-DC = {ro(E3_IP['eta_dcdc'], 2)}): "
         f"{pct(PAL[0]['rezerva'])} / {pct(PAL[2]['rezerva'])} %", "vehicul", ST["autonomie"][1]),
        ("Pornirea cu PWM", f"i_q {ro(g(PORN, 'iq_A'))} A (referință {ro(g(PORN, 'iq_ref_A'))} A), i_d "
         f"{ro(g(PORN, 'id_A'))} A; cuplu măsurat {ro(g(PORN, 'T_masurat_Nm'))} N·m",
         f"i_d* = 0 sub viteza de bază", "Simscape, comutație", ST["pornire"][1]),
        ("Ciclul P3 scurtat", f"v_max {ro(g(CIC, 'vmax_kmh'), 2)} km/h; U_dc {ro(g(CIC, 'Udc_range_V', 0))}…"
         f"{ro(g(CIC, 'Udc_range_V', 1))} V; celulă {ro(g(CIC, 'Icel_range_A', 0))}…{ro(g(CIC, 'Icel_range_A', 1))} A; "
         f"{ro(g(CIC, 'charge_during_braking_Wh'))} Wh recuperați la frânare", "50 km/h, 800 V, ≤ 60 A",
         "Simscape, valori medii", ST["ciclu"][1]),
        ("Încărcătorul", f"CC {ro(g(INC, 'I_CC_A'), 2)} A; CV {ro(g(INC, 'CV', 0, 'U_V'))} V; oprire sub "
         f"{ro(g(INC, 'I_taiere_ref_A'), 2)} A", f"{ro(CHG['I_CC'], 2)} A; {ro(CHG['U_CV'], 0)} V", "Simscape",
         ST["incarcator"][1]),
        ("Slăbirea câmpului (rampă 0 → 220 km/h în 12 s)",
         f"v {ro(g(FW, 'v_max_kmh'))} km/h; i_d min {ro(g(FW, 'id_min_A'), 0)} A; |i| max {ro(g(FW, 'i_max_A'), 0)} A; "
         f"U_dc {ro(g(FW, 'Udc_min_V'), 0)}…{ro(g(FW, 'Udc_max_V'), 0)} V",
         f"i_d < 0 peste viteza de bază; |i| ≤ {ro(g(FW, 'Imax_A'), 0)} A", "Simscape, valori medii", ST["slabire"][1]),
    ]
    for r in R:
        rows.append("| " + " | ".join(str(x).replace("|", "\\|") for x in r) + " |")
    note = [t for t in (SC.nota_slabire(_R), SC.nota_autonomie(_R), SC.nota_dcdc_vehicul()) if t]
    return "\n".join(rows + [""] + [f"- {t}" for t in note])


def verdict():
    rows = ["| Întrebare | Răspuns |", "|---|---|"]
    R = [
        ("Calculele P2–P6 sunt corecte?",
         f"**Da**, cu ipotezele cursului (ρ = {ro(CST['rho'], 3)} kg/m³, µ_f = {ro(CST['mu_f'], 3)}, "
         f"µ_a = {ro(CST['mu_a'], 1)}, r = {ro(CST['r'], 2)} m). MATLAB/Octave și Python dau aceleași valori: "
         + "; ".join(f"etapa {i}: {PARITATE[s][0]} mărimi comparate, {PARITATE[s][1]} diferențe"
                     for i, s in [(2, "etapa2-calcule"), (3, "etapa3-tema-motor"), (4, "etapa4-convertoare")]) + "."),
        ("Modelul mașinii", "Numai PMSM d-q (etapa 3) și blocul `PMSM` din Simscape, cu aceiași p, L_d, L_q, ψ, R_s."),
        ("Slăbirea câmpului funcționează?",
         f"Testul Simscape: {ST['slabire'][1]}. Rampa până la {ro(g(FW, 'v_max_kmh'))} km/h, i_d până la "
         f"{ro(g(FW, 'id_min_A'), 0)} A, |i| ≤ {ro(g(FW, 'i_max_A'), 0)} A din {ro(g(FW, 'Imax_A'), 0)} A. Testul acoperă "
         f"numai începutul zonei de slăbire; slăbirea adâncă până la v_max (i_d = {ro(PCT[3]['id'], 0)} A) și n_max "
         f"(i_d = {ro(PCT[2]['id'], 0)} A) este verificată numai cu modelul d-q cvasistatic al etapei 3 și prin harta "
         "folosită de modelul de vehicul (§ 4)."),
        ("Ce rezultat de proiectare **nu** este îndeplinit",
         f"Rezerva de 30 % a energiei bateriei pe ciclul P3 complet. Modelul de vehicul lasă **{ro(rez('3'))} %** cu 3 "
         f"motoare cuplate și **{ro(rez('1'))} %** cu un singur motor activ la viteză constantă (SOC rămas "
         f"{ro(g(VA, 'rezerva_pct'))} % / {ro(g(UNM, 'rezerva_pct'))} %; cerința P3 este o rezervă de energie)."),
        ("Ce trebuie verificat la o rulare CI nouă",
         "nimic: fișierele citite de modele nu s-au schimbat după ultima rulare" if all(ACTUAL.values()) else
         "fișierele citite de modele s-au schimbat după ultima rulare a fluxurilor "
         + ", ".join(f"`{k}`" for k, v in ACTUAL.items() if not v) + " (vezi `simulink/README.md` § 6.1); "
         "rezultatele lor sunt „în verificare” până la rularea următoare"),
    ]
    for r in R:
        rows.append("| " + " | ".join(str(x).replace("|", "\\|") for x in r) + " |")
    return "\n".join(rows)


def incredere():
    """Tabelul din § 5: cât de exacte sunt rezultatele."""
    p2, pn = PCT[2], PCT[5]
    rows = ["| Rezultat | Încredere | De ce |", "|---|---|---|"]
    R = [
        ("Accelerația, 0–100 km/h", "**mare** în cadrul ipotezei µ = " + ro(CST['mu_a'], 1),
         f"e limitată de aderență: calculul C1 cu µ = 1,20 (anvelope sport) dă "
         f"{ro(c1('Timp 0–100 km/h, μ = 1,20 (anvelope'), 2)} s pentru GT 63. Rezultatul depinde de µ, nu de motor."),
        ("Viteza maximă", "**mare**", "e limitată de turația maximă din catalog și de raportul "
         f"1:{ro(T['k_rd'], 0)}; puterea are rezervă."),
        ("Cuplul, curenții, tensiunile din modelul PMSM", "**medie**",
         "forma și mărimea sunt corecte (același K_t, aceleași limite), dar p, L_d, L_q, ψ nu sunt publicate de YASA: "
         f"sunt ipoteze, verificate să permită {ro(CAL['M_max'], 0)} N·m la viteza de colț cu {ro(DC['U_dc'], 0)} V și "
         f"{ro(p2['P2'] / 1e3, 0)} kW la {ro(p2['n'], 0)} rot/min (|i| = {ro(p2['I'], 0)} A < {ro(PM['I_max'], 0)} A în "
         "harta PMSM d-q)."),
        ("Consumul (Wh/km)", "**medie (±10–15 %)**",
         "randamentul invertoarelor (98,5 %) și consumul auxiliar (600 W) sunt ipoteze; randamentul DC-DC din modelul de "
         f"vehicul ({pct(DC['eta_calc'], 2)} %) conține numai tranzistoarele și este optimist față de ipoteza de "
         f"{pct(E3_IP['eta_dcdc'], 0)} %; harta de pierderi a motorului are cote de pierderi presupuse (η_n = "
         f"{pct(E3_IP['eta_n'], 0)} %) și p, L_d, L_q, ψ presupuse; temperatura bateriei nu este modelată."),
        ("Autonomia pe P3 complet", "**medie**",
         "aceleași motive. Rezultatul calitativ, energia rămasă sub 30 % cu 3 motoare cuplate, este robust: și calculul "
         f"static al etapei 3 dă {pct(PAL[0]['rezerva'])} % (§ 4). Cu un motor activ rezultatul depinde de ipoteze: "
         f"{pct(PAL[2]['rezerva'])} % în calculul static, fără auxiliare, și {ro(rez('1'))} % în modelul de vehicul, cu ele."),
        ("Încărcătorul", "**mare** pentru CC/CV; timpul total vine din modelul mediu",
         "celula are o singură rezistență, fără dependență de temperatură."),
    ]
    for r in R:
        rows.append("| " + " | ".join(str(x).replace("|", "\\|") for x in r) + " |")
    return "\n".join(rows)


def constatari():
    """Lista din § 7: constatări de proiectare, cu valorile din rezultatele etapelor 3–4 și din modelul de vehicul."""
    pn, R3 = PCT[5], D["p3"]
    U0, Rb, Pb = DC["U_bat_nom"], DC["R_bat"], DC["P_bat_max"]
    I0 = (U0 - math.sqrt(U0 ** 2 - 4 * Rb * Pb)) / (2 * Rb)          # P_bat la borne, cu OCV = U_bat_nom
    tr = E4["dcdc_comutatie"]["tr"]
    Np = D["baterie"]["Np"]
    It = DC["I_bat_max"]
    L = [
        f"**Rezerva bateriei.** Cu toate cele {T['N']} motoare cuplate la {ro(R3['V1'] * 3.6, 0)} km/h, pierderile de mers "
        f"în gol ale fiecărui motor (fier + frecare, {ro((pn['P_Fe'] + pn['P_fv']) / 1e3, 2)} kW) sunt comparabile cu "
        f"puterea la roți ({ro(R3['P1p'] / 1e3, 1)} kW pentru tot vehiculul). Consumul real este deci mai mare decât cel "
        f"calculat cu η = {ro(CST['eta'], 1)}, iar energia rămasă este sub cei 30 % ceruți. Decuplarea motoarelor nefolosite "
        f"(soluția AMG) ajută, dar nu ajunge: modelul de vehicul, cu un singur motor activ și consumul auxiliar, lasă "
        f"{ro(rez('1'))} %; calculul static al etapei 3, fără auxiliare, {pct(PAL[2]['rezerva'])} % (§ 4). Variante: "
        "o baterie mai mare, un consum auxiliar mai mic sau o rezervă cerută mai mică.",
        f"**Pierderile în baterie la putere maximă.** La P_bat,max = {ro(Pb / 1e3, 1)} kW la bornele bateriei (etapa 4), "
        f"cu OCV = {ro(U0, 0)} V și R_bat = {ro(Rb * 1e3, 1)} mΩ, curentul este {ro(I0, 0)} A: I²R = "
        f"{ro(Rb * I0 ** 2 / 1e3, 0)} kW, căderea de tensiune {ro(Rb * I0, 0)} V. Simularea DC-DC cu comutație din etapa 4 "
        f"dă același ordin: {ro(tr['I_bat_med'], 0)} A la U_bat = {ro(tr['U_bat_med'], 1)} V, pentru sarcina "
        f"P_dc,max = {ro(DC['P_dc_max'] / 1e3, 1)} kW din magistrală. La U_bat = "
        f"{ro(DC['U_bat_min'], 0)} V: {ro(It, 0)} A, I²R = {ro(Rb * It ** 2 / 1e3, 0)} kW și {ro(It / Np, 1)} A/celulă. "
        "Puterea maximă nu este disponibilă la SOC mic: o limită reală, comună tuturor bateriilor de mare putere.",
        "**Curentul celulei.** 60 A continuu are o limită de temperatură de 80 °C în fișă; curbele de 50–60 A se opresc la "
        "≈ 2,2–2,6 Ah (limita termică): fără răcire intensă, vârfurile se pot ține doar câteva secunde.",
        "**Protecțiile bateriei trebuie dimensionate pentru curentul de vârf.** Comutatorul pirotehnic Autoliv PSS-5 și "
        f"siguranța Mersen MEV100J500-4 propuse sunt de 500 A, dar bateria dă {ro(I0, 0)} A la puterea maximă cu OCV "
        f"nominală și până la {ro(It, 0)} A la U_bat = {ro(DC['U_bat_min'], 0)} V. Variante: siguranță de 1 000 V / "
        "≥ 1 250 A (sau două ramuri în paralel), comutator pirotehnic pentru ≥ 1 200 A, sau limitarea puterii maxime la "
        "SOC mic (care oricum scade din cauza căderii de tensiune pe celule, punctul 2).",
        f"**Modulul SiC al invertorului la M_max.** Curentul de vârf al tranzistoarelor ({ro(INV['I_varf_tranz_Mmax'])} A, "
        f"cu ondulația) este sub I_D = {INV['I_D']} A, dar peste rezerva de {ro(100 * (1 - INV['rezerva']), 0)} % folosită "
        "la DC-DC. Pentru rezervă: două module în paralel pe fază "
        "([etapa 4, § 2](../etapa4-convertoare/README.md#2-invertorul-trifazat-pmsm)).",
        f"**Raportul 1:{ro(T['k_rd'], 0)}** este corect pentru un motor de {ro(CAL['n_max'], 0)} rot/min; vehiculele de "
        "referință folosesc 7–9:1 cu motoare de 13 000–27 000 rot/min.",
    ]
    return "\n".join(f"{i}. {x}" for i, x in enumerate(L, 1))


# ---------------------------------------------------------------- scriere
def inlocuieste(cale, blocuri):
    txt = cale.read_text(encoding="utf-8")
    for k, bloc in blocuri.items():
        a, b = f"<!-- AUTO:{k} -->", f"<!-- /AUTO:{k} -->"
        if a not in txt or b not in txt:
            raise SystemExit(f"{cale.relative_to(RAD)}: lipsește blocul {a}")
        i, j = txt.index(a) + len(a), txt.index(b)
        txt = txt[:i] + "\n" + bloc + "\n" + txt[j:]
    cale.write_text(txt, encoding="utf-8")
    print(f"scris {cale.relative_to(RAD)}: {', '.join(blocuri)}")


if __name__ == "__main__":
    inlocuieste(README, {**pasi(), "principale": principale(), "glosar": glosar()})
    inlocuieste(VERIF, {"verdict": verdict(), "rezultate": verificare_rezultate(), "incredere": incredere(),
                        "constatari": constatari()})
