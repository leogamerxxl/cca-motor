function Mc = calibrare_pierderi(mot, ip)
%CALIBRARE_PIERDERI Datele de catalog ale unui motor YM720 și calibrarea pierderilor lui.
%   Mc = calibrare_pierderi(mot, ip), cu mot din date/motor_ales.json și ip din date/ipoteze_masina.json.
%   Pierderile la punctul nominal (P_n, M_n) rezultă din randamentul ales eta_n:
%     SumaP_n = P_n/eta_n - P_n,  împărțite în cupru (cota_Cu), fier (cota_Fe) și mecanice (restul).
%   Pierderile în fier și cele mecanice au două componente, una proporțională cu viteza și una cu pătratul ei:
%     P_Fe = K_H*W + K_F*W^2  (la fluxul statoric nominal),   P_fv = T_m0*W + F_m*W^2.
%   Coeficienții se află din două puncte: viteza nominală W_n și viteza maximă W_max, unde
%     P_Fe(W_max) = raport_Fe_max * P_Fe(W_n)  și  P_fv(W_max) = raport_mec_max * P_fv(W_n).
%   Pierderile în cupru se transformă în rezistența statorului în IDENTIFICARE_PMSM.

Mc.U_dc  = ip.U_n_V;                          % [V] tensiunea magistralei DC a invertoarelor
Mc.P_n   = mot.P_n_kW * 1e3;
Mc.M_n   = mot.M_n_Nm;
Mc.P_max = mot.P_max_kW * 1e3;
Mc.M_max = mot.M_max_Nm;
Mc.W_n   = Mc.P_n / Mc.M_n;                   % [rad/s] viteza nominală (P_n = M_n*W_n)
Mc.n_n   = Mc.W_n * 60 / (2*pi);              % [rot/min]
Mc.n_max = mot.n_max_rpm;
Mc.W_max = Mc.n_max * 2*pi / 60;
Mc.W_c   = Mc.P_max / Mc.M_max;               % [rad/s] viteza de colț: M_max până aici, apoi P_max
Mc.n_c   = Mc.W_c * 60 / (2*pi);

% --- punctul nominal: pierderile totale și împărțirea lor ---
Mc.eta_n  = ip.eta_n;
Mc.P1_n   = Mc.P_n / Mc.eta_n;                % puterea electrică absorbită
Mc.SP_n   = Mc.P1_n - Mc.P_n;                 % pierderile totale
Mc.P_Cu_n = ip.cota_Cu * Mc.SP_n;             % în cupru (înfășurarea statorului)
Mc.P_Fe_n = ip.cota_Fe * Mc.SP_n;             % în fier, la W_n
Mc.P_fv_n = Mc.SP_n - Mc.P_Cu_n - Mc.P_Fe_n;  % mecanice și de ventilație, la W_n

% --- coeficienții din cele două puncte (W_n și W_max) ---
A = [Mc.W_n Mc.W_n^2; Mc.W_max Mc.W_max^2];
Mc.P_Fe_max = ip.raport_Fe_max * Mc.P_Fe_n;
x = A \ [Mc.P_Fe_n; Mc.P_Fe_max];
Mc.K_H = x(1);  Mc.K_F = x(2);
Mc.P_fv_max = ip.raport_mec_max * Mc.P_fv_n;
x = A \ [Mc.P_fv_n; Mc.P_fv_max];
Mc.T_m0 = x(1);  Mc.F_m = x(2);

% --- date termice și mecanice ---
Mc.masa    = mot.masa_kg;
Mc.c       = ip.c_J_kgK;
Mc.J_rotor = ip.J_rotor_kgm2;
end
