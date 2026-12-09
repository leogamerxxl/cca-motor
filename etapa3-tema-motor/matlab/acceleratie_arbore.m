function [dW, T_s] = acceleratie_arbore(V, T_ax, T_fm, W)
%ACCELERATIE_ARBORE Accelerația arborelui unui motor care antrenează 1/N din vehicul, cu pierderile reductorului.
%   T_ax – cuplul net al motorului la arbore (electromagnetic minus frecările proprii);
%   T_fm – cuplul frânei mecanice (la roți), raportat la arbore fără pierderi; W – viteza arborelui.
%   Rotorul: J_rotor*dW/dt = T_ax - T_arb (T_arb – cuplul transmis reductorului). Vehiculul (SARCINA_VEHICUL):
%     T_arb >= 0 (tracțiune):  J_veh*dW/dt = eta_rd*T_arb + T_fm - b(W)
%     T_arb <  0 (recuperare): J_veh*dW/dt = T_arb/eta_rd + T_fm - b(W),   b(W) = b0 + b2*W^2
%   Se încearcă întâi tracțiunea; dacă rezultă T_arb < 0, se folosește recuperarea.
%   T_s – cuplul sarcinii văzut de arbore (b/eta_rd la tracțiune, b*eta_rd la recuperare).
b = V.b0 * (W > 0) + V.b2 * W^2;
dW = (T_ax + (T_fm - b) / V.eta_rd) / V.J;
T_s = b / V.eta_rd;
if T_ax - V.J_rotor * dW < 0
    dW = (T_ax + (T_fm - b) * V.eta_rd) / V.J_rec;
    T_s = b * V.eta_rd;
end
end
