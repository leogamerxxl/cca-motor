function L = punct_pmsm(Mc, P, W, T_ax)
%PUNCT_PMSM Punctul de funcționare al PMSM la viteza W [rad/s] și cuplul la arbore T_ax [Nm] (vectorizat).
%   Mc – CALIBRARE_PIERDERI, P – IDENTIFICARE_PMSM. T_ax < 0 înseamnă frânare (generator).
%   Comanda: i_d = 0 cât timp tensiunea ajunge; peste viteza de bază, i_d < 0 (slăbire de câmp) astfel încât
%   |v_dq| = V_m = kV*U_dc/sqrt(3). Cu L_d = L_q, cuplul depinde numai de i_q, deci i_q se află direct, iar
%   i_d este rădăcina (cea mai apropiată de zero) a ecuației a*i_d^2 + b*i_d + c = 0.
%   Pierderi: P_Cu = 1,5*Rs*(i_d^2+i_q^2),  P_Fe = (K_H*W + K_F*W^2)*(psi_s/psi_s_n)^2,  P_fv = T_m0*W + F_m*W^2.
[W, T_ax] = deal(W + 0*T_ax, T_ax + 0*W);
we = P.pp * W;
L.T_fv = (Mc.T_m0 + Mc.F_m * W) .* (W > 0);        % cuplul pierderilor mecanice (zero în repaus)
L.P_fv = L.T_fv .* W;
L.T_em = T_ax + L.T_fv;
iq = L.T_em / P.Kt;
a = P.Rs^2 + (we * P.Ld).^2;
b = 2 * (-P.Rs * we * P.Lq .* iq + we * P.Ld .* (P.Rs * iq + we * P.psi));
c = (we * P.Lq .* iq).^2 + (P.Rs * iq + we * P.psi).^2 - P.V_m^2;
disc = b.^2 - 4 * a .* c;
id = (-b + sqrt(max(disc, 0))) ./ (2 * a);
id(c <= 0) = 0;
L.id = min(id, 0);
L.iq = iq;
L.I = hypot(L.id, iq);
L.vd = P.Rs * L.id - we * P.Lq .* iq;
L.vq = P.Rs * iq + we .* (P.Ld * L.id + P.psi);
L.U = hypot(L.vd, L.vq);
L.psi_s = hypot(P.psi + P.Ld * L.id, P.Lq * iq);
L.P_Cu = 1.5 * P.Rs * L.I.^2;
L.P_Fe = (Mc.K_H * W + Mc.K_F * W.^2) .* (L.psi_s / P.psi_s_n).^2;
L.P2 = T_ax .* W;
L.P_el = 1.5 * (L.vd .* L.id + L.vq .* iq);         % puterea la bornele înfășurărilor (fără fier)
L.P1 = L.P_el + L.P_Fe;                             % = P2 + P_Cu + P_Fe + P_fv
L.SP = L.P1 - L.P2;
L.cos_phi = L.P_el ./ (1.5 * L.U .* L.I);           % factorul de putere (fundamentala)
L.eta = L.P2 ./ L.P1;
lim = min(Mc.M_max, Mc.P_max ./ W);
L.tensiune_ok = (c <= 0) | (disc >= 0);
L.curent_ok = L.I <= P.I_max * (1 + 1e-9);
L.in_anvelopa = abs(T_ax) <= lim * (1 + 1e-9);
L.fezabil = L.tensiune_ok & L.curent_ok;
L.eta(~(L.in_anvelopa & L.fezabil)) = NaN;
end
