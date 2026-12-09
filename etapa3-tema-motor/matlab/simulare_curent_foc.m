function A = simulare_curent_foc(S, Mc, P, T)
%SIMULARE_CURENT_FOC Simularea A: răspunsul buclei de curent a comenzii vectoriale (FOC) la o treaptă de
%   curent i_q, cu rotorul pornind din repaus (motorul antrenează 1/N din vehicul).
%   Ecuațiile d-q (valori de vârf pe fază):
%     L_d di_d/dt = v_d - R_s i_d + w_e L_q i_q
%     L_q di_q/dt = v_q - R_s i_q - w_e (L_d i_d + psi),       w_e = p*W
%     T_em = 1,5 p (psi i_q + (L_d - L_q) i_d i_q),   J dW/dt = T_em - T_fv(W) - T_sarcina(W)
%   Regulatoare PI de curent pe d și q, acordate prin compensarea polului electric (K_p = L*w_c, K_i = R_s*w_c),
%   cu decuplare (v_d* = u_d - w_e L_q i_q, v_q* = u_q + w_e (L_d i_d + psi)). Tensiunea este limitată la
%   |v_dq| <= V_m (vectorul se scalează), iar integratoarele se opresc cât timp tensiunea este limitată.
%   Referințele: i_d* = 0, i_q* = treaptă la M_max/K_t în t_treapta. În buclă închisă i_q urmează
%   i_q*(1 - exp(-t/tau)), tau = 1/w_c.
sim = S.ip.simulare;
V = sarcina_vehicul(S, Mc, T);
wc = 2 * pi * sim.A_fc_Hz;
Q.Kp_d = P.Ld * wc;  Q.Ki_d = P.Rs * wc;
Q.Kp_q = P.Lq * wc;  Q.Ki_q = P.Rs * wc;
Q.iq_ref = P.I_FOC;  Q.t_treapta = sim.A_t_treapta;
f = @(t, x) derivata_foc(t, x, Mc, P, V, Q);
[t, X, Y] = rk4(f, sim.A_t_end, sim.A_dt, zeros(5, 1), sim.A_salvare);
A.t = t;  A.id = X(:, 1);  A.iq = X(:, 2);  A.W = X(:, 5);
A.vd = Y(:, 1);  A.vq = Y(:, 2);  A.U = Y(:, 3);  A.T_em = Y(:, 4);  A.iq_ref = Y(:, 5);  A.sat = Y(:, 6);
A.wc = wc;  A.Kp = Q.Kp_q;  A.Ki = Q.Ki_q;  A.J = V.J;
A.tau_teoretic = 1 / wc;
dupa = t >= sim.A_t_treapta;
A.tau_63 = interp_timp(t(dupa) - sim.A_t_treapta, A.iq(dupa), (1 - exp(-1)) * P.I_FOC);
A.t_95 = interp_timp(t(dupa) - sim.A_t_treapta, A.iq(dupa), 0.95 * P.I_FOC);
A.iq_final = A.iq(end);  A.T_em_final = A.T_em(end);
A.id_max_abs = max(abs(A.id));
A.U_max = max(A.U);  A.saturat = any(A.sat > 0);
A.W_final = A.W(end);  A.n_final = A.W(end) * 60 / (2*pi);
A.esantioane = interp1(t, [A.id, A.iq], sim.A_t_treapta + [0.2e-3 0.5e-3 1e-3]);
end

function [dx, y] = derivata_foc(t, x, Mc, P, V, Q)
id = x(1);  iq = x(2);  zd = x(3);  zq = x(4);  W = x(5);
we = P.pp * W;
iq_ref = Q.iq_ref * (t >= Q.t_treapta);
ed = 0 - id;  eq = iq_ref - iq;
vd = Q.Kp_d * ed + Q.Ki_d * zd - we * P.Lq * iq;          % PI + decuplare
vq = Q.Kp_q * eq + Q.Ki_q * zq + we * (P.Ld * id + P.psi);
U = hypot(vd, vq);
sat = U > P.V_m;
if sat
    vd = vd * P.V_m / U;  vq = vq * P.V_m / U;  U = P.V_m;
    dzd = 0;  dzq = 0;                                     % anti-windup
else
    dzd = ed;  dzq = eq;
end
did = (vd - P.Rs * id + we * P.Lq * iq) / P.Ld;
diq = (vq - P.Rs * iq - we * (P.Ld * id + P.psi)) / P.Lq;
T_em = 1.5 * P.pp * (P.psi * iq + (P.Ld - P.Lq) * id * iq);
T_fv = (Mc.T_m0 + Mc.F_m * W) * (W > 0);
T_s = V.a0 * (W > 0) + V.a2 * W^2;
dW = (T_em - T_fv - T_s) / V.J;
if W <= 0 && dW < 0, dW = 0; end
dx = [did; diq; dzd; dzq; dW];
y = [vd, vq, U, T_em, iq_ref, double(sat)];
end
