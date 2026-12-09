"""CCA – P5-P6: convertoarele DC-DC, invertorul trifazat și încărcarea bateriei – implementarea Python.

Aceleași formule și aceleași simulări (pas fix, aceeași ordine a operațiilor) ca ../matlab/*.m.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

AICI = Path(__file__).resolve().parent
RADACINA = AICI.parent
sys.path.insert(0, str(RADACINA.parent / "etapa3-tema-motor" / "python"))
import model_p4 as mp  # noqa: E402


def incarca_date4():
    S = mp.incarca_date()
    S["M"] = mp.calibrare_pierderi(S["mot"], S["ip"])
    S["Pm"] = mp.identificare_pmsm(S["M"], S["ip"])
    S["T"] = mp.tema_proiect(S, S["M"])
    S["cv"] = json.loads((RADACINA / "date" / "convertoare.json").read_text(encoding="utf-8"))
    return S


# ---------------------------------------------------------------- dimensionare_dcdc.m
def dimensionare_dcdc(S):
    T, B, cv, cel = S["T"], S["B"], S["cv"]["dcdc"], S["cel"]
    D = dict(U_dc=T["U_conv"], U_bat_min=B["U_min"], U_bat_max=B["U_max"], U_bat_nom=B["U_nom"])
    D["R_bat"] = B["Ns"] * cel["R_dc_mOhm"] * 1e-3 / B["Np"]
    D["f_s"] = cv["f_s_Hz"]
    D["N_faze"] = cv["N_faze"]
    W = T["n_m_Va"] * 2 * math.pi / 60
    D["T_motor_Pmax"] = T["P_nec_max"] / (T["N"] * W)
    L = mp.scalar(mp.punct_pmsm(S["M"], S["Pm"], W, D["T_motor_Pmax"]))
    D["eta_motor_Pmax"] = L["eta"]
    D["P1_motor_Pmax"] = L["P1"]
    D["I_motor_Pmax"] = L["I"]
    D["P_dc_max"] = T["N"] * L["P1"] / cv["eta_invertor"]
    D["P_bat_max"] = D["P_dc_max"] / cv["eta_dcdc_ipoteza"]
    D["D_max"] = 1 - D["U_bat_min"] / D["U_dc"]
    D["D_min"] = 1 - D["U_bat_max"] / D["U_dc"]
    D["D_nom"] = 1 - D["U_bat_nom"] / D["U_dc"]
    D["U_trecere"] = cv["U_trecere_rel"] * D["U_dc"]
    D["D_min_regl"] = 1 - cv["U_trecere_rel"]
    D["I_bat_max"] = D["P_bat_max"] / D["U_bat_min"]
    D["I_faza_max"] = D["I_bat_max"] / D["N_faze"]
    D["I_dc_max"] = D["P_dc_max"] / D["U_dc"]
    U_crit = min(max(D["U_dc"] / 2, D["U_bat_min"]), D["U_bat_max"])
    D["U_bat_ondulatie_max"] = U_crit
    D["D_ondulatie_max"] = 1 - U_crit / D["U_dc"]
    D["dI"] = cv["ondulatie_I_rel"] * D["I_faza_max"]
    D["L"] = U_crit * D["D_ondulatie_max"] / (D["dI"] * D["f_s"])
    D["I_varf_faza"] = D["I_faza_max"] + D["dI"] / 2
    D["W_L"] = 0.5 * D["L"] * D["I_varf_faza"] ** 2
    D["dU"] = cv["ondulatie_U_rel"] * D["U_dc"]
    D["C"] = D["I_dc_max"] * D["D_max"] / (D["dU"] * D["f_s"])
    md = cv["modul"]
    D["modul"] = md["nume"]
    D["ok_U_modul"] = md["U_DS_V"] >= D["U_dc"] / 0.8
    D["ok_I_modul"] = D["I_varf_faza"] <= cv["rezerva_curent"] * md["I_D_A"]
    I = D["I_faza_max"]
    D["I_rms_faza"] = math.sqrt(I ** 2 + D["dI"] ** 2 / 12)
    D["P_cond_faza"] = md["R_DS_on_cald_mOhm"] * 1e-3 * D["I_rms_faza"] ** 2
    if md["E_ref_U_V"] > 0 and md["E_ref_I_A"] > 0:
        D["P_com_faza"] = D["f_s"] * (md["E_on_mJ"] + md["E_off_mJ"]) * 1e-3 * (D["U_dc"] / md["E_ref_U_V"]) \
            * (I / md["E_ref_I_A"])
    else:
        D["P_com_faza"] = math.nan
    D["P_pierderi"] = D["N_faze"] * (D["P_cond_faza"] + D["P_com_faza"])
    D["eta_calc"] = D["P_dc_max"] / (D["P_dc_max"] + D["P_pierderi"])
    D["Dc_min"] = D["U_bat_min"] / D["U_dc"]
    D["Dc_max"] = D["U_bat_max"] / D["U_dc"]
    return D


# ---------------------------------------------------------------- ondulatie_invertor.m
def ondulatie_invertor(U_dc, L, f_pwm, V, n_unghi):
    T = 1 / f_pwm
    dI_pp = 0.0
    ms = 0.0
    for k in range(n_unghi):
        th = 2 * math.pi * k / n_unghi
        v = [V * math.cos(th - 0.0), V * math.cos(th - 2 * math.pi / 3), V * math.cos(th - 4 * math.pi / 3)]
        v0 = -(max(v) + min(v)) / 2
        d = [0.5 + (vx + v0) / U_dc for vx in v]
        tb = sorted([0.0] + [dx * T / 2 for dx in d] + [T - dx * T / 2 for dx in d] + [T])
        dm = (d[0] + d[1] + d[2]) / 3
        i, imin, imax, s1, s2 = 0.0, 0.0, 0.0, 0.0, 0.0
        for j in range(len(tb) - 1):
            h = tb[j + 1] - tb[j]
            if h <= 0:
                continue
            tm = (tb[j] + tb[j + 1]) / 2
            c = 1 - abs(2 * tm / T - 1)
            s = [1.0 if dx > c else 0.0 for dx in d]
            u = U_dc * ((s[0] - (s[0] + s[1] + s[2]) / 3) - (d[0] - dm))
            i2 = i + u * h / L
            s1 = s1 + h * (i + i2) / 2
            s2 = s2 + h * (i ** 2 + i * i2 + i2 ** 2) / 3
            i = i2
            imin = min(imin, i)
            imax = max(imax, i)
        dI_pp = max(dI_pp, imax - imin)
        ms = ms + (s2 / T - (s1 / T) ** 2)
    return dI_pp, math.sqrt(ms / n_unghi)


# ---------------------------------------------------------------- dimensionare_invertor.m
def dimensionare_invertor(S):
    M, Pm, T, cv, md = S["M"], S["Pm"], S["T"], S["cv"]["invertor"], S["cv"]["dcdc"]["modul"]
    rpm = 60 / (2 * math.pi)
    I = dict(U_dc=T["U_conv"], pp=Pm["pp"], L=Pm["Ld"], Rs=Pm["Rs"], psi=Pm["psi"])
    I["f_e_max"] = Pm["pp"] * M["n_max"] / 60
    I["n_esantioane"] = cv["esantioane_pe_perioada_el"]
    I["f_pwm"] = 1e3 * math.ceil(I["n_esantioane"] * I["f_e_max"] / 1e3)
    I["raport_f"] = I["f_pwm"] / I["f_e_max"]
    I["V_lin"] = I["U_dc"] / math.sqrt(3)
    I["V_m"] = Pm["V_m"]
    Vs = np.linspace(0, I["V_lin"], cv["ondulatie_n_tensiune"])
    dI = [ondulatie_invertor(I["U_dc"], I["L"], I["f_pwm"], float(V), cv["ondulatie_n_unghi"])[0] for V in Vs]
    I["V_sweep"] = Vs
    I["dI_sweep"] = np.array(dI)
    j = int(np.argmax(dI))
    I["dI_max"] = dI[j]
    I["V_dI_max"] = float(Vs[j])
    I["m_dI_max"] = I["V_dI_max"] / (I["U_dc"] / 2)
    I["dI_semipunte"] = I["U_dc"] / (8 * I["L"] * I["f_pwm"])
    pc = mp.puncte_caracteristice(S, M, Pm, T)
    W1 = T["n_m_Va"] / rpm
    W = np.array([W1] + [p["n"] / rpm for p in pc])
    Tq = np.array([T["P_nec_max"] / (T["N"] * W1)] + [p["T"] for p in pc])
    I["nume"] = ["dimensionare DC-DC (P_max la 100 km/h)"] + [p["nume"] for p in pc]
    L = mp.punct_pmsm(M, Pm, W, Tq)
    I.update(W=W, n=W * rpm, T=Tq, id=L["id"], iq=L["iq"], vd=L["vd"], vq=L["vq"], I_varf=L["I"],
             I_rms_fund=L["I"] / math.sqrt(2), U_faza=L["U"], m=L["U"] / (I["U_dc"] / 2), cos_phi=L["cos_phi"],
             P_el=L["P_el"], P1=L["P1"])
    r = [ondulatie_invertor(I["U_dc"], I["L"], I["f_pwm"], float(u), cv["ondulatie_n_unghi"]) for u in L["U"]]
    I["dI"] = np.array([x[0] for x in r])
    I["dI_rms"] = np.array([x[1] for x in r])
    I["dI_rel"] = I["dI"] / I["I_varf"]
    I["I_rms"] = np.sqrt(I["I_rms_fund"] ** 2 + I["dI_rms"] ** 2)
    I["I_rms_tranzistor"] = I["I_rms"] / math.sqrt(2)
    R_on = md["R_DS_on_cald_mOhm"] * 1e-3
    I["P_cond"] = 3 * R_on * I["I_rms"] ** 2
    I["P_com"] = 3 * I["f_pwm"] * (md["E_on_mJ"] + md["E_off_mJ"]) * 1e-3 * (I["U_dc"] / md["E_ref_U_V"]) \
        * (2 / math.pi * I["I_varf"] / md["E_ref_I_A"])
    I["P_inv"] = I["P_cond"] + I["P_com"]
    I["eta"] = I["P1"] / (I["P1"] + I["P_inv"])
    I["eta_ipoteza"] = S["cv"]["dcdc"]["eta_invertor"]
    I["P_dc_dim_calc"] = T["N"] * (I["P1"][0] + I["P_inv"][0])
    I["P_dc_dim_ipoteza"] = T["N"] * I["P1"][0] / I["eta_ipoteza"]
    I["I_FOC"] = Pm["I_FOC"]
    I["I_FOC_rms"] = Pm["I_FOC"] / math.sqrt(2)
    I["I_max_harta"] = Pm["I_max"]
    I["modul"] = md["nume"]
    I["I_D"] = md["I_D_A"]
    I["rezerva"] = S["cv"]["dcdc"]["rezerva_curent"]
    I["I_varf_tranz_Mmax"] = I["I_FOC"] + I["dI_max"] / 2
    I["I_varf_tranz_dim"] = I["I_varf"][0] + I["dI"][0] / 2
    I["ok_U_modul"] = md["U_DS_V"] >= I["U_dc"] / 0.8
    I["ok_I_Mmax"] = I["I_varf_tranz_Mmax"] <= I["I_D"]
    I["ok_I_Mmax_rezerva"] = I["I_varf_tranz_Mmax"] <= I["rezerva"] * I["I_D"]
    I["ok_I_dim_rezerva"] = I["I_varf_tranz_dim"] <= I["rezerva"] * I["I_D"]
    return I


# ---------------------------------------------------------------- sim_invertor_comutatie.m
def sim_invertor_comutatie(I, md, sc):
    q = 0
    U, L, Rs, psi = I["U_dc"], I["L"], I["Rs"], I["psi"]
    we = I["pp"] * float(I["W"][q])
    id_, iq, vd, vq = (float(I[k][q]) for k in ("id", "iq", "vd", "vq"))
    npp = sc["pasi_pe_perioada_pwm"]
    Tp = 1 / I["f_pwm"]
    dt = Tp / npp
    fe = we / (2 * math.pi)
    n_per = math.ceil(sc["perioade_el"] * I["f_pwm"] / fe)
    n = n_per * npp
    k0 = n - int(math.floor(1 / (fe * dt) + 0.5))
    fi = (0.0, 2 * math.pi / 3, 4 * math.pi / 3)
    R_on = md["R_DS_on_cald_mOhm"] * 1e-3
    Ecom = 0.5 * (md["E_on_mJ"] + md["E_off_mJ"]) * 1e-3 * (U / md["E_ref_U_V"]) / md["E_ref_I_A"]
    i = [id_ * math.cos(-f) - iq * math.sin(-f) for f in fi]
    d = [0.5, 0.5, 0.5]
    s_v = [1.0, 1.0, 1.0]
    rmin, rmax, per_in, dI_pp = math.inf, -math.inf, False, 0.0
    S_i2 = [0.0, 0.0, 0.0]
    S_r = S_r2 = S_p = E = I_varf = 0.0
    cnt = 0
    sal = sc["salvare"]
    t_, IA, IB, IC, RA, SA = [], [], [], [], [], []
    for k in range(1, n + 1):
        tk = (k - 1) * dt
        faza = (k - 1) % npp
        if faza == 0:
            if per_in:
                dI_pp = max(dI_pp, rmax - rmin)
            per_in = (k - 1) >= k0
            rmin, rmax = math.inf, -math.inf
            thm = we * (tk + Tp / 2)
            v = [vd * math.cos(thm - f) - vq * math.sin(thm - f) for f in fi]
            v0 = -(max(v) + min(v)) / 2
            d = [0.5 + (vx + v0) / U for vx in v]
        purt = 1 - abs(2 * faza / npp - 1)
        s = [1.0 if dx > purt else 0.0 for dx in d]
        th = we * tk
        e = [-we * psi * math.sin(th - f) for f in fi]
        r = i[0] - (id_ * math.cos(th) - iq * math.sin(th))
        rmin = min(rmin, r)
        rmax = max(rmax, r)
        if k > k0:
            cnt += 1
            S_i2 = [S_i2[x] + i[x] ** 2 for x in range(3)]
            S_r = S_r + r
            S_r2 = S_r2 + r ** 2
            S_p = S_p + U * (s[0] * i[0] + s[1] * i[1] + s[2] * i[2])
            I_varf = max(I_varf, abs(i[0]))
            for x in range(3):
                if s[x] != s_v[x]:
                    E = E + Ecom * abs(i[x])
        if (k - 1) % sal == 0:
            t_.append(tk)
            IA.append(i[0])
            IB.append(i[1])
            IC.append(i[2])
            RA.append(r)
            SA.append(s[0])
        u0 = [U * (sx - 0.5) for sx in s]
        un = (u0[0] + u0[1] + u0[2]) / 3
        i = [i[x] + (u0[x] - un - Rs * i[x] - e[x]) / L * dt for x in range(3)]
        s_v = s
    if per_in:
        dI_pp = max(dI_pp, rmax - rmin)
    R = dict(t=np.array(t_), IA=np.array(IA), IB=np.array(IB), IC=np.array(IC), RA=np.array(RA), SA=np.array(SA))
    R.update(f_e=fe, n_perioade=n_per, dt=dt, t_end=n * dt, t_eval=cnt * dt, I_varf=I_varf)
    R["I_rms"] = math.sqrt(S_i2[0] / cnt)
    R["I_rms_teoretic"] = float(I["I_rms"][q])
    R["dI_pp"] = dI_pp
    R["dI_pp_teoretic"] = float(I["dI"][q])
    R["dI_rms"] = math.sqrt(S_r2 / cnt - (S_r / cnt) ** 2)
    R["dI_rms_teoretic"] = float(I["dI_rms"][q])
    R["P_dc"] = S_p / cnt
    R["P_el_teoretic"] = float(I["P_el"][q])
    R["P_cond"] = R_on * (S_i2[0] + S_i2[1] + S_i2[2]) / cnt
    R["P_cond_teoretic"] = float(I["P_cond"][q])
    R["P_com"] = E / (cnt * dt)
    R["P_com_teoretic"] = float(I["P_com"][q])
    return R


# ---------------------------------------------------------------- dimensionare_incarcator.m
def dimensionare_incarcator(S):
    B, cel, ic = S["B"], S["cel"], S["cv"]["incarcator"]
    C = dict(P_AC=ic["P_AC_W"], U_AC=ic["U_AC_V"], U_dc=ic["U_dc_PFC_V"])
    C["U_dc_min_PFC"] = math.sqrt(2) * C["U_AC"]
    C["ok_U_PFC"] = C["U_dc"] > C["U_dc_min_PFC"] and C["U_dc"] > B["U_max"]
    C["P_bat"] = C["P_AC"] * ic["eta_PFC"] * ic["eta_buck"]
    C["U_CV"] = B["Ns"] * cel["U_max"]
    C["I_CC"] = C["P_bat"] / C["U_CV"]
    C["C_rate"] = C["I_CC"] / B["Cap_Ah"]
    C["I_cel_CC"] = C["I_CC"] / B["Np"]
    C["I_taiere"] = ic["I_taiere_celula_A"] * B["Np"]
    C["D_min"] = B["U_min"] / C["U_dc"]
    C["D_max"] = C["U_CV"] / C["U_dc"]
    Dc = min(max(0.5, C["D_min"]), C["D_max"])
    C["h"] = ic["ondulatie_I_rel"] * C["I_CC"]
    C["L"] = C["U_dc"] * Dc * (1 - Dc) / (C["h"] * ic["f_s_max_Hz"])
    C["f_la_U_nom"] = C["U_dc"] * (B["U_nom"] / C["U_dc"]) * (1 - B["U_nom"] / C["U_dc"]) / (C["h"] * C["L"])
    C["R_bat"] = B["Ns"] * cel["R_dc_mOhm"] * 1e-3 / B["Np"]
    C["Q"] = B["Cap_Ah"] * 3600
    C["U_0"] = B["Ns"] * ic["OCV_celula_SOC0_V"]
    C["C_eq"] = C["Q"] / (C["U_CV"] - C["U_0"])
    C["tau_CV"] = C["R_bat"] * C["C_eq"]
    C["SOC0"] = ic["SOC_initial"]
    C["SOC_CC"] = (C["U_CV"] - C["R_bat"] * C["I_CC"] - C["U_0"]) / (C["U_CV"] - C["U_0"])
    C["t_CC"] = (C["SOC_CC"] - C["SOC0"]) * C["Q"] / C["I_CC"]
    C["t_CV"] = C["tau_CV"] * math.log(C["I_CC"] / C["I_taiere"])
    C["t_total"] = C["t_CC"] + C["t_CV"]
    return C


# ---------------------------------------------------------------- sim_incarcare_medie.m
def sim_incarcare_medie(C, dt):
    ic_P = C["P_bat"] / C["P_AC"]
    OCV = C["U_0"] + (C["U_CV"] - C["U_0"]) * C["SOC0"]
    OCV0 = OCV
    nmax = math.ceil(20 * 3600 / dt)
    t, I, U, SOC = [], [], [], []
    tk = 0.0
    t_CC = math.nan
    k = 0
    E_bat = 0.0
    while k < nmax:
        Ik = min(C["I_CC"], (C["U_CV"] - OCV) / C["R_bat"])
        if Ik < C["I_taiere"]:
            break
        k += 1
        t.append(tk)
        I.append(Ik)
        U.append(OCV + C["R_bat"] * Ik)
        SOC.append((OCV - C["U_0"]) / (C["U_CV"] - C["U_0"]))
        if Ik < C["I_CC"] and math.isnan(t_CC):
            t_CC = tk
        if Ik >= C["I_CC"]:
            OCV_nou = OCV + C["I_CC"] * dt / C["C_eq"]
            E_bat = E_bat + C["I_CC"] * ((OCV + OCV_nou) / 2 + C["R_bat"] * C["I_CC"]) * dt
        else:
            OCV_nou = C["U_CV"] - (C["U_CV"] - OCV) * math.exp(-dt / C["tau_CV"])
            E_bat = E_bat + C["U_CV"] * C["C_eq"] * (OCV_nou - OCV)
        OCV = OCV_nou
        tk = tk + dt
    R = dict(t=np.array(t), I=np.array(I), U=np.array(U), SOC=np.array(SOC))
    R["P_bat"] = R["U"] * R["I"]
    R["P_AC"] = R["P_bat"] / ic_P
    R["t_CC"] = t_CC
    R["t_total"] = t[-1] + dt
    R["SOC_final"] = (OCV - C["U_0"]) / (C["U_CV"] - C["U_0"])
    R["E_bat"] = E_bat
    R["E_AC"] = E_bat / ic_P
    R["E_stocata"] = C["C_eq"] * (OCV ** 2 - OCV0 ** 2) / 2
    R["E_pierderi_bat"] = R["E_bat"] - R["E_stocata"]
    return R


# ---------------------------------------------------------------- sim_incarcare_comutatie.m
def sim_incarcare_comutatie(C, sc):
    dt = sc["dt"]
    n = int(math.floor(sc["t_end"] / dt + 0.5))
    Cs = C["C_eq"] / sc["k_timp"]
    R = dict(C_s=Cs, tau_s=C["R_bat"] * Cs)
    OCV = C["U_CV"] - C["R_bat"] * C["I_CC"] - C["I_CC"] * sc["t_CC_s"] / Cs
    R["OCV0"] = OCV
    wc = 2 * math.pi * sc["fc_U_Hz"]
    Kp = sc["Kp_R"] / C["R_bat"]
    Ki = wc / abs(C["R_bat"] + 1 / (1j * wc * Cs))
    R["Kp"], R["Ki"] = Kp, Ki
    i, s, z, h = 0.0, 1, C["I_CC"] / Ki, C["h"]
    Uf = OCV
    tf = sc["tau_filtru_s"]
    tfi = sc["tau_filtru_I_s"]
    If = 0.0
    oprit = False
    t_stop = math.nan
    Rb, UCV, ICC, Udc, L = C["R_bat"], C["U_CV"], C["I_CC"], C["U_dc"], C["L"]
    t_, I_, U_, Iref_, S_ = [0.0], [i], [OCV], [ICC], [s]
    nr = 0
    nr_cc = 0
    t_CC = math.nan
    k_cc = int(math.floor(sc["t_CC_s"] * 0.9 / dt + 0.5))
    sal = sc["salvare"]
    for k in range(1, n + 1):
        U = OCV + Rb * i
        Uf = Uf + (U - Uf) * dt / tf
        e = UCV - Uf
        iu = Kp * e + Ki * z
        Iref = min(max(iu, 0.0), ICC)
        if iu == Iref or (iu > ICC and e < 0) or (iu < 0 and e > 0):
            z = z + e * dt
        if math.isnan(t_CC) and Iref < 0.99 * ICC:
            t_CC = (k - 1) * dt
        If = If + (i - If) * dt / tfi
        if not oprit and not math.isnan(t_CC) and If < C["I_taiere"]:
            oprit = True
            t_stop = (k - 1) * dt
        s_vechi = s
        if oprit:
            s = 0
            Iref = 0.0
        elif i >= Iref + h / 2:
            s = 0
        elif i <= Iref - h / 2:
            s = 1
        if s == 1 and s_vechi == 0:
            nr += 1
        di = (s * Udc - U) / L
        i = i + di * dt
        if i < 0:
            i = 0.0
        OCV = OCV + i * dt / Cs
        if k % sal == 0:
            t_.append(k * dt)
            I_.append(i)
            U_.append(OCV + Rb * i)
            Iref_.append(Iref)
            S_.append(s)
        if k == k_cc:
            nr_cc = nr
    R.update(t=np.array(t_), I=np.array(I_), U=np.array(U_), Iref=np.array(Iref_), s=np.array(S_))
    R["t_CC"] = t_CC
    R["t_stop"] = t_stop
    R["t_stop_teoretic"] = sc["t_CC_s"] + R["tau_s"] * math.log(ICC / C["I_taiere"])
    R["f_CC"] = nr_cc / (sc["t_CC_s"] * 0.9)
    R["f_CC_teoretic"] = Udc * (UCV / Udc) * (1 - UCV / Udc) / (h * L)
    tt = sc["t_CC_s"] + R["tau_s"]
    m = np.abs(R["t"] - tt) <= 1 / R["f_CC"]
    R["I_med_tau"] = float(np.mean(R["I"][m]))
    R["I_med_tau_teoretic"] = ICC * math.exp(-1)
    R["U_final"] = float(R["U"][-1])
    return R


# ---------------------------------------------------------------- sim_dcdc_comutatie.m
def sim_dcdc_comutatie(D, sc):
    N, L, Cdc, Udc_ref, Rb, U0 = D["N_faze"], D["L"], D["C"], D["U_dc"], D["R_bat"], sc["U_bat_V"]
    dt = sc["dt"]
    n = int(math.floor(sc["t_end"] / dt + 0.5))
    npp = int(math.floor(1 / (D["f_s"] * dt) + 0.5))
    wci = 2 * math.pi * sc["fc_I_Hz"]
    Kpi = L * wci
    Kii = Kpi * wci / 10
    wcu = 2 * math.pi * sc["fc_U_Hz"]
    Kpu = Cdc * wcu
    Kiu = Kpu * wcu / 5
    Imax = 1.2 * D["I_bat_max"]
    i = [0.0] * N
    zi = [0.0] * N
    u = Udc_ref
    zu = 0.0
    dec = [int(math.floor((q * npp) / N + 0.5)) for q in range(N)]
    fer = [(sc["t_franare"] - 1e-3, sc["t_franare"]), (sc["t_end"] - 1e-3, sc["t_end"])]
    A = [[0.0] * 4 for _ in range(2)]
    mn = [[math.inf] * 3 for _ in range(2)]
    mx = [[-math.inf] * 3 for _ in range(2)]
    cnt = [0, 0]
    t_, IL, UDC, IB, UB, DD, P_ = [0.0], [[0.0] * N], [u], [0.0], [U0], [0.0], [0.0]
    sal = sc["salvare"]
    d = [0.0] * N
    for k in range(1, n + 1):
        tk = (k - 1) * dt
        if tk < sc["t_tractiune"]:
            P = 0.0
        elif tk < sc["t_tractiune"] + sc["t_rampa"]:
            P = D["P_dc_max"] * (tk - sc["t_tractiune"]) / sc["t_rampa"]
        elif tk < sc["t_franare"]:
            P = D["P_dc_max"]
        elif tk < sc["t_franare"] + sc["t_rampa"]:
            P = D["P_dc_max"] - (1 + sc["P_franare_rel"]) * D["P_dc_max"] * (tk - sc["t_franare"]) / sc["t_rampa"]
        else:
            P = -sc["P_franare_rel"] * D["P_dc_max"]
        isarc = P / u
        ib = sum(i)
        Ub = U0 - Rb * ib
        eu = Udc_ref - u
        ic = Kpu * eu + Kiu * zu
        iref = (P + u * ic) / Ub
        iref_s = min(max(iref, -Imax), Imax)
        if iref == iref_s or (iref > Imax and eu < 0) or (iref < -Imax and eu > 0):
            zu = zu + eu * dt
        s = [0] * N
        for q in range(N):
            ei = iref_s / N - i[q]
            v = Kpi * ei + Kii * zi[q]
            dq = 1 - (Ub - v) / u
            d[q] = min(max(dq, 0.0), 1.0)
            if dq == d[q] or (dq > 1 and ei < 0) or (dq < 0 and ei > 0):
                zi[q] = zi[q] + ei * dt
            faza = (k - 1 + dec[q]) % npp
            purt = 1 - abs(2 * faza / npp - 1)
            s[q] = 1 if d[q] > purt else 0
        di = [(Ub - (1 - s[q]) * u) / L for q in range(N)]
        du = (sum((1 - s[q]) * i[q] for q in range(N)) - isarc) / Cdc
        i = [i[q] + di[q] * dt for q in range(N)]
        u = u + du * dt
        for w in range(2):
            if fer[w][0] < k * dt <= fer[w][1] + dt / 2:
                v3 = (i[0], sum(i), u)
                for c, val in enumerate((i[0], sum(i), u, d[0])):
                    A[w][c] += val
                for c in range(3):
                    mn[w][c] = min(mn[w][c], v3[c])
                    mx[w][c] = max(mx[w][c], v3[c])
                cnt[w] += 1
        if k % sal == 0:
            t_.append(k * dt)
            IL.append(list(i))
            UDC.append(u)
            IB.append(sum(i))
            UB.append(U0 - Rb * sum(i))
            DD.append(d[0])
            P_.append(P)
    R = dict(t=np.array(t_), IL=np.array(IL), UDC=np.array(UDC), IB=np.array(IB), UB=np.array(UB), D=np.array(DD),
             P=np.array(P_), Kpi=Kpi, Kii=Kii, Kpu=Kpu, Kiu=Kiu, np=npp)

    def indicatori(w):
        med = [a / cnt[w] for a in A[w]]
        X = dict(I_faza_med=med[0], dI_faza=mx[w][0] - mn[w][0], dI_bat=mx[w][1] - mn[w][1],
                 dU_dc=mx[w][2] - mn[w][2], U_dc_med=med[2], I_bat_med=med[1])
        X["U_bat_med"] = U0 - Rb * X["I_bat_med"]
        X["D_med"] = med[3]
        X["D_teoretic"] = 1 - X["U_bat_med"] / D["U_dc"]
        X["dI_faza_teoretic"] = X["U_bat_med"] * X["D_teoretic"] / (D["L"] * D["f_s"])
        return X

    R["tr"] = indicatori(0)
    R["rec"] = indicatori(1)
    m1 = R["t"] >= sc["t_tractiune"]                 # de la prima schimbare de sarcină până la sfârșit
    R["U_dc_min"] = float(R["UDC"][m1].min())
    R["U_dc_max"] = float(R["UDC"][m1].max())
    return R


def calculeaza_tot(cu_simulari=True):
    S = incarca_date4()
    R = dict(S=S, D=dimensionare_dcdc(S), I=dimensionare_invertor(S), C=dimensionare_incarcator(S))
    if cu_simulari:
        sim = S["cv"]["simulare"]
        R["Im"] = sim_incarcare_medie(R["C"], S["cv"]["incarcator"]["dt_medie_s"])
        R["Ic"] = sim_incarcare_comutatie(R["C"], sim["incarcare"])
        R["Dc"] = sim_dcdc_comutatie(R["D"], sim["dcdc"])
        R["Ii"] = sim_invertor_comutatie(R["I"], S["cv"]["dcdc"]["modul"], sim["invertor"])
    return R
