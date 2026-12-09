function C = simulare_ciclu(S, Mc, P, T, K)
%SIMULARE_CICLU Simularea C: sistemul de propulsie pe ciclul P3 scurtat (suport P4, slide 4).
%   Lanțul: baterie 190s31p -> DC-DC bidirecțional (U_dc = 800 V reglată) -> N invertoare -> N PMSM ->
%           reductoare -> roți -> vehicul. Fiecare motor antrenează 1/N din vehicul.
%   Ciclul de viteză (P3, scurtat): accelerare 0 -> V1 cu accelerația din P3 în t1, palier C_t_palier,
%   frânare simetrică V1 -> 0 în t1, apoi oprire C_t_oprire.
%   Regulatorul de viteză PI (poli dubli în -wn) dă cuplul de referință, limitat de T_ad, M_max, P_lim/W și de
%   cuplul maxim T_el(W) al PMSM. La frânare mașinile dau cel mult T_rec (limitele motoarelor și ale aderenței
%   pe punți, TEMA_PROIECT); restul este dat de frâna mecanică (la roți). Partea mecanică ține cont de sensul
%   puterii prin reductor (ACCELERATIE_ARBORE). Starea integrată cu RK4: [W; integrala erorii].
%   Partea electrică este cvasistatică (bucla de curent este mult mai rapidă): în fiecare eșantion
%   P1 = PUNCT_PMSM(W, T_ax).P1 pe motor (P1 < 0 la frânare), apoi
%     P_dc  = N*P1/eta_inv (tracțiune), N*P1*eta_inv (recuperare);  P_bat = P_dc/eta_dcdc, respectiv P_dc*eta_dcdc
%     U_bat = U_0 - R_bat*I_bat, P_bat = U_bat*I_bat -> I_bat = (U_0 - sqrt(U_0^2 - 4 R_bat P_bat)) / (2 R_bat)
%     R_bat = Ns*R_celula/Np,  U_0 = tensiunea nominală a pachetului (OCV considerată constantă pe ciclul scurt).
ip = S.ip;  c = ip.simulare;  r = S.C2.r;  N = T.N;  k_rd = T.k_rd;  R3 = S.R3;  B = S.B;  cel = S.cel;

% --- ciclul de viteză ---
a  = R3.a;   V1 = R3.V1;   t1 = R3.t1;
t2 = t1 + c.C_t_palier;   t3 = t2 + t1;   t_end = t3 + c.C_t_oprire;
v_ref = @(t) a * min(t, t1) - a * min(max(t - t2, 0), t1);
C.t1 = t1;  C.t2 = t2;  C.t3 = t3;  C.a = a;  C.V1 = V1;

% --- partea mecanică și regulatorul de viteză ---
V = sarcina_vehicul(S, Mc, T);
wn = c.C_wn_viteza;  zeta = c.C_zeta_viteza;
Q.Kp_w = 2 * zeta * wn * V.J;  Q.Ki_w = wn^2 * V.J;
Q.T_ad = V.T_ad;  Q.M_max = Mc.M_max;  Q.P_lim = T.P_lim_motor;  Q.T_rec = T.T_rec_max;
Q.W_el = K.W;  Q.T_el = K.T_el(1, :);
Q.Wref = @(t) v_ref(t) * k_rd / r;
C.Kp_w = Q.Kp_w;  C.Ki_w = Q.Ki_w;  C.J = V.J;  C.T_ad = V.T_ad;
f = @(t, x) derivata_ciclu(t, x, V, Q);
[t, X, Y] = rk4(f, t_end, c.C_dt, [0; 0], c.C_salvare);
C.t = t;  C.W = X(:, 1);  C.v = C.W * r / k_rd;  C.v_ref = v_ref(t);
C.T_ref = Y(:, 1);  C.T_ax = Y(:, 2);  C.T_fm = Y(:, 3);
C.eroare_v_max = max(abs(C.v - C.v_ref));        % [m/s]

% --- partea electrică (cvasistatică), pe tot vehiculul ---
L = punct_pmsm(Mc, P, C.W, C.T_ax);
C.id = L.id;  C.iq = L.iq;  C.I = L.I;
C.P_ax  = N * C.T_ax .* C.W;                     % la arborii motoarelor
C.P_el  = N * L.P1;                              % la bornele motoarelor
C.P_pierderi = N * L.SP;                         % pierderile din motoare
C.P_dc  = C.P_el ./ ip.eta_invertor .^ sign(C.P_el);
C.P_bat = C.P_dc ./ ip.eta_dcdc .^ sign(C.P_dc);
C.R_bat = B.Ns * cel.R_dc_mOhm * 1e-3 / B.Np;
C.U_0   = B.U_nom;
C.I_bat = (C.U_0 - sqrt(C.U_0^2 - 4 * C.R_bat * C.P_bat)) / (2 * C.R_bat);
C.U_bat = C.U_0 - C.R_bat * C.I_bat;
C.P_chim = C.U_0 * C.I_bat;                      % puterea cedată de celule (inclusiv R_bat*I^2)
C.I_bat_max = max(C.I_bat);   C.I_bat_min = min(C.I_bat);
C.I_celula_max = C.I_bat_max / B.Np;  C.I_celula_min = C.I_bat_min / B.Np;
C.U_bat_min = min(C.U_bat);   C.U_bat_max = max(C.U_bat);
C.D_max = 1 - C.U_bat_min / T.U_conv;            % factorul de umplere maxim al convertorului ridicător
C.P_bat_max = max(C.P_bat);
C.I_faza_max = max(C.I);  C.id_min = min(C.id);

