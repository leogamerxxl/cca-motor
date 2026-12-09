"""CCA – P4 / C3: modelul PMSM al motorului YM720 – implementarea Python.

Aceleași formule și același integrator RK4 cu pas fix ca fișierele din ../matlab/*.m, ca rezultatele
să poată fi comparate exact (vezi calcule_p4.py).
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

AICI = Path(__file__).resolve().parent
RADACINA = AICI.parent
ETAPA2 = RADACINA.parent / "etapa2-calcule"
sys.path.insert(0, str(ETAPA2 / "python"))
import calcule_p2_p3 as e2  # noqa: E402

RPM = 60 / (2 * math.pi)


def trapz(t, y):
    t = np.asarray(t, float)
    y = np.asarray(y, float)
    if t.size < 2:
        return 0.0
    return float(np.dot(np.diff(t), y[:-1] + y[1:]) / 2)


def scalar(L):
    return {k: (v.item() if np.size(v) == 1 else v) for k, v in L.items()}


# ---------------------------------------------------------------- date (incarca_date.m)
def incarca_date():
    cel = json.loads((ETAPA2 / "date" / "celula_aleasa.json").read_text(encoding="utf-8"))
    e2.CELULA = cel
    tab, rez = e2.ruleaza(ETAPA2 / "date" / "date_documentare.csv", cel)
    m = rez["medie"]
    S = dict(C2=e2.C, V=m["date"], R2=m["p2"], R3=m["p3"], B=m["baterie"], cel=cel, n_vehicule=len(tab))
    S["mot"] = json.loads((RADACINA / "date" / "motor_ales.json").read_text(encoding="utf-8"))
    S["ip"] = json.loads((RADACINA / "date" / "ipoteze_masina.json").read_text(encoding="utf-8"))
    return S


# ---------------------------------------------------------------- calibrare_pierderi.m
def calibrare_pierderi(mot, ip):
    """Datele de catalog ale unui motor și coeficienții pierderilor, calibrați la punctul nominal."""
    M = {}
    M["U_dc"] = ip["U_n_V"]
    M["P_n"] = mot["P_n_kW"] * 1e3
    M["M_n"] = mot["M_n_Nm"]
    M["P_max"] = mot["P_max_kW"] * 1e3
    M["M_max"] = mot["M_max_Nm"]
    M["W_n"] = M["P_n"] / M["M_n"]
    M["n_n"] = M["W_n"] * 60 / (2 * math.pi)
    M["n_max"] = mot["n_max_rpm"]
    M["W_max"] = M["n_max"] * 2 * math.pi / 60
    M["W_c"] = M["P_max"] / M["M_max"]
    M["n_c"] = M["W_c"] * 60 / (2 * math.pi)
    M["eta_n"] = ip["eta_n"]
    M["P1_n"] = M["P_n"] / M["eta_n"]
    M["SP_n"] = M["P1_n"] - M["P_n"]
    M["P_Cu_n"] = ip["cota_Cu"] * M["SP_n"]
    M["P_Fe_n"] = ip["cota_Fe"] * M["SP_n"]
    M["P_fv_n"] = M["SP_n"] - M["P_Cu_n"] - M["P_Fe_n"]
    A = np.array([[M["W_n"], M["W_n"] ** 2], [M["W_max"], M["W_max"] ** 2]])
    M["P_Fe_max"] = ip["raport_Fe_max"] * M["P_Fe_n"]
    x = np.linalg.solve(A, [M["P_Fe_n"], M["P_Fe_max"]])
    M["K_H"], M["K_F"] = float(x[0]), float(x[1])
    M["P_fv_max"] = ip["raport_mec_max"] * M["P_fv_n"]
    x = np.linalg.solve(A, [M["P_fv_n"], M["P_fv_max"]])
    M["T_m0"], M["F_m"] = float(x[0]), float(x[1])
    M["masa"] = mot["masa_kg"]
    M["c"] = ip["c_J_kgK"]
    M["J_rotor"] = ip["J_rotor_kgm2"]
    return M


# ---------------------------------------------------------------- identificare_pmsm.m
def identificare_pmsm(M, ip):
    """Parametrii d-q ai PMSM (aceiași ca în simulink/parametri_tractiune.m)."""
    q = ip["pmsm"]
    P = dict(pp=q["pp"], Ld=q["Ld_H"], Lq=q["Lq_H"], psi=q["psi_Wb"], kV=q["kV"])
    P["Kt"] = 1.5 * P["pp"] * P["psi"]                       # T_em = 1,5·p·ψ·i_q  (L_d = L_q)
    P["U_dc"] = M["U_dc"]
    P["V_m"] = P["kV"] * P["U_dc"] / math.sqrt(3)            # tensiunea de fază maximă (vârf) a invertorului
    iq_cat = M["M_n"] / P["Kt"]
    P["Rs"] = M["P_Cu_n"] / (1.5 * iq_cat ** 2)              # 1,5·Rs·(M_n/K_t)² = P_Cu,n
    P["tau_s"] = P["Ld"] / P["Rs"]
    P["I_FOC"] = M["M_max"] / P["Kt"]                        # limita din FOC (Simulink): T_em = M_max
    P["I_max"] = (M["M_max"] + M["T_m0"] + M["F_m"] * M["W_c"]) / P["Kt"]   # M_max la arbore la viteza de colț
    P["iq_n"] = (M["M_n"] + M["T_m0"] + M["F_m"] * M["W_n"]) / P["Kt"]
    P["psi_s_n"] = math.hypot(P["psi"], P["Lq"] * P["iq_n"])
    P["I_car"] = P["psi"] / P["Ld"]
    return P


# ---------------------------------------------------------------- punct_pmsm.m
def punct_pmsm(M, P, W, T_ax):
    """Punctul de funcționare PMSM pentru Ω [rad/s] și T_ax [Nm] (vectorizat), comandă cu i_d = 0 + slăbire de câmp."""
    W, T_ax = np.broadcast_arrays(np.atleast_1d(np.asarray(W, float)), np.atleast_1d(np.asarray(T_ax, float)))
    Rs, Ld, Lq, psi, we = P["Rs"], P["Ld"], P["Lq"], P["psi"], P["pp"] * W
    L = {}
    L["T_fv"] = (M["T_m0"] + M["F_m"] * W) * (W > 0)
    L["P_fv"] = L["T_fv"] * W
    L["T_em"] = T_ax + L["T_fv"]
    iq = L["T_em"] / P["Kt"]
    # |v_dq| = V_m cu v_d = Rs·i_d − ω_e·L_q·i_q, v_q = Rs·i_q + ω_e·(L_d·i_d + ψ)  ->  a·i_d² + b·i_d + c = 0
    a = Rs ** 2 + (we * Ld) ** 2
    b = 2 * (-Rs * we * Lq * iq + we * Ld * (Rs * iq + we * psi))
    c = (we * Lq * iq) ** 2 + (Rs * iq + we * psi) ** 2 - P["V_m"] ** 2
    disc = b ** 2 - 4 * a * c
    idd = np.where(c <= 0, 0.0, (-b + np.sqrt(np.maximum(disc, 0))) / (2 * a))
    L["id"] = np.minimum(idd, 0.0)
    L["iq"] = iq
    L["I"] = np.hypot(L["id"], iq)
    L["vd"] = Rs * L["id"] - we * Lq * iq
    L["vq"] = Rs * iq + we * (Ld * L["id"] + psi)
    L["U"] = np.hypot(L["vd"], L["vq"])
    L["psi_s"] = np.hypot(psi + Ld * L["id"], Lq * iq)
    L["P_Cu"] = 1.5 * Rs * L["I"] ** 2
    L["P_Fe"] = (M["K_H"] * W + M["K_F"] * W ** 2) * (L["psi_s"] / P["psi_s_n"]) ** 2
    L["P2"] = T_ax * W
    L["P_el"] = 1.5 * (L["vd"] * L["id"] + L["vq"] * iq)
    L["P1"] = L["P_el"] + L["P_Fe"]                                    # = P2 + P_Cu + P_Fe + P_fv
    L["SP"] = L["P1"] - L["P2"]
    with np.errstate(invalid="ignore", divide="ignore"):
        L["cos_phi"] = L["P_el"] / (1.5 * L["U"] * L["I"])
        L["eta"] = L["P2"] / L["P1"]
        lim = np.minimum(M["M_max"], M["P_max"] / W)
    L["tensiune_ok"] = (c <= 0) | (disc >= 0)
    L["curent_ok"] = L["I"] <= P["I_max"] * (1 + 1e-9)
    L["in_anvelopa"] = np.abs(T_ax) <= lim * (1 + 1e-9)
    L["fezabil"] = L["tensiune_ok"] & L["curent_ok"]
    L["eta"] = np.where(L["in_anvelopa"] & L["fezabil"], L["eta"], np.nan)
    return L


# ---------------------------------------------------------------- tema_proiect.m
def tema_proiect(S, M):
    R2, ip, mot, B = S["R2"], S["ip"], S["mot"], S["B"]
    Pm = identificare_pmsm(M, ip)
    N = mot["numar_motoare"]
    T = {}
    T["P_rn"] = R2["Pr_vmax"]
    T["M_rn"] = R2["Mr_vmax"]
    T["n_rn"] = R2["Omega_r_max"] * RPM
    T["P_rmax"] = R2["Pr"]
    T["M_rmax"] = R2["Mr"]
    T["n_rmax"] = R2["Omega_r_max"] * RPM
    T["n_r_Va"] = R2["Omega_r_Va"] * RPM
    T["k_rd"] = ip["k_rd"]
    T["i_rd"] = 1 / T["k_rd"]
    T["eta_rd"] = ip["eta_rd"]
    T["n_m_vmax"] = T["n_rmax"] * T["k_rd"]
    T["n_m_Va"] = T["n_r_Va"] * T["k_rd"]
    T["P_nec_max"] = R2["P_max"]
    T["P_nec_n"] = R2["P_nom"]
    T["M_nec_max"] = T["M_rmax"] / (T["k_rd"] * T["eta_rd"])
    T["M_nec_n"] = T["P_nec_n"] / (T["n_m_vmax"] / RPM)
    f_fata = ip["repartitie_statica_fata"] - R2["a"] / S["C2"]["g"] * ip["h_L"]
    T["f_fata"] = f_fata
    T["M_nec_fata"] = f_fata * T["M_nec_max"]
    T["M_nec_spate"] = (1 - f_fata) * T["M_nec_max"] / 2
    T["P_lim_motor"] = min(M["P_max"], T["P_nec_max"] / N)
    W_Va, W_vm = T["n_m_Va"] / RPM, T["n_m_vmax"] / RPM
    T["Mm_max_nec"] = T["P_nec_max"] / (N * W_Va)
    L = punct_pmsm(M, Pm, [W_Va, W_vm], [T["Mm_max_nec"], T["M_nec_n"] / N])
    T["Pm_max_nec"], T["Im_max_nec"], T["nm_max_nec"] = T["P_nec_max"] / N, float(L["I"][0]), T["n_m_Va"]
    T["Pm_n_nec"], T["Im_n_nec"], T["Mm_n_nec"] = T["P_nec_n"] / N, float(L["I"][1]), T["M_nec_n"] / N
    T["id_max_nec"], T["iq_max_nec"] = float(L["id"][0]), float(L["iq"][0])
    T["id_n_nec"], T["iq_n_nec"] = float(L["id"][1]), float(L["iq"][1])
    C2, R3 = S["C2"], S["R3"]
    a_fr = R3["a"]
    FzMg = S["V"]["M"] * C2["g"]
    T["a_fr"] = a_fr
    T["f_fata_fr"] = ip["repartitie_statica_fata"] + a_fr / C2["g"] * ip["h_L"]
    F_motor = M["M_max"] * T["k_rd"] / C2["r"]
    T["F_fata_fr"] = min(C2["mu_a"] * T["f_fata_fr"] * FzMg, 1 * F_motor)
    T["F_spate_fr"] = min(C2["mu_a"] * (1 - T["f_fata_fr"]) * FzMg, 2 * F_motor)
    T["F_rec_max"] = T["F_fata_fr"] + T["F_spate_fr"]
    T["F_fr_nec"] = S["V"]["M"] * a_fr - R3["Ff"] - R3["Fra_V1"]
    T["cota_rec"] = min(1.0, T["F_rec_max"] / T["F_fr_nec"])
    T["ok_frana"] = T["F_rec_max"] + 1e-9 >= T["F_fr_nec"]
    T["T_rec_max"] = T["F_rec_max"] * C2["r"] * T["eta_rd"] / (N * T["k_rd"])
    T["N"] = N
    T["ME_P_n"], T["ME_P_max"] = M["P_n"], M["P_max"]
    T["ME_M_n"], T["ME_M_max"] = M["M_n"], M["M_max"]
    T["ME_n_n"], T["ME_n_max"], T["ME_n_c"] = M["n_n"], M["n_max"], M["n_c"]
    T["ME_U_dc"], T["ME_V_m"] = M["U_dc"], Pm["V_m"]
    T["ME_I_n"] = Pm["iq_n"]
    T["ME_I_max"] = Pm["I_FOC"]
    T["ME_I_max_harta"] = Pm["I_max"]
    T["ME_I_n_rms"], T["ME_I_max_rms"] = T["ME_I_n"] / math.sqrt(2), T["ME_I_max"] / math.sqrt(2)
    T["Im_n_nec_rms"], T["Im_max_nec_rms"] = T["Im_n_nec"] / math.sqrt(2), T["Im_max_nec"] / math.sqrt(2)
    T["ok_P_max"] = N * M["P_max"] >= T["P_nec_max"]
    T["ok_P_n"] = N * M["P_n"] >= T["P_nec_n"]
    T["ok_M_fata"] = M["M_max"] >= T["M_nec_fata"]
    T["ok_M_spate"] = M["M_max"] >= T["M_nec_spate"]
    T["ok_n_max"] = M["n_max"] >= T["n_m_vmax"]
    T["M_roti_disp"] = N * M["M_max"] * T["k_rd"] * T["eta_rd"]
    T["ok_M_roti"] = T["M_roti_disp"] >= T["M_rmax"]
    T["ok_U"] = mot["U_dc_min_V"] <= ip["U_conv_V"] <= mot["U_dc_max_V"]
    T["U_conv"] = ip["U_conv_V"]
    T["U_bat_min"], T["U_bat_max"], T["U_bat_nom"] = B["U_min"], B["U_max"], B["U_nom"]
    T["D_max"] = 1 - B["U_min"] / T["U_conv"]
    T["D_min"] = 1 - B["U_max"] / T["U_conv"]
    T["P_el_max"] = T["P_nec_max"] / S["C2"]["eta"]
    T["I_conv"] = T["P_el_max"] / T["U_conv"]
    T["I_bat_max"] = T["P_el_max"] / B["U_min"]
    T["W_bat_nec"] = S["R3"]["Wbat"]
    T["W_bat_inst"] = B["W_real"]
    T["ok_W_bat"] = T["W_bat_inst"] >= T["W_bat_nec"]
    T["ok_I_cel"] = B["I_celula"] <= S["cel"]["I_max_cont"]
    T["P_bat_disp"] = S["cel"]["I_max_cont"] * B["Np"] * B["U_min"]
    T["P_mec_disp"] = T["P_bat_disp"] * S["C2"]["eta"]
    T["ok_P_bat"] = T["P_mec_disp"] >= T["P_nec_max"]
    return T


# ---------------------------------------------------------------- puncte_caracteristice.m
def puncte_caracteristice(S, M, P, T):
    r, k_rd, N, eta_rd = S["C2"]["r"], T["k_rd"], T["N"], T["eta_rd"]
    F100 = e2.forte(S["R2"]["Va"], 0, S["V"], S["C2"])
    pct = [
        ("nominal (n_n, M_n)", M["W_n"], M["M_n"]),
        ("cuplu maxim (viteza de colț)", M["W_c"], M["M_max"]),
        ("putere maximă la n_max", M["W_max"], M["P_max"] / M["W_max"]),
        ("v_max (P_n necesar / N)", T["n_m_vmax"] / RPM, T["M_nec_n"] / N),
        ("100 km/h, viteză constantă", T["n_m_Va"] / RPM, float(np.asarray(F100["Ft"])) * r / (N * k_rd * eta_rd)),
        ("50 km/h, viteză constantă (P3)", S["R3"]["V1"] / r * k_rd, S["R3"]["Ft1p"] * r / (N * k_rd * eta_rd)),
    ]
    out = []
    for nume, W, Tq in pct:
        L = scalar(punct_pmsm(M, P, W, Tq))
        out.append(dict(nume=nume, n=W * RPM, T=Tq, id=L["id"], iq=L["iq"], I=L["I"], U=L["U"], psi_s=L["psi_s"],
                        cos_phi=L["cos_phi"], P1=L["P1"], P_Cu=L["P_Cu"], P_Fe=L["P_Fe"], P_fv=L["P_fv"], P2=L["P2"],
                        eta=L["eta"]))
    return out


# ---------------------------------------------------------------- harta_randament_pmsm.m
def harta_randament_pmsm(M, P, n_puncte=120):
    n = np.linspace(M["n_max"] / n_puncte, M["n_max"], n_puncte)
    Tq = np.linspace(0, M["M_max"], n_puncte)
    NN, TT = np.meshgrid(n, Tq)
    L = punct_pmsm(M, P, NN * 2 * math.pi / 60, TT)
    ok = L["in_anvelopa"] & L["fezabil"]
    H = dict(n=n, T=Tq, eta=L["eta"])
    for k in ("id", "I", "U", "P_Cu", "P_Fe", "P_fv", "SP", "cos_phi", "psi_s"):
        H[k] = np.where(ok, L[k], np.nan)
    H["anv_n"] = n
    H["anv_T"] = np.minimum(M["M_max"], M["P_max"] / (n * 2 * math.pi / 60))
    # anvelopa realizabilă cu U_dc și I_max (bisecție pe cuplu la fiecare turație)
    lo, hi = np.zeros_like(n), H["anv_T"].copy()
    W = n * 2 * math.pi / 60
    tot = punct_pmsm(M, P, W, hi)
    hi_ok = tot["fezabil"]
    for _ in range(50):
        mid = (lo + hi) / 2
        f = punct_pmsm(M, P, W, mid)["fezabil"]
        lo, hi = np.where(f, mid, lo), np.where(f, hi, mid)
    H["anv_pmsm_T"] = np.where(hi_ok, H["anv_T"], lo)
    H["cota_anvelopa"] = float(np.min(H["anv_pmsm_T"] / H["anv_T"]))
    # viteza de bază pe fiecare nivel de cuplu: |v_dq| = V_m cu i_d = 0 (c = 0), bisecție pe Ω; NaN în afara anvelopei
    lo, hi = np.full_like(Tq, 1.0), np.full_like(Tq, M["W_max"])
    for _ in range(60):
        mid = (lo + hi) / 2
        ok_v = punct_pmsm(M, P, mid, Tq)["id"] == 0
        lo, hi = np.where(ok_v, mid, lo), np.where(ok_v, hi, mid)
    with np.errstate(divide="ignore"):
        in_anv = Tq <= np.minimum(M["M_max"], M["P_max"] / lo) * (1 + 1e-9)
    H["n_baza"] = np.where(in_anv & (lo < M["W_max"] * (1 - 1e-6)), lo * RPM, np.nan)
    ef = L["eta"].flatten(order="F")
    kmax = int(np.nanargmax(ef))
    H["eta_max"] = float(ef[kmax])
    H["n_eta_max"] = float(NN.flatten(order="F")[kmax])
    H["T_eta_max"] = float(TT.flatten(order="F")[kmax])
    H["cota_95"] = float(np.sum(L["eta"] >= 0.95) / np.sum(~np.isnan(L["eta"])))
    H["n_baza_T0"] = float(lo[0] * RPM)
    H["n_baza_Tmax"] = float(np.nanmin(H["n_baza"]))
    H["I_max_harta"] = float(np.nanmax(H["I"]))
    H["id_min"] = float(np.nanmin(H["id"]))
    H["U_max_harta"] = float(np.nanmax(H["U"]))
    return H


# ---------------------------------------------------------------- caracteristici_pmsm.m
def caracteristici_pmsm(M, P, U_dc, n_puncte=100):
    n = np.linspace(M["n_max"] / n_puncte, M["n_max"], n_puncte)
    W = n / RPM
    K = dict(n=n, W=W, U_dc=list(U_dc), T_cat=np.minimum(M["M_max"], M["P_max"] / W))
    K["T_el"] = np.zeros((len(U_dc), n_puncte))
    K["n_b"], K["n_lim"] = [], []
    T_sus = P["Kt"] * P["I_max"]
    for q, U in enumerate(U_dc):
        Pu = dict(P, U_dc=U, V_m=P["kV"] * U / math.sqrt(3))
        lo, hi = np.zeros_like(W), np.full_like(W, T_sus)
        for _ in range(50):
            mid = (lo + hi) / 2
            f = punct_pmsm(M, Pu, W, mid)["fezabil"]
            lo, hi = np.where(f, mid, lo), np.where(f, hi, mid)
        f0 = punct_pmsm(M, Pu, W, np.zeros_like(W))["fezabil"]
        K["T_el"][q] = np.where(f0, lo, np.nan)
        a, b = 1.0, 2 * M["W_max"]
        for _ in range(60):
            m = (a + b) / 2
            L = punct_pmsm(M, Pu, m, P["Kt"] * P["I_max"] - M["T_m0"] - M["F_m"] * m)
            if L["id"][0] == 0:
                a = m
            else:
                b = m
        K["n_b"].append(a * RPM)
        a, b = 1.0, 2 * M["W_max"]
        for _ in range(60):
            m = (a + b) / 2
            if punct_pmsm(M, Pu, m, 0.0)["fezabil"][0]:
                a = m
            else:
                b = m
        K["n_lim"].append(a * RPM)
    K["T_max"] = np.fmin(K["T_cat"], K["T_el"][0])
    L = punct_pmsm(M, P, W, K["T_max"])
    K.update(id=L["id"], iq=L["iq"], I=L["I"], U=L["U"], eta=L["eta"], P=K["T_max"] * W)
    K["P_el_max"] = float(np.nanmax(K["T_el"][0] * W))
    a, b = M["W_c"], M["W_max"]
    for _ in range(60):
        m = (a + b) / 2
        L = punct_pmsm(M, P, m, min(M["M_max"], M["P_max"] / m))
        if L["id"][0] == 0:
            a = m
        else:
            b = m
    K["n_baza_anv"] = a * RPM
    K["T_baza_anv"] = min(M["M_max"], M["P_max"] / a)
    K["id_min_anv"] = float(np.min(K["id"]))
    K["I_max_anv"] = float(np.max(K["I"]))
    K["cota_anv"] = float(np.min(K["T_el"][0] / K["T_cat"]))
    K["E_nmax"] = P["pp"] * M["W_max"] * P["psi"]
    K["E_nmax_linie"] = math.sqrt(3) * K["E_nmax"]
    return K


# ---------------------------------------------------------------- rk4.m, interp_timp.m
def rk4(f, t_end, dt, x0, pas_salvare, conditie_stop=None):
    """RK4 cu pas fix pentru (dx, y) = f(t, x); aceeași ordine a operațiilor ca rk4.m."""
    n = int(math.floor(t_end / dt + 0.5))
    nx = len(x0)
    x = [float(v) for v in x0]
    _, y = f(0.0, x)
    ts, Xs, Ys = [0.0], [list(x)], [list(y)]
    h2 = dt / 2
    h6 = dt / 6
    for i in range(1, n + 1):
        ti = (i - 1) * dt
        k1, _ = f(ti, x)
        k2, _ = f(ti + dt / 2, [x[j] + h2 * k1[j] for j in range(nx)])
        k3, _ = f(ti + dt / 2, [x[j] + h2 * k2[j] for j in range(nx)])
        k4, _ = f(ti + dt, [x[j] + dt * k3[j] for j in range(nx)])
        x = [x[j] + h6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]) for j in range(nx)]
        oprire = conditie_stop is not None and conditie_stop(x)
        if i % pas_salvare == 0 or oprire:
            _, y = f(i * dt, x)
            ts.append(i * dt)
            Xs.append(list(x))
            Ys.append(list(y))
        if oprire:
            break
    return np.array(ts), np.array(Xs), np.array(Ys)


def interp_timp(t, v, vx):
    k = np.nonzero(v >= vx)[0]
    if k.size == 0 or k[0] == 0:
        return math.nan
    k = k[0]
    return float(t[k - 1] + (vx - v[k - 1]) * (t[k] - t[k - 1]) / (v[k] - v[k - 1]))


def interp_lim(xp, fp, x):
    """interp1(xp, fp, min(max(x, xp(1)), xp(end))) pentru un scalar, ca în MATLAB."""
    x = min(max(x, xp[0]), xp[-1])
    return float(np.interp(x, xp, fp))


# ---------------------------------------------------------------- sarcina_vehicul.m
def sarcina_vehicul(S, M, T):
    C2, Vh = S["C2"], S["V"]
    N, k_rd, r = T["N"], T["k_rd"], C2["r"]
    eta = T["eta_rd"]
    Ff = C2["mu_f"] * Vh["M"] * C2["g"] * math.cos(C2["alpha"])
    V = dict(eta_rd=eta, J_rotor=M["J_rotor"], J_veh=Vh["M"] * r ** 2 / (N * k_rd ** 2), b0=Ff * r / (N * k_rd),
             b2=0.5 * C2["rho"] * Vh["S"] * Vh["Cx"] * (r / k_rd) ** 2 * r / (N * k_rd))
    V["J"] = V["J_rotor"] + V["J_veh"] / eta
    V["J_rec"] = V["J_rotor"] + V["J_veh"] * eta
    V["a0"] = Ff * r / (N * k_rd * eta)                                                  # = b0/eta_rd
    V["a2"] = 0.5 * C2["rho"] * Vh["S"] * Vh["Cx"] * (r / k_rd) ** 2 * r / (N * k_rd * eta)  # = b2/eta_rd
    V["T_ad"] = S["R2"]["Fa"] * r / (N * k_rd * T["eta_rd"])
    V["W_vmax"] = Vh["vmax"] * k_rd / r
    return V


# ---------------------------------------------------------------- acceleratie_arbore.m
def acceleratie_arbore(V, T_ax, T_fm, W):
    """Accelerația arborelui cu pierderile reductorului: tracțiune (T_arb >= 0) sau recuperare (T_arb < 0)."""
    b = V["b0"] * (W > 0) + V["b2"] * W ** 2
    dW = (T_ax + (T_fm - b) / V["eta_rd"]) / V["J"]
    T_s = b / V["eta_rd"]
    if T_ax - V["J_rotor"] * dW < 0:
        dW = (T_ax + (T_fm - b) * V["eta_rd"]) / V["J_rec"]
        T_s = b * V["eta_rd"]
    return dW, T_s


# ---------------------------------------------------------------- simulare_curent_foc.m (A)
def simulare_curent_foc(S, M, P, T):
    sim = S["ip"]["simulare"]
    V = sarcina_vehicul(S, M, T)
    wc = 2 * math.pi * sim["A_fc_Hz"]
    Kp_d, Ki_d, Kp_q, Ki_q = P["Ld"] * wc, P["Rs"] * wc, P["Lq"] * wc, P["Rs"] * wc
    iq_ref0, t_tr = P["I_FOC"], sim["A_t_treapta"]
    Rs, Ld, Lq, psi, pp, Vm = P["Rs"], P["Ld"], P["Lq"], P["psi"], P["pp"], P["V_m"]
    T_m0, F_m, a0, a2, J = M["T_m0"], M["F_m"], V["a0"], V["a2"], V["J"]

    def f(t, x):
        id_, iq, zd, zq, W = x
        we = pp * W
        iq_ref = iq_ref0 * (t >= t_tr)
        ed = 0 - id_
        eq = iq_ref - iq
        vd = Kp_d * ed + Ki_d * zd - we * Lq * iq
        vq = Kp_q * eq + Ki_q * zq + we * (Ld * id_ + psi)
        U = math.hypot(vd, vq)
        sat = U > Vm
        if sat:
            vd = vd * Vm / U
            vq = vq * Vm / U
            U = Vm
            dzd = dzq = 0.0
        else:
            dzd, dzq = ed, eq
        did = (vd - Rs * id_ + we * Lq * iq) / Ld
        diq = (vq - Rs * iq - we * (Ld * id_ + psi)) / Lq
        T_em = 1.5 * pp * (psi * iq + (Ld - Lq) * id_ * iq)
        T_fv = (T_m0 + F_m * W) * (W > 0)
        dW, _ = acceleratie_arbore(V, T_em - T_fv, 0.0, W)
        if W <= 0 and dW < 0:
            dW = 0.0
        return [did, diq, dzd, dzq, dW], [vd, vq, U, T_em, iq_ref, float(sat)]

    t, X, Y = rk4(f, sim["A_t_end"], sim["A_dt"], [0, 0, 0, 0, 0], sim["A_salvare"])
    A = dict(t=t, id=X[:, 0], iq=X[:, 1], W=X[:, 4], vd=Y[:, 0], vq=Y[:, 1], U=Y[:, 2], T_em=Y[:, 3],
             iq_ref=Y[:, 4], sat=Y[:, 5])
    A.update(wc=wc, Kp=Kp_q, Ki=Ki_q, J=J, tau_teoretic=1 / wc)
    d = t >= t_tr
    A["tau_63"] = interp_timp(t[d] - t_tr, A["iq"][d], (1 - math.exp(-1)) * iq_ref0)
    A["t_95"] = interp_timp(t[d] - t_tr, A["iq"][d], 0.95 * iq_ref0)
    A["iq_final"] = float(A["iq"][-1])
    A["T_em_final"] = float(A["T_em"][-1])
    A["id_max_abs"] = float(np.max(np.abs(A["id"])))
    A["U_max"] = float(np.max(A["U"]))
    A["saturat"] = bool(np.any(A["sat"] > 0))
    A["W_final"] = float(A["W"][-1])
    A["n_final"] = A["W_final"] * RPM
    tt = t_tr + np.array([0.2e-3, 0.5e-3, 1e-3])
    A["esantioane"] = [[float(np.interp(x, t, A["id"])), float(np.interp(x, t, A["iq"]))] for x in tt]
    return A


# ---------------------------------------------------------------- simulare_accelerare.m (B)
def simulare_accelerare(S, M, P, T, K):
    sim = S["ip"]["simulare"]
    r, k_rd = S["C2"]["r"], T["k_rd"]
    V = sarcina_vehicul(S, M, T)
    T_ad, M_max, P_lim = V["T_ad"], M["M_max"], T["P_lim_motor"]
    W_el, T_el = K["W"], K["T_el"][0]
    a0, a2, J = V["a0"], V["a2"], V["J"]

    def f(t, x):
        W = x[0]
        Te = interp_lim(W_el, T_el, W)
        T_ax = min([T_ad, M_max, P_lim / max(W, 1e-6), Te])
        dW, T_s = acceleratie_arbore(V, T_ax, 0.0, W)
        if W <= 0 and dW < 0:
            dW = 0.0
        return [dW], [T_ax, T_s]

    t, X, Y = rk4(f, sim["B_t_end"], sim["B_dt"], [0.0], sim["B_salvare"], lambda x: x[0] >= V["W_vmax"])
    B = dict(t=t, W=X[:, 0], v=X[:, 0] * r / k_rd, T_ax=Y[:, 0], T_s=Y[:, 1], T_ad=T_ad, J=J)
    L = punct_pmsm(M, P, B["W"], B["T_ax"])
    for k in ("id", "iq", "I", "U", "P_Cu", "P_Fe", "P_fv", "SP", "P1"):
        B[k] = L[k]
    B["t_100"] = interp_timp(t, B["v"], 100 / 3.6)
    B["t_200"] = interp_timp(t, B["v"], 200 / 3.6)
    B["t_vmax"] = float(t[-1])
    B["atins_vmax"] = bool(X[-1, 0] >= V["W_vmax"])
    B["v_final"] = float(B["v"][-1])
    k = np.nonzero(B["id"] < 0)[0]
    B["t_slabire"] = float(t[k[0]]) if k.size else math.nan
    B["v_slabire"] = float(B["v"][k[0]]) if k.size else math.nan
    B["id_min"] = float(np.min(B["id"]))
    B["I_varf"] = float(np.max(B["I"]))
    B["U_max"] = float(np.max(B["U"]))
    B["SP_max"] = float(np.max(B["SP"]))
    B["P1_max"] = float(np.max(B["P1"]))
    B["esantioane"] = [[float(np.interp(x, t, B["W"])), float(np.interp(x, t, B["I"]))] for x in (1, 3, 10)]
    return B


# ---------------------------------------------------------------- simulare_ciclu.m (C)
def simulare_ciclu(S, M, P, T, K):
    ip, r, N, k_rd = S["ip"], S["C2"]["r"], T["N"], T["k_rd"]
    c, R3, B, cel = ip["simulare"], S["R3"], S["B"], S["cel"]
    a, V1, t1 = R3["a"], R3["V1"], R3["t1"]
    t2 = t1 + c["C_t_palier"]
    t3 = t2 + t1
    t_end = t3 + c["C_t_oprire"]

    def v_ref(t):
        return a * np.minimum(t, t1) - a * np.minimum(np.maximum(t - t2, 0), t1)

    def v_ref_s(t):
        return a * min(t, t1) - a * min(max(t - t2, 0), t1)

    C = dict(t1=t1, t2=t2, t3=t3, a=a, V1=V1)
    V = sarcina_vehicul(S, M, T)
    wn, zeta = c["C_wn_viteza"], c["C_zeta_viteza"]
    Kp_w, Ki_w = 2 * zeta * wn * V["J"], wn ** 2 * V["J"]
    T_ad, M_max, P_lim, T_rec = V["T_ad"], M["M_max"], T["P_lim_motor"], T["T_rec_max"]
    W_el, T_el = K["W"], K["T_el"][0]
    a0, a2, J = V["a0"], V["a2"], V["J"]
    C.update(Kp_w=Kp_w, Ki_w=Ki_w, J=J, T_ad=T_ad)

    def f(t, x):
        W, zw = x
        ew = v_ref_s(t) * k_rd / r - W
        Tu = Kp_w * ew + Ki_w * zw
        Te = interp_lim(W_el, T_el, W)
        Tl = min([T_ad, M_max, P_lim / max(W, 1e-6), Te])
        Tl_fr = Tl * (W > 0)
        Tref = min(max(Tu, -Tl_fr), Tl)
        if Tu == Tref or (Tu > Tl and ew < 0) or (Tu < -Tl_fr and ew > 0):
            dzw = ew
        else:
            dzw = 0.0
        T_ax = max(Tref, -T_rec)
        T_fm = Tref - T_ax
        dW, T_s = acceleratie_arbore(V, T_ax, T_fm, W)
        if W <= 0 and dW < 0:
            dW = 0.0
        return [dW, dzw], [Tref, T_ax, T_fm, T_s]

    t, X, Y = rk4(f, t_end, c["C_dt"], [0.0, 0.0], c["C_salvare"])
    C.update(t=t, W=X[:, 0], v=X[:, 0] * r / k_rd, v_ref=v_ref(t), T_ref=Y[:, 0], T_ax=Y[:, 1], T_fm=Y[:, 2])
    C["eroare_v_max"] = float(np.max(np.abs(C["v"] - C["v_ref"])))
    L = punct_pmsm(M, P, C["W"], C["T_ax"])
    C.update(id=L["id"], iq=L["iq"], I=L["I"])
    C["P_ax"] = N * C["T_ax"] * C["W"]
    C["P_el"] = N * L["P1"]
    C["P_pierderi"] = N * L["SP"]
    C["P_dc"] = C["P_el"] / ip["eta_invertor"] ** np.sign(C["P_el"])
    C["P_bat"] = C["P_dc"] / ip["eta_dcdc"] ** np.sign(C["P_dc"])
    C["R_bat"] = B["Ns"] * cel["R_dc_mOhm"] * 1e-3 / B["Np"]
    C["U_0"] = B["U_nom"]
    C["I_bat"] = (C["U_0"] - np.sqrt(C["U_0"] ** 2 - 4 * C["R_bat"] * C["P_bat"])) / (2 * C["R_bat"])
    C["U_bat"] = C["U_0"] - C["R_bat"] * C["I_bat"]
    C["P_chim"] = C["U_0"] * C["I_bat"]
    C["I_bat_max"] = float(C["I_bat"].max())
    C["I_bat_min"] = float(C["I_bat"].min())
    C["I_celula_max"] = C["I_bat_max"] / B["Np"]
    C["I_celula_min"] = C["I_bat_min"] / B["Np"]
    C["U_bat_min"] = float(C["U_bat"].min())
    C["U_bat_max"] = float(C["U_bat"].max())
    C["D_max"] = 1 - C["U_bat_min"] / T["U_conv"]
    C["P_bat_max"] = float(C["P_bat"].max())
    C["I_faza_max"] = float(C["I"].max())
    C["id_min"] = float(C["id"].min())
    Vh, C2 = S["V"], S["C2"]
    Ff = C2["mu_f"] * Vh["M"] * C2["g"]
    C["P_fm"] = N * C["T_fm"] * C["W"]
    C["P_rez"] = (Ff * np.sign(C["v"]) + 0.5 * C2["rho"] * Vh["S"] * Vh["Cx"] * C["v"] ** 2) * C["v"]
    k1 = np.nonzero(C["v"] >= (1 - 1e-3) * V1)[0]
    C["t_acc"] = float(t[k1[0]]) if k1.size else t1
    C["E"] = {}
    for nume, ta, tb in (("acc", 0, C["t_acc"]), ("palier", C["t_acc"], t2), ("franare", t2, t_end)):
        m = (t >= ta - 1e-12) & (t <= tb + 1e-12)
        ti, vi = t[m], C["v"][m]
        C["E"][nume] = dict(ax=trapz(ti, C["P_ax"][m]), el=trapz(ti, C["P_el"][m]), pm=trapz(ti, C["P_pierderi"][m]),
                            dc=trapz(ti, C["P_dc"][m]), bat=trapz(ti, C["P_chim"][m]), fm=trapz(ti, C["P_fm"][m]),
                            roata=0.5 * Vh["M"] * (vi[-1] ** 2 - vi[0] ** 2) + trapz(ti, C["P_rez"][m]))
    E = C["E"]
    E["total_bat"] = E["acc"]["bat"] + E["palier"]["bat"] + E["franare"]["bat"]
    E["total_ax"] = E["acc"]["ax"] + E["palier"]["ax"] + E["franare"]["ax"]
    C["Q_bat"] = trapz(t, C["I_bat"])
    C["dSOC_pct"] = C["Q_bat"] / (B["Cap_Ah"] * 3600) * 100
    eta = S["C2"]["eta"]
    C["P3"] = dict(W01=R3["W01_exact"], W12=R3["P1p"] * c["C_t_palier"], W2f=R3["W01_exact"])
    C["P3"]["W_stocata"] = C["P3"]["W01"] / eta + C["P3"]["W12"] / eta - eta * C["P3"]["W2f"]
    C["eta_acc"] = E["acc"]["roata"] / E["acc"]["bat"]
    C["eta_pal"] = E["palier"]["roata"] / E["palier"]["bat"]
    C["eta_rec"] = E["franare"]["bat"] / E["franare"]["roata"]
    C["cota_fm"] = E["franare"]["fm"] / (E["franare"]["fm"] + E["franare"]["ax"])
    m = (t >= t1 + 0.5 * c["C_t_palier"]) & (t <= t2)
    C["P_bat_palier"] = float(np.mean(C["P_chim"][m]))
    C["eta_pal_stabil"] = R3["P1p"] / C["P_bat_palier"]
    C["esantioane"] = [[float(np.interp(x, t, C["W"])), float(np.interp(x, t, C["I_bat"]))] for x in (1, 4, 8)]
    return C


# ---------------------------------------------------------------- eficienta_palier.m
def eficienta_palier(S, M, P, T, N_activ, eta_acc, eta_rec):
    R3, r, ip, B, cel = S["R3"], S["C2"]["r"], S["ip"], S["B"], S["cel"]
    R_bat = B["Ns"] * cel["R_dc_mOhm"] * 1e-3 / B["Np"]
    U0 = B["U_nom"]
    W = R3["V1"] / r * T["k_rd"]
    out = []
    for n in N_activ:
        Tm = R3["Ft1p"] * r / (n * T["k_rd"] * T["eta_rd"])
        L = scalar(punct_pmsm(M, P, W, Tm))
        P_bat = n * L["P1"] / ip["eta_invertor"] / ip["eta_dcdc"]
        I = (U0 - math.sqrt(U0 ** 2 - 4 * R_bat * P_bat)) / (2 * R_bat)
        e = R3["P1p"] / (U0 * I)
        Ws = R3["W01"] / eta_acc + R3["W12"] / e - eta_rec * R3["W2f"]
        out.append(dict(N_activ=n, T_motor=Tm, eta_motor=L["eta"], P_pierderi=n * L["SP"], P_bat=U0 * I, eta=e,
                        W_stocata=Ws, W_bat_nec=Ws / (1 - S["C2"]["rezerva"]), rezerva=1 - Ws / B["W_real"]))
    return out


# ---------------------------------------------------------------- incalzire.m
def _regim(L, W, Tq, durata, mc):
    L = scalar(L)
    return dict(n=W * RPM, T=Tq, durata=durata, id=L["id"], I=L["I"], P_Cu=L["P_Cu"], P_Fe=L["P_Fe"], P_fv=L["P_fv"],
                SP=L["SP"], eta=L["eta"], cota_Cu=L["P_Cu"] / L["SP"], Q=L["SP"] * durata, Q_Cu=L["P_Cu"] * durata,
                dT=L["SP"] * durata / mc, dT_min=L["SP"] * 60 / mc)


def incalzire(S, M, P, T, B):
    r, k_rd, N = S["C2"]["r"], T["k_rd"], T["N"]
    mc = M["masa"] * M["c"]
    H = {}
    m100 = B["v"] <= 100 / 3.6
    t = B["t"][m100]
    acc = dict(durata=float(t[-1]), Q_Cu=trapz(t, B["P_Cu"][m100]), Q_Fe=trapz(t, B["P_Fe"][m100]),
               Q_fv=trapz(t, B["P_fv"][m100]))
    acc["Q"] = acc["Q_Cu"] + acc["Q_Fe"] + acc["Q_fv"]
    acc["P_med"] = acc["Q"] / float(t[-1])
    acc["dT"] = acc["Q"] / mc
    H["acc"] = acc
    H["varf"] = _regim(punct_pmsm(M, P, M["W_c"], M["M_max"]), M["W_c"], M["M_max"], S["mot"]["durata_varf_s"], mc)
    W = T["n_m_vmax"] * 2 * math.pi / 60
    H["vmax"] = _regim(punct_pmsm(M, P, W, T["M_nec_n"] / N), W, T["M_nec_n"] / N, 60, mc)
    R3 = S["R3"]
    W = R3["V1"] / r * k_rd
    Tm = R3["Ft1p"] * r / (N * k_rd * T["eta_rd"])
    H["p3"] = _regim(punct_pmsm(M, P, W, Tm), W, Tm, R3["t12"], mc)
    H["mc"] = mc
    return H


# ---------------------------------------------------------------- toate calculele (ruleaza_tot.m)
def calculeaza_tot(cu_simulari=True):
    S = incarca_date()
    M = calibrare_pierderi(S["mot"], S["ip"])
    P = identificare_pmsm(M, S["ip"])
    T = tema_proiect(S, M)
    R = dict(S=S, M=M, P=P, T=T, puncte=puncte_caracteristice(S, M, P, T), harta=harta_randament_pmsm(M, P, 120))
    R["K"] = caracteristici_pmsm(M, P, [M["U_dc"], S["B"]["U_nom"], S["mot"]["U_dc_min_V"]], 100)
    R["V"] = sarcina_vehicul(S, M, T)
    if cu_simulari:
        R["A"] = simulare_curent_foc(S, M, P, T)
        R["B"] = simulare_accelerare(S, M, P, T, R["K"])
        R["C"] = simulare_ciclu(S, M, P, T, R["K"])
        R["palier"] = eficienta_palier(S, M, P, T, [3, 2, 1], R["C"]["eta_acc"], R["C"]["eta_rec"])
        R["H"] = incalzire(S, M, P, T, R["B"])
    return R
