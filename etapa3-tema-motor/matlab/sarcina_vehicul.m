function V = sarcina_vehicul(S, Mc, T)
%SARCINA_VEHICUL Sarcina unui motor care antrenează 1/N din vehicul, raportată la arborele motorului.
%   Partea vehiculului, raportată fără pierderi (b0, b2: rulare și aer):
%     J_veh = M*r^2/(N*k_rd^2),  b0 = Ff*r/(N*k_rd),  b2 = 1/2*rho*S*Cx*(r/k_rd)^2*r/(N*k_rd)
%   Reductorul are randamentul eta_rd. La tracțiune (puterea merge de la motor la roți) partea vehiculului se
%   împarte la eta_rd, la recuperare (de la roți la motor) se înmulțește cu eta_rd (ACCELERATIE_ARBORE):
%     tracțiune:  J = J_rotor + J_veh/eta_rd,      T_sarcina = a0 + a2*W^2,  a0 = b0/eta_rd,  a2 = b2/eta_rd
%     recuperare: J_rec = J_rotor + J_veh*eta_rd,  T_sarcina = (b0 + b2*W^2)*eta_rd
%   T_ad – cuplul pe motor care folosește toată aderența (P2), W_vmax – viteza motorului la v_max.
C2 = S.C2;  Vh = S.V;  N = T.N;  k_rd = T.k_rd;  r = C2.r;
Ff   = C2.mu_f * Vh.M * C2.g * cos(C2.alpha);
V.eta_rd  = T.eta_rd;
V.J_rotor = Mc.J_rotor;
V.J_veh   = Vh.M * r^2 / (N * k_rd^2);
V.b0 = Ff * r / (N * k_rd);
V.b2 = 0.5 * C2.rho * Vh.S * Vh.Cx * (r / k_rd)^2 * r / (N * k_rd);
V.J     = V.J_rotor + V.J_veh / T.eta_rd;
V.J_rec = V.J_rotor + V.J_veh * T.eta_rd;
V.a0 = Ff * r / (N * k_rd * T.eta_rd);                                       % = b0/eta_rd
V.a2 = 0.5 * C2.rho * Vh.S * Vh.Cx * (r / k_rd)^2 * r / (N * k_rd * T.eta_rd);   % = b2/eta_rd
V.T_ad = S.R2.Fa * r / (N * k_rd * T.eta_rd);
V.W_vmax = Vh.vmax * k_rd / r;
end
