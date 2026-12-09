%% CCA – Curs C3, exercițiul 2 și P4: simulările PMSM (A, B, C), încălzirea și rezerva bateriei pe ciclul P3
% Rulare: din folderul matlab/, comanda  main_simulare
% Toate simulările folosesc același integrator Runge-Kutta 4 cu pas fix (rk4.m).
%   A – bucla de curent FOC (ecuațiile d-q), treaptă de i_q din repaus
%   B – accelerarea la maxim 0 -> v_max, cu slăbire de câmp (electric cvasistatic)
%   C – ciclul P3 scurtat cu bateria, DC-DC, invertoarele și frânarea recuperativă (electric cvasistatic)

if exist('GRAFICE', 'var'), grafice = GRAFICE; else, grafice = true; end
S  = incarca_date();
Mc = calibrare_pierderi(S.mot, S.ip);
Pm = identificare_pmsm(Mc, S.ip);
T  = tema_proiect(S, Mc);
K  = caracteristici_pmsm(Mc, Pm, [Mc.U_dc, S.B.U_nom, S.mot.U_dc_min_V], 100);
V  = sarcina_vehicul(S, Mc, T);
rpm = 60 / (2*pi);
sim_p = S.ip.simulare;

fprintf('\n=== Sarcina unui motor (1/%d din vehicul) ===\n', T.N);
fprintf('J = J_rotor + M*r^2/(N*k_rd^2) = %.4g + %.4g = %.4g kg*m2\n', Mc.J_rotor, V.J - Mc.J_rotor, V.J);
fprintf('T_sarcina = a0 + a2*W^2: a0 = %.3f Nm, a2 = %.4e Nm*s2/rad2; T_ad = %.1f Nm\n', V.a0, V.a2, V.T_ad);

tic;
A = simulare_curent_foc(S, Mc, Pm, T);
B = simulare_accelerare(S, Mc, Pm, T, K);
C = simulare_ciclu(S, Mc, Pm, T, K);
palier = eficienta_palier(S, Mc, Pm, T, [3 2 1], C.eta_acc, C.eta_rec);
Hc = incalzire(S, Mc, Pm, T, B);
durata = toc;

fprintf('\n=== A: treaptă de i_q = %.1f A la %.1f ms, bucla de curent f_c = %d Hz ===\n', Pm.I_FOC, ...
        sim_p.A_t_treapta * 1e3, sim_p.A_fc_Hz);
fprintf('K_p = %.4f V/A, K_i = %.2f V/(A*s); tau = %.4f ms (teoretic 1/w_c = %.4f ms), t_95 = %.4f ms\n', ...
        A.Kp, A.Ki, A.tau_63 * 1e3, A.tau_teoretic * 1e3, A.t_95 * 1e3);
fprintf('i_q final = %.2f A, T_em = %.1f Nm; |i_d| max = %.3g A; |v| max = %.1f V (V_m = %.1f V), limitat: %d; n final = %.2f rot/min\n', ...
        A.iq_final, A.T_em_final, A.id_max_abs, A.U_max, Pm.V_m, A.saturat, A.n_final);

fprintf('\n=== B: accelerare la maxim, PMSM cu slăbire de câmp ===\n');
fprintf('0–100 km/h: %.2f s (P2: %.2f s), 0–200 km/h: %.2f s, v_max %.1f km/h atinsă: %d în %.1f s\n', ...
        B.t_100, S.R2.ta, B.t_200, S.R2.vmax*3.6, B.atins_vmax, B.t_vmax);
fprintf('slăbirea de câmp începe la %.1f km/h (%.2f s); i_d minim %.1f A; |i| max %.1f A; |v| max %.1f V; pierderi max %.2f kW\n', ...
        B.v_slabire*3.6, B.t_slabire, B.id_min, B.I_varf, B.U_max, B.SP_max/1e3);

fprintf('\n=== C: ciclul P3 scurtat (0 -> %.0f km/h în %.2f s, palier %g s, frânare %.2f s) ===\n', ...
        C.V1*3.6, C.t1, sim_p.C_t_palier, C.t1);
fprintf('Regulator de viteză PI: Kp = %.1f Nm*s/rad, Ki = %.1f Nm/rad; eroarea maximă de viteză %.3f km/h\n', ...
        C.Kp_w, C.Ki_w, C.eroare_v_max * 3.6);
fprintf('Baterie: R_bat = %.4f Ohm, U_0 = %.0f V; I_bat = %.0f … %.0f A; U_bat = %.0f … %.0f V; I celulă %.1f … %.1f A\n', ...
        C.R_bat, C.U_0, C.I_bat_min, C.I_bat_max, C.U_bat_min, C.U_bat_max, C.I_celula_min, C.I_celula_max);
