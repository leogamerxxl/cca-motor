function H = incalzire(S, Mc, P, T, B)
%INCALZIRE Căldura produsă de pierderile PMSM și creșterea de temperatură (curs C3, VIII): Q = m*c*dT.
%   Calcul adiabatic (fără răcire) pentru UN motor, cu temperatura considerată uniformă în toată masa lui,
%   în patru regimuri. Pierderile din cupru (în înfășurare) sunt date separat de cele din fier și mecanice.
%   B – simularea accelerării (SIMULARE_ACCELERARE), cu pierderile pe eșantioane.
r = S.C2.r;  k_rd = T.k_rd;  N = T.N;  mc = Mc.masa * Mc.c;   % [J/K] capacitatea termică

% 1) accelerarea 0–100 km/h din simularea B
m100 = B.v <= 100 / 3.6;
t = B.t(m100);
H.acc.durata = t(end);
H.acc.Q_Cu = trapz(t, B.P_Cu(m100));
H.acc.Q_Fe = trapz(t, B.P_Fe(m100));
H.acc.Q_fv = trapz(t, B.P_fv(m100));
H.acc.Q  = H.acc.Q_Cu + H.acc.Q_Fe + H.acc.Q_fv;
H.acc.P_med = H.acc.Q / t(end);
H.acc.dT = H.acc.Q / mc;

% 2) cuplul maxim la viteza de colț, durata de vârf din catalog
H.varf = regim(punct_pmsm(Mc, P, Mc.W_c, Mc.M_max), Mc.W_c, Mc.M_max, S.mot.durata_varf_s, mc);
% 3) rulare continuă cu v_max (cuplul împărțit egal pe motoare); durata: 1 minut
W = T.n_m_vmax * 2*pi / 60;
H.vmax = regim(punct_pmsm(Mc, P, W, T.M_nec_n / N), W, T.M_nec_n / N, 60, mc);
% 4) ciclul P3: rulare cu 50 km/h pe toată durata palierului
W = S.R3.V1 / r * k_rd;
Tm = S.R3.Ft1p * r / (N * k_rd * T.eta_rd);
H.p3 = regim(punct_pmsm(Mc, P, W, Tm), W, Tm, S.R3.t12, mc);
H.mc = mc;
end

function R = regim(L, W, Tq, durata, mc)
R.n = W * 60 / (2*pi);  R.T = Tq;  R.durata = durata;
R.id = L.id;  R.I = L.I;
R.P_Cu = L.P_Cu;  R.P_Fe = L.P_Fe;  R.P_fv = L.P_fv;  R.SP = L.SP;  R.eta = L.eta;
R.cota_Cu = L.P_Cu / L.SP;
R.Q = L.SP * durata;  R.Q_Cu = L.P_Cu * durata;
R.dT = R.Q / mc;                 % creșterea medie de temperatură pe durata regimului, fără răcire
R.dT_min = L.SP * 60 / mc;       % creșterea de temperatură într-un minut, fără răcire
end
