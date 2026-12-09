function I = dimensionare_invertor(S)
%DIMENSIONARE_INVERTOR Invertorul trifazat SiC care alimentează un motor PMSM YM720 (P5-P6).
%   Punte trifazată cu 3 semipunți (câte un modul pe fază, același modul ca la DC-DC), comandă vectorială,
%   modulație sinusoidală cu injecție min-max (echivalentă cu SVPWM).
%   Frecvența de comutație:  f_e,max = p*n_max/60,  f_pwm = 12*f_e,max rotunjit în sus la kHz
%   (cel puțin 12 eșantioane ale comenzii pe perioada electrică). Modelul Simscape folosește aceeași valoare:
%   simulink/parametri_tractiune.m preia p.finv = I.f_pwm.
%   Tensiunea de fază maximă în zona liniară (injecție min-max): V_lin = U_dc/sqrt(3).
%   Ondulația curentului: ONDULATIE_INVERTOR, cu L = L_d = L_q.
%   Pierderi pe invertor (3 brațe; în fiecare braț curentul trece prin unul dintre cele două tranzistoare):
%     conducție  P_cond = 3 * R_DS(on) * I_rms^2,  I_rms^2 = I_vârf^2/2 + dI_rms^2
%     comutație  P_com  = 3 * f_pwm * (E_on + E_off) * (U_dc/U_ref) * (2/pi * I_vârf / I_ref)
%   Punctele: 1 – punctul de dimensionare al DC-DC (P_max la 100 km/h), 2..7 – punctele caracteristice ale
%   etapei 3 (PUNCTE_CARACTERISTICE): nominal, cuplu maxim la viteza de colț, P_max la n_max, v_max, 100 și 50 km/h.

M = S.M;  Pm = S.Pm;  T = S.T;  cv = S.cv.invertor;  md = S.cv.dcdc.modul;
rpm = 60 / (2*pi);
I.U_dc = T.U_conv;
I.pp = Pm.pp;  I.L = Pm.Ld;  I.Rs = Pm.Rs;  I.psi = Pm.psi;
I.f_e_max = Pm.pp * M.n_max / 60;
I.n_esantioane = cv.esantioane_pe_perioada_el;
I.f_pwm = 1e3 * ceil(I.n_esantioane * I.f_e_max / 1e3);
I.raport_f = I.f_pwm / I.f_e_max;                   % perioade de comutație pe perioada electrică la n_max
I.V_lin = I.U_dc / sqrt(3);
I.V_m = Pm.V_m;

% ondulația: cea mai mare pe tot domeniul de tensiune (0 ... V_lin) și formula semipunții cu m = 0,5
Vs = linspace(0, I.V_lin, cv.ondulatie_n_tensiune);
dI = zeros(size(Vs));
for j = 1:numel(Vs)
    dI(j) = ondulatie_invertor(I.U_dc, I.L, I.f_pwm, Vs(j), cv.ondulatie_n_unghi);
end
I.V_sweep = Vs;  I.dI_sweep = dI;
[I.dI_max, j] = max(dI);
I.V_dI_max = Vs(j);
I.m_dI_max = I.V_dI_max / (I.U_dc / 2);             % indicele de modulație m = V/(U_dc/2)
I.dI_semipunte = I.U_dc / (8 * I.L * I.f_pwm);      % formula semipunții (convertorul c.c.-c.c. cu o semipunte, m = 0,5), pentru comparație

% punctele de funcționare
W = [T.n_m_Va / rpm, 0, 0, 0, 0, 0, 0];
Tq = [T.P_nec_max / (T.N * W(1)), 0, 0, 0, 0, 0, 0];
pc = puncte_caracteristice(S, M, Pm, T);
I.nume = [{'dimensionare DC-DC (P_max la 100 km/h)'}, {pc.nume}];
for q = 1:numel(pc)
    W(q + 1) = pc(q).n / rpm;
    Tq(q + 1) = pc(q).T;
end
L = punct_pmsm(M, Pm, W, Tq);
I.W = W;  I.n = W * rpm;  I.T = Tq;
I.id = L.id;  I.iq = L.iq;  I.vd = L.vd;  I.vq = L.vq;
I.I_varf = L.I;  I.I_rms_fund = L.I / sqrt(2);
I.U_faza = L.U;  I.m = L.U / (I.U_dc / 2);  I.cos_phi = L.cos_phi;
I.P_el = L.P_el;  I.P1 = L.P1;
I.dI = zeros(size(W));  I.dI_rms = zeros(size(W));
for q = 1:numel(W)
    [I.dI(q), I.dI_rms(q)] = ondulatie_invertor(I.U_dc, I.L, I.f_pwm, L.U(q), cv.ondulatie_n_unghi);
end
I.dI_rel = I.dI ./ I.I_varf;
I.I_rms = sqrt(I.I_rms_fund.^2 + I.dI_rms.^2);
I.I_rms_tranzistor = I.I_rms / sqrt(2);             % fiecare tranzistor conduce o jumătate din perioada electrică

% pierderile și randamentul
R_on = md.R_DS_on_cald_mOhm * 1e-3;
I.P_cond = 3 * R_on * I.I_rms.^2;
I.P_com = 3 * I.f_pwm * (md.E_on_mJ + md.E_off_mJ) * 1e-3 * (I.U_dc / md.E_ref_U_V) * (2 / pi * I.I_varf / md.E_ref_I_A);
I.P_inv = I.P_cond + I.P_com;
I.eta = I.P1 ./ (I.P1 + I.P_inv);
I.eta_ipoteza = S.cv.dcdc.eta_invertor;
% la punctul de dimensionare: puterea din circuitul intermediar a celor N invertoare, calculată și cu ipoteza
I.P_dc_dim_calc = T.N * (I.P1(1) + I.P_inv(1));
I.P_dc_dim_ipoteza = T.N * I.P1(1) / I.eta_ipoteza;

% curenții și verificarea modulului
I.I_FOC = Pm.I_FOC;  I.I_FOC_rms = Pm.I_FOC / sqrt(2);  I.I_max_harta = Pm.I_max;
I.modul = md.nume;
I.I_D = md.I_D_A;  I.rezerva = S.cv.dcdc.rezerva_curent;
I.I_varf_tranz_Mmax = I.I_FOC + I.dI_max / 2;       % la limita FOC, cu ondulația cea mai mare (acoperitor)
I.I_varf_tranz_dim = I.I_varf(1) + I.dI(1) / 2;
I.ok_U_modul = md.U_DS_V >= I.U_dc / 0.8;
I.ok_I_Mmax = I.I_varf_tranz_Mmax <= I.I_D;
I.ok_I_Mmax_rezerva = I.I_varf_tranz_Mmax <= I.rezerva * I.I_D;
I.ok_I_dim_rezerva = I.I_varf_tranz_dim <= I.rezerva * I.I_D;
end
