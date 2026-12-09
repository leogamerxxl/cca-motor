%% Rulează tema (P4), modelul PMSM cu pierderile (C3 ex. 1) și simulările (C3 ex. 2, P4) și salvează rezultatele
% numerice în ../rezultate/rezultate_matlab.json, pentru comparația cu implementarea Python
% (python/calcule_p4.py).

% Implicit fără figuri; pentru figuri: GRAFICE = true; ruleaza_tot
grafice_implicit = ~exist('GRAFICE', 'var');
if grafice_implicit, GRAFICE = false; end
main_tema;
main_pierderi;
main_simulare;
if grafice_implicit, clear GRAFICE; end

iesire = struct();
iesire.calibrare = Mc;
iesire.pmsm = Pm;
iesire.tema = T;
iesire.puncte = arrayfun(@(p) struct('nume', p.nume, 'n', p.n, 'T', p.T, 'id', p.L.id, 'iq', p.L.iq, 'I', p.L.I, ...
    'U', p.L.U, 'psi_s', p.L.psi_s, 'cos_phi', p.L.cos_phi, 'P1', p.L.P1, 'P_Cu', p.L.P_Cu, 'P_Fe', p.L.P_Fe, ...
    'P_fv', p.L.P_fv, 'P2', p.L.P2, 'eta', p.L.eta), puncte);
iesire.harta = struct('eta_max', H.eta_max, 'n_eta_max', H.n_eta_max, 'T_eta_max', H.T_eta_max, ...
    'cota_95', H.cota_95, 'I_max_harta', H.I_max_harta, 'id_min', H.id_min, 'U_max_harta', H.U_max_harta, ...
    'cota_anvelopa', H.cota_anvelopa, 'n_baza_T0', H.n_baza_T0, 'n_baza_Tmax', H.n_baza_Tmax);
iesire.caracteristici = struct('U_dc', K.U_dc, 'n_b', K.n_b, 'n_lim', K.n_lim, 'T_el_nmax', K.T_el(:, end).', ...
    'n_baza_anv', K.n_baza_anv, 'T_baza_anv', K.T_baza_anv, 'id_min_anv', K.id_min_anv, 'I_max_anv', K.I_max_anv, ...
    'P_el_max', K.P_el_max, 'cota_anv', K.cota_anv, 'T_el_esant', K.T_el(1, [10 50 100]), ...
    'E_nmax', K.E_nmax, 'E_nmax_linie', K.E_nmax_linie);
iesire.sarcina = V;
iesire.sim.A = rmfield(A, {'t', 'id', 'iq', 'W', 'vd', 'vq', 'U', 'T_em', 'iq_ref', 'sat'});
iesire.sim.B = rmfield(B, {'t', 'W', 'v', 'T_ax', 'T_s', 'id', 'iq', 'I', 'U', 'P_Cu', 'P_Fe', 'P_fv', 'SP', 'P1'});
iesire.sim.C = rmfield(C, {'t', 'W', 'v', 'v_ref', 'T_ref', 'T_ax', 'T_fm', 'id', 'iq', 'I', 'P_ax', 'P_el', ...
    'P_pierderi', 'P_dc', 'P_bat', 'I_bat', 'U_bat', 'P_chim', 'P_fm', 'P_rez'});
iesire.palier = palier;
iesire.incalzire = Hc;

aici = fileparts(mfilename('fullpath'));
f = fopen(fullfile(aici, '..', 'rezultate', 'rezultate_matlab.json'), 'w');
fprintf(f, '%s', jsonencode(iesire));
fclose(f);
fprintf('\nRezultate salvate în rezultate/rezultate_matlab.json\n');