% --- puterea la roți din viteza simulată: P_roată = M*v*dv/dt + (Ff + Fra)*v ---
Vh = S.V;  C2 = S.C2;
Ff = C2.mu_f * Vh.M * C2.g;
C.P_fm  = N * C.T_fm .* C.W;                     % puterea disipată în frânele mecanice (<= 0)
C.P_rez = (Ff * sign(C.v) + 0.5 * C2.rho * Vh.S * Vh.Cx * C.v.^2) .* C.v;
% --- fazele, după viteza reală ---
k1 = find(C.v >= (1 - 1e-3) * V1, 1);
if isempty(k1), C.t_acc = t1; else, C.t_acc = t(k1); end
faze = {'acc', 0, C.t_acc; 'palier', C.t_acc, t2; 'franare', t2, t_end};
for q = 1:size(faze, 1)
    m = t >= faze{q, 2} - 1e-12 & t <= faze{q, 3} + 1e-12;
    ti = t(m);  vi = C.v(m);
    E.ax   = trapz(ti, C.P_ax(m));
    E.el   = trapz(ti, C.P_el(m));
    E.pm   = trapz(ti, C.P_pierderi(m));
    E.dc   = trapz(ti, C.P_dc(m));
    E.bat  = trapz(ti, C.P_chim(m));
    E.fm   = trapz(ti, C.P_fm(m));
    E.roata = 0.5 * Vh.M * (vi(end)^2 - vi(1)^2) + trapz(ti, C.P_rez(m));   % energia la roți
    C.E.(faze{q, 1}) = E;
end
C.E.total_bat = C.E.acc.bat + C.E.palier.bat + C.E.franare.bat;
C.E.total_ax  = C.E.acc.ax + C.E.palier.ax + C.E.franare.ax;
C.Q_bat = trapz(t, C.I_bat);                     % sarcina electrică extrasă [As]
C.dSOC_pct = C.Q_bat / (B.Cap_Ah * 3600) * 100;

% --- comparația cu P3 pe același ciclu scurtat ---
eta = S.C2.eta;
C.P3.W01 = R3.W01_exact;                         % energia mecanică la roți, accelerare
C.P3.W12 = R3.P1p * c.C_t_palier;                % palier cu V1
C.P3.W2f = R3.W01_exact;                         % frânare (W2f = W01)
C.P3.W_stocata = C.P3.W01 / eta + C.P3.W12 / eta - eta * C.P3.W2f;
% randamentele lanțului baterie <-> roți pe faze (la frânare: energia recuperată / energia de frânare la roți,
% inclusiv partea preluată de frâna mecanică)
C.eta_acc  = C.E.acc.roata / C.E.acc.bat;
C.eta_pal  = C.E.palier.roata / C.E.palier.bat;
C.eta_rec  = C.E.franare.bat / C.E.franare.roata;
C.cota_fm  = C.E.franare.fm / (C.E.franare.fm + C.E.franare.ax);   % partea frânei mecanice (la arbore)
% regimul staționar la V1 (a doua jumătate a palierului)
m = t >= t1 + 0.5 * c.C_t_palier & t <= t2;
C.P_bat_palier = mean(C.P_chim(m));
C.eta_pal_stabil = R3.P1p / C.P_bat_palier;
C.esantioane = interp1(t, [C.W, C.I_bat], [1 4 8]);
end

function [dx, y] = derivata_ciclu(t, x, V, Q)
W = x(1);  zw = x(2);
ew = Q.Wref(t) - W;
Tu = Q.Kp_w * ew + Q.Ki_w * zw;
T_el = interp1(Q.W_el, Q.T_el, min(max(W, Q.W_el(1)), Q.W_el(end)));
Tl = min([Q.T_ad, Q.M_max, Q.P_lim / max(W, 1e-6), T_el]);
Tl_fr = Tl * (W > 0);                    % vehiculul oprit nu mai este frânat electric (nu merge înapoi)
Tref = min(max(Tu, -Tl_fr), Tl);
if Tu == Tref || (Tu > Tl && ew < 0) || (Tu < -Tl_fr && ew > 0)
    dzw = ew;                            % anti-windup
else
    dzw = 0;
end
T_ax = max(Tref, -Q.T_rec);              % partea electrică a cuplului (recuperativă la frânare)
T_fm = Tref - T_ax;                      % restul: frâna mecanică
[dW, T_s] = acceleratie_arbore(V, T_ax, T_fm, W);
if W <= 0 && dW < 0, dW = 0; end
dx = [dW; dzw];
y = [Tref, T_ax, T_fm, T_s];
end
