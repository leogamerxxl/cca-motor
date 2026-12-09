function K = caracteristici_pmsm(Mc, P, U_dc, n_puncte)
%CARACTERISTICI_PMSM Caracteristicile cuplu-turație ale PMSM: cuplul maxim T_max(n) dat de limita de curent
%   (|i| <= I_max) și de limita de tensiune (|v_dq| <= kV*U_dc/sqrt(3)), pentru mai multe tensiuni U_dc.
%   Sub viteza de bază cuplul maxim este limitat de curent (i_d = 0, i_q = I_max); peste ea tensiunea nu mai
%   ajunge, i_d < 0 slăbește fluxul și, cu |i| = I_max, rămâne mai puțin curent pentru i_q (cuplul scade).
%   Mc – CALIBRARE_PIERDERI, P – IDENTIFICARE_PMSM, U_dc – vectorul tensiunilor (prima este cea nominală).
%   K.T_el(q, :) – cuplul maxim la U_dc(q) (NaN unde viteza nu se poate atinge nici în gol)
%   K.n_b(q)     – viteza de bază la curentul maxim, K.n_lim(q) – viteza maximă atinsă în gol
%   Anvelopa realizabilă la U_dc(1): K.T_max = min(T_cat, T_el), cu i_d, |i|, |v| de-a lungul ei.
if nargin < 4, n_puncte = 100; end
rpm = 60 / (2*pi);
K.n = linspace(Mc.n_max / n_puncte, Mc.n_max, n_puncte);
K.W = K.n / rpm;
K.U_dc = U_dc;
K.T_cat = min(Mc.M_max, Mc.P_max ./ K.W);           % anvelopa din catalog
K.T_el = zeros(numel(U_dc), n_puncte);
K.n_b = zeros(1, numel(U_dc));  K.n_lim = zeros(1, numel(U_dc));
T_sus = P.Kt * P.I_max;
for q = 1:numel(U_dc)
    Pu = P;  Pu.U_dc = U_dc(q);  Pu.V_m = P.kV * U_dc(q) / sqrt(3);
    % cuplul maxim la fiecare turație: bisecție pe cuplu
    lo = zeros(size(K.W));  hi = T_sus * ones(size(K.W));
    for it = 1:50
        mid = (lo + hi) / 2;
        Lm = punct_pmsm(Mc, Pu, K.W, mid);  f = Lm.fezabil;
        lo(f) = mid(f);  hi(~f) = mid(~f);
    end
    L0 = punct_pmsm(Mc, Pu, K.W, zeros(size(K.W)));  f0 = L0.fezabil;
    lo(~f0) = NaN;
    K.T_el(q, :) = lo;
    % viteza de bază la curentul maxim (i_q = I_max, i_d = 0 până când |v_dq| = V_m): bisecție pe viteză
    a = 1;  b = 2 * Mc.W_max;
    for it = 1:60
        m = (a + b) / 2;
        L = punct_pmsm(Mc, Pu, m, P.Kt * P.I_max - Mc.T_m0 - Mc.F_m * m);
        if L.id == 0, a = m; else, b = m; end
    end
    K.n_b(q) = a * rpm;
    % viteza maximă care se mai poate atinge în gol (T_ax = 0) cu |i| <= I_max: bisecție pe viteză
    a = 1;  b = 2 * Mc.W_max;
    for it = 1:60
        m = (a + b) / 2;
        L = punct_pmsm(Mc, Pu, m, 0);
        if L.fezabil, a = m; else, b = m; end
    end
    K.n_lim(q) = a * rpm;
end
% anvelopa realizabilă la tensiunea nominală și mărimile de-a lungul ei
K.T_max = min(K.T_cat, K.T_el(1, :));
L = punct_pmsm(Mc, P, K.W, K.T_max);
K.id = L.id;  K.iq = L.iq;  K.I = L.I;  K.U = L.U;  K.eta = L.eta;  K.P = K.T_max .* K.W;
K.P_el_max = max(K.T_el(1, :) .* K.W);              % puterea mecanică maximă permisă de curent și tensiune
% viteza de bază pe anvelopa din catalog (începutul slăbirii de câmp la cuplul maxim admis): bisecție
a = Mc.W_c;  b = Mc.W_max;
for it = 1:60
    m = (a + b) / 2;
    L = punct_pmsm(Mc, P, m, min(Mc.M_max, Mc.P_max / m));
    if L.id == 0, a = m; else, b = m; end
end
K.n_baza_anv = a * rpm;
K.T_baza_anv = min(Mc.M_max, Mc.P_max / a);
K.id_min_anv = min(K.id);
K.I_max_anv = max(K.I);
K.cota_anv = min(K.T_el(1, :) ./ K.T_cat);          % >= 1: toată anvelopa din catalog este realizabilă
K.E_nmax = P.pp * Mc.W_max * P.psi;                 % t.e.m. a magneților la n_max (vârf pe fază)
K.E_nmax_linie = sqrt(3) * K.E_nmax;                % între faze (vârf), de comparat cu U_dc
end
