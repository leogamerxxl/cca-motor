function H = harta_randament_pmsm(M, P, n_puncte)
%HARTA_RANDAMENT_PMSM Harta de randament a PMSM YM720 pe grila n x T_ax (n_puncte x n_puncte).
%   M – CALIBRARE_PIERDERI, P – IDENTIFICARE_PMSM. Punctele din afara anvelopei din catalog sau care nu se pot
%   atinge cu U_dc și I_max rămân NaN.
if nargin < 3, n_puncte = 120; end
n = linspace(M.n_max / n_puncte, M.n_max, n_puncte);
Tq = linspace(0, M.M_max, n_puncte);
[NN, TT] = meshgrid(n, Tq);
L = punct_pmsm(M, P, NN * 2*pi / 60, TT);
ok = L.in_anvelopa & L.fezabil;
H.n = n;  H.T = Tq;  H.eta = L.eta;
for k = {'id', 'I', 'U', 'P_Cu', 'P_Fe', 'P_fv', 'SP', 'cos_phi', 'psi_s'}
    v = L.(k{1});  v(~ok) = NaN;  H.(k{1}) = v;
end
H.anv_n = n;  H.anv_T = min(M.M_max, M.P_max ./ (n * 2*pi / 60));
% anvelopa realizabilă cu U_dc și curentul maxim (bisecție pe cuplu la fiecare turație)
W = n * 2*pi / 60;
Lt = punct_pmsm(M, P, W, H.anv_T);
lo = zeros(size(n));  hi = H.anv_T;
for it = 1:50
    mid = (lo + hi) / 2;
    Lm = punct_pmsm(M, P, W, mid);  f = Lm.fezabil;
    lo(f) = mid(f);  hi(~f) = mid(~f);
end
H.anv_pmsm_T = lo;  H.anv_pmsm_T(Lt.fezabil) = H.anv_T(Lt.fezabil);
H.cota_anvelopa = min(H.anv_pmsm_T ./ H.anv_T);
% viteza de bază pe fiecare nivel de cuplu: |v_dq| = V_m cu i_d = 0, bisecție pe viteză; NaN în afara anvelopei
lo = ones(size(Tq));  hi = M.W_max * ones(size(Tq));
for it = 1:60
    mid = (lo + hi) / 2;
    Lm = punct_pmsm(M, P, mid, Tq);  f = Lm.id == 0;
    lo(f) = mid(f);  hi(~f) = mid(~f);
end
in_anv = Tq <= min(M.M_max, M.P_max ./ lo) * (1 + 1e-9);
H.n_baza = lo * 60 / (2*pi);  H.n_baza(~(in_anv & lo < M.W_max * (1 - 1e-6))) = NaN;
H.n_baza_T0 = lo(1) * 60 / (2*pi);  H.n_baza_Tmax = min(H.n_baza(~isnan(H.n_baza)));   % cea mai mică, în anvelopă
[H.eta_max, kmax] = max(L.eta(:));
H.n_eta_max = NN(kmax);  H.T_eta_max = TT(kmax);
H.cota_95 = sum(L.eta(:) >= 0.95) / sum(~isnan(L.eta(:)));
H.I_max_harta = max(H.I(~isnan(H.I)));
H.id_min = min(H.id(~isnan(H.id)));
H.U_max_harta = max(H.U(~isnan(H.U)));
end
