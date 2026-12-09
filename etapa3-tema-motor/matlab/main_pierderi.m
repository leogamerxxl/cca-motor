%% CCA – Curs C3, exercițiul 1: modelul PMSM, pierderile, harta de randament și caracteristicile cuplu-turație
% Rulare: din folderul matlab/, comanda  main_pierderi
% Mașina YM720 este un PMSM descris în axele d-q (identificare_pmsm, punct_pmsm); pierderile sunt calibrate
% la punctul nominal (calibrare_pierderi).

if exist('GRAFICE', 'var'), grafice = GRAFICE; else, grafice = true; end
S  = incarca_date();
Mc = calibrare_pierderi(S.mot, S.ip);
Pm = identificare_pmsm(Mc, S.ip);
T  = tema_proiect(S, Mc);
rpm = 60 / (2*pi);

%% 1. Calibrarea pierderilor și parametrii PMSM
fprintf('\n=== Calibrarea pierderilor (un motor %s) ===\n', S.mot.nume);
fprintf('Punctul nominal: P_n = %.0f kW, M_n = %.0f Nm -> W_n = %.2f rad/s (%.0f rot/min)\n', ...
        Mc.P_n/1e3, Mc.M_n, Mc.W_n, Mc.n_n);
fprintf('  eta_n = %.3f -> P1_n = %.2f kW, pierderi totale = %.3f kW: Cu %.3f, Fe %.3f, mecanice %.3f kW\n', ...
        Mc.eta_n, Mc.P1_n/1e3, Mc.SP_n/1e3, Mc.P_Cu_n/1e3, Mc.P_Fe_n/1e3, Mc.P_fv_n/1e3);
fprintf('K_H  = %.5f Nm,  K_F = %.4e Nm*s/rad   (P_Fe = K_H*W + K_F*W^2; P_Fe(n_max)/P_Fe(n_n) = %.2f)\n', ...
        Mc.K_H, Mc.K_F, S.ip.raport_Fe_max);
fprintf('T_m0 = %.5f Nm,  F_m = %.4e Nm*s/rad   (P_fv = T_m0*W + F_m*W^2; P_fv(n_max)/P_fv(n_n) = %.2f)\n', ...
        Mc.T_m0, Mc.F_m, S.ip.raport_mec_max);
fprintf('Viteza de colț n_c = P_max/M_max = %.0f rot/min\n', Mc.n_c);
fprintf('\n=== Parametrii PMSM (d-q, valori de vârf pe fază) ===\n');
fprintf('p = %d, L_d = L_q = %.0f uH, psi = %.3f Wb, K_t = %.3f Nm/A, V_m = %.1f V\n', ...
        Pm.pp, Pm.Ld*1e6, Pm.psi, Pm.Kt, Pm.V_m);
fprintf('R_s = %.3f mOhm, tau_s = L_d/R_s = %.2f ms, psi_s,n = %.2f mWb, psi/L_d = %.0f A\n', ...
        Pm.Rs*1e3, Pm.tau_s*1e3, Pm.psi_s_n*1e3, Pm.I_car);
fprintf('i_q,n = %.1f A; I_max = %.1f A (M_max/K_t = %.1f A)\n', Pm.iq_n, Pm.I_max, Pm.I_FOC);

%% 2. Pierderile în punctele caracteristice (C3, V–VII)
puncte = puncte_caracteristice(S, Mc, Pm, T);
fprintf('\n=== Pierderile PMSM în punctele caracteristice (un motor) ===\n');
fprintf('%-32s %7s %7s %7s %7s %7s %7s %8s %7s %7s %7s %8s %7s\n', 'Punct', 'n', 'T_ax', 'i_d', 'i_q', '|i|', ...
        '|v|', 'P1', 'P_Cu', 'P_Fe', 'P_fv', 'P2', 'eta');
for q = 1:numel(puncte)
    L = puncte(q).L;
    fprintf('%-32s %7.0f %7.1f %7.1f %7.1f %7.1f %7.1f %8.2f %7.3f %7.3f %7.3f %8.2f %7.2f\n', puncte(q).nume, ...
            puncte(q).n, puncte(q).T, L.id, L.iq, L.I, L.U, L.P1/1e3, L.P_Cu/1e3, L.P_Fe/1e3, L.P_fv/1e3, ...
            L.P2/1e3, 100 * L.eta);
end

%% 3. Harta de randament
H = harta_randament_pmsm(Mc, Pm, 120);
fprintf('\nHarta PMSM: eta_max = %.2f %% la n = %.0f rot/min, T_ax = %.0f Nm; eta >= 95 %%: %.1f %%; i_d minim = %.0f A\n', ...
        100 * H.eta_max, H.n_eta_max, H.T_eta_max, 100 * H.cota_95, H.id_min);
fprintf('Viteza de bază: %.0f rot/min în gol, %.0f rot/min la cuplu mare (în anvelopă)\n', H.n_baza_T0, H.n_baza_Tmax);

%% 4. Caracteristicile cuplu-turație (limitele de curent și de tensiune)
K = caracteristici_pmsm(Mc, Pm, [Mc.U_dc, S.B.U_nom, S.mot.U_dc_min_V], 100);   % 800 V, bateria (nominal), minimul din catalog
fprintf('\n=== Caracteristici cuplu-turație ===\n');
for q = 1:numel(K.U_dc)
    fprintf('U_dc = %4.0f V: viteza de bază la I_max = %5.0f rot/min, viteza maximă în gol = %5.0f rot/min, T_el(n_max) = %.1f Nm\n', ...
            K.U_dc(q), K.n_b(q), K.n_lim(q), K.T_el(q, end));
end
fprintf('Anvelopa din catalog la %.0f V: slăbirea de câmp începe la %.0f rot/min (%.0f Nm); i_d minim %.0f A; |i| max %.1f A\n', ...
        Mc.U_dc, K.n_baza_anv, K.T_baza_anv, K.id_min_anv, K.I_max_anv);

%% 5. Figuri
if grafice
    figure('Name', 'Harta de randament PMSM');
    contourf(H.n, H.T, 100 * H.eta, [80 85 88 90 92 93 94 95 96 97]); colorbar; hold on;
    plot(H.anv_n, H.anv_T, 'k', H.n_baza, H.T, 'r', 'LineWidth', 1.5);
    for q = 1:numel(puncte), plot(puncte(q).n, puncte(q).T, 'kx', 'MarkerSize', 9, 'LineWidth', 1.5); end
    xlabel('n [rot/min]'); ylabel('T_{ax} [Nm]'); title(sprintf('Randamentul [%%] – %s (PMSM d-q)', S.mot.nume));
    figure('Name', 'Caracteristici cuplu-turație');
    subplot(2, 1, 1); plot(K.n, K.T_el, '--', K.n, K.T_cat, 'k', 'LineWidth', 1.2); grid on;
    ylabel('T_{max} [Nm]'); legend([arrayfun(@(u) sprintf('U_{dc} = %.0f V', u), K.U_dc, 'UniformOutput', false), {'catalog'}]);
    subplot(2, 1, 2); plot(K.n, K.id, K.n, K.iq, K.n, K.I, 'LineWidth', 1.2); grid on;
    xlabel('n [rot/min]'); ylabel('[A]'); legend('i_d', 'i_q', '|i|');
end
