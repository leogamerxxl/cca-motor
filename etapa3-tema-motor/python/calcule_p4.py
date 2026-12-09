"""CCA – P4 / C3: tema de proiect, modelul PMSM, pierderile, harta de randament, caracteristicile, simulările.

Rulare (din rădăcina depozitului):
    python3 etapa3-tema-motor/python/calcule_p4.py

Ce face:
  1. refă toate calculele din matlab/ (model_p4.py: aceleași formule, același RK4);
  2. scrie rezultate/rezultate_python.json și, dacă există rezultate/rezultate_matlab.json
     (din matlab/ruleaza_tot.m), compară cele două implementări;
  3. desenează figurile din figuri/ și completează tabelele din README.md (blocurile AUTO).
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
import matplotlib
import matplotlib.ticker

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.colors import ListedColormap, BoundaryNorm  # noqa: E402
from matplotlib.patches import FancyBboxPatch  # noqa: E402

AICI = Path(__file__).resolve().parent
sys.path.insert(0, str(AICI))
import model_p4 as mp  # noqa: E402
from calcule_p2_p3 import ro as _ro, virgula, actualizeaza_readme  # noqa: E402  (din etapa 2, prin model_p4)


def ro(x, d=2):
    """Număr în format românesc, cu semnul minus tipografic."""
    return _ro(x, d).replace("-", "−")


RADACINA = mp.RADACINA
RPM = mp.RPM

# paleta de referință (categorială, în ordinea fixă) și rampa secvențială albastră
CUL = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"]
ALBASTRU = ["#cde2fb", "#b7d3f6", "#9ec5f4", "#86b6ef", "#6da7ec", "#5598e7", "#3987e5", "#2a78d6",
            "#256abf", "#1c5cab", "#184f95", "#104281", "#0d366b"]
TEXT = "#0b0b0b"
TEXT2 = "#52514e"


def stil():
    plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 9.5, "axes.edgecolor": "#8a8984",
                         "axes.labelcolor": TEXT, "xtick.color": TEXT2, "ytick.color": TEXT2,
                         "axes.titlesize": 10.5, "lines.linewidth": 2, "axes.spines.top": False,
                         "axes.spines.right": False, "legend.frameon": False})


def grila(ax):
    ax.grid(alpha=0.25, lw=0.6)
    virgula(ax)


# ---------------------------------------------------------------- JSON
def curata(o):
    if isinstance(o, dict):
        return {k: curata(v) for k, v in o.items() if not callable(v)}
    if isinstance(o, (list, tuple)):
        return [curata(v) for v in o]
    if isinstance(o, (np.floating, np.integer)):
        return curata(o.item())
    if isinstance(o, np.bool_):
        return bool(o)
    if isinstance(o, np.ndarray):
        return curata(o.tolist())
    if isinstance(o, float) and math.isnan(o):
        return None
    return o


SERII_A = ("t", "id", "iq", "W", "vd", "vq", "U", "T_em", "iq_ref", "sat")
SERII_B = ("t", "W", "v", "T_ax", "T_s", "id", "iq", "I", "U", "P_Cu", "P_Fe", "P_fv", "SP", "P1")
SERII_C = ("t", "W", "v", "v_ref", "T_ref", "T_ax", "T_fm", "id", "iq", "I", "P_ax", "P_el", "P_pierderi", "P_dc",
           "P_bat", "I_bat", "U_bat", "P_chim", "P_fm", "P_rez")


def iesire(R):
    K = R["K"]
    o = dict(calibrare=R["M"], pmsm=R["P"], tema=R["T"], puncte=R["puncte"],
             harta={k: R["harta"][k] for k in ("eta_max", "n_eta_max", "T_eta_max", "cota_95", "I_max_harta", "id_min",
                                               "U_max_harta", "cota_anvelopa", "n_baza_T0", "n_baza_Tmax")},
             caracteristici=dict(U_dc=K["U_dc"], n_b=K["n_b"], n_lim=K["n_lim"], T_el_nmax=list(K["T_el"][:, -1]),
                                 n_baza_anv=K["n_baza_anv"], T_baza_anv=K["T_baza_anv"], id_min_anv=K["id_min_anv"],
                                 I_max_anv=K["I_max_anv"], P_el_max=K["P_el_max"], cota_anv=K["cota_anv"],
                                 T_el_esant=list(K["T_el"][0, [9, 49, 99]]), E_nmax=K["E_nmax"],
                                 E_nmax_linie=K["E_nmax_linie"]),
             sarcina=R["V"])
    o["sim"] = dict(A={k: v for k, v in R["A"].items() if k not in SERII_A},
                    B={k: v for k, v in R["B"].items() if k not in SERII_B},
                    C={k: v for k, v in R["C"].items() if k not in SERII_C})
    o["palier"] = R["palier"]
    o["incalzire"] = R["H"]
    return curata(o)


def compara(py, cale, tol=1e-6):
    if not cale.exists():
        print("(nu există rezultate_matlab.json – rulați matlab/ruleaza_tot.m pentru comparație)")
        return None
    m = json.loads(cale.read_text(encoding="utf-8"))
    dif, lipsa, nr = [], [], 0

    def rec(a, b, cale_k):
        nonlocal nr
        if isinstance(a, dict) and isinstance(b, dict):
            for k in a:
                if k in b:
                    rec(a[k], b[k], f"{cale_k}.{k}")
                else:
                    lipsa.append(cale_k + "." + k)
        elif isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
            for q, (x, y) in enumerate(zip(a, b)):
                rec(x, y, f"{cale_k}[{q}]")
        elif isinstance(a, bool) or isinstance(b, bool):
            nr += 1
            if bool(a) != bool(b):
                dif.append((cale_k, a, b))
        elif isinstance(a, (int, float)) and isinstance(b, (int, float)):
            nr += 1
            if abs(a - b) > tol * max(1.0, abs(a)):
                dif.append((cale_k, a, b))
        elif (a is None) != (b is None):
            dif.append((cale_k, a, b))

    rec(m, py, "")
    print(f"Comparație MATLAB/Octave – Python: {nr} mărimi comparate, {len(dif)} diferențe (toleranță relativă {tol:g})")
    for d in dif[:30]:
        print("  DIFERENȚĂ", d)
    if lipsa:
        print(f"  {len(lipsa)} chei din MATLAB lipsesc în Python, de exemplu: {lipsa[:5]}")
    return nr, dif


# ---------------------------------------------------------------- figuri
NIV = [0.5, 0.80, 0.85, 0.88, 0.90, 0.92, 0.93, 0.94, 0.95, 0.96, 1.0]


def fig_harta_pmsm(R, d):
    H, M, Pm, P = R["harta"], R["M"], R["P"], R["puncte"]
    cmap = ListedColormap([ALBASTRU[i] for i in (0, 1, 2, 3, 4, 6, 7, 9, 11, 12)])
    norm = BoundaryNorm(NIV, cmap.N)
    fig, ax = plt.subplots(figsize=(8.6, 6.9))
    cs = ax.contourf(H["n"], H["T"], H["eta"], levels=NIV, cmap=cmap, norm=norm)
    cl = ax.contour(H["n"], H["T"], H["eta"], levels=NIV[1:-1], colors="white", linewidths=0.6)
    ax.clabel(cl, fmt=lambda v: f"{v*100:.0f} %", fontsize=7, colors=TEXT, inline_spacing=2)
    # curentul de axă d (slăbirea de câmp): izolinii la −100 … −500 A și granița i_d = 0
    ci = ax.contour(H["n"], H["T"], np.ma.masked_invalid(H["id"]), levels=[-500, -400, -300, -200, -100],
                    colors=CUL[1], linewidths=0.9, linestyles="--")
    ax.clabel(ci, fmt=lambda v: f"i_d = {v:.0f} A", fontsize=6.8, colors=CUL[1], inline_spacing=2)
    ax.plot(H["n_baza"], H["T"], color=CUL[1], lw=1.8, label="viteza de bază: |v_dq| = 0,95·U_dc/√3 cu i_d = 0 "
                                                             "(la dreapta: slăbire de câmp, i_d < 0)")
    ax.plot(H["anv_n"], H["anv_T"], color=TEXT, lw=1.6, label="limita din catalog: min(M_max, P_max/Ω)")
    for q, p in enumerate(P):
        ax.plot(p["n"], p["T"], "o", ms=7, mfc="white", mec=TEXT, mew=1.4)
        ax.annotate(f"{q+1}", (p["n"], p["T"]), textcoords="offset points", xytext=(6, 4), fontsize=8, color=TEXT)
    txt = [f"{q+1} – {p['nume']}: η = {ro(100*p['eta'], 1)} %" for q, p in enumerate(P)]
    fig.text(0.06, 0.012, "\n".join(txt[:3]), fontsize=7.6, color=TEXT, va="bottom")
    fig.text(0.52, 0.012, "\n".join(txt[3:]), fontsize=7.6, color=TEXT, va="bottom")
    cb = fig.colorbar(cs, ax=ax, fraction=0.04, pad=0.02)
    cb.set_ticks(NIV[1:-1])
    cb.set_ticklabels([f"{v*100:.0f}" for v in NIV[1:-1]])
    cb.set_label("η [%]")
    ax.set(xlabel="n [rot/min]", ylabel="T_ax [Nm]", xlim=(0, M["n_max"]), ylim=(0, M["M_max"] * 1.03),
           title=f"Harta de randament – un motor YM720, model PMSM d-q (η_max = {ro(100*H['eta_max'], 2)} %)\n"
                 f"p = {Pm['pp']}, L_d = L_q = {ro(Pm['Ld']*1e6, 0)} µH, ψ = {ro(Pm['psi'], 3)} Wb, "
                 f"R_s = {ro(Pm['Rs']*1e3, 1)} mΩ, U_dc = {ro(Pm['U_dc'], 0)} V, |i| ≤ {ro(Pm['I_max'], 0)} A")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.09), fontsize=7.8, ncol=1)
    virgula(ax)
    fig.tight_layout(rect=(0, 0.12, 1, 1))
    fig.savefig(d / "c3_harta_randament_pmsm.png", dpi=140)
    plt.close(fig)


def fig_constructie_pmsm(R, d):
    """Etapele de calcul ale hărții PMSM: i_d, curentul, tensiunea, pierderile Cu și Fe, factorul de putere."""
    H, M = R["harta"], R["M"]
    panouri = (("id", "1. i_d [A] din |v_dq| = V_m", H["id"], "Oranges_r", 1),
               ("I", "2. |i| = √(i_d² + i_q²) [A]", H["I"], "Blues", 1),
               ("U", "3. |v_dq| [V] (vârf pe fază)", H["U"], "Blues", 1),
               ("P_Cu", "4. P_Cu = 1,5·R_s·|i|² [kW]", H["P_Cu"], "Reds", 1e-3),
               ("P_Fe", "5. P_Fe = (K_H·Ω + K_F·Ω²)·(ψ_s/ψ_s,n)² [kW]", H["P_Fe"], "Purples", 1e-3),
               ("cos_phi", "6. factorul de putere cos φ = P_el/(1,5·|v|·|i|)", H["cos_phi"], "Greens", 1))
    fig, axe = plt.subplots(2, 3, figsize=(13, 7.2), sharex=True, sharey=True)
    for ax, (cheie, titlu, Z, cm, sc) in zip(axe.flat, panouri):
        Zs = Z * sc
        if cheie == "cos_phi":
            cs = ax.contourf(H["n"], H["T"], Zs, levels=[0, 0.3, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95, 0.98, 1.0],
                             cmap=cm)
        else:
            cs = ax.contourf(H["n"], H["T"], Zs, levels=14, cmap=cm)
        cb = fig.colorbar(cs, ax=ax, fraction=0.05, pad=0.02)
        cb.ax.yaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda x, _: f"{x:g}".replace(".", ",")
                                                                        .replace("-", "−")))
        ax.plot(H["anv_n"], H["anv_T"], color=TEXT, lw=1.2)
        ax.plot(H["n_baza"], H["T"], color=CUL[1], lw=1.0, ls="--")
        ax.set_title(titlu, fontsize=9.5)
        virgula(ax)
    for ax in axe[1]:
        ax.set_xlabel("n [rot/min]")
    for ax in axe[:, 0]:
        ax.set_ylabel("T_ax [Nm]")
    axe[0, 0].set(xlim=(0, M["n_max"]), ylim=(0, M["M_max"] * 1.03))
    fig.suptitle("Cum se construiește harta PMSM: pentru fiecare punct (n, T_ax) se află i_q din cuplu, i_d din limita "
                 "de tensiune, apoi pierderile și η = P2/(P2 + ΣP); linia întreruptă: viteza de bază", fontsize=10.5)
    fig.tight_layout()
    fig.savefig(d / "c3_harta_pmsm_constructie.png", dpi=130)
    plt.close(fig)


def fig_pierderi_pmsm(R, d):
    P = R["puncte"]
    fig, ax = plt.subplots(figsize=(9.2, 4.2))
    y = np.arange(len(P))[::-1] * 1.0
    st = np.zeros(len(P))
    for cheie, nume, cul in (("P_Cu", "P_Cu = 1,5·R_s·(i_d² + i_q²) (înfășurare)", CUL[0]),
                             ("P_Fe", "P_Fe = (K_H·Ω + K_F·Ω²)·(ψ_s/ψ_s,n)² (fier)", CUL[1]),
                             ("P_fv", "P_fv = T_m0·Ω + F_m·Ω² (mecanice)", CUL[2])):
        v = np.array([p[cheie] for p in P]) / 1e3
        ax.barh(y, v, left=st, height=0.55, color=cul, edgecolor="white", linewidth=1.5, label=nume)
        st += v
    for yy, p, s in zip(y, P, st):
        ax.text(s + 0.15, yy, f"{ro(s, 2)} kW, η = {ro(100*p['eta'], 1)} %, i_d = {ro(p['id'], 0)} A", va="center",
                fontsize=7.8, color=TEXT)
    ax.set_yticks(y, [p["nume"] for p in P], fontsize=8)
    ax.set(xlabel="pierderi pe motor [kW]", xlim=(0, st.max() * 1.55),
           title="Pierderile PMSM în punctele caracteristice (un motor)")
    ax.legend(fontsize=7.5, loc="lower right")
    ax.grid(alpha=0.25, lw=0.6, axis="x")
    ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda x, _: f"{x:g}".replace(".", ",")))
    fig.tight_layout()
    fig.savefig(d / "c3_pierderi_pmsm.png", dpi=140)
    plt.close(fig)


def fig_caracteristici(R, d):
    K, M = R["K"], R["M"]
    fig, (ax, ax2) = plt.subplots(2, 1, figsize=(8.4, 7.6), sharex=True, gridspec_kw=dict(height_ratios=[1.25, 1]))
    nb = K["n_baza_anv"]
    for a in (ax, ax2):
        a.axvspan(nb, M["n_max"], color="#fdf0e6", lw=0)
    stiluri = ["-", "--", ":"]
    for q, U in enumerate(K["U_dc"]):
        ax.plot(K["n"], K["T_el"][q], color=CUL[0], ls=stiluri[q], lw=1.6,
                label=f"T_max din |i| ≤ I_max și |v| ≤ V_m, U_dc = {ro(U, 0)} V")
        ax.plot(K["n_b"][q], np.interp(K["n_b"][q], K["n"], K["T_el"][q]), "o", ms=5, color=CUL[0])
    ax.plot(K["n"], K["T_cat"], color=TEXT, lw=1.8, label="limita din catalog: min(M_max, P_max/Ω)")
    ax.axvline(nb, color=CUL[1], lw=1.2, ls="--")
    ax.text(nb + 80, M["M_max"] * 1.09, f"viteza de bază pe anvelopă: {ro(nb, 0)} rot/min\n"
            "→ slăbire de câmp (i_d < 0)", fontsize=7.8, color=CUL[1], va="top")
    ax.set(ylabel="cuplul maxim la arbore [Nm]", ylim=(0, M["M_max"] * 1.12),
           title="Caracteristicile cuplu-turație ale PMSM YM720 (un motor); punctele: viteza de bază la I_max")
    ax.legend(fontsize=7.4, loc="lower left")
    grila(ax)
    ax2.plot(K["n"], K["id"], color=CUL[1], label="i_d")
    ax2.plot(K["n"], K["iq"], color=CUL[0], label="i_q")
    ax2.plot(K["n"], K["I"], color=TEXT, lw=1.4, label="|i|")
    ax2.axhline(R["P"]["I_max"], color=TEXT2, lw=0.8, ls=":")
    ax2.text(80, R["P"]["I_max"] + 15, f"I_max = {ro(R['P']['I_max'], 1)} A", fontsize=7.5, color=TEXT2)
    ax2.set(xlabel="n [rot/min]", ylabel="curenți de fază, vârf [A]", xlim=(0, M["n_max"]),
            title=f"Curenții de-a lungul anvelopei din catalog, U_dc = {ro(K['U_dc'][0], 0)} V")
    ax2.legend(fontsize=7.5, loc="lower left", ncol=3)
    grila(ax2)
    fig.tight_layout()
    fig.savefig(d / "c3_caracteristici_pmsm.png", dpi=140)
    plt.close(fig)


def panouri(serii, titlu, fis, d, xlabel="t [s]"):
    fig, axs = plt.subplots(len(serii), 1, figsize=(8.2, 1.9 * len(serii) + 0.6), sharex=True)
    axs = np.atleast_1d(axs)
    for ax, (ylabel, linii) in zip(axs, serii):
        for x, y, eti, cul, ls in linii:
            ax.plot(x, y, color=cul, ls=ls, lw=1.6, label=eti)
        ax.set_ylabel(ylabel)
        if len(linii) > 1:
            ax.legend(fontsize=7.5, loc="best")
        grila(ax)
    axs[-1].set_xlabel(xlabel)
    fig.suptitle(titlu, fontsize=10.5)
    fig.tight_layout()
    fig.savefig(d / fis, dpi=140)
    plt.close(fig)


def fig_simulari(R, d):
    A, B, C = R["A"], R["B"], R["C"]
    tA = A["t"] * 1e3
    panouri([("curenți [A]", [(tA, A["iq_ref"], "i_q*", TEXT2, "--"), (tA, A["iq"], "i_q", CUL[0], "-"),
                              (tA, A["id"], "i_d", CUL[1], "-")]),
             ("T_em [Nm]", [(tA, A["T_em"], "T_em", CUL[0], "-")]),
             ("|v_dq| [V]", [(tA, A["U"], "|v_dq|", CUL[0], "-")])],
            f"A – bucla de curent FOC: treaptă i_q* = {ro(R['P']['I_FOC'], 1)} A din repaus; "
            f"τ = {ro(A['tau_63']*1e3, 3)} ms (1/ω_c = {ro(A['tau_teoretic']*1e3, 3)} ms)",
            "sim_A_curent_foc.png", d, xlabel="t [ms]")
    panouri([("v [km/h]", [(B["t"], B["v"] * 3.6, "v", CUL[0], "-")]),
             ("T_ax [Nm]", [(B["t"], B["T_ax"], "T_ax", CUL[0], "-")]),
             ("curenți [A]", [(B["t"], B["id"], "i_d", CUL[1], "-"), (B["t"], B["iq"], "i_q", CUL[0], "-"),
                              (B["t"], B["I"], "|i|", TEXT, "-")]),
             ("pierderi [kW]", [(B["t"], B["P_Cu"] / 1e3, "P_Cu", CUL[0], "-"), (B["t"], B["P_Fe"] / 1e3, "P_Fe", CUL[1], "-"),
                                (B["t"], B["P_fv"] / 1e3, "P_fv", CUL[2], "-")])],
            f"B – accelerare la maxim (un PMSM, 1/3 din vehicul)\n0–100 km/h în {ro(B['t_100'], 2)} s, "
            f"v_max în {ro(B['t_vmax'], 1)} s; i_d < 0 peste {ro(B['v_slabire']*3.6, 0)} km/h",
            "sim_B_accelerare.png", d)
    panouri([("v [km/h]", [(C["t"], C["v_ref"] * 3.6, "referință", TEXT2, "--"), (C["t"], C["v"] * 3.6, "vehicul", CUL[0], "-")]),
             ("P [kW]", [(C["t"], C["P_ax"] / 1e3, "P la arborii celor 3 motoare", CUL[0], "-"),
                         (C["t"], C["P_bat"] / 1e3, "P la bornele bateriei", CUL[1], "-"),
                         (C["t"], C["P_fm"] / 1e3, "P în frânele mecanice", CUL[2], "-")]),
             ("curenți de fază [A]", [(C["t"], C["iq"], "i_q", CUL[0], "-"), (C["t"], C["id"], "i_d", CUL[1], "-")]),
             ("I_bat [A]", [(C["t"], C["I_bat"], "I_bat", CUL[0], "-")]),
             ("U_bat [V]", [(C["t"], C["U_bat"], "U_bat", CUL[0], "-")])],
            "C – ciclul P3 scurtat cu bateria, DC-DC, invertoarele și 3 PMSM\n(accelerare, palier 50 km/h, "
            "frânare recuperativă)", "sim_C_ansamblu.png", d)


def fig_schema(R, d):
    S, M, T, Pm = R["S"], R["M"], R["T"], R["P"]
    B = S["B"]
    fig, ax = plt.subplots(figsize=(12, 6.4))
    ax.set_xlim(0, 120)
    ax.set_ylim(0, 64)
    ax.axis("off")
    put, reg, gri = "#eef4fd", "#184f95", "#7a7974"

    def bloc(x, y, w, h, txt, cul=put, tc=TEXT, fs=8.5):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4,rounding_size=1.2", fc=cul, ec="#5f5e5a",
                                    lw=1.1))
        ax.text(x + w / 2, y + h / 2, txt, ha="center", va="center", fontsize=fs, color=tc)

    def traseu(puncte, cul="#3d3d3a", ls="-", lw=1.2):
        xs, ys = zip(*puncte)
        if len(puncte) > 2:
            ax.plot(xs[:-1], ys[:-1], color=cul, ls=ls, lw=lw)
        ax.annotate("", puncte[-1], puncte[-2], arrowprops=dict(arrowstyle="-|>", color=cul, lw=lw, ls=ls,
                                                               shrinkA=0, shrinkB=0))

    y0, h0 = 28, 10
    bloc(2, y0, 15, h0, f"Baterie Li-ion\n{B['Ns']}s{B['Np']}p Molicel P50B\n{ro(B['U_min'], 0)}–{ro(B['U_max'], 0)} V, "
                        f"{ro(B['W_real_kWh'], 0)} kWh")
    bloc(23, y0, 16, h0, "Convertor DC-DC\nbidirecțional, 4 faze\n(ridicător / coborâtor)")
    bloc(45, y0, 14, h0, f"{T['N']} × invertor\ntrifazat SiC\n(PWM)")
    bloc(65, y0, 15, h0, f"{T['N']} × PMSM YM720\nflux axial\n{ro(M['P_n']/1e3, 0)} kW / {ro(M['P_max']/1e3, 0)} kW")
    bloc(86, y0, 12, h0, f"{T['N']} × reductor\n1/i_rd = {ro(T['k_rd'], 2)}")
    bloc(104, y0, 13, h0, f"Roți (1 față +\n2 spate)\nvehicul {ro(S['V']['M'], 0)} kg")
    for x1, x2 in ((17, 23), (39, 45), (59, 65), (80, 86), (98, 104)):
        traseu([(x1 + 0.5, y0 + 6.5), (x2 - 0.5, y0 + 6.5)])
    for x1, x2 in ((17, 23), (39, 45), (59, 65)):
        traseu([(x2 - 0.5, y0 + 3.0), (x1 + 0.5, y0 + 3.0)], cul=CUL[2], ls="--")
    ax.text(42.8, y0 + 10.8, f"U_dc = {ro(T['U_conv'], 0)} V", ha="left", fontsize=7.5, color=TEXT2)
    ax.text(59.4, y0 + 10.8, "i_a, i_b, i_c", ha="left", fontsize=7.5, color=TEXT2)
    # regulatoare și referințe
    bloc(23, 50, 16, 7, "Regulator U_dc\n(PI tensiune → PI curent)", cul=reg, tc="white", fs=8)
    bloc(50, 50, 26, 7, "Regulator de viteză (PI) → T_ref\nlimitat: M_max, P_max/Ω, aderență", cul=reg, tc="white", fs=8)
    bloc(100, 50, 17, 7, "Ciclu de viteză\n(P3: 0 → 50 → 0 km/h)", cul="#e3f4ec", fs=8)
    bloc(43, 6, 37, 12, "Comandă vectorială (FOC), pentru fiecare motor\n"
                         "i_q* = T_ref/K_t; i_d* < 0 peste viteza de bază\n"
                         f"|i| ≤ {ro(Pm['I_FOC'], 0)} A,  |v_dq| ≤ {ro(Pm['kV'], 2)}·U_dc/√3\n"
                         "PI pe i_d și i_q (500 Hz) + decuplare → v_d, v_q → Park⁻¹ → PWM",
         cul=reg, tc="white", fs=7.8)
    bloc(2, 9, 15, 7, "Regulator I_bat\n(încărcare CC-CV)", cul=reg, tc="white", fs=8)
    bloc(23, 9, 16, 7, "Încărcător AC-DC\n(PFC + coborâtor)", fs=8)
    traseu([(31, 49.6), (31, y0 + h0 + 0.5)])                              # U_dc* → DC-DC
    traseu([(42, y0 + 6.5), (42, 53.5), (39.5, 53.5)], cul=gri, ls=":")     # măsura U_dc
    traseu([(99.6, 53.5), (76.5, 53.5)])                                   # ciclu → regulator viteză
    traseu([(110.5, y0 + h0 + 0.5), (110.5, 46), (70, 46), (70, 49.6)], cul=gri, ls=":")   # măsura vitezei
    traseu([(63, 49.6), (63, 44), (82.7, 44), (82.7, 12), (80.6, 12)])    # T_ref → FOC
    ax.text(64, 44.8, "T_ref", fontsize=7.5, color=TEXT2)
    traseu([(52, 18.5), (52, y0 - 0.5)])                                   # comenzi PWM → invertor
    ax.text(52.6, 21.5, "PWM", fontsize=7.5, color=TEXT2)
    traseu([(72.5, y0 - 0.5), (72.5, 18.5)], cul=gri, ls=":")             # curenți și θ_e
    ax.text(73.2, 21.5, "i_a, i_b, i_c, θ_e", fontsize=7.5, color=TEXT2)
    traseu([(17.5, 12.5), (22.5, 12.5)])                                   # I_bat → încărcător
    traseu([(31, 16.5), (31, 22), (13, 22), (13, y0 - 0.5)])               # încărcător → baterie
    traseu([(6, y0 - 0.5), (6, 16.5)], cul=gri, ls=":")                   # măsura I_bat
    traseu([(31, 3.5), (31, 8.5)])
    ax.text(33, 4.0, "priză AC 3 × 400 V", fontsize=7.5, color=TEXT2)
    # legendă
    lx, ly = 88, 6
    for q, (cul, ls, txt) in enumerate((("#3d3d3a", "-", "flux de putere la tracțiune / comenzi"),
                                        (CUL[2], "--", "frânare recuperativă (invertor + DC-DC coborâtor)"),
                                        (gri, ":", "mărimi măsurate"))):
        ax.plot([lx, lx + 4], [ly + 10 - 4 * q] * 2, color=cul, ls=ls, lw=1.4)
        ax.text(lx + 5, ly + 10 - 4 * q, txt, va="center", fontsize=7.3, color=TEXT)
    ax.text(60, 62, "Schema bloc a sistemului de propulsie cu PMSM și comandă vectorială (după suportul P4, slide 4)",
            ha="center", fontsize=11, color=TEXT)
    fig.tight_layout()
    fig.savefig(d / "p4_schema_bloc.png", dpi=140)
    plt.close(fig)


def figuri(R, d):
    d.mkdir(exist_ok=True)
    stil()
    fig_harta_pmsm(R, d)
    fig_constructie_pmsm(R, d)
    fig_pierderi_pmsm(R, d)
    fig_caracteristici(R, d)
    fig_simulari(R, d)
    fig_schema(R, d)


# ---------------------------------------------------------------- tabelele din README.md
def da(x):
    return "DA" if x else "NU"


def sci(x, d=4):
    """x·10^e în format românesc (de exemplu 4,5334·10⁻³)."""
    if x == 0:
        return "0"
    e = int(math.floor(math.log10(abs(x))))
    sup = str(e).translate(str.maketrans("-0123456789", "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"))
    return f"{ro(x / 10 ** e, d)}·10{sup}"


def vr(x, d=1):
    """Curent de vârf cu valoarea efectivă (RMS) alături."""
    return f"{ro(x, d)} A vârf ({ro(x / math.sqrt(2), d)} A RMS)"


def tabele(R, nr_comp=None):
    S, M, Pm, T, P, H, K = R["S"], R["M"], R["P"], R["T"], R["puncte"], R["harta"], R["K"]
    A, Bz, C, Hc, V = R["A"], R["B"], R["C"], R["H"], R["V"]
    ip, mot, B = S["ip"], S["mot"], S["B"]
    N = T["N"]
    sim = ip["simulare"]
    tb = {}
    tb["tema"] = "\n".join([
        "| Mărime | Pe motor (catalog) | Total (3 motoare) | Cerut pe motor | Cum s-a obținut |",
        "|---|---|---|---|---|",
        f"| P_n | {ro(M['P_n']/1e3, 0)} kW | {ro(N*M['P_n']/1e3, 0)} kW | {ro(T['Pm_n_nec']/1e3, 1)} kW la v_max | catalog YASA (continuu); cerut: P_n din P2 / 3 |",
        f"| U_n | {ro(M['U_dc'], 0)} V | – | – | tensiunea magistralei DC, reglată de DC-DC; la motor: cel mult V_m = k_V·U_dc/√3 = {ro(Pm['V_m'], 1)} V vârf pe fază |",
        f"| I_n | {vr(T['ME_I_n'])} | – | {vr(T['Im_n_nec'])} la v_max (i_d = {ro(T['id_n_nec'], 1)} A) | curent de fază PMSM: i_q,n = (M_n + T_m0 + F_m·Ω_n)/K_t, i_d = 0 |",
        f"| n | {ro(M['n_n'], 0)} rot/min (n_max {ro(M['n_max'], 0)}) | – | {ro(T['n_m_vmax'], 0)} rot/min la v_max | n_n = P_n/M_n |",
        f"| M_n | {ro(M['M_n'], 0)} Nm | {ro(N*M['M_n'], 0)} Nm | {ro(T['Mm_n_nec'], 1)} Nm la v_max | catalog (continuu) |",
        f"| P_max | {ro(M['P_max']/1e3, 0)} kW | {ro(N*M['P_max']/1e3, 0)} kW | {ro(T['Pm_max_nec']/1e3, 1)} kW la {ro(T['nm_max_nec'], 0)} rot/min | catalog (vârf {mot['durata_varf_s']} s); cerut: P_max din P2 / 3 |",
        f"| I_max | {vr(T['ME_I_max'])} | – | {vr(T['Im_max_nec'])} la 100 km/h (i_d = {ro(T['id_max_nec'], 0)} A) | limita comenzii vectoriale: M_max/K_t; cu frecările, la viteza de colț: {ro(T['ME_I_max_harta'], 1)} A (limita hărții) |",
        f"| M_max | {ro(M['M_max'], 0)} Nm | {ro(N*M['M_max'], 0)} Nm | {ro(T['Mm_max_nec'], 1)} Nm (egal); față {ro(T['M_nec_fata'], 0)} Nm | catalog (vârf), până la viteza de colț n_c = P_max/M_max = {ro(M['n_c'], 0)} rot/min; cerut pe punți: § 2 |",
        f"| Reductor i_rd | {ro(T['i_rd'], 4)} (1:{ro(T['k_rd'], 2)}) | – | – | ales: n la v_max = {ro(T['n_m_vmax'], 0)} rot/min, rezervă {ro(100*(1-T['n_m_vmax']/M['n_max']), 1)} % față de n_max |",
        f"| Baterie W_bat | necesar {ro(T['W_bat_nec']/3.6e6, 2)} kWh | instalat {ro(T['W_bat_inst']/3.6e6, 2)} kWh | – | P3 + celula Molicel P50B, {B['Ns']}s{B['Np']}p |",
    ])
    tb["vehicul"] = "\n".join([
        "| Regim | P_r | n_r | M_r | Observații |",
        "|---|---|---|---|---|",
        f"| nominal (rulare cu v_max) | {ro(T['P_rn']/1e3, 1)} kW | {ro(T['n_rn'], 0)} rot/min | {ro(T['M_rn'], 1)} Nm | v_max = {ro(S['R2']['vmax']*3.6, 1)} km/h; P = M·Ω |",
        f"| maxim | {ro(T['P_rmax']/1e3, 1)} kW (la 100 km/h, {ro(T['n_r_Va'], 0)} rot/min) | {ro(T['n_rmax'], 0)} rot/min (turația maximă, la v_max) | {ro(T['M_rmax'], 1)} Nm (limita de aderență) | P_rmax și M_rmax la accelerarea 0–100 km/h; n_rmax este alt punct |",
    ])
    C2 = S["C2"]
    tb["tema_text"] = "\n".join([
        "- Mărimile mașinii sunt **calculate din cerințele vehiculului** (P2: P_max este puterea la arborii motoarelor la "
        "100 km/h, cu accelerația limitată de aderență; P_n este puterea la v_max; coloana „Cerut pe motor”) și **date de "
        "producător** (catalogul YASA). Ele sunt corelate prin reductorul ales liber: turația motoarelor la v_max rămâne sub "
        "n_max, cu o rezervă pentru creșterea razei roții la viteză mare.",
        f"- **U_n = {ro(M['U_dc'], 0)} V** este tensiunea magistralei DC, menținută de convertorul DC-DC bidirecțional (bateria are "
        f"{ro(B['U_min'], 0)}–{ro(B['U_max'], 0)} V, vezi etapa 4). Invertorul poate da motorului cel mult V_m = "
        f"{ro(Pm['V_m'], 1)} V vârf pe fază.",
        "- **I_n și I_max** sunt curenți de fază ai PMSM, în valori de vârf, ca în modelul d-q (valoarea efectivă este "
        "vârf/√2). I_n este curentul i_q la punctul nominal, cu i_d = 0. I_max = M_max/K_t este limita de curent a comenzii "
        "vectoriale. Curenții de fază nu se adună între motoare și nu sunt curentul din magistrala DC.",
        f"- **Limita de putere a sistemului:** bateria și DC-DC-ul sunt dimensionate pentru P_max din P2 "
        f"({ro(T['P_nec_max']/1e3, 0)} kW la arborii motoarelor), nu pentru suma puterilor de vârf ale motoarelor "
        f"({ro(N*M['P_max']/1e3, 0)} kW). De aceea comanda de cuplu este limitată și la P_max/(3·Ω) pe motor, adică "
        f"{ro(T['P_lim_motor']/1e3, 1)} kW (§ 9).",
        "- Bateria (W_bat) este cea dimensionată în P3 cu celule Molicel P50B (etapa 2).",
    ])
    F_ad_fata = C2["mu_a"] * T["f_fata_fr"] * S["V"]["M"] * C2["g"]
    T_fata_ad = F_ad_fata * C2["r"] * T["eta_rd"] / T["k_rd"]
    tb["confirmari_text"] = (
        f"Repartiția cuplului pe punți ține cont de transferul de sarcină: la accelerare f_față = 0,5 − (a/g)·(h/L) = "
        f"{ro(T['f_fata'], 3)}, la frânare f_față = 0,5 + (a/g)·(h/L) = {ro(T['f_fata_fr'], 3)} (h/L = {ro(ip['h_L'], 2)}, "
        "ipotezele din etapa 2). La accelerare motorul din față și cele din spate au rezervă de cuplu. La frânarea cu "
        "decelerația din P3, motorul din față nu poate prelua toată forța pe care o permite aderența punții față (ar trebui "
        f"≈ {ro(T_fata_ad, 0)} Nm, față de M_max = {ro(M['M_max'], 0)} Nm), iar puntea spate este limitată de aderență. Frânarea "
        "recuperativă acoperă deci doar o parte din forța necesară; restul îl preia frâna mecanică. În simulări cuplul este "
        "împărțit egal între cele 3 motoare (fiecare antrenează 1/3 din vehicul). Forța totală este aceeași, dar la accelerare "
        f"motorul din față are un cuplu (deci un i_q) cu ≈ {ro(100*(T['M_nec_fata']/T['Mm_max_nec']-1), 0)} % mai mare.")
    tb["confirmari"] = "\n".join([
        "| Confirmare | Condiție | Valori | Rezultat |",
        "|---|---|---|---|",
        f"| Mașina electrică – putere maximă | N·P_max ≥ P_max necesar | {ro(N*M['P_max']/1e3, 0)} ≥ {ro(T['P_nec_max']/1e3, 1)} kW | {da(T['ok_P_max'])} |",
        f"| Mașina electrică – putere nominală | N·P_n ≥ P_n necesar | {ro(N*M['P_n']/1e3, 0)} ≥ {ro(T['P_nec_n']/1e3, 1)} kW | {da(T['ok_P_n'])} |",
        f"| Mașina electrică – cuplu puntea față | M_max ≥ f_față·M_nec | {ro(M['M_max'], 0)} ≥ {ro(T['M_nec_fata'], 1)} Nm (f_față = {ro(T['f_fata'], 3)}) | {da(T['ok_M_fata'])} |",
        f"| Mașina electrică – cuplu puntea spate | M_max ≥ (1 − f_față)·M_nec/2 | {ro(M['M_max'], 0)} ≥ {ro(T['M_nec_spate'], 1)} Nm | {da(T['ok_M_spate'])} |",
        f"| Mașina electrică – tensiune | U_dc,min ≤ U_conv ≤ U_dc,max | {mot['U_dc_min_V']} ≤ {ro(T['U_conv'], 0)} ≤ {mot['U_dc_max_V']} V | {da(T['ok_U'])} (fără rezervă, vezi etapa 4) |",
        f"| Reductor – turație | n_max ≥ n la v_max | {ro(M['n_max'], 0)} ≥ {ro(T['n_m_vmax'], 0)} rot/min | {da(T['ok_n_max'])} |",
        f"| Reductor – cuplu la roți | N·M_max·k_rd·η_rd ≥ M_rmax | {ro(T['M_roti_disp'], 0)} ≥ {ro(T['M_rmax'], 0)} Nm | {da(T['ok_M_roti'])} |",
        f"| Frânare recuperativă (a = {ro(T['a_fr'], 2)} m/s², P3) | F recuperabilă ≥ F necesară | {ro(T['F_rec_max']/1e3, 2)} kN (față {ro(T['F_fata_fr']/1e3, 2)}, spate {ro(T['F_spate_fr']/1e3, 2)}) față de {ro(T['F_fr_nec']/1e3, 2)} kN | {da(T['ok_frana'])}: {ro(100*T['cota_rec'], 1)} % electric, restul frâna mecanică |",
        f"| Baterie – energie | W instalat ≥ W necesar | {ro(T['W_bat_inst']/3.6e6, 2)} ≥ {ro(T['W_bat_nec']/3.6e6, 2)} kWh | {da(T['ok_W_bat'])} |",
        f"| Baterie – curent celulă | I_celulă(P_max, U_min) ≤ {S['cel']['I_max_cont']} A | {ro(B['I_celula'], 1)} A | {da(T['ok_I_cel'])} |",
        f"| Baterie – putere | {S['cel']['I_max_cont']} A·N_p·U_min·η ≥ P_max | {ro(T['P_mec_disp']/1e3, 0)} ≥ {ro(T['P_nec_max']/1e3, 1)} kW | {da(T['ok_P_bat'])} (U_min = tensiunea la borne) |",
    ])
    tb["calibrare"] = "\n".join([
        "| Mărime | Valoare | Relația |",
        "|---|---|---|",
        f"| P1_n, ΣP_n | {ro(M['P1_n']/1e3, 2)} kW; {ro(M['SP_n']/1e3, 3)} kW | P1_n = P_n/η_n, ΣP_n = P1_n − P_n |",
        f"| P_Cu,n; P_Fe,n; P_fv,n | {ro(M['P_Cu_n']/1e3, 3)}; {ro(M['P_Fe_n']/1e3, 3)}; {ro(M['P_fv_n']/1e3, 3)} kW | "
        f"cotele {ro(100*ip['cota_Cu'], 0)} / {ro(100*ip['cota_Fe'], 0)} / {ro(100*(1-ip['cota_Cu']-ip['cota_Fe']), 0)} % din ΣP_n |",
        f"| K_H, K_F | {ro(M['K_H'], 4)} Nm; {sci(M['K_F'])} Nm·s/rad | P_Fe = K_H·Ω + K_F·Ω² (la ψ_s,n), P_Fe(n_max) = {ro(ip['raport_Fe_max'], 1)}·P_Fe(n_n) |",
        f"| T_m0, F_m | {ro(M['T_m0'], 4)} Nm; {sci(M['F_m'])} Nm·s/rad | P_fv = T_m0·Ω + F_m·Ω², P_fv(n_max) = {ro(ip['raport_mec_max'], 1)}·P_fv(n_n) |",
        f"| Viteza de colț | Ω_c = {ro(M['W_c'], 1)} rad/s ({ro(M['n_c'], 0)} rot/min) | Ω_c = P_max/M_max |",
        f"| m, c, J_rotor | {ro(M['masa'], 0)} kg; {ro(M['c'], 0)} J/(kg·K); {ro(M['J_rotor'], 2)} kg·m² | catalog; ipoteze (tabelul de mai sus) |",
    ])
    tb["pmsm_parametri"] = "\n".join([
        "| Mărime | Valoare | Proveniență | Cum se obține |",
        "|---|---|---|---|",
        f"| P_n, M_n | {ro(M['P_n']/1e3, 0)} kW, {ro(M['M_n'], 0)} Nm | catalog YM720 | `date/motor_ales.json` |",
        f"| P_max, M_max, n_max | {ro(M['P_max']/1e3, 0)} kW, {ro(M['M_max'], 0)} Nm, {ro(M['n_max'], 0)} rot/min | catalog YM720 | "
        "anvelopa T_ax ≤ min(M_max, P_max/Ω) |",
        f"| U_dc | {ro(Pm['U_dc'], 0)} V | proiect (etapa 4) | magistrala DC a invertoarelor |",
        f"| p (perechi de poli) | {Pm['pp']} | **ipoteză** | YASA nu publică; ω_e = p·Ω |",
        f"| L_d = L_q | {ro(Pm['Ld']*1e6, 0)} µH | **ipoteză** | magneți de suprafață, fără cuplu de reluctanță |",
        f"| ψ (fluxul magneților) | {ro(Pm['psi'], 3)} Wb | **ipoteză** | aleasă pentru M_max la ≈ {ro(Pm['I_FOC'], 0)} A și n_max atins cu U_dc |",
        f"| k_V (rezerva de tensiune) | {ro(Pm['kV'], 2)} | **ipoteză** | aceeași ca în comanda vectorială din Simulink |",
        f"| η_n, cotele de pierderi la n_n | {ro(100*M['eta_n'], 0)} %; Cu {ro(100*ip['cota_Cu'], 0)} / Fe {ro(100*ip['cota_Fe'], 0)} / "
        f"mec. {ro(100*(1-ip['cota_Cu']-ip['cota_Fe']), 0)} % | **ipoteze din literatură** | tabelul de ipoteze de mai sus |",
        f"| K_t | {ro(Pm['Kt'], 3)} Nm/A | calculat | K_t = 1,5·p·ψ |",
        f"| V_m | {ro(Pm['V_m'], 1)} V | calculat | V_m = k_V·U_dc/√3 (vârf pe fază, modulație cu injecție min-max) |",
        f"| R_s | {ro(Pm['Rs']*1e3, 2)} mΩ | calculat | 1,5·R_s·(M_n/K_t)² = P_Cu,n = {ro(M['P_Cu_n']/1e3, 3)} kW |",
        f"| τ_s = L_d/R_s | {ro(Pm['tau_s']*1e3, 2)} ms | calculat | constanta de timp electrică a statorului |",
        f"| ψ/L_d | {ro(Pm['I_car'], 0)} A | calculat | curentul i_d care ar anula fluxul magneților (> I_max) |",
        f"| i_q,n | {ro(Pm['iq_n'], 1)} A | calculat | (M_n + T_m0 + F_m·Ω_n)/K_t, cu i_d = 0 |",
        f"| ψ_s,n | {ro(Pm['psi_s_n']*1e3, 2)} mWb | calculat | √(ψ² + (L_q·i_q,n)²): fluxul statoric nominal, referința pierderilor în fier |",
        f"| I_max | {ro(Pm['I_max'], 1)} A (vârf) | calculat | (M_max + T_m0 + F_m·Ω_c)/K_t; comanda din Simulink limitează "
        f"la M_max/K_t = {ro(Pm['I_FOC'], 1)} A |",
    ])
    rows = ["| # | Punct de funcționare | n [rot/min] | T_ax [Nm] | i_d [A] | i_q [A] | \\|i\\| [A] | \\|v\\| [V] | cos φ | "
            "P1 [kW] | P_Cu [kW] | P_Fe [kW] | P_fv [kW] | P2 [kW] | η [%] |",
            "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for q, p in enumerate(P):
        rows.append(f"| {q+1} | {p['nume']} | {ro(p['n'], 0)} | {ro(p['T'], 1)} | {ro(p['id'], 1)} | {ro(p['iq'], 1)} | "
                    f"{ro(p['I'], 1)} | {ro(p['U'], 1)} | {ro(p['cos_phi'], 3)} | {ro(p['P1']/1e3, 2)} | {ro(p['P_Cu']/1e3, 3)} | "
                    f"{ro(p['P_Fe']/1e3, 3)} | {ro(p['P_fv']/1e3, 3)} | {ro(p['P2']/1e3, 2)} | {ro(100*p['eta'], 2)} |")
    tb["puncte"] = "\n".join(rows)
    p1, p2, p3, p4, p5, p6 = P
    pal = {x["N_activ"]: x for x in R["palier"]}
    PCu_q4 = 1.5 * Pm["Rs"] * p4["iq"] ** 2
    tb["puncte_text"] = (
        f"- Punctul 1 redă randamentul impus, η_n = {ro(100*M['eta_n'], 0)} % ({ro(100*p1['eta'], 2)} %). Diferența vine din "
        f"cuplul pierderilor mecanice, inclus în i_q.\n"
        f"- În punctul 2 (M_max la viteza de colț) curentul este chiar I_max = {ro(p2['I'], 1)} A, iar tensiunea "
        f"{ro(p2['U'], 1)} V este sub V_m = {ro(Pm['V_m'], 1)} V. Cuplul maxim se obține deci fără slăbire de câmp (i_d = 0).\n"
        f"- Punctele 3 și 4 sunt peste viteza de bază: tensiunea este la plafonul V_m și i_d < 0. La v_max (punctul 4) "
        f"i_d = {ro(p4['id'], 1)} A, de patru ori mai mult decât i_q = {ro(p4['iq'], 1)} A. Din P_Cu = {ro(p4['P_Cu']/1e3, 2)} kW, "
        f"numai {ro(PCu_q4/1e3, 2)} kW vin din i_q; restul este costul slăbirii de câmp. Factorul de putere scade la "
        f"{ro(p4['cos_phi'], 2)}.\n"
        f"- La sarcină mică (punctele 5 și 6, {ro(p6['T'], 1)}–{ro(p5['T'], 1)} Nm pe motor) pierderile în fier și cele mecanice "
        f"nu depind de cuplu și domină: η = {ro(100*p6['eta'], 1)}–{ro(100*p5['eta'], 1)} %. Cu 3 motoare de {ro(M['P_n']/1e3, 0)} kW "
        f"pentru {ro(S['R3']['P1p']/1e3, 1)} kW la roți la 50 km/h, acționarea este supradimensionată la viteză constantă. Cu "
        f"motoarele nefolosite decuplate mecanic, randamentul motorului la 50 km/h crește la {ro(100*pal[2]['eta_motor'], 1)} % "
        f"(2 motoare, puntea față decuplată) sau {ro(100*pal[1]['eta_motor'], 1)} % (1 motor), § 9.3.")
    L3 = p3["psi_s"] / Pm["psi_s_n"]
    tb["harta"] = (
        f"Randamentul maxim al hărții este **η_max = {ro(100*H['eta_max'], 2)} %** la n = {ro(H['n_eta_max'], 0)} rot/min și "
        f"T_ax = {ro(H['T_eta_max'], 0)} Nm. Zona cu η ≥ 95 % ocupă {ro(100*H['cota_95'], 1)} % din domeniu (grilă 120 × 120). "
        f"Viteza de bază scade de la {ro(H['n_baza_T0'], 0)} rot/min în gol la {ro(H['n_baza_Tmax'], 0)} rot/min la cuplu mare, "
        f"pentru că și căderea de tensiune ω_e·L_q·i_q crește cu cuplul. Toată anvelopa din catalog se poate atinge cu "
        f"U_dc = {ro(Pm['U_dc'], 0)} V și |i| ≤ {ro(Pm['I_max'], 0)} A (curentul maxim pe hartă: {ro(H['I_max_harta'], 1)} A; "
        f"i_d minim: {ro(H['id_min'], 0)} A).\n\n"
        f"Pierderile în fier urmează fluxul statoric ψ_s. Sub viteza de bază, la sarcină mică, ψ_s ≈ ψ, deci P_Fe este cu "
        f"≈ {ro(100*(1-(Pm['psi']/Pm['psi_s_n'])**2), 0)} % mai mic decât la ψ_s,n. La M_max fluxul statoric crește "
        f"(ψ_s/ψ_s,n = {ro(p2['psi_s']/Pm['psi_s_n'], 2)}), iar în zona de slăbire scade: la n_max și P_max ψ_s/ψ_s,n = "
        f"{ro(L3, 2)}. De aceea la putere mare și turație mare randamentul rămâne ridicat ({ro(100*p3['eta'], 1)} % în punctul 3), "
        f"deși i_d adaugă pierderi în cupru. La cuplu mic și turație mare, i_d mare și cuplul mic dau randamentul cel mai slab "
        f"din zona de slăbire (colțul din dreapta jos al hărții).")
    tb["caracteristici"] = "\n".join([
        "| U_dc | Viteza de bază la I_max | Cuplul maxim la n_max | Viteza maximă atinsă în gol |",
        "|---|---|---|---|",
    ] + [
        f"| {ro(U, 0)} V{' (nominal)' if q == 0 else (' (bateria, nominal, fără DC-DC)' if q == 1 else ' (minimul din catalog)')} | "
        f"{ro(K['n_b'][q], 0)} rot/min | "
        f"{(ro(K['T_el'][q, -1], 1) + ' Nm') if np.isfinite(K['T_el'][q, -1]) else 'nu se atinge n_max'} | "
        f"{ro(K['n_lim'][q], 0)} rot/min |"
        for q, U in enumerate(K["U_dc"])
    ] + [
        "",
        f"- La {ro(K['U_dc'][0], 0)} V curentul și tensiunea permit mai mult decât catalogul pe toată plaja de turații: cel mai mic "
        f"raport T_el/T_catalog este {ro(K['cota_anv'], 4)}, iar puterea maximă permisă de curent și tensiune este "
        f"{ro(K['P_el_max']/1e3, 0)} kW, față de P_max = {ro(M['P_max']/1e3, 0)} kW. Peste viteza de colț limita este deci "
        "puterea din catalog, nu curentul sau tensiunea invertorului.",
        f"- Pe anvelopa din catalog slăbirea de câmp începe la {ro(K['n_baza_anv'], 0)} rot/min (la {ro(K['T_baza_anv'], 0)} Nm). "
        f"De acolo i_d scade până la {ro(K['id_min_anv'], 0)} A la n_max; |i| rămâne sub {ro(K['I_max_anv'], 1)} A.",
        f"- Cu o tensiune mai mică viteza de bază scade aproape proporțional. Cu bateria legată direct "
        f"({ro(K['U_dc'][1], 0)} V) n_max mai este atinsă, dar cu {ro(K['T_el'][1, -1], 0)} Nm; la {ro(K['U_dc'][2], 0)} V "
        f"motorul nu trece de {ro(K['n_lim'][2], 0)} rot/min nici în gol, pentru că |i| ≤ I_max nu ajunge pentru slăbirea de "
        "câmp necesară. De aceea DC-DC-ul menține 800 V.",
    ])
    tb["incalzire"] = "\n".join([
        f"Un motor: m = {ro(M['masa'], 0)} kg, c = {ro(M['c'], 0)} J/(kg·K), deci m·c = {ro(Hc['mc'], 0)} J/K. Calcul adiabatic "
        "(fără răcire), cu temperatura considerată uniformă în toată masa motorului.",
        "",
        "| Regim | P_Cu (înfășurare) | P_Fe + P_fv | Total | η | Durată | Q | ΔT fără răcire |",
        "|---|---|---|---|---|---|---|---|",
        f"| Accelerare 0–100 km/h (simularea B) | {ro(Hc['acc']['Q_Cu']/Hc['acc']['durata']/1e3, 2)} kW (medie) | "
        f"{ro((Hc['acc']['Q_Fe']+Hc['acc']['Q_fv'])/Hc['acc']['durata']/1e3, 2)} kW (medie) | {ro(Hc['acc']['P_med']/1e3, 2)} kW | – | "
        f"{ro(Hc['acc']['durata'], 2)} s | {ro(Hc['acc']['Q']/1e3, 1)} kJ | {ro(Hc['acc']['dT'], 2)} K |",
    ] + [
        f"| {et} ({ro(Hc[k]['n'], 0)} rot/min, {ro(Hc[k]['T'], 1)} Nm) | {ro(Hc[k]['P_Cu']/1e3, 3)} kW | "
        f"{ro((Hc[k]['P_Fe']+Hc[k]['P_fv'])/1e3, 3)} kW | {ro(Hc[k]['SP']/1e3, 3)} kW | {ro(100*Hc[k]['eta'], 1)} % | {dur} | {Q} | {dT} |"
        for k, et, dur, Q, dT in (
            ("varf", "Cuplu maxim la viteza de colț", f"{Hc['varf']['durata']} s", f"{ro(Hc['varf']['Q']/1e3, 0)} kJ",
             f"{ro(Hc['varf']['dT'], 1)} K"),
            ("vmax", "Rulare cu v_max", "1 min", f"{ro(Hc['vmax']['Q']/1e3, 0)} kJ", f"{ro(Hc['vmax']['dT_min'], 1)} K/min"),
            ("p3", "Ciclul P3, palier 50 km/h", f"{ro(Hc['p3']['durata']/3600, 2)} h", f"{ro(Hc['p3']['Q']/1e6, 1)} MJ",
             f"– (regim permanent: răcirea evacuează {ro(Hc['p3']['SP'], 0)} W)"))
    ] + [
        "",
        f"- La accelerare și la cuplul maxim aproape toată căldura este în cupru: {ro(100*Hc['acc']['Q_Cu']/Hc['acc']['Q'], 0)} % "
        f"la 0–100 km/h și {ro(100*Hc['varf']['cota_Cu'], 0)} % la M_max. Înfășurarea are numai o parte din masa motorului, deci "
        f"temperatura ei crește de mai multe ori mai mult decât media de {ro(Hc['varf']['dT'], 1)} K. Vârful de "
        f"{Hc['varf']['durata']} s este limitat de răcirea cu ulei și de temperatura de pornire.",
        f"- La v_max pierderile sunt {ro(Hc['vmax']['SP']/1e3, 1)} kW pe motor, mai mult decât la punctul nominal "
        f"({ro(M['SP_n']/1e3, 1)} kW). {ro(100*Hc['vmax']['cota_Cu'], 0)} % din ele sunt în cupru, din curentul de slăbire "
        f"i_d = {ro(Hc['vmax']['id'], 0)} A. Rularea îndelungată cu v_max este deci limitată termic, nu de putere.",
        f"- La 50 km/h pierderile ({ro(Hc['p3']['SP'], 0)} W) sunt aproape numai în fier și mecanice; răcirea le preia ușor.",
    ])
    tb["sim_A"] = "\n".join([
        "| Mărime | Valoare |",
        "|---|---|",
        f"| Treapta de curent | i_d* = 0, i_q* = 0 → {ro(Pm['I_FOC'], 1)} A (M_max/K_t) la t = {ro(sim['A_t_treapta']*1e3, 1)} ms, rotorul în repaus |",
        f"| Regulatoarele PI | K_p = L·ω_c = {ro(A['Kp'], 4)} V/A, K_i = R_s·ω_c = {ro(A['Ki'], 2)} V/(A·s), ω_c = 2π·{sim['A_fc_Hz']} Hz |",
        f"| Constanta de timp | simulată {ro(A['tau_63']*1e3, 4)} ms (63,2 % din treaptă); teoretic 1/ω_c = {ro(A['tau_teoretic']*1e3, 4)} ms; "
        f"statorul singur: L_d/R_s = {ro(Pm['tau_s']*1e3, 2)} ms |",
        f"| Timpul până la 95 % | {ro(A['t_95']*1e3, 3)} ms (teoretic 3/ω_c = {ro(3*A['tau_teoretic']*1e3, 3)} ms) |",
        f"| La sfârșit ({ro(sim['A_t_end']*1e3, 0)} ms) | i_q = {ro(A['iq_final'], 1)} A, T_em = {ro(A['T_em_final'], 1)} Nm, "
        f"n = {ro(A['n_final'], 2)} rot/min |",
        f"| Cuplajul d-q | \\|i_d\\| maxim = {ro(A['id_max_abs'], 3)} A |",
        f"| Tensiunea | \\|v_dq\\| maxim = {ro(A['U_max'], 1)} V față de V_m = {ro(Pm['V_m'], 1)} V; limitare: {da(A['saturat'])} |",
    ])
    tb["sim_A_text"] = (
        f"Cu polul electric compensat, bucla închisă este de ordinul 1: i_q urmează i_q*·(1 − e^(−t/τ)) cu τ = 1/ω_c. "
        f"Simularea dă τ = {ro(A['tau_63']*1e3, 4)} ms, deci regulatoarele sunt acordate corect, iar bucla de curent este de "
        f"≈ {ro(Pm['tau_s']/A['tau_63'], 0)} ori mai rapidă decât statorul singur. Tensiunea cerută ({ro(A['U_max'], 0)} V) rămâne "
        f"sub plafon, deci regulatoarele nu se saturează. i_d rămâne zero pentru că decuplarea folosește aceiași parametri ca "
        f"mașina și viteza este aproape nulă. Vehiculul abia pornește în {ro(sim['A_t_end']*1e3, 0)} ms (n = "
        f"{ro(A['n_final'], 1)} rot/min): bucla de curent este de câteva ordine de mărime mai rapidă decât partea mecanică. "
        f"De aceea simulările B și C tratează partea electrică cvasistatic.")
    tb["sim_B"] = "\n".join([
        "| Mărime | Valoare |",
        "|---|---|",
        f"| Cuplul cerut pe motor | min(aderență {ro(Bz['T_ad'], 1)} Nm, M_max, P_lim/Ω cu P_lim = {ro(T['P_lim_motor']/1e3, 1)} kW, T_el(Ω)) |",
        f"| Inerția raportată la arbore | J = {ro(Bz['J'], 3)} kg·m² (J_rotor + M·r²/(N·k_rd²·η_rd)) |",
        f"| 0–100 km/h | **{ro(Bz['t_100'], 2)} s** (P2: {ro(S['R2']['ta'], 2)} s) |",
        f"| 0–200 km/h | {ro(Bz['t_200'], 2)} s |",
        f"| v_max = {ro(S['R2']['vmax']*3.6, 1)} km/h | atinsă: {da(Bz['atins_vmax'])}, în {ro(Bz['t_vmax'], 1)} s |",
        f"| Începutul slăbirii de câmp | {ro(Bz['v_slabire']*3.6, 1)} km/h, la t = {ro(Bz['t_slabire'], 2)} s |",
        f"| i_d minim; \\|i\\| maxim | {ro(Bz['id_min'], 1)} A; {ro(Bz['I_varf'], 1)} A (I_max = {ro(Pm['I_max'], 1)} A) |",
        f"| \\|v_dq\\| maxim | {ro(Bz['U_max'], 1)} V (V_m = {ro(Pm['V_m'], 1)} V) |",
        f"| Pierderile maxime ale motorului | {ro(Bz['SP_max']/1e3, 2)} kW |",
    ])
    tb["sim_B_text"] = (
        f"Până la ≈ 100 km/h cuplul este limitat de aderență, ca în P2. Timpul 0–100 km/h este {ro(Bz['t_100'], 2)} s, față de "
        f"{ro(S['R2']['ta'], 2)} s în P2. La roți ajunge aceeași forță ca în P2, forța de aderență: T_ad este raportat prin "
        "reductor cu η_rd, iar inerția vehiculului este raportată cu același η_rd. Inerția rotoarelor (J_rotor = "
        f"{ro(M['J_rotor'], 2)} kg·m² pe motor, neglijată în P2) mărește timpul. Forța aerodinamică îl micșorează: P2 o ia "
        "la 100 km/h pe toată accelerarea, simularea o ia la viteza reală. "
        f"Peste ≈ 100 km/h cuplul este limitat de puterea sistemului, {ro(T['P_nec_max']/1e3, 0)} kW la arborii celor 3 motoare "
        f"(P_max din P2, pentru care sunt dimensionate bateria și DC-DC-ul), nu de cei {ro(N*M['P_max']/1e3, 0)} kW de vârf ai "
        f"motoarelor. Curentul cel mai mare, {ro(Bz['I_varf'], 1)} A, apare la limita de aderență, sub viteza de bază. "
        f"De la {ro(Bz['v_slabire']*3.6, 0)} km/h tensiunea atinge V_m și i_d devine negativ; la v_max i_d = "
        f"{ro(Bz['id_min'], 0)} A. Curentul rămâne tot timpul sub I_max.")
    E = C["E"]
    P3 = C["P3"]
    tb["sim_C"] = "\n".join([
        f"Ciclul P3 scurtat: 0 → {ro(C['V1']*3.6, 0)} km/h cu a = {ro(C['a'], 2)} m/s² (aceeași accelerație ca în P3), palier "
        f"{sim['C_t_palier']} s, frânare simetrică, oprire {sim['C_t_oprire']} s. Regulatorul de viteză PI are poli dubli la "
        f"−{sim['C_wn_viteza']} rad/s (K_p = {ro(C['Kp_w'], 1)} Nm·s/rad, K_i = {ro(C['Ki_w'], 1)} Nm/rad). Accelerația din P3 este "
        "chiar limita de aderență, iar rotoarele adaugă inerție, deci la accelerare regulatorul lucrează la limita de cuplu: "
        f"eroarea maximă de viteză, {ro(C['eroare_v_max']*3.6, 2)} km/h, nu măsoară acordarea regulatorului. Fazele sunt "
        f"separate după viteza reală (accelerarea durează {ro(C['t_acc'], 2)} s). La frânare mașinile dau cel mult "
        f"{ro(T['T_rec_max'], 0)} Nm (§ 2); restul îl dă frâna mecanică. Bateria: R_bat = {ro(C['R_bat']*1e3, 1)} mΩ, "
        f"U_0 = {ro(C['U_0'], 0)} V; randamentele: invertor {ro(ip['eta_invertor'], 3)}, DC-DC {ro(ip['eta_dcdc'], 2)}.",
        "",
        "| Faza | E la roți [kJ] | E la arbori [kJ] | Pierderi în motoare [kJ] | E la bornele motoarelor [kJ] | E în magistrala DC [kJ] | E din celule [kJ] | E în frânele mecanice [kJ] | η roți ↔ baterie |",
        "|---|---|---|---|---|---|---|---|---|",
    ] + [
        f"| {nume} | {ro(E[k]['roata']/1e3, 1)} | {ro(E[k]['ax']/1e3, 1)} | {ro(E[k]['pm']/1e3, 1)} | {ro(E[k]['el']/1e3, 1)} | "
        f"{ro(E[k]['dc']/1e3, 1)} | {ro(E[k]['bat']/1e3, 1)} | {ro(E[k]['fm']/1e3, 1)} | {ro(C[ek], 3)} |"
        for nume, k, ek in (("accelerare", "acc", "eta_acc"), ("palier 50 km/h", "palier", "eta_pal"),
                            ("frânare (recuperat / energia de frânare)", "franare", "eta_rec"))
    ] + [
        "",
        f"- La frânare {ro(100*C['cota_fm'], 1)} % din energia de frânare de la arbori trece prin frânele mecanice.",
        f"- Energia luată din baterie pe ciclul scurt: **{ro(E['total_bat']/1e3, 1)} kJ** (estimarea P3 cu η = "
        f"{ro(S['C2']['eta'], 1)}: {ro(P3['W_stocata']/1e3, 1)} kJ); ΔSOC = {ro(C['dSOC_pct'], 3)} %.",
        f"- Curentul bateriei: {ro(C['I_bat_min'], 0)} … {ro(C['I_bat_max'], 0)} A, adică {ro(C['I_celula_min'], 1)} … "
        f"{ro(C['I_celula_max'], 1)} A pe celulă; U_bat = {ro(C['U_bat_min'], 0)} … {ro(C['U_bat_max'], 0)} V; factorul de umplere "
        f"maxim al DC-DC-ului {ro(C['D_max'], 3)}.",
        f"- Curentul de fază maxim: {ro(C['I_faza_max'], 1)} A vârf; i_d minim {ro(C['id_min'], 1)} A (tot ciclul este sub "
        "viteza de bază).",
    ])
    pal3 = pal[3]
    cel = S["cel"]
    W_cel = cel["Cap_Ah"] * 3600 * cel["U_nom"]
    Np_nec = math.ceil(pal3["W_bat_nec"] / (B["Ns"] * W_cel))
    W_nou = B["Ns"] * Np_nec * W_cel
    m_nou = B["Ns"] * Np_nec * cel["m_kg"] / cel["k_celula_pachet"]
    tb["baterie_ciclu"] = "\n".join([
        f"**Confirmarea bateriei pe ciclu.** P3 a folosit un randament global η = {ro(S['C2']['eta'], 1)} atât la tracțiune, cât și "
        f"la recuperare. Simularea C dă randamente mai mici: {ro(C['eta_acc'], 3)} la accelerare, {ro(C['eta_rec'], 3)} la frânare "
        f"(cu partea frânei mecanice) și {ro(C['eta_pal_stabil'], 3)} în regim staționar la 50 km/h "
        f"({ro(C['P_bat_palier']/1e3, 2)} kW din baterie pentru {ro(S['R3']['P1p']/1e3, 2)} kW la roți).",
        "",
        f"Calculul static de mai jos reface energia ciclului P3 complet (palierul de {ro(S['R3']['t12']/3600, 2)} h) cu randamentele "
        "de accelerare și de frânare din simulare și cu randamentul de palier din `punct_pmsm`. Motoarele decuplate mecanic nu au "
        f"pierderi. Rezerva este partea din energia bateriei care rămâne la sfârșitul ciclului, ca în P3. Randamentul DC-DC-ului, "
        f"{ro(ip['eta_dcdc'], 2)}, este ipoteza acestei etape (`ipoteze_masina.json`), iar consumul sistemelor auxiliare nu este "
        "inclus. Modelul de vehicul din Simulink folosește randamentul DC-DC calculat în etapa 4 și adaugă consumul auxiliar, "
        "de aceea rezervele lui diferă de cele de mai jos.",
        "",
        "| Motoare active la 50 km/h | Cuplu pe motor | η motor | η roți → baterie | Energia ciclului P3 | Rezerva bateriei |",
        "|---|---|---|---|---|---|",
    ] + [
        f"| {x['N_activ']}{' (toate)' if x['N_activ'] == 3 else (' (puntea față decuplată)' if x['N_activ'] == 2 else ' (celelalte decuplate)')} | "
        f"{ro(x['T_motor'], 1)} Nm | {ro(100*x['eta_motor'], 1)} % | {ro(x['eta'], 3)} | {ro(x['W_stocata']/3.6e6, 1)} kWh | {ro(100*x['rezerva'], 1)} % |"
        for x in R["palier"]
    ] + [
        "",
        f"Concluzie: bateria instalată ({ro(B['W_real']/3.6e6, 1)} kWh) parcurge ciclul P3 în toate cazurile. Cu toate cele 3 motoare "
        f"cuplate rezerva scade de la 30 % la {ro(100*pal3['rezerva'], 1)} %; cu regula din P3 ar fi necesari "
        f"{ro(pal3['W_bat_nec']/3.6e6, 1)} kWh. Cu puntea față decuplată rezerva este {ro(100*pal[2]['rezerva'], 1)} %, cu un singur "
        f"motor {ro(100*pal[1]['rezerva'], 1)} %. Decuplarea motoarelor nefolosite la sarcină mică este deci o cerință a temei. "
        f"Varianta cealaltă, mărirea bateriei la {Np_nec} ramuri în paralel ({ro(W_nou/3.6e6, 1)} kWh), ar duce pachetul la "
        f"≈ {ro(m_nou, 0)} kg, {ro(100*m_nou/S['V']['M'], 1)} % din masa vehiculului"
        + (f", peste limita de {ro(100*S['C2']['k_masa_bat'], 0)} % din P3." if m_nou / S['V']['M'] > S['C2']['k_masa_bat'] else "."),
    ])
    tb["limitari"] = (
        f"- La n_max t.e.m. a magneților este ω_e·ψ = {ro(K['E_nmax'], 0)} V vârf pe fază, adică ≈ {ro(K['E_nmax_linie'], 0)} V "
        f"între faze, ≈ {ro(K['E_nmax_linie']/M['U_dc'], 1)}·U_dc. La o oprire a invertorului la viteză mare este nevoie de o "
        "protecție (de exemplu scurtcircuit activ al înfășurărilor), ca tensiunea indusă să nu depășească tensiunea "
        "tranzistoarelor.")
    if nr_comp:
        tb["comparatie"] = (f"Implementarea Python (python/model_p4.py) refăcută independent de MATLAB/Octave: {nr_comp[0]} mărimi comparate, "
                            f"{len(nr_comp[1])} diferențe peste toleranța relativă 10⁻⁶.")
    return tb


def main():
    R = mp.calculeaza_tot(cu_simulari=True)
    py = iesire(R)
    (RADACINA / "rezultate").mkdir(exist_ok=True)
    (RADACINA / "rezultate" / "rezultate_python.json").write_text(json.dumps(py, indent=1, ensure_ascii=False),
                                                                  encoding="utf-8")
    nr = compara(py, RADACINA / "rezultate" / "rezultate_matlab.json")
    figuri(R, RADACINA / "figuri")
    actualizeaza_readme(RADACINA / "README.md", tabele(R, nr))
    P, B, C = R["P"], R["B"], R["C"]
    print(f"R_s={P['Rs']*1e3:.3f} mΩ K_t={P['Kt']:.3f} I_max={P['I_max']:.1f} | t100={B['t_100']:.3f} "
          f"| ciclu: E_bat={C['E']['total_bat']/1e3:.1f} kJ, I_bat_max={C['I_bat_max']:.1f} A")
    return 0


if __name__ == "__main__":
    sys.exit(main())
