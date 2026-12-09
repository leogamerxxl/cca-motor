function R = sim_invertor_comutatie(I, md, sc)
%SIM_INVERTOR_COMUTATIE Invertorul trifazat cu comutație, cu sarcina R-L-t.e.m. a PMSM în punctul de dimensionare.
%   I – DIMENSIONAREA_INVERTOR (punctul 1: P_max la 100 km/h), md – modulul SiC, sc – parametrii simulării.
%   Fiecare fază a motorului (L_d = L_q = L, neutru izolat):
%     u_xn = R_s*i_x + L di_x/dt + e_x,   e_x = -w_e*psi*sin(theta - phi_x),   phi_x = 0, 2*pi/3, 4*pi/3
%     u_x0 = U_dc*(s_x - 1/2),  u_xn = u_x0 - (u_a0 + u_b0 + u_c0)/3
%   Comanda (în buclă deschisă, viteza constantă): tensiunile v_d, v_q ale punctului (PUNCT_PMSM), transformate în
%   v_x = v_d*cos(theta - phi_x) - v_q*sin(theta - phi_x) la mijlocul fiecărei perioade de comutație, plus injecția
%   min-max; d_x = 1/2 + (v_x + v_0)/U_dc; purtătoarea triunghiulară se calculează din numărul pasului.
%   Curenții pornesc din valorile staționare ale punctului (i_d, i_q); integrare Euler cu pas fix T_pwm/np.
%   Mărimile se calculează pe ultima perioadă electrică:
%     ondulația = i_a - fundamentala (i_d*cos(theta) - i_q*sin(theta)), vârf-vârf pe fiecare perioadă de comutație;
%     P_dc = media lui U_dc*(s_a*i_a + s_b*i_b + s_c*i_c);  P_cond = R_DS(on)*sum(media lui i_x^2);
%     P_com: la fiecare comutare a unui braț energia (E_on + E_off)/2 scalată cu U_dc și |i_x|.

q = 1;
U = I.U_dc;  L = I.L;  Rs = I.Rs;  psi = I.psi;
we = I.pp * I.W(q);
id = I.id(q);  iq = I.iq(q);  vd = I.vd(q);  vq = I.vq(q);
np = sc.pasi_pe_perioada_pwm;
Tp = 1 / I.f_pwm;  dt = Tp / np;
fe = we / (2*pi);
n_per = ceil(sc.perioade_el * I.f_pwm / fe);         % perioade de comutație simulate
n = n_per * np;
k0 = n - round(1 / (fe * dt));                      % începutul ultimei perioade electrice (pasul k0 + 1)
fi = [0, 2*pi/3, 4*pi/3];
R_on = md.R_DS_on_cald_mOhm * 1e-3;
Ecom = 0.5 * (md.E_on_mJ + md.E_off_mJ) * 1e-3 * (U / md.E_ref_U_V) / md.E_ref_I_A;   % [J/A] pe comutare
i = id * cos(-fi) - iq * sin(-fi);
d = [0.5, 0.5, 0.5];  s_v = [1, 1, 1];
rmin = inf;  rmax = -inf;  per_in = false;  dI_pp = 0;
S_i2 = [0, 0, 0];  S_r = 0;  S_r2 = 0;  S_p = 0;  E = 0;  I_varf = 0;  cnt = 0;
ns = floor(n / sc.salvare) + 1;
t_ = zeros(ns, 1);  IA = t_;  IB = t_;  IC = t_;  RA = t_;  SA = t_;
j = 0;
for k = 1:n
    tk = (k - 1) * dt;
    faza = mod(k - 1, np);
    if faza == 0
        if per_in, dI_pp = max(dI_pp, rmax - rmin); end
        per_in = (k - 1) >= k0;
        rmin = inf;  rmax = -inf;
        thm = we * (tk + Tp / 2);
        v = vd * cos(thm - fi) - vq * sin(thm - fi);
        v0 = -(max(v) + min(v)) / 2;
        d = 0.5 + (v + v0) / U;
    end
    purt = 1 - abs(2 * faza / np - 1);
    s = double(d > purt);
    th = we * tk;
    e = -we * psi * sin(th - fi);
    r = i(1) - (id * cos(th) - iq * sin(th));
    rmin = min(rmin, r);  rmax = max(rmax, r);
    if k > k0
        cnt = cnt + 1;
        S_i2 = S_i2 + i.^2;
        S_r = S_r + r;  S_r2 = S_r2 + r^2;
        S_p = S_p + U * (s(1) * i(1) + s(2) * i(2) + s(3) * i(3));
        I_varf = max(I_varf, abs(i(1)));
        for x = 1:3
            if s(x) ~= s_v(x), E = E + Ecom * abs(i(x)); end
        end
    end
    if mod(k - 1, sc.salvare) == 0
        j = j + 1;
        t_(j) = tk;  IA(j) = i(1);  IB(j) = i(2);  IC(j) = i(3);  RA(j) = r;  SA(j) = s(1);
    end
    u0 = U * (s - 0.5);
    un = (u0(1) + u0(2) + u0(3)) / 3;
    di = (u0 - un - Rs * i - e) / L;
    i = i + di * dt;
    s_v = s;
end
if per_in, dI_pp = max(dI_pp, rmax - rmin); end
R.t = t_(1:j);  R.IA = IA(1:j);  R.IB = IB(1:j);  R.IC = IC(1:j);  R.RA = RA(1:j);  R.SA = SA(1:j);
R.f_e = fe;  R.n_perioade = n_per;  R.dt = dt;  R.t_end = n * dt;  R.t_eval = cnt * dt;
R.I_varf = I_varf;
R.I_rms = sqrt(S_i2(1) / cnt);
R.I_rms_teoretic = I.I_rms(q);
R.dI_pp = dI_pp;
R.dI_pp_teoretic = I.dI(q);
R.dI_rms = sqrt(S_r2 / cnt - (S_r / cnt)^2);
R.dI_rms_teoretic = I.dI_rms(q);
R.P_dc = S_p / cnt;
R.P_el_teoretic = I.P_el(q);
R.P_cond = R_on * (S_i2(1) + S_i2(2) + S_i2(3)) / cnt;
R.P_cond_teoretic = I.P_cond(q);
R.P_com = E / (cnt * dt);
R.P_com_teoretic = I.P_com(q);
end
