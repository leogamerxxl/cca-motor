function P = identificare_pmsm(M, ip)
%IDENTIFICARE_PMSM Parametrii dq ai PMSM YM720 și calibrarea pierderilor (aceleași ca în modelul Simscape).
%   Modelul dq (valori de vârf pe fază, L_d = L_q, magneți de suprafață):
%     v_d = Rs*i_d - w_e*L_q*i_q,   v_q = Rs*i_q + w_e*(L_d*i_d + psi),   T_em = 1,5*p*psi*i_q
%   Parametrii p, L_d, L_q, psi, kV sunt IPOTEZE (ip.pmsm, vezi ip.surse.pmsm); Rs se calculează din
%   cota de pierderi în cupru din punctul nominal, iar pierderile în fier și mecanice sunt cele din C3
%   (K_H, K_F, T_m0, F_m din identificare_mcc), pierderile în fier fiind scalate cu pătratul fluxului statoric.
q = ip.pmsm;
P.pp = q.pp;  P.Ld = q.Ld_H;  P.Lq = q.Lq_H;  P.psi = q.psi_Wb;  P.kV = q.kV;
P.Kt = 1.5 * P.pp * P.psi;                         % [Nm/A]
P.U_dc = M.U_n;
P.V_m = P.kV * P.U_dc / sqrt(3);                   % [V] tensiunea de fază maximă (vârf) a invertorului
iq_n = M.M_n / P.Kt;
P.Rs = ip.cota_Cu * M.SP_n / (1.5 * iq_n^2);       % P_Cu,n = 1,5*Rs*i_q,n^2 = cota_Cu * SumaP_n
P.I_FOC = M.M_max / P.Kt;                          % limita de curent din FOC (Simulink): T_em = M_max
P.I_max = (M.M_max + M.T_m0 + M.F_m * M.W_b) / P.Kt;   % M_max la arbore la viteza de colț
iq_ref = (M.M_n + M.T_m0 + M.F_m * M.W_n) / P.Kt;
P.psi_s_n = hypot(P.psi, P.Lq * iq_ref);           % fluxul statoric în punctul nominal (i_d = 0)
end
