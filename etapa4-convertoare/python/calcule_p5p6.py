"""CCA – P5-P6: convertoarele DC-DC, invertorul trifazat și încărcarea bateriei – raport Python.

Rulare (din rădăcina depozitului):
    python3 etapa4-convertoare/python/calcule_p5p6.py

Ce face:
  1. refă dimensionarea și simulările din matlab/ (model_p5p6.py: aceleași formule și algoritmi);
  2. scrie rezultate/rezultate_python.json și îl compară cu rezultate/rezultate_matlab.json (din matlab/ruleaza_tot.m);
  3. desenează figurile din figuri/ și completează tabelele din README.md (blocurile AUTO).
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

AICI = Path(__file__).resolve().parent
sys.path.insert(0, str(AICI))
import model_p5p6 as m5  # noqa: E402
sys.path.insert(0, str(m5.RADACINA.parent / "etapa3-tema-motor" / "python"))
import calcule_p4 as c4  # noqa: E402
from calcule_p2_p3 import virgula, actualizeaza_readme  # noqa: E402
ro = c4.ro

RADACINA = m5.RADACINA
CUL, TEXT, TEXT2 = c4.CUL, c4.TEXT, c4.TEXT2

SERII = {"t", "I", "U", "SOC", "P_bat", "P_AC", "Iref", "s", "IL", "UDC", "IB", "UB", "D", "P", "IA", "IC", "RA", "SA"}


def iesire(R):
    def fara(d):
        return {k: v for k, v in d.items() if k not in SERII}
    o = dict(dcdc=R["D"], invertor=R["I"], incarcator=R["C"], incarcare_medie=fara(R["Im"]),
             incarcare_comutatie=fara(R["Ic"]), dcdc_comutatie=fara(R["Dc"]), invertor_comutatie=fara(R["Ii"]))
    return c4.curata(o)


# ---------------------------------------------------------------- figuri
def fig_dcdc(R, d):
    Dc, D = R["Dc"], R["D"]
    sc = R["S"]["cv"]["simulare"]["dcdc"]
    t = Dc["t"] * 1e3
    fig, ax = plt.subplots(4, 1, figsize=(8.4, 8.4), sharex=True)
    ax[0].plot(t, Dc["P"] / 1e3, color=CUL[0], lw=1.6)
    ax[0].set_ylabel("P sarcină [kW]")
    ax[1].plot(t, Dc["UDC"], color=CUL[0], lw=1.2)
    ax[1].axhline(D["U_dc"], color=TEXT2, lw=0.8, ls="--")
    ax[1].set_ylabel("U_dc [V]")
    for q in range(D["N_faze"]):
        ax[2].plot(t, Dc["IL"][:, q], color=CUL[q], lw=0.8, label=f"faza {q+1}")
    ax[2].set_ylabel("i_L [A]")
    ax[2].legend(fontsize=7.5, ncol=4, loc="upper right")
    ax[3].plot(t, Dc["IB"], color=CUL[0], lw=1.0)
    ax[3].set_ylabel("I_bat [A]")
    ax[3].set_xlabel("t [ms]")
    for a in ax:
        c4.grila(a)
    fig.suptitle(f"DC-DC bidirecțional, {D['N_faze']} faze intercalate, f_s = {ro(D['f_s']/1e3, 0)} kHz: "
                 f"tracțiune {ro(D['P_dc_max']/1e3, 0)} kW → recuperare {ro(sc['P_franare_rel']*D['P_dc_max']/1e3, 0)} kW",
                 fontsize=10.5)
    fig.tight_layout()
    fig.savefig(d / "p5_dcdc_comutatie.png", dpi=140)
    plt.close(fig)
    # zoom: două perioade de comutație în regim de tracțiune
    t0 = sc["t_franare"] - 2e-4
    m = (Dc["t"] >= t0) & (Dc["t"] <= t0 + 1e-4)
    fig, ax = plt.subplots(2, 1, figsize=(8.4, 5.0), sharex=True)
    tz = (Dc["t"][m] - t0) * 1e6
    for q in range(D["N_faze"]):
        ax[0].plot(tz, Dc["IL"][m, q], color=CUL[q], lw=1.2, label=f"faza {q+1}")
    ax[0].set_ylabel("i_L [A]")
    ax[0].legend(fontsize=7.5, ncol=4, loc="upper right")
    ax[1].plot(tz, Dc["IB"][m], color=CUL[0], lw=1.2, label="I_bat = Σ i_L")
    ax[1].set_ylabel("I_bat [A]")
    ax[1].set_xlabel("t [µs]")
    tr = Dc["tr"]
    ax[0].set_title(f"Detaliu la tracțiune: ondulația pe fază {ro(tr['dI_faza'], 1)} A (formula {ro(tr['dI_faza_teoretic'], 1)} A), "
                    f"a curentului bateriei {ro(tr['dI_bat'], 1)} A", fontsize=9.5)
    for a in ax:
        c4.grila(a)
    fig.tight_layout()
    fig.savefig(d / "p5_dcdc_intercalare.png", dpi=140)
    plt.close(fig)


def fig_incarcare(R, d):
    Im, C, cv = R["Im"], R["C"], R["S"]["cv"]["incarcator"]
    th = Im["t"] / 3600
    c4.panouri([("I_bat [A]", [(th, Im["I"], "I", CUL[0], "-")]),
                ("U_bat [V]", [(th, Im["U"], "U", CUL[0], "-")]),
                ("SOC [%]", [(th, 100 * Im["SOC"], "SOC", CUL[0], "-")]),
                ("P [kW]", [(th, Im["P_AC"] / 1e3, "din rețea", CUL[1], "-"), (th, Im["P_bat"] / 1e3, "în baterie", CUL[0], "-")])],
               f"Încărcare CC-CV, model mediu: CC {ro(C['I_CC'], 1)} A până la {ro(C['U_CV'], 0)} V, apoi CV; "
               f"total {ro(Im['t_total']/3600, 2)} h", "p5_incarcare_cccv.png", d, xlabel="t [h]")
    Ic = R["Ic"]
    sc = R["S"]["cv"]["simulare"]["incarcare"]
    tm = Ic["t"] * 1e3
    fig, ax = plt.subplots(2, 1, figsize=(8.4, 5.6), sharex=True)
    ax[0].plot(tm, Ic["I"], color=CUL[0], lw=0.6, label="i (cu comutație)")
    ax[0].plot(tm, Ic["Iref"], color=CUL[1], lw=1.4, label="I_ref (regulatorul de tensiune)")
    tt = np.linspace(0, sc["t_end"], 400)
    imed = np.where(tt < sc["t_CC_s"], C["I_CC"], C["I_CC"] * np.exp(-(tt - sc["t_CC_s"]) / Ic["tau_s"]))
    imed[tt > Ic["t_stop_teoretic"]] = 0
    ax[0].plot(tt * 1e3, imed, color=TEXT, lw=1.0, ls="--", label="model mediu (aceeași scalare)")
    ax[0].set_ylabel("I [A]")
    ax[0].legend(fontsize=7.5, loc="upper right")
    ax[1].plot(tm, Ic["U"], color=CUL[0], lw=0.6)
    ax[1].axhline(C["U_CV"], color=TEXT2, ls="--", lw=0.8)
    ax[1].set_ylabel("U_bat [V]")
    ax[1].set_xlabel(f"t [ms] (timp scalat: 1 ms ≙ {ro(sc['k_timp']/1e3/60, 2)} min reale)")
    for a in ax:
        c4.grila(a)
    fig.suptitle(f"Încărcătorul cu comutație: coborâtor cu histerezis (h = {ro(C['h'], 1)} A), trecerea CC → CV", fontsize=10.5)
    fig.tight_layout()
    fig.savefig(d / "p5_incarcator_comutatie.png", dpi=140)
    plt.close(fig)
    # modelul OCV comparat cu curba de descărcare 0,2C din fișa celulei
    cd = cv["curba_descarcare_02C"]
    Q = np.array(cd["Q_mAh"]) / 1000
    soc = 1 - Q / R["S"]["cel"]["Cap_Ah"]
    fig, ax = plt.subplots(figsize=(7.2, 4.0))
    ax.plot(100 * soc, cd["U_V"], "o", color=CUL[1], ms=6, label="Molicel P50B: descărcare 0,2C (citit de pe grafic)")
    s = np.linspace(0, 1, 50)
    ax.plot(100 * s, cv["OCV_celula_SOC0_V"] + (R["S"]["cel"]["U_max"] - cv["OCV_celula_SOC0_V"]) * s, color=CUL[0],
            label="model liniar folosit (medie 3,6 V = U_nom)")
    ax.set(xlabel="SOC [%]", ylabel="U celulă [V]", title="Modelul tensiunii de mers în gol al celulei")
    ax.legend(fontsize=8)
    c4.grila(ax)
    fig.tight_layout()
    fig.savefig(d / "p5_model_ocv.png", dpi=140)
    plt.close(fig)


def fig_invertor(R, d):
    Iv, Ii = R["I"], R["Ii"]
    t = Ii["t"]
    m = t >= t[-1] - 1 / Ii["f_e"]                       # ultima perioadă electrică
    tm = (t[m] - t[m][0]) * 1e3
    fig = plt.figure(figsize=(8.4, 9.0))
    ax1 = fig.add_subplot(3, 1, 1)
    for q, (k, nume) in enumerate((("IA", "i_a"), ("IB", "i_b"), ("IC", "i_c"))):
        ax1.plot(tm, Ii[k][m], color=CUL[q], lw=0.8, label=nume)
    ax1.set(xlabel="t [ms]", ylabel="i [A]")
    ax1.set_title(f"Curenții de fază în punctul de dimensionare ({ro(Iv['n'][0], 0)} rot/min, {ro(Iv['T'][0], 1)} Nm, "
                  f"f_e = {ro(Ii['f_e'], 0)} Hz, f_pwm = {ro(Iv['f_pwm']/1e3, 0)} kHz)", fontsize=9.5)
    lim = 1.3 * max(abs(Ii[k][m]).max() for k in ("IA", "IB", "IC"))
    ax1.set_ylim(-lim, lim)                               # loc pentru legendă deasupra curbelor
    ax1.legend(fontsize=7.5, ncol=3, loc="upper center")
    # detaliu: 3 perioade de comutație în jurul celei mai mari abateri de la fundamentală
    ax2 = fig.add_subplot(3, 1, 2)
    tt, ra = t[m], Ii["RA"][m]
    kc = int(np.argmax(np.abs(ra)))
    Tp = 1 / Iv["f_pwm"]
    z = (tt >= tt[kc] - 1.5 * Tp) & (tt <= tt[kc] + 1.5 * Tp)
    tz = (tt[z] - tt[z][0]) * 1e6
    ia = Ii["IA"][m][z]
    ax2.plot(tz, ia, color=CUL[0], lw=1.2, label="i_a (cu comutație)")
    ax2.plot(tz, ia - ra[z], color=TEXT, lw=1.0, ls="--", label="fundamentala (model d-q)")
    ax2.set(xlabel="t [µs]", ylabel="i_a [A]")
    ax2b = ax2.twinx()
    ax2b.step(tz, Ii["SA"][m][z], where="post", color=CUL[1], lw=0.8, alpha=0.6)
    ax2b.set_ylim(-0.2, 4)
    ax2b.set_yticks([0, 1])
    ax2b.set_ylabel("s_a", color=CUL[1])
    ax2b.yaxis.set_label_coords(1.04, 0.12)
    ax2.legend(fontsize=7.5, loc="upper left")
    ax2.set_title(f"Detaliu: ondulația vârf-vârf {ro(Ii['dI_pp'], 1)} A în simulare, {ro(Ii['dI_pp_teoretic'], 1)} A "
                  f"în estimarea pe perioada de comutație", fontsize=9.5)
    # ondulația în funcție de indicele de modulație
    ax3 = fig.add_subplot(3, 1, 3)
    mm = np.asarray(Iv["V_sweep"]) / (Iv["U_dc"] / 2)
    ax3.plot(mm, Iv["dI_sweep"], color=CUL[0], lw=1.6, label="estimare (ONDULATIE_INVERTOR), L_d = "
             f"{ro(Iv['L']*1e6, 0)} µH")
    ax3.axhline(Iv["dI_semipunte"], color=TEXT2, lw=0.9, ls="--",
                label=f"formula semipunții U_dc/(8·L_d·f) = {ro(Iv['dI_semipunte'], 1)} A")
    ax3.plot(Iv["m"], Iv["dI"], "o", color=CUL[1], ms=5, label="punctele de funcționare (tabelul de mai sus)")
    ax3.plot([Iv["m"][0]], [Ii["dI_pp"]], "x", color=TEXT, ms=8, mew=1.6, label="simulare (punctul de dimensionare)")
    ax3.set(xlabel="indicele de modulație m = |v|/(U_dc/2)", ylabel="ΔI vârf-vârf [A]")
    ax3.legend(fontsize=7.5, loc="lower right")
    for a in (ax1, ax2, ax3):
        c4.grila(a)
    fig.suptitle("Invertorul trifazat SiC cu sarcina R-L-t.e.m. a PMSM (modulație cu injecție min-max)", fontsize=10.5)
    fig.tight_layout()
    fig.savefig(d / "p5_invertor_comutatie.png", dpi=140)
    plt.close(fig)


def figuri(R, d):
    d.mkdir(exist_ok=True)
    c4.stil()
    fig_dcdc(R, d)
    fig_incarcare(R, d)
    fig_invertor(R, d)


# ---------------------------------------------------------------- tabele README
def da(x):
    return "DA" if x else "NU"


def tabele(R, nr=None):
    D, Iv, C, Im, Ic, Dc, Ii, S = R["D"], R["I"], R["C"], R["Im"], R["Ic"], R["Dc"], R["Ii"], R["S"]
    cv = S["cv"]
    md, cd = cv["dcdc"]["modul"], cv["dcdc"]["condensator"]
    tb = {}
    tb["dcdc"] = "\n".join([
        "| Mărime | Valoare | Relația / observații |",
        "|---|---|---|",
        f"| Punctul de dimensionare | 3 × {ro(D['T_motor_Pmax'], 1)} Nm la {ro(S['T']['n_m_Va'], 0)} rot/min | P_max (P2) la 100 km/h; η motor = {ro(100*D['eta_motor_Pmax'], 2)} %, \\|i\\| = {ro(D['I_motor_Pmax'], 1)} A vârf (model PMSM d-q, etapa 3) |",
        f"| P în circuitul intermediar | {ro(D['P_dc_max']/1e3, 1)} kW | 3·P1 / η_invertor (η = {ro(cv['dcdc']['eta_invertor'], 3)}) |",
        f"| P cerută bateriei | {ro(D['P_bat_max']/1e3, 1)} kW | / η_DC-DC (ipoteză {ro(cv['dcdc']['eta_dcdc_ipoteza'], 3)}) |",
        f"| U_dc / U_bat | {ro(D['U_dc'], 0)} V / {ro(D['U_bat_min'], 0)}…{ro(D['U_bat_max'], 0)} V (nominal {ro(D['U_bat_nom'], 0)} V) | – |",
        f"| D ridicător | {ro(D['D_min_regl'], 2)} … {ro(D['D_max'], 4)} (nominal {ro(D['D_nom'], 3)}) | D = 1 − U_bat/U_dc; pentru U_bat > {ro(D['U_trecere'], 0)} V: trecere directă (D = 0) |",
        f"| D coborâtor (recuperare) | {ro(D['Dc_min'], 3)} … {ro(D['Dc_max'], 4)} | D_c = U_bat/U_dc |",
        f"| I_bat max (U_bat = U_min) | {ro(D['I_bat_max'], 0)} A | {D['N_faze']} faze × {ro(D['I_faza_max'], 1)} A |",
        f"| Ondulația curentului pe fază ΔI | {ro(D['dI'], 1)} A ({ro(100*cv['dcdc']['ondulatie_I_rel'], 0)} %) | TI SLVA372D: 20–40 % |",
        f"| Bobina pe fază L | **{ro(D['L']*1e6, 1)} µH** | L = U_bat·D/(ΔI·f_s), maxim la U_bat = {ro(D['U_bat_ondulatie_max'], 0)} V |",
        f"| Curentul de vârf pe fază | {ro(D['I_varf_faza'], 1)} A | I_faza + ΔI/2 |",
        f"| Condensatorul circuitului intermediar | **≥ {ro(D['C']*1e6, 0)} µF** ({math.ceil(D['C']*1e6/cd['C_uF'])} × {cd['C_uF']} µF) | C = I_dc·D_max/(ΔU·f_s), ΔU = {ro(D['dU'], 0)} V (1 %), o fază echivalentă (acoperitor) |",
        f"| Modulul | {md['nume']} | U_DS = {md['U_DS_V']} V ≥ U_dc/0,8: {da(D['ok_U_modul'])}; I_vârf ≤ 0,8·{md['I_D_A']} A: {da(D['ok_I_modul'])} |",
        f"| Pierderi în tranzistoare la P_max | {ro(D['P_pierderi']/1e3, 2)} kW (η = {ro(100*D['eta_calc'], 2)} %) | conducție {ro(D['P_cond_faza'], 0)} W + comutație {ro(D['P_com_faza'], 0)} W pe fază |",
    ])
    md = cv["dcdc"]["modul"]
    pp = S["Pm"]["pp"]
    nmax = S["M"]["n_max"]
    tb["invertor"] = "\n".join([
        "| Mărime | Valoare | Relația / observații |",
        "|---|---|---|",
        f"| Topologie | punte trifazată, 3 × {md['nume'].split(' (')[0]} (un modul pe fază), un invertor pe motor | "
        f"modulație sinusoidală cu injecție min-max (echivalentă cu SVPWM) |",
        f"| Frecvența electrică maximă | f_e,max = {ro(Iv['f_e_max'], 0)} Hz | p·n_max/60 = {pp}·{ro(nmax, 0)}/60 |",
        f"| Frecvența de comutație | **{ro(Iv['f_pwm']/1e3, 0)} kHz** | {Iv['n_esantioane']}·f_e,max rotunjit în sus la kHz: "
        f"{ro(Iv['raport_f'], 1)} perioade de comutație pe perioada electrică la n_max |",
        f"| Tensiunea de fază maximă (vârf) | V_lin = U_dc/√3 = {ro(Iv['V_lin'], 1)} V; comanda folosește V_m = {ro(Iv['V_m'], 1)} V | "
        f"zona liniară a modulației cu injecție min-max |",
        f"| Curentul de fază la M_max | **{ro(Iv['I_FOC'], 1)} A vârf = {ro(Iv['I_FOC_rms'], 1)} A RMS** | limita FOC M_max/K_t; "
        f"cu frecările, la viteza de colț: {ro(Iv['I_max_harta'], 1)} A |",
        f"| Curentul de fază la dimensionare | {ro(Iv['I_varf'][0], 1)} A vârf = {ro(Iv['I_rms_fund'][0], 1)} A RMS | "
        f"P_max la 100 km/h, i_d = {ro(Iv['id'][0], 1)} A |",
        f"| Ondulația curentului (L_d = {ro(Iv['L']*1e6, 0)} µH) | cel mult **{ro(Iv['dI_max'], 1)} A** vârf-vârf "
        f"(la m = {ro(Iv['m_dI_max'], 3)}); {ro(Iv['dI'][0], 1)} A la dimensionare, {ro(Iv['dI'][2], 1)} A la M_max | "
        f"calcul pe perioada de comutație; formula semipunții U_dc/(8·L_d·f) = {ro(Iv['dI_semipunte'], 1)} A |",
        f"| Modulul: tensiunea | U_DS = {md['U_DS_V']} V | ≥ U_dc/0,8 = {ro(Iv['U_dc']/0.8, 0)} V: {da(Iv['ok_U_modul'])} |",
        f"| Modulul: curentul la M_max | I_FOC + ΔI_max/2 = {ro(Iv['I_varf_tranz_Mmax'], 1)} A | ≤ I_D = {ro(Iv['I_D'], 0)} A "
        f"(T_C = {md['T_C_I_D_C']} °C): {da(Iv['ok_I_Mmax'])}; ≤ {ro(Iv['rezerva'], 1)}·I_D = {ro(Iv['rezerva']*Iv['I_D'], 0)} A: "
        f"{da(Iv['ok_I_Mmax_rezerva'])} |",
        f"| Modulul: curentul la dimensionare | {ro(Iv['I_varf_tranz_dim'], 1)} A | ≤ {ro(Iv['rezerva'], 1)}·I_D: "
        f"{da(Iv['ok_I_dim_rezerva'])} |",
        f"| Pierderi la dimensionare (un invertor) | {ro(Iv['P_cond'][0], 0)} W conducție + {ro(Iv['P_com'][0], 0)} W comutație = "
        f"{ro(Iv['P_inv'][0], 0)} W | **η = {ro(100*Iv['eta'][0], 2)} %** (ipoteza din calcule: {ro(100*Iv['eta_ipoteza'], 1)} %) |",
        f"| P din circuitul intermediar la dimensionare (3 invertoare) | {ro(Iv['P_dc_dim_calc']/1e3, 1)} kW | "
        f"cu ipoteza η = {ro(Iv['eta_ipoteza'], 3)}: {ro(Iv['P_dc_dim_ipoteza']/1e3, 1)} kW (folosită la DC-DC) |",
    ])
    rows = ["| Punct | n [rot/min] | T [Nm] | \\|i\\| vârf [A] | I_rms [A] | m | ΔI [A] | P_cond [W] | P_com [W] | η invertor |",
            "|---|---|---|---|---|---|---|---|---|---|"]
    for q, nume in enumerate(Iv["nume"]):
        rows.append(f"| {nume} | {ro(Iv['n'][q], 0)} | {ro(Iv['T'][q], 1)} | {ro(Iv['I_varf'][q], 1)} | {ro(Iv['I_rms'][q], 1)} | "
                    f"{ro(Iv['m'][q], 3)} | {ro(Iv['dI'][q], 1)} | {ro(Iv['P_cond'][q], 0)} | {ro(Iv['P_com'][q], 0)} | "
                    f"{ro(100*Iv['eta'][q], 2)} % |")
    tb["invertor_puncte"] = "\n".join(rows)
    e = Iv["eta"]
    qmin, qmax = int(np.argmin(e)), int(np.argmax(e))
    tb["invertor_text"] = (
        f"Randamentul calculat al invertorului este între {ro(100*e[qmin], 2)} % (punctul „{Iv['nume'][qmin]}”) și "
        f"{ro(100*e[qmax], 2)} % (punctul „{Iv['nume'][qmax]}”). În punctul de dimensionare el este {ro(100*e[0], 2)} %, "
        f"puțin peste ipoteza de {ro(100*Iv['eta_ipoteza'], 1)} % folosită la DC-DC (etapa 4, § 1), în bilanțul etapei 3 și în "
        f"modelul la nivel de vehicul (simulink/parametri_vehicul.m). Ipoteza rămâne: calculul de aici nu cuprinde timpul mort, "
        f"recuperarea diodei, driverele și conductoarele. La sarcină mică (punctul „{Iv['nume'][6]}”) pierderile de comutație "
        f"({ro(Iv['P_com'][6], 0)} W) sunt mult mai mari decât cele de conducție ({ro(Iv['P_cond'][6], 0)} W), pentru că scad doar "
        f"liniar cu curentul, iar ondulația este mai mare decât fundamentala (ΔI/\\|i\\| = {ro(Iv['dI_rel'][6], 1)}).")
    dur = S["mot"]["durata_varf_s"]
    if Iv["ok_I_Mmax_rezerva"]:
        t_mod = (f"Curentul de vârf al tranzistoarelor rămâne sub {ro(Iv['rezerva'], 1)}·I_D și la M_max "
                 f"({ro(Iv['I_varf_tranz_Mmax'], 1)} A), deci un modul pe fază ajunge.")
    elif Iv["ok_I_Mmax"]:
        t_mod = (f"La M_max curentul de vârf al tranzistoarelor ({ro(Iv['I_varf_tranz_Mmax'], 1)} A, cu jumătate din cea mai mare "
                 f"ondulație) rămâne sub I_D = {ro(Iv['I_D'], 0)} A, dar este {ro(100*Iv['I_varf_tranz_Mmax']/Iv['I_D'], 0)} % din I_D, "
                 f"peste rezerva de {ro(100*(1-Iv['rezerva']), 0)} % folosită la DC-DC. M_max este un regim de vârf (cel mult {dur} s, "
                 f"fișa YASA); în punctul de dimensionare curentul ({ro(Iv['I_varf_tranz_dim'], 1)} A) respectă rezerva. Pentru rezervă "
                 f"și la M_max ar trebui două module în paralel pe fază sau un modul cu I_D mai mare.")
    else:
        t_mod = (f"La M_max curentul de vârf al tranzistoarelor ({ro(Iv['I_varf_tranz_Mmax'], 1)} A) depășește I_D = "
                 f"{ro(Iv['I_D'], 0)} A: modulul ales nu ajunge pentru M_max.")
    tb["invertor_modul_text"] = t_mod
    Tm = S["T"]
    Imax_cel = S["cel"]["I_max_cont"] * S["B"]["Np"]
    tb["dcdc_baterie"] = (
        f"Curentul maxim al bateriei ({ro(D['I_bat_max'], 0)} A, {ro(D['I_bat_max']/S['B']['Np'], 1)} A/celulă) este calculat aici "
        f"cu randamentul motorului din modelul PMSM, cu ipotezele pentru invertor și DC-DC. În P3 și în confirmările etapei 3 "
        f"s-a folosit randamentul global η = {ro(S['C2']['eta'], 1)}, care dă {ro(Tm['I_bat_max'], 0)} A "
        f"({ro(Tm['I_bat_max']/S['B']['Np'], 1)} A/celulă). Ambele valori sunt sub limita celulelor ({S['B']['Np']} × "
        f"{ro(S['cel']['I_max_cont'], 0)} A = {ro(Imax_cel, 0)} A).")
    tb["incarcator"] = "\n".join([
        "| Mărime | Valoare | Observații |",
        "|---|---|---|",
        f"| Rețea / putere AC | 3 × {ro(C['U_AC'], 0)} V, {ro(C['P_AC']/1e3, 0)} kW | încărcător de bord (mod 3, IEC 61851) |",
        f"| U_PFC (tensiunea după PFC) | {ro(C['U_dc'], 0)} V | > √2·U_AC = {ro(C['U_dc_min_PFC'], 0)} V și > U_CV: {da(C['ok_U_PFC'])} |",
        f"| P în baterie | {ro(C['P_bat']/1e3, 2)} kW | η_PFC·η_coborâtor = {ro(cv['incarcator']['eta_PFC']*cv['incarcator']['eta_buck'], 3)} |",
        f"| Faza CC | {ro(C['I_CC'], 2)} A = {ro(C['C_rate'], 3)}C ({ro(C['I_cel_CC'], 3)} A/celulă) | I_CC = P_bat/U_CV; fișa celulei: standard 1C, maxim 5C |",
        f"| Faza CV | {ro(C['U_CV'], 0)} V (4,2 V/celulă) | oprire la {ro(C['I_taiere'], 2)} A (50 mA/celulă, sursă secundară) |",
        f"| D coborâtor | {ro(C['D_min'], 3)} … {ro(C['D_max'], 3)} | D = U_bat/U_PFC |",
        f"| Histerezis / bobină | h = {ro(C['h'], 2)} A → L = {ro(C['L']*1e6, 0)} µH | f = U_PFC·D(1−D)/(h·L) ≤ {ro(cv['incarcator']['f_s_max_Hz']/1e3, 0)} kHz |",
        f"| Baterie (model) | R = {ro(C['R_bat']*1e3, 1)} mΩ, OCV {ro(C['U_0'], 0)}…{ro(C['U_CV'], 0)} V, C_eq = {ro(C['C_eq'], 0)} F, τ_CV = {ro(C['tau_CV'], 0)} s | OCV liniar, medie = U_nom |",
        f"| Durata (analitic) de la SOC = {ro(100*C['SOC0'], 0)} % | CC {ro(C['t_CC']/3600, 2)} h + CV {ro(C['t_CV']/60, 1)} min = {ro(C['t_total']/3600, 2)} h | – |",
    ])
    tr, rec = Dc["tr"], Dc["rec"]
    sc = cv["simulare"]
    tb["simulari"] = "\n".join([
        "| Simulare | Rezultat | Verificare |",
        "|---|---|---|",
        f"| Încărcare completă, model mediu (pas {ro(cv['incarcator']['dt_medie_s'], 0)} s) | CC {ro(Im['t_CC']/3600, 2)} h, total {ro(Im['t_total']/3600, 2)} h, SOC final {ro(100*Im['SOC_final'], 2)} %; "
        f"din rețea {ro(Im['E_AC']/3.6e6, 2)} kWh, în baterie {ro(Im['E_bat']/3.6e6, 2)} kWh, stocat {ro(Im['E_stocata']/3.6e6, 2)} kWh | "
        f"analitic: {ro(C['t_CC']/3600, 2)} h / {ro(C['t_total']/3600, 2)} h |",
        f"| Încărcător cu comutație (timp scalat 1:{sc['incarcare']['k_timp']}) | trecere CC → CV la {ro(Ic['t_CC']*1e3, 2)} ms; I la t_CC + τ = {ro(Ic['I_med_tau'], 2)} A; "
        f"f în CC = {ro(Ic['f_CC']/1e3, 1)} kHz; oprire (I < {ro(C['I_taiere'], 2)} A) la {ro(Ic['t_stop']*1e3, 1)} ms | model mediu: {ro(sc['incarcare']['t_CC_s']*1e3, 0)} ms (impus prin OCV inițial); "
        f"{ro(Ic['I_med_tau_teoretic'], 2)} A; {ro(Ic['f_CC_teoretic']/1e3, 1)} kHz; oprire la {ro(Ic['t_stop_teoretic']*1e3, 1)} ms |",
        f"| DC-DC cu comutație – tracțiune ({ro(D['P_dc_max']/1e3, 0)} kW) | I_bat = {ro(tr['I_bat_med'], 0)} A, U_bat = {ro(tr['U_bat_med'], 1)} V, D = {ro(tr['D_med'], 4)}, "
        f"U_dc = {ro(tr['U_dc_med'], 2)} V; ΔI pe fază {ro(tr['dI_faza'], 1)} A, ΔI_bat {ro(tr['dI_bat'], 1)} A, ΔU_dc {ro(tr['dU_dc'], 2)} V | "
        f"D = {ro(tr['D_teoretic'], 4)}; ΔI pe fază = {ro(tr['dI_faza_teoretic'], 1)} A; ΔU_dc ≤ {ro(D['dU'], 0)} V |",
        f"| DC-DC cu comutație – recuperare ({ro(sc['dcdc']['P_franare_rel']*D['P_dc_max']/1e3, 0)} kW) | I_bat = {ro(rec['I_bat_med'], 0)} A, U_bat = {ro(rec['U_bat_med'], 1)} V, D = {ro(rec['D_med'], 4)}, "
        f"U_dc = {ro(rec['U_dc_med'], 2)} V; ΔI pe fază {ro(rec['dI_faza'], 1)} A, ΔI_bat {ro(rec['dI_bat'], 1)} A | D = {ro(rec['D_teoretic'], 4)}; ΔI pe fază = {ro(rec['dI_faza_teoretic'], 1)} A |",
        f"| DC-DC – schimbările de sarcină (pante de {ro(sc['dcdc']['t_rampa']*1e3, 0)} ms) | U_dc min {ro(Dc['U_dc_min'], 1)} V, max {ro(Dc['U_dc_max'], 1)} V (vârful la trecerea în recuperare) | "
        f"{ro(100*(Dc['U_dc_min']-D['U_dc'])/D['U_dc'], 1)} % / +{ro(100*(Dc['U_dc_max']-D['U_dc'])/D['U_dc'], 1)} % |",
        f"| Invertor trifazat cu comutație (punctul de dimensionare, f_e = {ro(Ii['f_e'], 0)} Hz, pas {ro(Ii['dt']*1e9, 0)} ns, "
        f"ultima perioadă electrică) | I_rms = {ro(Ii['I_rms'], 1)} A; ΔI vârf-vârf {ro(Ii['dI_pp'], 1)} A, ΔI_rms {ro(Ii['dI_rms'], 2)} A; "
        f"P_dc = {ro(Ii['P_dc']/1e3, 2)} kW; P_cond = {ro(Ii['P_cond'], 0)} W, P_com = {ro(Ii['P_com'], 0)} W | "
        f"calcul: {ro(Ii['I_rms_teoretic'], 1)} A; {ro(Ii['dI_pp_teoretic'], 1)} A, {ro(Ii['dI_rms_teoretic'], 2)} A; "
        f"P_el motor = {ro(Ii['P_el_teoretic']/1e3, 2)} kW; {ro(Ii['P_cond_teoretic'], 0)} W, {ro(Ii['P_com_teoretic'], 0)} W |",
    ])
    Ptr = D["P_dc_max"]
    Pfr = sc["dcdc"]["P_franare_rel"] * Ptr
    t_peste = float(np.sum(Dc["UDC"] > 1.01 * D["U_dc"]) * (Dc["t"][1] - Dc["t"][0]))
    tb["dcdc_text"] = (
        f"Cele {D['N_faze']} faze defazate cu T_s/{D['N_faze']} își compensează ondulațiile; efectul depinde de factorul de umplere. "
        f"La tracțiune (D ≈ {ro(tr['D_med'], 2)}, aproape de 1/{D['N_faze']}, unde compensarea este aproape completă) ondulația "
        f"curentului bateriei este de {ro(tr['dI_faza']/tr['dI_bat'], 1)} ori mai mică decât a unei faze ({ro(tr['dI_bat'], 1)} A față de "
        f"{ro(tr['dI_faza'], 1)} A); la recuperare (D ≈ {ro(rec['D_med'], 2)}) reducerea este mai mică ({ro(rec['dI_bat'], 1)} A față de "
        f"{ro(rec['dI_faza'], 1)} A). Ondulația tensiunii circuitului intermediar ({ro(tr['dU_dc'], 2)} V, respectiv {ro(rec['dU_dc'], 2)} V) "
        f"este mult sub cele {ro(D['dU'], 0)} V ale calculului acoperitor cu o singură fază (în simulare sarcina este ideală, fără "
        f"ondulația de curent a invertoarelor). Puterea sarcinii trece de la 0 la {ro(Ptr/1e3, 0)} kW și apoi la −{ro(Pfr/1e3, 0)} kW "
        f"(o schimbare de {ro((Ptr+Pfr)/1e3, 0)} kW) cu pante de {ro(sc['dcdc']['t_rampa']*1e3, 0)} ms; tensiunea circuitului intermediar "
        f"rămâne între {ro(Dc['U_dc_min'], 1)} V și {ro(Dc['U_dc_max'], 1)} V – vârful depășește cu {ro(100*(Dc['U_dc_max']/D['U_dc']-1), 1)} % "
        f"tensiunea maximă din domeniul de aplicare al motoarelor (800 V); peste {ro(1.01*D['U_dc'], 0)} V (+1 %) tensiunea stă în total "
        f"{ro(t_peste*1e3, 2)} ms.")
    if nr:
        tb["comparatie"] = (f"Implementarea Python (python/model_p5p6.py) refăcută independent de MATLAB/Octave: {nr[0]} mărimi comparate, "
                            f"{len(nr[1])} diferențe peste toleranța relativă 10⁻⁶.")
    return tb


def main():
    R = m5.calculeaza_tot(cu_simulari=True)
    py = iesire(R)
    (RADACINA / "rezultate").mkdir(exist_ok=True)
    (RADACINA / "rezultate" / "rezultate_python.json").write_text(json.dumps(py, indent=1, ensure_ascii=False),
                                                                  encoding="utf-8")
    nr = c4.compara(py, RADACINA / "rezultate" / "rezultate_matlab.json")
    figuri(R, RADACINA / "figuri")
    actualizeaza_readme(RADACINA / "README.md", tabele(R, nr))
    D, C, Im, Iv = R["D"], R["C"], R["Im"], R["I"]
    print(f"DC-DC: L = {D['L']*1e6:.1f} µH, C = {D['C']*1e6:.0f} µF, η = {100*D['eta_calc']:.2f} % | invertor "
          f"{Iv['f_pwm']/1e3:.0f} kHz, ΔI max {Iv['dI_max']:.1f} A, η dim. {100*Iv['eta'][0]:.2f} % | încărcare "
          f"{Im['t_total']/3600:.2f} h, I_CC = {C['I_CC']:.2f} A")
    return 0


if __name__ == "__main__":
    sys.exit(main())
