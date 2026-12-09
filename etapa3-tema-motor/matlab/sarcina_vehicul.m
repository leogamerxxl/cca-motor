function V = sarcina_vehicul(S, Mc, T)
%SARCINA_VEHICUL Sarcina unui motor care antrenează 1/N din vehicul, raportată la arborele motorului.
%     J = J_rotor + M*r^2/(N*k_rd^2)
%     T_sarcina = a0 + a2*W^2,  a0 = Ff*r/(N*k_rd*eta_rd),  a2 = 1/2*rho*S*Cx*(r/k_rd)^2*r/(N*k_rd*eta_rd)
%   T_ad – cuplul pe motor care folosește toată aderența (P2), W_vmax – viteza motorului la v_max.
C2 = S.C2;  Vh = S.V;  N = T.N;  k_rd = T.k_rd;  r = C2.r;
V.J  = Mc.J_rotor + Vh.M * r^2 / (N * k_rd^2);
Ff   = C2.mu_f * Vh.M * C2.g * cos(C2.alpha);
V.a0 = Ff * r / (N * k_rd * T.eta_rd);
V.a2 = 0.5 * C2.rho * Vh.S * Vh.Cx * (r / k_rd)^2 * r / (N * k_rd * T.eta_rd);
V.T_ad = S.R2.Fa * r / (N * k_rd * T.eta_rd);
V.W_vmax = Vh.vmax * k_rd / r;
end
