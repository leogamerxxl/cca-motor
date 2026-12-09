function P = identificare_pmsm(Mc, ip)
%IDENTIFICARE_PMSM Parametrii d-q ai PMSM YM720 (aceiași ca în modelul Simscape din ../../simulink).
%   P = identificare_pmsm(Mc, ip), cu Mc din CALIBRARE_PIERDERI.
%   Modelul d-q (valori de vârf pe fază, L_d = L_q, magneți de suprafață):
%     v_d = Rs*i_d - w_e*L_q*i_q,   v_q = Rs*i_q + w_e*(L_d*i_d + psi),   T_em = 1,5*p*psi*i_q = K_t*i_q
%   p, L_d, L_q, psi, kV sunt IPOTEZE (ip.pmsm, sursa în ip.surse.pmsm). Rs rezultă din pierderile în cupru
%   la punctul nominal (CALIBRARE_PIERDERI): 1,5*Rs*(M_n/K_t)^2 = P_Cu_n.
q = ip.pmsm;
P.pp = q.pp;  P.Ld = q.Ld_H;  P.Lq = q.Lq_H;  P.psi = q.psi_Wb;  P.kV = q.kV;
P.Kt = 1.5 * P.pp * P.psi;                         % [Nm/A]
P.U_dc = Mc.U_dc;
P.V_m = P.kV * P.U_dc / sqrt(3);                   % [V] tensiunea de fază maximă (vârf) a invertorului
iq_cat = Mc.M_n / P.Kt;
P.Rs = Mc.P_Cu_n / (1.5 * iq_cat^2);               % [Ohm]
P.tau_s = P.Ld / P.Rs;                             % [s] constanta de timp electrică a statorului
P.I_FOC = Mc.M_max / P.Kt;                         % limita de curent din FOC (Simulink): T_em = M_max
P.I_max = (Mc.M_max + Mc.T_m0 + Mc.F_m * Mc.W_c) / P.Kt;   % M_max la arbore la viteza de colț W_c
P.iq_n = (Mc.M_n + Mc.T_m0 + Mc.F_m * Mc.W_n) / P.Kt;      % curentul nominal (i_d = 0), cu frecările
P.psi_s_n = hypot(P.psi, P.Lq * P.iq_n);           % fluxul statoric în punctul nominal (i_d = 0)
P.I_car = P.psi / P.Ld;                            % curentul caracteristic (fluxul anulat de i_d)
end
