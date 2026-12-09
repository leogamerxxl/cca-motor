function B = simulare_accelerare(S, Mc, P, T, K)
%SIMULARE_ACCELERARE Simularea B: accelerarea la maxim a vehiculului, 0 -> v_max, cu un PMSM pe 1/N din vehicul.
%   Partea mecanică se integrează cu RK4:  J dW/dt = T_ax - a0 - a2*W^2, J = J_rotor + J_veh/eta_rd (SARCINA_VEHICUL,
%   ACCELERATIE_ARBORE: la tracțiune pierderile reductorului cresc și inerția vehiculului văzută de motor).
%   Cuplul la arbore cerut de comanda vectorială este cel mai mic dintre:
%     - cuplul care folosește toată aderența (P2), T_ad;
%     - M_max și puterea sistemului P_lim/W (bateria și DC-DC-ul sunt dimensionate pentru P_max din P2);
%     - cuplul maxim permis de curent și de tensiune, T_el(W) (CARACTERISTICI_PMSM, slăbire de câmp inclusă).
%   Partea electrică este cvasistatică: bucla de curent (simularea A, tau = 0,3 ms) este mult mai rapidă decât
%   vehiculul, deci în fiecare eșantion curenții i_d, i_q, tensiunea și pierderile se află cu PUNCT_PMSM.
sim = S.ip.simulare;  r = S.C2.r;  k_rd = T.k_rd;
V = sarcina_vehicul(S, Mc, T);
Q.T_ad = V.T_ad;  Q.M_max = Mc.M_max;  Q.P_lim = T.P_lim_motor;
Q.W_el = K.W;  Q.T_el = K.T_el(1, :);
f = @(t, x) derivata_acc(t, x, V, Q);
[t, X, Y] = rk4(f, sim.B_t_end, sim.B_dt, 0, sim.B_salvare, @(x) x(1) >= V.W_vmax);
B.t = t;  B.W = X(:, 1);  B.v = B.W * r / k_rd;  B.T_ax = Y(:, 1);  B.T_s = Y(:, 2);
B.T_ad = V.T_ad;  B.J = V.J;
L = punct_pmsm(Mc, P, B.W, B.T_ax);
B.id = L.id;  B.iq = L.iq;  B.I = L.I;  B.U = L.U;
B.P_Cu = L.P_Cu;  B.P_Fe = L.P_Fe;  B.P_fv = L.P_fv;  B.SP = L.SP;  B.P1 = L.P1;
B.t_100  = interp_timp(t, B.v, 100 / 3.6);
B.t_200  = interp_timp(t, B.v, 200 / 3.6);
B.t_vmax = t(end);
B.atins_vmax = X(end, 1) >= V.W_vmax;
B.v_final = B.v(end);
k = find(B.id < 0, 1);                     % începutul slăbirii de câmp
if isempty(k), B.t_slabire = NaN;  B.v_slabire = NaN; else, B.t_slabire = t(k);  B.v_slabire = B.v(k); end
B.id_min = min(B.id);  B.I_varf = max(B.I);  B.U_max = max(B.U);
B.SP_max = max(B.SP);  B.P1_max = max(B.P1);
B.esantioane = interp1(t, [B.W, B.I], [1 3 10]);
end

function [dx, y] = derivata_acc(~, x, V, Q)
W = x(1);
T_el = interp1(Q.W_el, Q.T_el, min(max(W, Q.W_el(1)), Q.W_el(end)));
T_ax = min([Q.T_ad, Q.M_max, Q.P_lim / max(W, 1e-6), T_el]);
[dW, T_s] = acceleratie_arbore(V, T_ax, 0, W);
if W <= 0 && dW < 0, dW = 0; end
dx = dW;
y = [T_ax, T_s];
end
