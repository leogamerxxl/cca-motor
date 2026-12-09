"""CCA – P4 / C3: tema de proiect, pierderile și hărțile de randament, simulările – raport Python.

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
        return o.item()
    if isinstance(o, np.bool_):
        return bool(o)
    if isinstance(o, np.ndarray):
        return curata(o.tolist())
    if isinstance(o, float) and math.isnan(o):
        return None
    return o


SERII = ("t", "I", "W", "v", "v_ref", "U", "phi", "T_ax", "I_ref", "T_fm", "P_fm", "P_rez", "P_ax", "P_el", "P_dc", "P_bat", "I_bat",
         "U_bat", "P_chim")


def esant(Q, tt):
    return [[float(np.interp(x, Q["t"], Q["I"])), float(np.interp(x, Q["t"], Q["W"]))] for x in tt]


def iesire(R):
    Z, C = R["Z"], R["C"]
    o = dict(motor=R["M"], tema=R["T"], puncte=R["puncte"],
             harta={k: R["harta"][k] for k in ("eta_max", "n_eta_max", "T_eta_max", "cota_95")},
             pmsm={k: R["P_pmsm"][k] for k in ("Rs", "Kt", "V_m", "I_max", "I_FOC", "psi_s_n")},
             harta_pmsm={k: R["harta_pmsm"][k] for k in ("eta_max", "n_eta_max", "T_eta_max", "cota_95", "I_max_harta",
                                                         "id_min", "U_max_harta", "cota_anvelopa", "n_baza_T0", "n_baza_Tmax")},
             puncte_pmsm=[{k: q[k] for k in ("nume", "id", "iq", "I", "U", "P1", "P_Cu", "P_Fe", "P_fv", "P2", "eta")}
                          for q in R["puncte_pmsm"]],
             caracteristici=dict(n0_Un=float(R["K"]["n_U"][0, 0]), n_Mmax_Un=float(R["K"]["n_U"][0, -1])),
             incalzire=R["H"])
    o["sim"] = dict(
        A={k: Z["A"][k] for k in ("I_varf", "W_gol", "W_final", "I_final", "W_gol_teoretic", "W_sarcina_teoretic",
                                  "I_sarcina_teoretic")} | {"esantioane": esant(Z["A"], [0.002, 0.01, 0.03])},
        B={k: Z["B"][k] for k in ("t_100", "t_200", "t_vmax", "atins_vmax", "I_varf", "T_ad")}
        | {"esantioane": esant(Z["B"], [1, 3, 10])},
        D={k: Z["D"][k] for k in ("I_varf", "W_final")} | {"esantioane": esant(Z["D"], [2, 5, 8])},
        C={k: v for k, v in C.items() if k not in SERII} | {"esantioane": esant(C, [1, 4, 8])})
    return curata(o)


def compara(py, cale, tol=1e-6):
    if not cale.exists():
        print("(nu există rezultate_matlab.json – rulați matlab/ruleaza_tot.m pentru comparație)")
        return None
    m = json.loads(cale.read_text(encoding="utf-8"))
    dif, nr = [], 0

    def rec(a, b, cale_k):
        nonlocal nr
        if isinstance(a, dict) and isinstance(b, dict):
            for k in a:
                if k in b:
                    rec(a[k], b[k], f"{cale_k}.{k}")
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

    rec(m, py, "")
    print(f"Comparație MATLAB/Octave – Python: {nr} mărimi comparate, {len(dif)} diferențe (toleranță relativă {tol:g})")
    for d in dif[:30]:
        print("  DIFERENȚĂ", d)
    return nr, dif


# ---------------------------------------------------------------- figuri
def fig_harta(R, d):
    H, M, P = R["harta"], R["M"], R["puncte"]
    niv = [0.5, 0.80, 0.85, 0.88, 0.90, 0.92, 0.93, 0.94, 0.95, 0.96, 1.0]
    cmap = ListedColormap([ALBASTRU[i] for i in (0, 1, 2, 3, 4, 6, 7, 9, 11, 12)])
    norm = BoundaryNorm(niv, cmap.N)
    fig, ax = plt.subplots(figsize=(8.6, 6.4))
    cs = ax.contourf(H["n"], H["T"], H["eta"], levels=niv, cmap=cmap, norm=norm)
    cl = ax.contour(H["n"], H["T"], H["eta"], levels=niv[1:-1], colors="white", linewidths=0.6)
    ax.clabel(cl, fmt=lambda v: f"{v*100:.0f} %", fontsize=7, colors=TEXT, inline_spacing=2)
    ax.plot(H["anv_n"], H["anv_T"], color=TEXT, lw=1.6, label="limita din catalog: min(M_max, P_max/Ω)")
    ax.axvline(M["n_b"], color=TEXT2, lw=1, ls="--")
    ax.text(M["n_b"] + 60, M["M_max"] * 0.04, f"n_b = {ro(M['n_b'], 0)} rot/min\n(începe slăbirea de câmp)",
            fontsize=7.5, color=TEXT2)
    for q, p in enumerate(P):
        ax.plot(p["n"], p["T"], "o", ms=7, mfc="white", mec=TEXT, mew=1.4)
        ax.annotate(f"{q+1}", (p["n"], p["T"]), textcoords="offset points", xytext=(6, 4), fontsize=8, color=TEXT)
    txt = [f"{q+1} – {p['nume']}: η = {ro(100*p['eta'], 1)} %" for q, p in enumerate(P)]
    fig.text(0.08, 0.015, "\n".join(txt[:3]), fontsize=7.8, color=TEXT, va="bottom")
    fig.text(0.50, 0.015, "\n".join(txt[3:]), fontsize=7.8, color=TEXT, va="bottom")
    cb = fig.colorbar(cs, ax=ax, fraction=0.04, pad=0.02)
    cb.set_ticks(niv[1:-1])
    cb.set_ticklabels([f"{v*100:.0f}" for v in niv[1:-1]])
    cb.set_label("η [%]")
    ax.set(xlabel="n [rot/min]", ylabel="T_ax [Nm]", xlim=(0, M["n_max"]), ylim=(0, M["M_max"] * 1.03),
           title=f"Harta de randament – un motor YM720, model MCC echivalent (η_max = {ro(100*H['eta_max'], 2)} %)")
    ax.legend(loc="upper right", fontsize=8)
    virgula(ax)
    fig.tight_layout(rect=(0, 0.1, 1, 1))
    fig.savefig(d / "c3_harta_randament.png", dpi=140)
    plt.close(fig)


def fig_harta_pmsm(R, d):
    H, M, Pm, P = R["harta_pmsm"], R["M"], R["P_pmsm"], R["puncte_pmsm"]
    niv = [0.5, 0.80, 0.85, 0.88, 0.90, 0.92, 0.93, 0.94, 0.95, 0.96, 1.0]
    cmap = ListedColormap([ALBASTRU[i] for i in (0, 1, 2, 3, 4, 6, 7, 9, 11, 12)])
    norm = BoundaryNorm(niv, cmap.N)
    fig, ax = plt.subplots(figsize=(8.6, 7.2))
    cs = ax.contourf(H["n"], H["T"], H["eta"], levels=niv, cmap=cmap, norm=norm)
    cl = ax.contour(H["n"], H["T"], H["eta"], levels=niv[1:-1], colors="white", linewidths=0.6)
    ax.clabel(cl, fmt=lambda v: f"{v*100:.0f} %", fontsize=7, colors=TEXT, inline_spacing=2)
    # curentul de axă d (slăbirea de câmp): izolinii la −100 … −500 A și granița i_d = 0
    ci = ax.contour(H["n"], H["T"], np.ma.masked_invalid(H["id"]), levels=[-500, -400, -300, -200, -100],
                    colors=CUL[1], linewidths=0.9, linestyles="--")
    ax.clabel(ci, fmt=lambda v: f"i_d = {v:.0f} A", fontsize=6.8, colors=CUL[1], inline_spacing=2)
    nb = H["n_baza"]
    ax.plot(nb, H["T"], color=CUL[1], lw=1.8, label="viteza de bază: |v_dq| = 0,95·U_dc/√3 cu i_d = 0 "
                                                     "(la dreapta: slăbire de câmp, i_d < 0)")
    ax.plot(H["anv_n"], H["anv_T"], color=TEXT, lw=1.6, label="limita din catalog: min(M_max, P_max/Ω)")
    for q, p in enumerate(P):
        ax.plot(p["n"], p["T"], "o", ms=7, mfc="white", mec=TEXT, mew=1.4)
        ax.annotate(f"{q+1}", (p["n"], p["T"]), textcoords="offset points", xytext=(6, 4), fontsize=8, color=TEXT)
    txt = [f"{q+1} – {p['nume']}: η = {ro(100*p['eta'], 1)} % (MCC: {ro(100*p['eta_mcc'], 1)} %)"
           for q, p in enumerate(P)]
    fig.text(0.06, 0.012, "\n".join(txt[:3]), fontsize=7.4, color=TEXT, va="bottom")
    fig.text(0.52, 0.012, "\n".join(txt[3:]), fontsize=7.4, color=TEXT, va="bottom")
    cb = fig.colorbar(cs, ax=ax, fraction=0.04, pad=0.02)
    cb.set_ticks(niv[1:-1])
    cb.set_ticklabels([f"{v*100:.0f}" for v in niv[1:-1]])
    cb.set_label("η [%]")
    ax.set(xlabel="n [rot/min]", ylabel="T_ax [Nm]", xlim=(0, M["n_max"]), ylim=(0, M["M_max"] * 1.03),
           title=f"Harta de randament – un motor YM720, model PMSM dq (η_max = {ro(100*H['eta_max'], 2)} %)\n"
                 f"p = {Pm['pp']}, L_d = L_q = {ro(Pm['Ld']*1e6, 0)} µH, ψ = {ro(Pm['psi'], 3)} Wb, "
                 f"R_s = {ro(Pm['Rs']*1e3, 1)} mΩ, U_dc = {Pm['U_dc']} V, I ≤ {ro(Pm['I_max'], 0)} A")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.09), fontsize=7.8, ncol=1)
    virgula(ax)
    fig.tight_layout(rect=(0, 0.15, 1, 1))
    fig.savefig(d / "c3_harta_randament_pmsm.png", dpi=140)
    plt.close(fig)


def fig_constructie_pmsm(R, d):
    """Etapele de calcul ale hărții PMSM: i_d, curentul, tensiunea, pierderile Cu și Fe, diferența față de MCC."""
    H, Hm, M = R["harta_pmsm"], R["harta"], R["M"]
    with np.errstate(invalid="ignore"):
        deta = 100 * (H["eta"] - Hm["eta"])
    panouri = (("id", "1. i_d [A] din |v_dq| = V_m", H["id"], "Oranges_r", 1),
               ("I", "2. |i| = √(i_d² + i_q²) [A]", H["I"], "Blues", 1),
               ("U", "3. |v_dq| [V] (vârf pe fază)", H["U"], "Blues", 1),
               ("P_Cu", "4. P_Cu = 1,5·R_s·|i|² [kW]", H["P_Cu"], "Reds", 1e-3),
               ("P_Fe", "5. P_Fe = (K_H·Ω + K_F·Ω²)·(ψ_s/ψ_s,n)² [kW]", H["P_Fe"], "Purples", 1e-3),
               ("deta", "6. η_PMSM − η_MCC [puncte procentuale]", deta, "RdBu", 1))
    fig, axe = plt.subplots(2, 3, figsize=(13, 7.2), sharex=True, sharey=True)
    for ax, (cheie, titlu, Z, cm, sc) in zip(axe.flat, panouri):
        Zs = Z * sc
        if cheie == "deta":
            cs = ax.contourf(H["n"], H["T"], np.clip(Zs, -3, 3), levels=np.linspace(-3, 3, 13), cmap=cm)
            fig.colorbar(cs, ax=ax, fraction=0.05, pad=0.02, ticks=[-3, -2, -1, 0, 1, 2, 3])
        else:
            cs = ax.contourf(H["n"], H["T"], Zs, levels=14, cmap=cm)
            fig.colorbar(cs, ax=ax, fraction=0.05, pad=0.02)
        ax.plot(H["anv_n"], H["anv_T"], color=TEXT, lw=1.2)
        ax.set_title(titlu, fontsize=9.5)
        virgula(ax)
    for ax in axe[1]:
        ax.set_xlabel("n [rot/min]")
    for ax in axe[:, 0]:
        ax.set_ylabel("T_ax [Nm]")
    axe[0, 0].set(xlim=(0, M["n_max"]), ylim=(0, M["M_max"] * 1.03))
    fig.suptitle("Cum se construiește harta PMSM: pentru fiecare punct (n, T_ax) se află i_q din cuplu, i_d din limita "
                 "de tensiune, apoi pierderile și η = P2/(P2 + ΣP)", fontsize=10.5)
    fig.tight_layout()
    fig.savefig(d / "c3_harta_pmsm_constructie.png", dpi=130)
    plt.close(fig)


def fig_pierderi_pmsm(R, d):
    P = R["puncte_pmsm"]
    Pc = R["puncte"]
    fig, ax = plt.subplots(figsize=(9.2, 4.6))
    y = np.arange(len(P))[::-1] * 1.0
    h = 0.36
    for dy, sursa, chei, et in ((h / 2 + 0.02, P, ("P_Cu", "P_Fe", "P_fv"), "PMSM"),
                                (-h / 2 - 0.02, Pc, ("P_a", "P_Fe", "P_fv"), "MCC")):
        st = np.zeros(len(P))
        for q, (cheie, nume, cul) in enumerate(zip(chei, ("cupru", "fier", "mecanice"), CUL[:3])):
            v = np.array([p[cheie] for p in sursa]) / 1e3
            ax.barh(y + dy, v, left=st, height=h, color=cul, alpha=1.0 if et == "PMSM" else 0.45, edgecolor="white",
                    linewidth=1.2, label=f"{nume} ({et})")
            st += v
        for yy, p, s in zip(y + dy, sursa, st):
            ax.text(s + 0.15, yy, f"{et}: {ro(s, 2)} kW, η = {ro(100*p['eta'], 1)} %", va="center", fontsize=7.4,
                    color=TEXT)
    ax.set_yticks(y, [p["nume"] for p in P], fontsize=8)
    ax.set(xlabel="pierderi pe motor [kW]", xlim=(0, 35),
           title="Pierderile în punctele caracteristice: model PMSM dq (sus) față de modelul MCC echivalent (jos)")
    ax.legend(fontsize=7, loc="lower right", ncol=2)
    ax.grid(alpha=0.25, lw=0.6, axis="x")
    ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda x, _: f"{x:g}".replace(".", ",")))
    fig.tight_layout()
    fig.savefig(d / "c3_pierderi_pmsm.png", dpi=140)
    plt.close(fig)


def fig_pierderi(R, d):
    P = R["puncte"]
    fig, ax = plt.subplots(figsize=(8.6, 3.6))
    y = np.arange(len(P))[::-1]
    st = np.zeros(len(P))
    for cheie, nume, cul in (("P_a", "P_a = R_a·I² (înfășurări)", CUL[0]), ("P_Fe", "P_Fe = K_H·Ω + K_F·Ω² (fier)", CUL[1]),
                             ("P_fv", "P_fv = T_m0·Ω + F_m·Ω² (mecanice)", CUL[2])):
        v = np.array([p[cheie] for p in P]) / 1e3
        ax.barh(y, v, left=st, height=0.55, color=cul, edgecolor="white", linewidth=2, label=nume)
        st += v
    for yy, p, s in zip(y, P, st):
        ax.text(s + 0.15, yy, f"{ro(s, 2)} kW (η = {ro(100*p['eta'], 1)} %)", va="center", fontsize=8, color=TEXT)
    ax.set_yticks(y, [p["nume"] for p in P], fontsize=8)
    ax.set(xlabel="pierderi pe motor [kW]", xlim=(0, st.max() * 1.45),
           title="Pierderile în punctele caracteristice (diagrama de puteri, C3)")
    ax.legend(fontsize=7.5, loc="lower right")
    ax.grid(alpha=0.25, lw=0.6, axis="x")
    ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda x, _: f"{x:g}".replace(".", ",")))
    fig.tight_layout()
    fig.savefig(d / "c3_pierderi_puncte.png", dpi=140)
    plt.close(fig)


def fig_caracteristici(R, d):
    K, M = R["K"], R["M"]
    fig, ax = plt.subplots(figsize=(7.6, 4.6))
    ramp = ["#0d366b", "#1c5cab", "#3987e5", "#86b6ef"]
    for q, u in enumerate(K["U_rel"]):
        ax.plot(K["T"], K["n_U"][q], color=ramp[q], label=f"U = {ro(u, 2)}·U_n, Φ = Φ_n")
        ax.annotate(f"{ro(u, 2)}·U_n", (K["T"][-1], K["n_U"][q][-1]), textcoords="offset points", xytext=(4, -3),
                    fontsize=7.5, color=TEXT2)
    stiluri = ["--", "-.", ":"]
    for q, p in enumerate(K["phi_rel"]):
        ax.plot(K["T"], K["n_phi"][q], color=CUL[1], ls=stiluri[q], lw=1.6, label=f"U = U_n, Φ = {ro(p, 2)}·Φ_n")
    ax.plot(K["anv_T"], K["anv_n"], color=TEXT, lw=1.4, label="limita din catalog")
    ax.axhline(M["n_max"], color=TEXT2, lw=0.8, ls=":")
    ax.set(xlabel="T_ax [Nm]", ylabel="n [rot/min]", xlim=(0, M["M_max"] * 1.12), ylim=(0, M["n_max"] * 1.35),
           title="Caracteristici mecanice n = f(T_ax): reglare prin tensiune și slăbire de câmp")
    ax.legend(fontsize=7.5, loc="upper right", ncol=2)
    grila(ax)
    fig.tight_layout()
    fig.savefig(d / "c3_caracteristici_mecanice.png", dpi=140)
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
    Z, C, M = R["Z"], R["C"], R["M"]
    A = Z["A"]
    panouri([("I [A]", [(A["t"] * 1e3, A["I"], "I", CUL[0], "-")]),
             ("n [rot/min]", [(A["t"] * 1e3, A["W"] * RPM, "n", CUL[0], "-")])],
            f"A – pornire în gol la U_p = {ro(M['U_p'], 1)} V, apoi treaptă de sarcină (vârf I = {ro(A['I_varf'], 0)} A)",
            "sim_A_pornire_gol.png",
            d, xlabel="t [ms]")
    B = Z["B"]
    panouri([("v [km/h]", [(B["t"], B["v"] * 3.6, "v", CUL[0], "-")]),
             ("I [A]", [(B["t"], B["I"], "I", CUL[0], "-")]),
             ("U [V]", [(B["t"], B["U"], "U", CUL[0], "-")]),
             ("T_ax [Nm]", [(B["t"], B["T_ax"], "T_ax", CUL[0], "-")]),
             ("Φ/Φ_n", [(B["t"], B["phi"], "Φ", CUL[0], "-")])],
            f"B – accelerare cu regulator de curent: 0–100 km/h în {ro(B['t_100'], 2)} s, v_max în {ro(B['t_vmax'], 1)} s",
            "sim_B_accelerare.png", d)
    D = Z["D"]
    panouri([("U [V]", [(D["t"], D["U"], "U", CUL[0], "-")]),
             ("I [A]", [(D["t"], D["I"], "I", CUL[0], "-")]),
             ("n [rot/min]", [(D["t"], D["W"] * RPM, "n", CUL[0], "-")])],
            "D – rampă de tensiune cu sarcina vehiculului (scenariul refăcut în Simulink)", "sim_D_rampa.png", d)
    panouri([("v [km/h]", [(C["t"], C["v_ref"] * 3.6, "referință", TEXT2, "--"), (C["t"], C["v"] * 3.6, "vehicul", CUL[0], "-")]),
             ("P [kW]", [(C["t"], C["P_ax"] / 1e3, "P la axul celor 3 motoare", CUL[0], "-"),
                         (C["t"], C["P_bat"] / 1e3, "P la bornele bateriei", CUL[1], "-"),
                         (C["t"], C["P_fm"] / 1e3, "P în frânele mecanice", CUL[2], "-")]),
             ("I_bat [A]", [(C["t"], C["I_bat"], "I_bat", CUL[0], "-")]),
             ("U_bat [V]", [(C["t"], C["U_bat"], "U_bat", CUL[0], "-")])],
            "C – simulare pe ansamblu: ciclul P3 scurtat (accelerare, palier 50 km/h, frânare recuperativă)",
            "sim_C_ansamblu.png", d)


def fig_schema(R, d):
    S, M, T = R["S"], R["M"], R["T"]
    B = S["B"]
    fig, ax = plt.subplots(figsize=(12, 6.0))
    ax.set_xlim(0, 120)
    ax.set_ylim(0, 60)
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

    y0, h0 = 26, 10
    bloc(2, y0, 15, h0, f"Baterie Li-ion\n{B['Ns']}s{B['Np']}p Molicel P50B\n{ro(B['U_min'], 0)}–{ro(B['U_max'], 0)} V, "
                        f"{ro(B['W_real_kWh'], 0)} kWh")
    bloc(23, y0, 16, h0, "Convertor DC-DC\nbidirecțional\n(ridicător / coborâtor)")
    bloc(45, y0, 14, h0, "3 × invertor SiC\n(chopper în 4 cadrane\nla echivalentul MCC)")
    bloc(65, y0, 15, h0, f"{T['N']} × mașină YM720\nPMSM, model MCC\n{ro(M['P_n']/1e3, 0)} kW / {ro(M['P_max']/1e3, 0)} kW")
    bloc(86, y0, 12, h0, f"{T['N']} × reductor\n1/i_rd = {ro(T['k_rd'], 2)}")
    bloc(104, y0, 13, h0, f"Roți (1 față +\n2 spate)\nvehicul {ro(S['V']['M'], 0)} kg")
    for x1, x2 in ((17, 23), (39, 45), (59, 65), (80, 86), (98, 104)):
        traseu([(x1 + 0.5, y0 + 6.5), (x2 - 0.5, y0 + 6.5)])
    for x1, x2 in ((17, 23), (39, 45), (59, 65)):
        traseu([(x2 - 0.5, y0 + 3.0), (x1 + 0.5, y0 + 3.0)], cul=CUL[2], ls="--")
    ax.text(42.6, y0 + 10.6, f"U_conv = {ro(T['U_conv'], 0)} V", ha="left", fontsize=7.5, color=TEXT2)
    # regulatoare și referințe
    bloc(23, 46, 16, 7, "Regulator U_conv\n(PI tensiune → PI curent)", cul=reg, tc="white", fs=8)
    bloc(50, 46, 26, 7, "Regulator de viteză (PI) → T_ref\nlimitat: M_max, P_max/Ω, aderență", cul=reg, tc="white", fs=8)
    bloc(100, 46, 17, 7, "Ciclu de viteză\n(P3: 0 → 50 → 0 km/h)", cul="#e3f4ec", fs=8)
    bloc(45, 8, 35, 7, "Regulator I_mot (PI, f_c = 500 Hz)\nI_ref = (T_ref + T_f0 + F_v·Ω) / (kΦ)", cul=reg, tc="white", fs=8)
    bloc(2, 8, 15, 7, "Regulator I_bat\n(încărcare CC-CV)", cul=reg, tc="white", fs=8)
    bloc(23, 8, 16, 7, "Încărcător AC-DC\n(PFC + coborâtor)", fs=8)
    traseu([(31, 45.6), (31, y0 + h0 + 0.5)])                              # U_conv → DC-DC
    traseu([(42, y0 + 6.5), (42, 49.5), (39.5, 49.5)], cul=gri, ls=":")     # măsura U_conv
    traseu([(99.6, 49.5), (76.5, 49.5)])                                   # ciclu → regulator viteză
    traseu([(110.5, y0 + h0 + 0.5), (110.5, 42), (70, 42), (70, 45.6)], cul=gri, ls=":")   # măsura vitezei
    traseu([(62, 45.6), (62, 15.5)])                                       # T_ref → regulator I_mot
    traseu([(52, 15.5), (52, y0 - 0.5)])                                   # comenzi invertor
    traseu([(75, y0 - 0.5), (75, 15.5)], cul=gri, ls=":")                 # măsura I_mot
    traseu([(17.5, 11.5), (22.5, 11.5)])                                   # I_bat → încărcător
    traseu([(31, 15.5), (31, 20), (13, 20), (13, y0 - 0.5)])               # încărcător → baterie
    traseu([(6, y0 - 0.5), (6, 15.5)], cul=gri, ls=":")                   # măsura I_bat
    traseu([(31, 2.5), (31, 7.5)])
    ax.text(33, 3.2, "priză AC 3 × 400 V", fontsize=7.5, color=TEXT2)
    # legendă
    lx, ly = 86, 6
    for q, (cul, ls, txt) in enumerate((("#3d3d3a", "-", "flux de putere la tracțiune / comenzi"),
                                        (CUL[2], "--", "frânare recuperativă (invertor + DC-DC coborâtor)"),
                                        (gri, ":", "mărimi măsurate: tensiune, curent, viteză"))):
        ax.plot([lx, lx + 5], [ly + 12 - 4 * q] * 2, color=cul, ls=ls, lw=1.4)
        ax.text(lx + 6, ly + 12 - 4 * q, txt, va="center", fontsize=7.5, color=TEXT)
    ax.text(60, 58, "Schema bloc a sistemului de propulsie (după suportul P4, slide 4)", ha="center", fontsize=11,
            color=TEXT)
    fig.tight_layout()
    fig.savefig(d / "p4_schema_bloc.png", dpi=140)
    plt.close(fig)


def figuri(R, d):
    d.mkdir(exist_ok=True)
    stil()
    fig_harta(R, d)
    fig_harta_pmsm(R, d)
    fig_constructie_pmsm(R, d)
    fig_pierderi_pmsm(R, d)
    fig_pierderi(R, d)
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


def tabele(R, nr_comp=None):
    S, M, T, P, H, Z, C, Hc = R["S"], R["M"], R["T"], R["puncte"], R["harta"], R["Z"], R["C"], R["H"]
    ip, mot, B = S["ip"], S["mot"], S["B"]
    N = T["N"]
    sim = ip["simulare"]
    tb = {}
    tb["tema"] = "\n".join([
        "| Mărime | Pe motor (catalog) | Total (3 motoare) | Cerut pe motor | Cum s-a obținut |",
        "|---|---|---|---|---|",
        f"| P_n | {ro(M['P_n']/1e3, 0)} kW | {ro(N*M['P_n']/1e3, 0)} kW | {ro(T['Pm_n_nec']/1e3, 1)} kW la v_max | catalog YASA (continuu); cerut: P_n din P2 / 3 |",
        f"| U_n | {ro(M['U_n'], 0)} V | – | – | tensiunea circuitului intermediar, reglată de DC-DC |",
        f"| I_n | {ro(M['I_n'], 1)} A | {ro(N*M['I_n'], 1)} A | {ro(T['Im_n_nec'], 1)} A la v_max | echivalent MCC: P_n/(η_n·U_n), η_n = {ro(M['eta_n'], 3)} |",
        f"| n | {ro(M['n_n'], 0)} rot/min (n_max {ro(M['n_max'], 0)}) | – | {ro(T['n_m_vmax'], 0)} rot/min la v_max | n_n = P_n/M_n |",
        f"| M_n | {ro(M['M_n'], 0)} Nm | {ro(N*M['M_n'], 0)} Nm | {ro(T['Mm_n_nec'], 1)} Nm la v_max | catalog (continuu) |",
        f"| P_max | {ro(M['P_max']/1e3, 0)} kW | {ro(N*M['P_max']/1e3, 0)} kW | {ro(T['Pm_max_nec']/1e3, 1)} kW la {ro(T['nm_max_nec'], 0)} rot/min | catalog (vârf {mot['durata_varf_s']} s); cerut: P_max din P2 / 3 |",
        f"| I_max | {ro(M['I_max'], 1)} A | {ro(N*M['I_max'], 1)} A | {ro(T['Im_max_nec'], 1)} A | echivalent MCC la M_max și n_b = {ro(M['n_b'], 0)} rot/min |",
        f"| M_max | {ro(M['M_max'], 0)} Nm | {ro(N*M['M_max'], 0)} Nm | {ro(T['Mm_max_nec'], 1)} Nm (egal); față {ro(T['M_nec_fata'], 0)} Nm | catalog (vârf); cerut pe punți: § 2 |",
        f"| Reductor i_rd | {ro(T['i_rd'], 4)} (1:{ro(T['k_rd'], 2)}) | – | – | ales: n la v_max = {ro(T['n_m_vmax'], 0)} rot/min, rezervă {ro(100*(1-T['n_m_vmax']/M['n_max']), 1)} % față de n_max |",
        f"| Baterie W_bat | necesar {ro(T['W_bat_nec']/3.6e6, 2)} kWh | instalat {ro(T['W_bat_inst']/3.6e6, 2)} kWh | – | P3 + celula Molicel P50B, {B['Ns']}s{B['Np']}p |",
    ])
    tb["vehicul"] = "\n".join([
        "| Regim | P_r | n_r | M_r | Observații |",
        "|---|---|---|---|---|",
        f"| nominal (rulare cu v_max) | {ro(T['P_rn']/1e3, 1)} kW | {ro(T['n_rn'], 0)} rot/min | {ro(T['M_rn'], 1)} Nm | v_max = {ro(S['R2']['vmax']*3.6, 1)} km/h; P = M·Ω |",
        f"| maxim | {ro(T['P_rmax']/1e3, 1)} kW (la 100 km/h, {ro(T['n_r_Va'], 0)} rot/min) | {ro(T['n_rmax'], 0)} rot/min (turația maximă, la v_max) | {ro(T['M_rmax'], 1)} Nm (limita de aderență) | P_rmax și M_rmax la accelerarea 0–100 km/h; n_rmax este alt punct |",
    ])
    tb["confirmari"] = "\n".join([
        "| Confirmare | Condiție | Valori | Rezultat |",
        "|---|---|---|---|",
        f"| MCC – putere maximă | N·P_max ≥ P_max necesar | {ro(N*M['P_max']/1e3, 0)} ≥ {ro(T['P_nec_max']/1e3, 1)} kW | {da(T['ok_P_max'])} |",
        f"| MCC – putere nominală | N·P_n ≥ P_n necesar | {ro(N*M['P_n']/1e3, 0)} ≥ {ro(T['P_nec_n']/1e3, 1)} kW | {da(T['ok_P_n'])} |",
        f"| MCC – cuplu puntea față | M_max ≥ f_față·M_nec | {ro(M['M_max'], 0)} ≥ {ro(T['M_nec_fata'], 1)} Nm (f_față = {ro(T['f_fata'], 3)}) | {da(T['ok_M_fata'])} |",
        f"| MCC – cuplu puntea spate | M_max ≥ (1 − f_față)·M_nec/2 | {ro(M['M_max'], 0)} ≥ {ro(T['M_nec_spate'], 1)} Nm | {da(T['ok_M_spate'])} |",
        f"| MCC – tensiune | U_dc,min ≤ U_conv ≤ U_dc,max | {mot['U_dc_min_V']} ≤ {ro(T['U_conv'], 0)} ≤ {mot['U_dc_max_V']} V | {da(T['ok_U'])} (fără rezervă, vezi etapa 4) |",
        f"| Reductor – turație | n_max ≥ n la v_max | {ro(M['n_max'], 0)} ≥ {ro(T['n_m_vmax'], 0)} rot/min | {da(T['ok_n_max'])} |",
        f"| Reductor – cuplu la roți | N·M_max·k_rd·η_rd ≥ M_rmax | {ro(T['M_roti_disp'], 0)} ≥ {ro(T['M_rmax'], 0)} Nm | {da(T['ok_M_roti'])} |",
        f"| Frânare recuperativă (a = {ro(T['a_fr'], 2)} m/s², P3) | F recuperabilă ≥ F necesară | {ro(T['F_rec_max']/1e3, 2)} kN (față {ro(T['F_fata_fr']/1e3, 2)}, spate {ro(T['F_spate_fr']/1e3, 2)}) față de {ro(T['F_fr_nec']/1e3, 2)} kN | {da(T['ok_frana'])}: {ro(100*T['cota_rec'], 1)} % electric, restul frâna mecanică |",
        f"| Baterie – energie | W instalat ≥ W necesar | {ro(T['W_bat_inst']/3.6e6, 2)} ≥ {ro(T['W_bat_nec']/3.6e6, 2)} kWh | {da(T['ok_W_bat'])} |",
        f"| Baterie – curent celulă | I_celulă(P_max, U_min) ≤ {S['cel']['I_max_cont']} A | {ro(B['I_celula'], 1)} A | {da(T['ok_I_cel'])} |",
        f"| Baterie – putere | {S['cel']['I_max_cont']} A·N_p·U_min·η ≥ P_max | {ro(T['P_mec_disp']/1e3, 0)} ≥ {ro(T['P_nec_max']/1e3, 1)} kW | {da(T['ok_P_bat'])} (U_min = tensiunea la borne) |",
    ])
    tb["parametri"] = "\n".join([
        "| Parametru | Valoare | Relația |",
        "|---|---|---|",
        f"| P1_n, pierderi la n_n | {ro(M['P1_n']/1e3, 2)} kW; {ro(M['SP_n']/1e3, 3)} kW | P1_n = P_n/η_n |",
        f"| R_a | {ro(M['R_a'], 5)} Ω | R_a = {ro(ip['cota_Cu'], 2)}·ΣP_n / I_n² |",
        f"| k = k_E = k_M | {ro(M['k'], 5)} V·s/rad = Nm/A | k = (U_n − R_a·I_n − ΔU_p)/Ω_n |",
        f"| K_H, K_F | {ro(M['K_H'], 4)} Nm; {sci(M['K_F'])} Nm·s/rad | P_Fe = K_H·Ω + K_F·Ω², P_Fe(n_n) = {ro(M['P_Fe_n']/1e3, 3)} kW, P_Fe(n_max) = {ro(ip['raport_Fe_max'], 1)}·P_Fe(n_n) |",
        f"| T_m0, F_m | {ro(M['T_m0'], 4)} Nm; {sci(M['F_m'])} Nm·s/rad | P_fv = T_m0·Ω + F_m·Ω², P_fv(n_max) = {ro(ip['raport_mec_max'], 1)}·P_fv(n_n) |",
        f"| T_f0, F_v | {ro(M['T_f0'], 4)} Nm; {sci(M['F_v'])} Nm·s/rad | T_f0 = K_H + T_m0, F_v = K_F + F_m |",
        f"| Verificare T_ax(n_n) | {ro(M['T_ax_n_verif'], 3)} Nm | k·I_n − T_f0 − F_v·Ω_n = M_n |",
        f"| Viteza de bază n_b | {ro(M['n_b'], 0)} rot/min | U_n = k·Ω_b + R_a·I_max |",
        f"| Pornire directă la U_n | I_p = {ro(M['I_p_Un'], 0)} A, M_p = {ro(M['M_p_Un'], 0)} Nm | I_p = (U_n − ΔU_p)/R_a – inadmisibil |",
        f"| Tensiunea de pornire U_p | {ro(M['U_p'], 2)} V | U_p = R_a·I_max + ΔU_p |",
        f"| L_a, τ_a | {ro(M['L_a']*1e6, 0)} µH; {ro(M['tau_a']*1e3, 2)} ms | L_a = τ_a·R_a |",
        f"| J_rotor | {ro(M['J_rotor'], 3)} kg·m² | – |",
    ])
    rows = ["| # | Punct de funcționare | n [rot/min] | T_ax [Nm] | Φ/Φ_n | U [V] | I [A] | P1 [kW] | P_a [kW] | P_Fe [kW] | "
            "P_fv [kW] | P2 [kW] | η [%] |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for q, p in enumerate(P):
        rows.append(f"| {q+1} | {p['nume']} | {ro(p['n'], 0)} | {ro(p['T'], 1)} | {ro(p['phi'], 3)} | {ro(p['U'], 1)} | "
                    f"{ro(p['I'], 1)} | {ro(p['P1']/1e3, 2)} | {ro(p['P_a']/1e3, 3)} | {ro(p['P_Fe']/1e3, 3)} | "
                    f"{ro(p['P_fv']/1e3, 3)} | {ro(p['P2']/1e3, 2)} | {ro(100*p['eta'], 2)} |")
    tb["puncte"] = "\n".join(rows)
    # ---- harta PMSM: parametrii cu proveniența lor, punctele caracteristice și rezumatul
    Pm, Hp, Pp = R["P_pmsm"], R["harta_pmsm"], R["puncte_pmsm"]
    ip = S["ip"]
    tb["pmsm_parametri"] = "\n".join([
        "| Mărime | Valoare | Proveniență | Cum se obține |",
        "|---|---|---|---|",
        f"| P_n, M_n | {ro(M['P_n']/1e3, 0)} kW, {ro(M['M_n'], 0)} Nm | catalog YM720 | `date/motor_ales.json` |",
        f"| P_max, M_max, n_max | {ro(M['P_max']/1e3, 0)} kW, {ro(M['M_max'], 0)} Nm, {ro(M['n_max'], 0)} rot/min | catalog YM720 | "
        "anvelopa T_ax ≤ min(M_max, P_max/Ω) |",
        f"| U_dc | {ro(Pm['U_dc'], 0)} V | proiect (etapa 4) | magistrala DC a invertoarelor |",
        f"| p (perechi de poli) | {Pm['pp']} | **ipoteză** | YASA nu publică; ω_e = p·Ω |",
        f"| L_d = L_q | {ro(Pm['Ld']*1e6, 0)} µH | **ipoteză** | magneți de suprafață, fără cuplu de reluctanță |",
        f"| ψ (fluxul magneților) | {ro(Pm['psi'], 3)} Wb | **ipoteză** | aleasă pentru M_max = 700 Nm la ≈ 667 A și n_max atins cu U_dc |",
        f"| k_V (rezerva de tensiune) | {ro(Pm['kV'], 2)} | **ipoteză** | aceeași ca în comanda vectorială din Simulink |",
        f"| η_n, cotele de pierderi la n_n | {ro(100*M['eta_n'], 0)} %; Cu {ro(100*ip['cota_Cu'], 0)} / Fe {ro(100*ip['cota_Fe'], 0)} / "
        f"mec. {ro(100*(1-ip['cota_Cu']-ip['cota_Fe']), 0)} % | **ipoteze din literatură** (§ 4) | aceleași ca la modelul MCC |",
        f"| K_t | {ro(Pm['Kt'], 3)} Nm/A | calculat | K_t = 1,5·p·ψ |",
        f"| V_m | {ro(Pm['V_m'], 1)} V | calculat | V_m = k_V·U_dc/√3 (vârf pe fază, modulație cu injecție min-max) |",
        f"| R_s | {ro(Pm['Rs']*1e3, 2)} mΩ | calculat | 1,5·R_s·(M_n/K_t)² = cota_Cu·ΣP_n, ΣP_n = P_n(1/η_n − 1) = {ro(M['SP_n']/1e3, 2)} kW |",
        f"| K_H, K_F | {ro(M['K_H'], 4)} Nm; {sci(M['K_F'])} Nm·s/rad | calculat (§ 4) | P_Fe(n_n) = cota_Fe·ΣP_n, "
        f"P_Fe(n_max) = {ro(ip['raport_Fe_max'], 1)}·P_Fe(n_n), la flux nominal |",
        f"| T_m0, F_m | {ro(M['T_m0'], 4)} Nm; {sci(M['F_m'])} Nm·s/rad | calculat (§ 4) | P_fv(n_n) = cota_mec·ΣP_n, "
        f"P_fv(n_max) = {ro(ip['raport_mec_max'], 1)}·P_fv(n_n) |",
        f"| ψ_s,n | {ro(Pm['psi_s_n']*1e3, 2)} mWb | calculat | fluxul statoric în punctul nominal (i_d = 0), referința pierderilor în fier |",
        f"| I_max | {ro(Pm['I_max'], 1)} A (vârf) | calculat | (M_max + T_m0 + F_m·Ω_colț)/K_t; comanda din Simulink limitează "
        f"la M_max/K_t = {ro(Pm['I_FOC'], 1)} A |",
    ])
    rows = ["| # | Punct de funcționare | n [rot/min] | T_ax [Nm] | i_d [A] | i_q [A] | \\|i\\| [A] | \\|v\\| [V] | P_Cu [kW] | "
            "P_Fe [kW] | P_fv [kW] | η PMSM [%] | η MCC [%] |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for q, p in enumerate(Pp):
        rows.append(f"| {q+1} | {p['nume']} | {ro(p['n'], 0)} | {ro(p['T'], 1)} | {ro(p['id'], 1)} | {ro(p['iq'], 1)} | "
                    f"{ro(p['I'], 1)} | {ro(p['U'], 1)} | {ro(p['P_Cu']/1e3, 3)} | {ro(p['P_Fe']/1e3, 3)} | "
                    f"{ro(p['P_fv']/1e3, 3)} | {ro(100*p['eta'], 2)} | {ro(100*p['eta_mcc'], 2)} |")
    tb["pmsm_puncte"] = "\n".join(rows)
    p3, p4 = Pp[2], Pp[3]
    # comparația cu harta MCC pe aceeași grilă: sub viteza de bază (i_d = 0) și în zona de slăbire (i_d < 0)
    with np.errstate(invalid="ignore"):
        dEta = 100 * (Hp["eta"] - H["eta"])
    sub_b = (Hp["id"] == 0) & np.isfinite(dEta)
    slab = (Hp["id"] < 0) & np.isfinite(dEta)
    d_sub_min, d_sub_max = float(np.min(dEta[sub_b])), float(np.max(dEta[sub_b]))
    cota_mai_slab = float(np.mean(dEta[slab] < 0))
    d_slab_min = float(np.min(dEta[slab]))
    col = dEta[:, -1]
    neg = np.where(np.isfinite(col) & (col < 0))[0]
    T_echiv = float(Hp["T"][neg[-1] + 1]) if len(neg) else 0.0     # la n_max: peste acest cuplu PMSM-ul este mai bun
    L3 = mp.scalar(mp.punct_pmsm(M, Pm, M["W_max"], p3["T"]))
    tb["pmsm_harta"] = (
        f"Randamentul maxim al hărții PMSM este **η_max = {ro(100*Hp['eta_max'], 2)} %** la n = {ro(Hp['n_eta_max'], 0)} rot/min, "
        f"T_ax = {ro(Hp['T_eta_max'], 0)} Nm; zona cu η ≥ 95 % ocupă {ro(100*Hp['cota_95'], 1)} % din domeniu "
        f"(modelul MCC: {ro(100*H['cota_95'], 1)} %). În anvelopa din catalog viteza de bază scade de la {ro(Hp['n_baza_T0'], 0)} rot/min "
        f"în gol la {ro(Hp['n_baza_Tmax'], 0)} rot/min la cuplu mare (căderea de tensiune ω_e·L_q·i_q crește cu cuplul); la M_max "
        f"limita de tensiune nu este atinsă înainte de viteza de colț, deci nu există slăbire de câmp la cuplul maxim. Toată anvelopa "
        f"din catalog este realizabilă cu U_dc = {ro(Pm['U_dc'], 0)} V și |i| ≤ {ro(Pm['I_max'], 0)} A (curentul maxim pe hartă: "
        f"{ro(Hp['I_max_harta'], 1)} A; i_d minim: {ro(Hp['id_min'], 0)} A).\n\n"
        f"**De unde vin diferențele față de harta MCC.** Cele două hărți coincid numai în punctul nominal "
        f"({ro(100*Pp[0]['eta'], 2)} % față de {ro(100*Pp[0]['eta_mcc'], 2)} %), unde au fost calibrate. Două efecte le despart:\n\n"
        f"1. *Pierderile în fier urmează fluxul statoric* ψ_s, nu fluxul nominal. Referința ψ_s,n = {ro(Pm['psi_s_n']*1e3, 1)} mWb "
        f"include reacția indusului la sarcina nominală (L_q·i_q,n). La sarcină mică ψ_s ≈ ψ = {ro(Pm['psi']*1e3, 0)} mWb, deci "
        f"P_Fe este cu ≈ {ro(100*(1-(Pm['psi']/Pm['psi_s_n'])**2), 0)} % mai mic (100 km/h: {ro(Pp[4]['P_Fe']/1e3, 2)} kW față de "
        f"{ro(R['puncte'][4]['P_Fe']/1e3, 2)} kW) și PMSM-ul are cu 1,2–1,5 puncte mai mult la 50 și 100 km/h "
        f"({ro(100*Pp[5]['eta'], 1)} față de {ro(100*Pp[5]['eta_mcc'], 1)} %, {ro(100*Pp[4]['eta'], 1)} față de "
        f"{ro(100*Pp[4]['eta_mcc'], 1)} %). La M_max fluxul statoric crește ({ro(Pp[1]['P_Fe']/1e3, 2)} kW față de "
        f"{ro(R['puncte'][1]['P_Fe']/1e3, 2)} kW) și PMSM-ul are cu {ro(100*(Pp[1]['eta_mcc']-Pp[1]['eta']), 1)} puncte mai puțin. "
        f"Pe toată zona de sub viteza de bază diferența este între {ro(d_sub_min, 1)} și +{ro(d_sub_max, 1)} puncte. **Acest efect, nu "
        f"slăbirea de câmp, schimbă consumul vehiculului** (ciclurile urbane și 50 km/h sunt sub viteza de bază).\n"
        f"2. *Slăbirea de câmp* (peste viteza de bază). La putere mare fluxul statoric scade (la n_max și P_max ψ_s ≈ "
        f"{ro(100*L3['psi_s']/Pm['psi_s_n'], 0)} % din cel nominal), deci pierderile în fier scad la {ro(p3['P_Fe']/1e3, 2)} kW "
        f"(MCC: {ro(R['puncte'][2]['P_Fe']/1e3, 2)} kW) și PMSM-ul are {ro(100*p3['eta'], 1)} % față de {ro(100*p3['eta_mcc'], 1)} %. "
        f"Curentul i_d < 0 produce însă pierderi în cupru fără cuplu: la v_max (punctul 4) {ro(p4['P_Cu']/1e3, 2)} kW din "
        f"{ro((p4['P_Cu']+p4['P_Fe']+p4['P_fv'])/1e3, 2)} kW sunt în cupru (i_d = {ro(p4['id'], 0)} A), dar randamentul rămâne practic "
        f"același ({ro(100*p4['eta'], 2)} % față de {ro(100*p4['eta_mcc'], 2)} %), pentru că modelul MCC are în schimb pierderi în fier "
        f"la flux nominal ({ro(R['puncte'][3]['P_Fe']/1e3, 2)} kW). Pierderile doar se mută din fier în cupru (deci din tolă în "
        f"înfășurare, ceea ce contează pentru încălzire). PMSM-ul este mai slab numai într-o fâșie îngustă la cuplu mic și turație "
        f"mare: {ro(100*cota_mai_slab, 0)} % din zona de slăbire, cu cel mult {ro(-d_slab_min, 1)} puncte; la n_max el devine mai bun "
        f"de la ≈ {ro(T_echiv, 0)} Nm în sus.")
    p3, p4, p5, p6 = P[2], P[3], P[4], P[5]
    pal = {x["N_activ"]: x for x in C["palier"]}
    tb["puncte_text"] = (
        f"În punctul 3 (P_max la n_max) curentul echivalent este {ro(p3['I'], 1)} A, cu {ro(100*(p3['I']/M['I_max']-1), 1)} % peste "
        f"I_max = {ro(M['I_max'], 1)} A din temă (I_max este calculat la M_max și n_b); la v_max (punctul 4) sunt necesari doar "
        f"{ro(p4['I'], 0)} A.\n\n"
        f"La sarcină mică (rulare cu 50 sau 100 km/h, {ro(p6['T'], 1)}–{ro(p5['T'], 1)} Nm pe motor) pierderile în fier și mecanice "
        f"(care nu depind de cuplu) domină, iar randamentul scade la {ro(100*p6['eta'], 1)}–{ro(100*p5['eta'], 1)} %: cu 3 motoare de "
        f"{ro(M['P_n']/1e3, 0)} kW pentru {ro(S['R3']['P1p']/1e3, 1)} kW la roți la 50 km/h, acționarea este supradimensionată la viteză "
        f"constantă. Cu motoarele nefolosite decuplate mecanic randamentul motorului la 50 km/h crește la "
        f"{ro(100*pal[2]['eta_motor'], 1)} % (2 motoare, puntea față decuplată) sau {ro(100*pal[1]['eta_motor'], 1)} % (1 motor) – § 10.")
    tb["harta"] = (f"Randamentul maxim al modelului este **η_max = {ro(100*H['eta_max'], 2)} %** la n = {ro(H['n_eta_max'], 0)} rot/min, "
                   f"T_ax = {ro(H['T_eta_max'], 0)} Nm; zona cu η ≥ 95 % ocupă {ro(100*H['cota_95'], 1)} % din domeniul de "
                   f"funcționare (grilă 120 × 120). Maximul se află în punctul nominal deoarece acolo s-a impus η_n = "
                   f"{ro(100*M['eta_n'], 0)} % (valoarea de vârf a randamentului YASA), cu pierderile în cupru egale cu celelalte – "
                   f"poziția și valoarea maximului sunt deci o consecință a ipotezelor, nu un rezultat independent.")
    tb["incalzire"] = "\n".join([
        f"Un motor: m = {ro(M['masa'], 0)} kg, c = {ro(M['c'], 0)} J/(kg·K) → m·c = {ro(Hc['mc'], 0)} J/K; calcul adiabatic (fără răcire), "
        "cu temperatura considerată uniformă în toată masa motorului.",
        "",
        "| Regim | Pierderi | Durată | Q | ΔT fără răcire |",
        "|---|---|---|---|---|",
        f"| Accelerare 0–100 km/h (simularea B) | {ro(Hc['acc']['P_med']/1e3, 2)} kW (medie) | {ro(Hc['acc']['durata'], 2)} s | "
        f"{ro(Hc['acc']['Q']/1e3, 1)} kJ | {ro(Hc['acc']['dT'], 2)} K |",
        f"| Cuplu maxim la {ro(Hc['varf']['n'], 0)} rot/min (vârf din catalog) | {ro(Hc['varf']['SP']/1e3, 2)} kW (η = {ro(100*Hc['varf']['eta'], 1)} %) | "
        f"{Hc['varf']['durata']} s | {ro(Hc['varf']['Q']/1e3, 0)} kJ | {ro(Hc['varf']['dT'], 1)} K (medie pe motor) |",
        f"| Rulare cu v_max ({ro(Hc['vmax']['n'], 0)} rot/min, {ro(Hc['vmax']['T'], 1)} Nm) | {ro(Hc['vmax']['SP']/1e3, 2)} kW (η = {ro(100*Hc['vmax']['eta'], 1)} %) | "
        f"1 min | {ro(Hc['vmax']['SP']*60/1e3, 0)} kJ | {ro(Hc['vmax']['dT_min'], 1)} K/min |",
        f"| Ciclul P3, palier 50 km/h ({ro(Hc['p3']['n'], 0)} rot/min, {ro(Hc['p3']['T'], 1)} Nm) | {ro(Hc['p3']['SP'], 0)} W (η = {ro(100*Hc['p3']['eta'], 1)} %) | "
        f"{ro(S['R3']['t12']/3600, 2)} h | {ro(Hc['p3']['Q']/1e6, 1)} MJ | – (regim permanent: răcirea evacuează {ro(Hc['p3']['SP'], 0)} W) |",
        "",
        f"Media pe motor nu arată încălzirea locală: la vârful de {Hc['varf']['durata']} s pierderile în cupru "
        f"({ro(M['R_a']*M['I_max']**2/1e3, 1)} kW) încălzesc în primul rând înfășurarea, care are doar o parte din masa motorului, deci "
        "temperatura ei crește de mai multe ori mai mult decât media; de aceea vârful de 30 s este limitat de răcirea cu ulei și de "
        f"temperatura inițială. La v_max modelul dă {ro(Hc['vmax']['SP']/1e3, 1)} kW pierderi pe motor, mai mult decât la punctul nominal "
        f"({ro(M['SP_n']/1e3, 1)} kW). Harta PMSM (§ 6.2) dă practic același total la v_max "
        f"({ro((R['puncte_pmsm'][3]['P_Cu']+R['puncte_pmsm'][3]['P_Fe']+R['puncte_pmsm'][3]['P_fv'])/1e3, 1)} kW), dar jumătate din el "
        f"este în cupru ({ro(R['puncte_pmsm'][3]['P_Cu']/1e3, 1)} kW, din curentul de slăbire i_d), adică în înfășurare, nu în tole; "
        "rularea îndelungată cu v_max este deci limitată termic, nu de putere.",
    ])
    A, Bz, D = Z["A"], Z["B"], Z["D"]
    tb["simulari"] = "\n".join([
        "| Scenariu | Rezultat |",
        "|---|---|",
        f"| A – pornire în gol la U_p = {ro(M['U_p'], 2)} V, apoi treaptă de sarcină {ro(sim['A_M_treapta'], 0)} Nm la "
        f"{ro(sim['A_t_treapta']*1e3, 0)} ms | I de vârf {ro(A['I_varf'], 1)} A (I_max = {ro(M['I_max'], 1)} A); Ω în gol "
        f"{ro(A['W_gol'], 3)} rad/s (teoretic {ro(A['W_gol_teoretic'], 3)}); cu sarcină Ω = {ro(A['W_final'], 3)} rad/s, "
        f"I = {ro(A['I_final'], 1)} A (teoretic {ro(A['W_sarcina_teoretic'], 3)} rad/s, {ro(A['I_sarcina_teoretic'], 1)} A) |",
        f"| B – accelerare, regulator PI de curent ({sim['B_fc_Hz']} Hz), slăbire de câmp, cuplu limitat de aderență, M_max și "
        f"puterea sistemului ({ro(T['P_lim_motor']/1e3, 1)} kW/motor) | 0–100 km/h: **{ro(Bz['t_100'], 2)} s** "
        f"(P2: {ro(S['R2']['ta'], 2)} s); 0–200 km/h: {ro(Bz['t_200'], 2)} s; v_max atinsă: {da(Bz['atins_vmax'])} în {ro(Bz['t_vmax'], 1)} s; "
        f"I de vârf {ro(Bz['I_varf'], 1)} A |",
        f"| D – rampă de tensiune {sim['D_panta']} V/s, sarcina vehiculului | I de vârf {ro(D['I_varf'], 1)} A; "
        f"n după {sim['D_t_end']} s = {ro(D['W_final']*RPM, 0)} rot/min (< n_max) |",
    ])
    tb["simulari_text"] = (
        f"Simularea B confirmă dimensionarea: cu cuplul limitat de aderență (ca în P2) vehiculul accelerează 0–100 km/h în "
        f"{ro(Bz['t_100'], 2)} s (P2: {ro(S['R2']['ta'], 2)} s; diferența vine din inerția rotoarelor, "
        f"J_rotor = {ro(M['J_rotor'], 2)} kg·m² pe motor, care în P2 a fost neglijată). Peste ≈ 100 km/h cuplul este limitat de "
        f"puterea sistemului, {ro(T['P_nec_max']/1e3, 0)} kW la axul celor 3 motoare (P_max din P2, pentru care sunt dimensionate "
        f"bateria și DC-DC-ul), nu de cei {ro(N*M['P_max']/1e3, 0)} kW de vârf ai motoarelor; cu slăbirea câmpului vehiculul atinge "
        f"v_max în {ro(Bz['t_vmax'], 1)} s. În scenariul D fluxul urmează legea ideală Φ = Φ_n·Ω_b/Ω (t.e.m. constantă), de aceea "
        "curentul tinde spre I_max. Scenariile A și D sunt refăcute și cu blocuri Simulink (modelele `c3_A`, `c3_D` din "
        "[`../simulink/exemple_curs`](../simulink/exemple_curs/README.md)); modelele nu au fost încă rulate în MATLAB.")
    E = C["E"]
    P3 = C["P3"]
    tb["ansamblu"] = "\n".join([
        f"Ciclul P3 scurtat: 0 → {ro(C['V1']*3.6, 0)} km/h cu a = {ro(C['a'], 2)} m/s² (aceeași accelerație ca în P3), palier "
        f"{sim['C_t_palier']} s, frânare simetrică, oprire {sim['C_t_oprire']} s. Regulator de viteză PI cu poli dubli la "
        f"−{sim['C_wn_viteza']} rad/s (K_p = {ro(C['Kp_w'], 1)} Nm·s/rad, K_i = {ro(C['Ki_w'], 1)} Nm/rad). Accelerația din P3 este "
        "chiar limita de aderență, iar rotoarele adaugă inerție, deci regulatorul de viteză lucrează la limita de cuplu: "
        f"eroarea maximă de viteză, {ro(C['eroare_v_max']*3.6, 2)} km/h, nu este o măsură a acordării regulatorului. Fazele sunt "
        f"separate după viteza reală (accelerarea durează {ro(C['t_acc'], 2)} s). La frânare mașinile dau cel mult "
        f"{ro(T['T_rec_max'], 0)} Nm (limitele motoarelor și ale aderenței pe punți, § 2); restul îl dă frâna mecanică.",
        "",
        "| Faza | E la roți [kJ] | E la ax [kJ] | E la bornele motoarelor [kJ] | E în circuitul intermediar [kJ] | E din celule [kJ] | E în frânele mecanice [kJ] | η roți ↔ baterie |",
        "|---|---|---|---|---|---|---|---|",
    ] + [
        f"| {nume} | {ro(E[k]['roata']/1e3, 1)} | {ro(E[k]['ax']/1e3, 1)} | {ro(E[k]['el']/1e3, 1)} | {ro(E[k]['dc']/1e3, 1)} | "
        f"{ro(E[k]['bat']/1e3, 1)} | {ro(E[k]['fm']/1e3, 1)} | {ro(C[ek], 3)} |"
        for nume, k, ek in (("accelerare", "acc", "eta_acc"), ("palier 50 km/h", "palier", "eta_pal"),
                            ("frânare (recuperat / energia de frânare)", "franare", "eta_rec"))
    ] + [
        "",
        f"La frânare {ro(100*C['cota_fm'], 1)} % din energia de frânare trece prin frânele mecanice. Energia luată din baterie pe ciclul "
        f"scurt: **{ro(E['total_bat']/1e3, 1)} kJ** (estimarea P3 cu η = {ro(S['C2']['eta'], 1)}: {ro(P3['W_stocata']/1e3, 1)} kJ). "
        f"Curentul bateriei {ro(C['I_bat_min'], 0)} … {ro(C['I_bat_max'], 0)} A (max. {ro(C['I_celula_max'], 1)} A pe celulă), "
        f"U_bat ≥ {ro(C['U_bat_min'], 0)} V.",
    ])
    pal3 = pal[3]
    cel = S["cel"]
    W_cel = cel["Cap_Ah"] * 3600 * cel["U_nom"]
    Np_nec = math.ceil(P3["W_bat_sim"] / (B["Ns"] * W_cel))
    W_nou = B["Ns"] * Np_nec * W_cel
    m_nou = B["Ns"] * Np_nec * cel["m_kg"] / cel["k_celula_pachet"]
    tb["baterie_ciclu"] = "\n".join([
        f"**Confirmarea bateriei pe ciclu.** P3 a folosit un randament global η = {ro(S['C2']['eta'], 1)} atât la tracțiune, cât și la "
        f"recuperare. Simularea dă randamente mai mici în toate fazele: {ro(C['eta_acc'], 3)} la accelerare, {ro(C['eta_rec'], 3)} la "
        f"frânare (cu partea frânei mecanice) și, în regim staționar la 50 km/h, **{ro(C['eta_pal_stabil'], 3)}** "
        f"({ro(C['P_bat_palier']/1e3, 2)} kW din baterie pentru {ro(S['R3']['P1p']/1e3, 2)} kW la roți). Refăcând calculul P3 pe tot ciclul "
        f"(palierul de {ro(S['R3']['t12']/3600, 2)} h) cu aceste randamente, energia necesară este {ro(P3['W_stocata_sim']/3.6e6, 1)} kWh "
        f"în loc de {ro(S['R3']['Wstocata']/3.6e6, 1)} kWh: bateria instalată ({ro(B['W_real']/3.6e6, 1)} kWh) parcurge ciclul, dar rezerva "
        f"scade de la 30 % la {ro(100*P3['rezerva_sim'], 1)} % (cu regula din P3 ar fi necesari {ro(P3['W_bat_sim']/3.6e6, 1)} kWh).",
        "",
        "Randamentul la 50 km/h depinde de câte motoare rămân cuplate (calcul static cu harta C3; motoarele decuplate mecanic nu au pierderi):",
        "",
        "| Motoare active la 50 km/h | Cuplu pe motor | η motor | η roți → baterie | Energia ciclului P3 | Rezerva bateriei |",
        "|---|---|---|---|---|---|",
    ] + [
        f"| {x['N_activ']}{' (toate)' if x['N_activ'] == 3 else (' (puntea față decuplată)' if x['N_activ'] == 2 else ' (celelalte decuplate)')} | "
        f"{ro(x['T_motor'], 1)} Nm | {ro(100*x['eta_motor'], 1)} % | {ro(x['eta'], 3)} | {ro(x['W_stocata']/3.6e6, 1)} kWh | {ro(100*x['rezerva'], 1)} % |"
        for x in C["palier"]
    ] + [
        "",
        f"Concluzie: cu η = 0,8 din P3 bateria este confirmată; simularea arată că rezerva de 30 % se păstrează numai dacă la viteză "
        f"constantă se lucrează cu un singur motor (celelalte decuplate). Cu puntea față decuplată rezerva este {ro(100*pal[2]['rezerva'], 0)} %, "
        f"cu toate cele 3 motoare {ro(100*pal3['rezerva'], 0)} %. Decuplarea motoarelor nefolosite la sarcină mică devine astfel o cerință a "
        f"temei. Varianta cealaltă – mărirea bateriei la {Np_nec} ramuri în paralel ({ro(W_nou/3.6e6, 1)} kWh) – ar duce pachetul la "
        f"≈ {ro(m_nou, 0)} kg, {ro(100*m_nou/S['V']['M'], 1)} % din masa vehiculului, peste limita de 30 % din P3.",
    ])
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
    M, Z, C = R["M"], R["Z"], R["C"]
    print(f"R_a={M['R_a']:.5f} k={M['k']:.5f} n_b={M['n_b']:.1f} I_max={M['I_max']:.1f} | t100={Z['B']['t_100']:.3f} "
          f"| ciclu: E_bat={C['E']['total_bat']/1e3:.1f} kJ, I_bat_max={C['I_bat_max']:.1f} A")
    return 0


if __name__ == "__main__":
    sys.exit(main())
