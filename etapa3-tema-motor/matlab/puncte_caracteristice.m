function puncte = puncte_caracteristice(S, Mc, P, T)
%PUNCTE_CARACTERISTICE Cele 6 puncte de funcționare ale unui motor în care se dau pierderile (C3, V–VII):
%   nominal, cuplu maxim la viteza de colț, P_max la n_max, v_max, 100 km/h și 50 km/h la viteză constantă.
%   Pentru fiecare: nume, n [rot/min], T [Nm] și punctul PMSM L (PUNCT_PMSM).
rpm = 60 / (2*pi);  r = S.C2.r;  N = T.N;  k_rd = T.k_rd;  eta_rd = T.eta_rd;
F100 = forte_rezistente(S.R2.Va, 0, S.V, S.C2);           % 100 km/h, fără accelerație (P2)
pct = {
  'nominal (n_n, M_n)',              Mc.W_n,                 Mc.M_n
  'cuplu maxim (viteza de colț)',    Mc.W_c,                 Mc.M_max
  'putere maximă la n_max',          Mc.W_max,               Mc.P_max / Mc.W_max
  'v_max (P_n necesar / N)',         T.n_m_vmax / rpm,       T.M_nec_n / N
  '100 km/h, viteză constantă',      T.n_m_Va / rpm,         F100.Ft * r / (N * k_rd * eta_rd)
  '50 km/h, viteză constantă (P3)',  S.R3.V1 / r * k_rd,     S.R3.Ft1p * r / (N * k_rd * eta_rd)
};
puncte = struct('nume', {}, 'n', {}, 'T', {}, 'L', {});
for q = 1:size(pct, 1)
    puncte(q).nume = pct{q, 1};
    puncte(q).n = pct{q, 2} * rpm;
    puncte(q).T = pct{q, 3};
    puncte(q).L = punct_pmsm(Mc, P, pct{q, 2}, pct{q, 3});
end
end