fprintf('%-10s %10s %10s %10s %10s %10s %10s %10s %9s\n', 'Faza', 'E_roți', 'E_ax', 'E_borne', 'E_pierd.', 'E_dc', ...
        'E_bat', 'E_frâne', 'eta lanț');
ff = {'acc', 'palier', 'franare'};  eta_f = [C.eta_acc, C.eta_pal, C.eta_rec];
for q = 1:3
    E = C.E.(ff{q});
    fprintf('%-10s %10.1f %10.1f %10.1f %10.1f %10.1f %10.1f %10.1f %9.3f\n', ff{q}, E.roata/1e3, E.ax/1e3, ...
            E.el/1e3, E.pm/1e3, E.dc/1e3, E.bat/1e3, E.fm/1e3, eta_f(q));
end
fprintf('(energii în kJ; la frânare %.1f %% din energia de frânare la arbore trece prin frânele mecanice)\n', 100 * C.cota_fm);
fprintf('Energia din baterie pe ciclul scurt: %.1f kJ (P3 cu eta = %.1f: %.1f kJ); dSOC = %.4f %%\n', ...
        C.E.total_bat/1e3, S.C2.eta, C.P3.W_stocata/1e3, C.dSOC_pct);
fprintf('Palier: eta roți <- baterie în regim staționar = %.3f\n', C.eta_pal_stabil);
fprintf('Ciclul P3 complet, calcul static cu N motoare active (celelalte decuplate):\n');
for q = 1:numel(palier)
    fprintf('  N = %d: T = %.1f Nm, eta motor = %.1f %%, eta lanț = %.3f, W = %.1f kWh, rezervă %.1f %%\n', ...
            palier(q).N_activ, palier(q).T_motor, 100 * palier(q).eta_motor, palier(q).eta, ...
            palier(q).W_stocata/3.6e6, 100 * palier(q).rezerva);
end

fprintf('\n=== Încălzirea (C3, VIII), un motor, m*c = %.0f J/K, fără răcire ===\n', Hc.mc);
fprintf('0–100 km/h (%.2f s): Q = %.1f kJ (Cu %.1f, Fe %.1f, mec. %.1f), dT = %.2f K\n', Hc.acc.durata, ...
        Hc.acc.Q/1e3, Hc.acc.Q_Cu/1e3, Hc.acc.Q_Fe/1e3, Hc.acc.Q_fv/1e3, Hc.acc.dT);
reg = {'varf', 'M_max la viteza de colț'; 'vmax', 'v_max'; 'p3', '50 km/h (P3)'};
for q = 1:size(reg, 1)
    R = Hc.(reg{q, 1});
    fprintf('%-26s pierderi %.3f kW (Cu %.3f, Fe %.3f, mec. %.3f), eta = %.1f %%, %.0f s -> dT = %.1f K\n', reg{q, 2}, ...
            R.SP/1e3, R.P_Cu/1e3, R.P_Fe/1e3, R.P_fv/1e3, 100 * R.eta, R.durata, R.dT);
end
fprintf('(durata simulărilor: %.1f s)\n', durata);

if grafice
    figure('Name', 'Simulare A – bucla de curent FOC');
    subplot(2, 1, 1); plot(A.t*1e3, A.iq_ref, '--', A.t*1e3, A.iq, A.t*1e3, A.id); grid on; ylabel('[A]');
    legend('i_q^*', 'i_q', 'i_d');
    subplot(2, 1, 2); plot(A.t*1e3, A.T_em); grid on; ylabel('T_{em} [Nm]'); xlabel('t [ms]');
    figure('Name', 'Simulare B – accelerare');
    subplot(3, 1, 1); plot(B.t, B.v * 3.6); grid on; ylabel('v [km/h]');
    subplot(3, 1, 2); plot(B.t, B.id, B.t, B.iq, B.t, B.I); grid on; legend('i_d', 'i_q', '|i|');
    subplot(3, 1, 3); plot(B.t, B.SP / 1e3); grid on; ylabel('pierderi [kW]'); xlabel('t [s]');
    figure('Name', 'Simulare C – ciclul P3 scurtat');
    subplot(3, 1, 1); plot(C.t, C.v_ref * 3.6, '--', C.t, C.v * 3.6); grid on; ylabel('v [km/h]'); legend('referință', 'vehicul');
    subplot(3, 1, 2); plot(C.t, C.P_ax / 1e3, C.t, C.P_bat / 1e3); grid on; legend('P_{ax} [kW]', 'P_{bat} [kW]');
    subplot(3, 1, 3); plot(C.t, C.I_bat, C.t, C.U_bat); grid on; legend('I_{bat} [A]', 'U_{bat} [V]'); xlabel('t [s]');
end
